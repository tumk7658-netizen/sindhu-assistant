package com.sindhuassistantv1.sindhuassistant.voice

import android.Manifest
import android.content.pm.PackageManager
import android.media.*
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import android.util.Base64
import android.util.Log
import androidx.core.content.ContextCompat
import okhttp3.*
import okio.ByteString
import org.json.JSONObject
import java.io.Closeable
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

/** Native Gemini Live audio transport: PCM16 mono 16 kHz input / 24 kHz output. */
class GeminiLiveAudioClient(
    private val context: android.content.Context,
    private val emit: (String, String?) -> Unit
) : Closeable {
    companion object {
        private const val TAG = "XasiGeminiLive"
        private const val INPUT_RATE = 16000
        private const val OUTPUT_RATE = 24000
        private const val CHUNK_SAMPLES = 1600
        private const val URL = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token="
    }
    private val http = OkHttpClient.Builder().pingInterval(20, TimeUnit.SECONDS)
        .connectTimeout(20, TimeUnit.SECONDS).readTimeout(0, TimeUnit.MILLISECONDS).build()
    private val running = AtomicBoolean(false)
    private val playbackLock = Any()
    @Volatile private var socket: WebSocket? = null
    @Volatile private var recorder: AudioRecord? = null
    @Volatile private var player: AudioTrack? = null
    @Volatile private var echoCanceler: AcousticEchoCanceler? = null
    @Volatile private var noiseSuppressor: NoiseSuppressor? = null
    @Volatile private var captureThread: Thread? = null
    @Volatile private var setupReady = false
    @Volatile private var resumptionHandle: String? = null

    fun connect(token: String, model: String) {
        require(token.isNotBlank() && model.isNotBlank()) { "Live token and model are required" }
        stopInternal(true)
        running.set(true)
        emit("connecting", null)
        val request = Request.Builder().url(URL + java.net.URLEncoder.encode(token, "UTF-8")).build()
        socket = http.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(ws: WebSocket, response: Response) {
                val cfg = JSONObject().put("model", if (model.startsWith("models/")) model else "models/" + model)
                    .put("generationConfig", JSONObject().put("responseModalities", org.json.JSONArray().put("AUDIO")))
                    .put("systemInstruction", JSONObject().put("parts", org.json.JSONArray().put(JSONObject().put("text", "You are XASI, a voice-first personal assistant. Speak naturally in Tamil or Tamil-English matching the user. Keep replies concise and conversational. Listen for interruptions and yield immediately when the user speaks."))))
                    .put("inputAudioTranscription", JSONObject())
                    .put("outputAudioTranscription", JSONObject())
                    .put("sessionResumption", JSONObject().apply { resumptionHandle?.let { put("handle", it) } })
                ws.send(JSONObject().put("setup", cfg).toString())
            }
            override fun onMessage(ws: WebSocket, text: String) {
                try {
                    val root = JSONObject(text)
                    if (root.has("setupComplete")) {
                        setupReady = true
                        emit("connected", null)
                        startMicrophone()
                    }
                    root.optJSONObject("sessionResumptionUpdate")?.optString("newHandle")
                        ?.takeIf { it.isNotBlank() }?.let { resumptionHandle = it }
                    val content = root.optJSONObject("serverContent")
                    val inputTranscript = content?.optJSONObject("inputTranscription")
                        ?: root.optJSONObject("inputTranscription")
                    val outputTranscript = content?.optJSONObject("outputTranscription")
                        ?: root.optJSONObject("outputTranscription")
                    inputTranscript?.optString("text")?.takeIf { it.isNotBlank() }
                        ?.let { emit("input_transcription", it) }
                    outputTranscript?.optString("text")?.takeIf { it.isNotBlank() }
                        ?.let { emit("output_transcription", it) }
                    if (content == null) return
                    if (content.optBoolean("interrupted", false)) {
                        synchronized(playbackLock) { try { player?.pause(); player?.flush(); player?.play() } catch (_: Exception) {} }
                        emit("interrupted", null)
                    }
                    val parts = content.optJSONObject("modelTurn")?.optJSONArray("parts")
                    if (parts != null) for (i in 0 until parts.length()) {
                        val inline = parts.optJSONObject(i)?.optJSONObject("inlineData") ?: continue
                        if (!inline.optString("mimeType").startsWith("audio/pcm")) continue
                        val data = inline.optString("data")
                        if (data.isNotBlank()) playPcm(Base64.decode(data, Base64.DEFAULT))
                    }
                    if (content.optBoolean("turnComplete", false)) emit("turn_complete", null)
                } catch (e: Exception) { Log.w(TAG, "Invalid Live message", e) }
            }
            override fun onMessage(ws: WebSocket, bytes: ByteString) { Log.d(TAG, "Binary Live frame received") }
            override fun onClosing(ws: WebSocket, code: Int, reason: String) { ws.close(code, reason); emit("closing", reason) }
            override fun onClosed(ws: WebSocket, code: Int, reason: String) { emit("closed", "code=" + code + " reason=" + reason) }
            override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
                setupReady = false
                val wasRunning = running.getAndSet(false)
                stopAudioIo()
                if (wasRunning) emit("error", t.message ?: "Gemini Live connection failed")
            }
        })
    }

    private fun startMicrophone() {
        if (!running.get() || !setupReady || recorder != null) return
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            emit("error", "Microphone permission is required"); return
        }
        try {
            val min = AudioRecord.getMinBufferSize(INPUT_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
            check(min > 0) { "AudioRecord buffer error: " + min }
            val mic = AudioRecord(MediaRecorder.AudioSource.VOICE_COMMUNICATION, INPUT_RATE,
                AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(min * 2, CHUNK_SAMPLES * 4))
            check(mic.state == AudioRecord.STATE_INITIALIZED) { "Microphone initialization failed" }
            recorder = mic
            mic.startRecording()
            try {
                if (AcousticEchoCanceler.isAvailable()) {
                    echoCanceler = AcousticEchoCanceler.create(mic.audioSessionId)?.apply { enabled = true }
                }
            } catch (effectError: Exception) { Log.w(TAG, "Echo cancellation unavailable", effectError) }
            try {
                if (NoiseSuppressor.isAvailable()) {
                    noiseSuppressor = NoiseSuppressor.create(mic.audioSessionId)?.apply { enabled = true }
                }
            } catch (effectError: Exception) { Log.w(TAG, "Noise suppression unavailable", effectError) }
            captureThread = thread(name = "XasiGeminiMic", priority = Thread.MAX_PRIORITY) {
                val samples = ShortArray(CHUNK_SAMPLES)
                while (running.get() && setupReady && recorder === mic) {
                    val count = mic.read(samples, 0, samples.size, AudioRecord.READ_BLOCKING)
                    if (count <= 0) { if (running.get()) emit("error", "Microphone read failed: " + count); break }
                    val pcm = ByteArray(count * 2)
                    for (i in 0 until count) {
                        val v = samples[i].toInt()
                        pcm[i * 2] = (v and 255).toByte()
                        pcm[i * 2 + 1] = ((v shr 8) and 255).toByte()
                    }
                    val msg = JSONObject().put("realtimeInput",
                        JSONObject().put("audio", JSONObject().put("mimeType", "audio/pcm;rate=16000")
                            .put("data", Base64.encodeToString(pcm, Base64.NO_WRAP))))
                    if (socket?.send(msg.toString()) != true) { emit("error", "Gemini audio send failed"); break }
                }
            }
            emit("microphone_started", null)
        } catch (e: Exception) { Log.e(TAG, "Microphone startup failed", e); emit("error", e.message); stopAudioIo() }
    }

    private fun playPcm(bytes: ByteArray) {
        synchronized(playbackLock) {
            try {
                var out = player
                if (out == null || out.state != AudioTrack.STATE_INITIALIZED) {
                    val min = AudioTrack.getMinBufferSize(OUTPUT_RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
                    check(min > 0) { "AudioTrack buffer error: " + min }
                    out = AudioTrack.Builder()
                        .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANT)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                        .setAudioFormat(AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(OUTPUT_RATE).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                        .setBufferSizeInBytes(maxOf(min * 2, bytes.size * 2))
                        .setTransferMode(AudioTrack.MODE_STREAM).build()
                    check(out.state == AudioTrack.STATE_INITIALIZED) { "Speaker initialization failed" }
                    player = out
                    out.play()
                }
                var offset = 0
                while (offset < bytes.size && running.get()) {
                    val n = out.write(bytes, offset, bytes.size - offset, AudioTrack.WRITE_BLOCKING)
                    if (n <= 0) break
                    offset += n
                }
            } catch (e: Exception) { Log.e(TAG, "Speaker playback failed", e); emit("error", e.message) }
        }
    }

    private fun stopAudioIo() {
        try { recorder?.stop() } catch (_: Exception) {}
        try { recorder?.release() } catch (_: Exception) {}
        recorder = null
        try { echoCanceler?.release() } catch (_: Exception) {}
        echoCanceler = null
        try { noiseSuppressor?.release() } catch (_: Exception) {}
        noiseSuppressor = null
        synchronized(playbackLock) {
            try { player?.pause(); player?.flush(); player?.stop() } catch (_: Exception) {}
            try { player?.release() } catch (_: Exception) {}
            player = null
        }
        captureThread = null
    }
    private fun stopInternal(closeSocket: Boolean) {
        running.set(false)
        if (setupReady) socket?.send(JSONObject().put("realtimeInput", JSONObject().put("audioStreamEnd", true)).toString())
        setupReady = false
        if (closeSocket) socket?.close(1000, "Client stopped")
        socket = null
        stopAudioIo()
    }
    fun stop() { stopInternal(true); emit("stopped", null) }
    override fun close() { stop(); http.dispatcher.executorService.shutdown(); http.connectionPool.evictAll() }
}
