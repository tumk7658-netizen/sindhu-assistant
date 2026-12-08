package com.sindhuassistantv1.sindhuassistant.voice

import android.content.Context
import android.util.Log
import com.k2fsa.sherpa.onnx.FeatureConfig
import com.k2fsa.sherpa.onnx.OfflineMoonshineModelConfig
import com.k2fsa.sherpa.onnx.OfflineModelConfig
import com.k2fsa.sherpa.onnx.OfflineRecognizer
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

/**
 * Shruti Tamil Sherpa/Moonshine runtime.
 * Model files are downloaded only after the user explicitly selects "Prepare Shruti".
 * The existing Dolphin engine remains the default and can be restored at any time.
 */
class SindhuShrutiAsr(context: Context) : SindhuAsrEngine {
    private val modelDir = File(context.filesDir, "models/xasi/shruti-tamil/sherpa-onnx")
    private val recognizer: OfflineRecognizer

    init {
        require(modelFiles.all { File(modelDir, it).isFile && File(modelDir, it).length() > 1024L }) {
            "Shruti Tamil model is not prepared. Use Prepare Shruti first."
        }
        val moonshine = OfflineMoonshineModelConfig().apply {
            preprocessor = File(modelDir, "preprocess.onnx").absolutePath
            encoder = File(modelDir, "encode.onnx").absolutePath
            uncachedDecoder = File(modelDir, "uncached_decode.onnx").absolutePath
            cachedDecoder = File(modelDir, "cached_decode.onnx").absolutePath
        }
        val model = OfflineModelConfig().apply {
            this.moonshine = moonshine
            tokens = File(modelDir, "tokens.txt").absolutePath
            numThreads = 2
            provider = "cpu"
        }
        val features = FeatureConfig().apply {
            sampleRate = 16000
            featureDim = 80
            dither = 0.0f
        }
        recognizer = OfflineRecognizer(config = OfflineRecognizerConfig(
            featConfig = features,
            modelConfig = model
        ))
    }

    @Synchronized
    override fun recognize(samples: FloatArray): String {
        val stream = recognizer.createStream()
        return try {
            stream.acceptWaveform(samples, 16000)
            recognizer.decode(stream)
            recognizer.getResult(stream).text.trim()
        } finally {
            stream.release()
        }
    }

    @Synchronized
    override fun release() {
        recognizer.release()
    }

    companion object {
        private const val TAG = "XASI-Shruti"
        private const val BASE_URL = "https://huggingface.co/udgamlabs/Shruti-ONNX/resolve/main/ta/sherpa-onnx/"
        private val modelFiles = listOf(
            "preprocess.onnx",
            "encode.onnx",
            "uncached_decode.onnx",
            "cached_decode.onnx",
            "tokens.txt"
        )

        fun downloadModel(context: Context) {
            val dir = File(context.filesDir, "models/xasi/shruti-tamil/sherpa-onnx")
            if (!dir.exists() && !dir.mkdirs()) error("Cannot create Shruti model directory")
            modelFiles.forEach { name ->
                val target = File(dir, name)
                if (target.isFile && target.length() > 1024L) return@forEach
                val temp = File(dir, "$name.part")
                temp.delete()
                val connection = (URL(BASE_URL + name + "?download=true").openConnection() as HttpURLConnection).apply {
                    connectTimeout = 20000
                    readTimeout = 90000
                    instanceFollowRedirects = true
                    setRequestProperty("User-Agent", "XASI-Android/1.0")
                }
                try {
                    connection.connect()
                    check(connection.responseCode in 200..299) {
                        "Shruti download failed for $name (HTTP ${connection.responseCode})"
                    }
                    val expected = connection.contentLengthLong
                    check(expected == -1L || expected in 1024L..70_000_000L) { "Unexpected Shruti file size for $name: $expected" }
                    connection.inputStream.use { input ->
                        FileOutputStream(temp).use { output ->
                            val buffer = ByteArray(64 * 1024)
                            var total = 0L
                            while (true) {
                                val count = input.read(buffer)
                                if (count < 0) break
                                total += count
                                check(total <= 70_000_000L) { "Shruti model file exceeds size limit" }
                                output.write(buffer, 0, count)
                            }
                            output.fd.sync()
                            if (expected >= 0L) check(total == expected) { "Incomplete Shruti download for $name" }
                            check(total in 1024L..70_000_000L) { "Invalid Shruti download size for $name" }
                        }
                    }
                    check(temp.renameTo(target)) { "Cannot finalize Shruti model file $name" }
                    Log.i(TAG, "Downloaded $name (${target.length()} bytes)")
                } catch (error: Exception) {
                    temp.delete()
                    throw error
                } finally {
                    connection.disconnect()
                }
            }
        }

        fun isModelReady(context: Context): Boolean {
            val dir = File(context.filesDir, "models/xasi/shruti-tamil/sherpa-onnx")
            return modelFiles.all { File(dir, it).isFile && File(dir, it).length() > 1024L }
        }
    }
}
