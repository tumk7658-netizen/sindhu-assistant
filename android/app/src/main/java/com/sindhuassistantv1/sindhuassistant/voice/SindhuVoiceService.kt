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

class SindhuVoiceService : Service() {

    companion object {
        const val ACTION_START = "com.sindhuassistantv1.sindhuassistant.voice.START"
        const val ACTION_STOP = "com.sindhuassistantv1.sindhuassistant.voice.STOP"
        private const val CHANNEL_ID = "sindhu_voice_channel"
        private const val NOTIFICATION_ID = 5101
        private const val TAG = "SindhuVoice"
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
            recording = true
            recorder.startRecording()

            audioThread = thread(name = "SindhuDolphinAudio") {
                val pcm = ShortArray(sampleRate * 5)
                try {
                    while (recording) {
                        val count = recorder.read(pcm, 0, pcm.size)
                        if (count <= 0) {
                            if (recording) Log.e(TAG, "Microphone read error: $count")
                            continue
                        }

                        val samples = FloatArray(count) { index ->
                            pcm[index].toFloat() / 32768.0f
                        }

                        val result = engine.recognize(samples)
                        if (result.isNotBlank()) {
                            Log.i(TAG, "Dolphin transcript: $result")
                        }
                    }
                } catch (e: Exception) {
                    if (recording) Log.e(TAG, "Voice recognition failed", e)
                } finally {
                    recording = false
                    try { recorder.release() } catch (_: Exception) {}
                    try { engine.release() } catch (e: Exception) {
                        Log.e(TAG, "ASR release failed", e)
                    }
                    if (audioRecord === recorder) audioRecord = null
                    if (asr === engine) asr = null
                }
            }
        } catch (e: Exception) {
            recording = false
            Log.e(TAG, "Could not start Dolphin voice service", e)
            try { audioRecord?.release() } catch (_: Exception) {}
            try { asr?.release() } catch (_: Exception) {}
            audioRecord = null
            asr = null
        }
    }

    @Synchronized
    private fun stopListening() {
        recording = false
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
