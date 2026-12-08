package com.sindhuassistantv1.sindhuassistant.voice

import android.content.res.AssetManager
import com.k2fsa.sherpa.onnx.FeatureConfig
import com.k2fsa.sherpa.onnx.OfflineDolphinModelConfig
import com.k2fsa.sherpa.onnx.OfflineModelConfig
import com.k2fsa.sherpa.onnx.OfflineRecognizer
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig

class SindhuDolphinAsr(assets: AssetManager) : SindhuAsrEngine {
    private val recognizer: OfflineRecognizer

    init {
        val dolphin = OfflineDolphinModelConfig().apply {
            model = "models/sindhu/dolphin/model.int8.onnx"
        }

        val model = OfflineModelConfig().apply {
            this.dolphin = dolphin
            tokens = "models/sindhu/dolphin/tokens.txt"
            numThreads = 4
            provider = "cpu"
        }

        val feature = FeatureConfig().apply {
            sampleRate = 16000
            featureDim = 80
            dither = 0.0f
        }

        val config = OfflineRecognizerConfig().apply {
            featConfig = feature
            modelConfig = model
        }

        recognizer = OfflineRecognizer(assets, config)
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
}
