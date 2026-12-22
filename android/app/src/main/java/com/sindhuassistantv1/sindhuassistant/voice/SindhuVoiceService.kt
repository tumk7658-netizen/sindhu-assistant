package com.sindhuassistantv1.sindhuassistant.voice

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import android.os.IBinder
import android.util.Log
import com.sindhuassistantv1.sindhuassistant.MainActivity
import kotlin.concurrent.thread
import kotlin.math.sqrt

class SindhuVoiceService : Service() {

    companion object {
        const val ACTION_START = "com.sindhuassistantv1.sindhuassistant.voice.START"
        const val ACTION_STOP = "com.sindhuassistantv1.sindhuassistant.voice.STOP"
        private const val CHANNEL_ID = "sindhu_voice_channel"
        private const val NOTIFICATION_ID = 5101
        private const val TAG = "SindhuVoice"
        // SINDHU_SPEAKER_AUTH_V1
        @Volatile private var speakerAction: String? = null
        @Volatile private var speakerCallback: ((Boolean, Double?, String?) -> Unit)? = null
        @Synchronized fun requestSpeakerAction(action: String, callback: (Boolean, Double?, String?) -> Unit) {
            check(action == "enroll" || action == "verify")
            check(speakerAction == null) { "A speaker operation is already pending" }
            speakerAction = action
            speakerCallback = callback
        }
        @Synchronized private fun takeSpeakerAction(): Pair<String, ((Boolean, Double?, String?) -> Unit)?>? {
            val action = speakerAction ?: return null
            val callback = speakerCallback
            speakerAction = null; speakerCallback = null
            return action to callback
        }
        private fun cosine(a: FloatArray, b: FloatArray): Double {
            require(a.size == b.size && a.isNotEmpty()) { "Speaker profile dimensions do not match" }
            var dot=0.0; var aa=0.0; var bb=0.0
            for (i in a.indices) { dot += a[i]*b[i]; aa += a[i]*a[i]; bb += b[i]*b[i] }
            return if (aa <= 0.0 || bb <= 0.0) -1.0 else dot / (sqrt(aa)*sqrt(bb))
        }
    }

    @Volatile private var recording = false
    @Volatile private var audioRecord: AudioRecord? = null
    @Volatile private var asr: SindhuDolphinAsr? = null
    private var audioThread: Thread? = null

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopListening()
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }

        getSharedPreferences("sindhu_voice_runtime", MODE_PRIVATE).edit()
            .putString("VOICE_STATE", "starting")
            .remove("VOICE_LAST_ERROR")
            .apply()
        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        if (!recording) startListening()
        return START_NOT_STICKY
    }

    @Synchronized
    private fun startListening() {
        if (recording) return

        try {
            val sampleRate = 16000
            val minBuffer = AudioRecord.getMinBufferSize(
                sampleRate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            )
            check(minBuffer > 0) { "AudioRecord buffer error: $minBuffer" }

            val recorder = AudioRecord(
                MediaRecorder.AudioSource.VOICE_RECOGNITION,
                sampleRate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                maxOf(minBuffer * 2, sampleRate * 2)
            )
            check(recorder.state == AudioRecord.STATE_INITIALIZED) {
                "Microphone initialization failed"
            }

            val engine = SindhuDolphinAsr(assets)
            audioRecord = recorder
            asr = engine
            recorder.startRecording()
            check(recorder.recordingState == AudioRecord.RECORDSTATE_RECORDING) {
                "Microphone did not enter recording state"
            }
            recording = true
            SindhuVoiceModule.isRunning = true
            getSharedPreferences("sindhu_voice_runtime", MODE_PRIVATE).edit()
                .putString("VOICE_STATE", "listening")
                .remove("VOICE_LAST_ERROR")
                .apply()

            audioThread = thread(name = "SindhuDolphinAudio") {
                val pcm = ShortArray(sampleRate * 5)
                try {
                    while (recording) {
                        val count = recorder.read(pcm, 0, pcm.size)
                        if (count < 0) {
                            Log.e(TAG, "Microphone read failed: $count")
                            if (count == AudioRecord.ERROR_DEAD_OBJECT ||
                                count == AudioRecord.ERROR_INVALID_OPERATION ||
                                count == AudioRecord.ERROR_BAD_VALUE) {
                                break
                            }
                            continue
                        }
                        if (count == 0) continue

                        // Speaker embeddings need a meaningful voice segment.
                        // AudioRecord may return short partial reads; never enroll
                        // or verify from less than one second or near-silence.
                        if (count < sampleRate) continue
                        val samples = FloatArray(count) { index ->
                            pcm[index].toFloat() / 32768.0f
                        }
                        var energy = 0.0
                        for (sample in samples) energy += sample * sample
                        val rms = kotlin.math.sqrt(energy / samples.size)
                        if (rms < 0.008) continue

                        handleSpeakerSample(samples)
                        val speakerJob = takeSpeakerAction()
                        if (speakerJob != null) {
                            val (action, callback) = speakerJob
                            try {
                                val verifier = SindhuSpeakerVerifier(assets)
                                val score = try {
                                    val vector = verifier.extractEmbedding(samples)
                                    val store = SindhuSpeakerStore(this@SindhuVoiceService)
                                    if (action == "enroll") {
                                        store.save(vector)
                                        null
                                    } else {
                                        val enrolled = store.load() ?: throw IllegalStateException("Master speaker profile is not enrolled")
                                        cosine(vector, enrolled)
                                    }
                                } finally { verifier.release() }
                                if (action == "enroll") callback?.invoke(true, null, null)
                                else {
                                    val accepted = (score ?: -1.0) >= 0.78
                                    callback?.invoke(accepted, score, if (accepted) null else "Voice did not match the enrolled profile")
                                }
                            } catch (error: Exception) {
                                callback?.invoke(false, null, error.message ?: "Speaker operation failed")
                            }
                        }

                        // Avoid running offline inference on unusable partial frames.
                        val result = engine.recognize(samples)
                        if (result.isNotBlank()) {
                            Log.i(TAG, "Dolphin transcript: $result")
                            SindhuVoiceModule.emitTranscript(result)
                        }
                    }
                } catch (e: Exception) {
                    if (recording) {
                        Log.e(TAG, "Voice recognition failed", e)
                        getSharedPreferences("sindhu_voice_runtime", MODE_PRIVATE).edit()
                            .putString("VOICE_STATE", "error")
                            .putString("VOICE_LAST_ERROR", e.message ?: e.javaClass.simpleName)
                            .apply()
                    }
                } finally {
                    recording = false
                    SindhuVoiceModule.isRunning = false
                    try { recorder.release() } catch (_: Exception) {}
                    try { engine.release() } catch (e: Exception) {
                        Log.e(TAG, "ASR release failed", e)
                    }
                    if (audioRecord === recorder) audioRecord = null
                    if (asr === engine) asr = null
                    // Do not leave a stale microphone foreground notification if
                    // the recorder or recognizer exits unexpectedly.
                    stopForeground(STOP_FOREGROUND_REMOVE)
                    stopSelf()
                }
            }
        } catch (e: Exception) {
            recording = false
            SindhuVoiceModule.isRunning = false
            Log.e(TAG, "Could not start Dolphin voice service", e)
            getSharedPreferences("sindhu_voice_runtime", MODE_PRIVATE).edit()
                .putString("VOICE_STATE", "error")
                .putString("VOICE_LAST_ERROR", e.message ?: e.javaClass.simpleName)
                .apply()
            try { audioRecord?.release() } catch (_: Exception) {}
            try { asr?.release() } catch (_: Exception) {}
            audioRecord = null
            asr = null
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
        }
    }

    private fun handleSpeakerSample(samples: FloatArray) {
        val prefs = getSharedPreferences("sindhu_voice_security", MODE_PRIVATE)
        val mode = prefs.getString("SINDHU_SPEAKER_MODE", "") ?: ""
        if (mode != "enroll" && mode != "verify") return

        prefs.edit().putString("SINDHU_SPEAKER_MODE", "").apply()

        try {
            val verifier = SindhuSpeakerVerifier(assets)
            try {
                val embedding = verifier.extractEmbedding(samples)
                val store = SindhuSpeakerStore(this)

                if (mode == "enroll") {
                    store.save(embedding)
                    prefs.edit()
                        .putString("SINDHU_SPEAKER_STATUS", "enrolled")
                        .remove("SINDHU_SPEAKER_SCORE")
                        .apply()
                } else {
                    val saved = store.load()
                    if (saved == null) {
                        prefs.edit()
                            .putString("SINDHU_SPEAKER_STATUS", "not_enrolled")
                            .apply()
                    } else {
                        val score = cosine(saved, embedding)
                        val accepted = score >= 0.78
                        prefs.edit()
                            .putString(
                                "SINDHU_SPEAKER_STATUS",
                                if (accepted) "verified" else "rejected"
                            )
                            .putFloat("SINDHU_SPEAKER_SCORE", score.toFloat())
                            .apply()
                    }
                }
            } finally {
                verifier.release()
            }
        } catch (error: Exception) {
            Log.e(TAG, "Speaker sample processing failed", error)
            prefs.edit()
                .putString("SINDHU_SPEAKER_STATUS", "error")
                .apply()
        }
    }

    @Synchronized
    private fun stopListening() {
        recording = false
        SindhuVoiceModule.isRunning = false
        getSharedPreferences("sindhu_voice_runtime", MODE_PRIVATE).edit()
            .putString("VOICE_STATE", "stopped")
            .apply()
        try {
            audioRecord?.stop()
        } catch (_: Exception) {
        }
    }

    override fun onDestroy() {
        stopListening()
        super.onDestroy()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "சிந்து குரல் உதவியாளர்",
                NotificationManager.IMPORTANCE_LOW
            )
            channel.description = "சிந்துவின் பின்னணி குரல் சேவை"
            getSystemService(NotificationManager::class.java)
                .createNotificationChannel(channel)
        }
    }

    private fun buildNotification(): Notification {
        val openApp = Intent(this, MainActivity::class.java)
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            openApp,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            Notification.Builder(this)
        }

        return builder
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("சிந்து EA Assistant")
            .setContentText("Dolphin குரல் அறிதல் இயங்குகிறது")
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .build()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
