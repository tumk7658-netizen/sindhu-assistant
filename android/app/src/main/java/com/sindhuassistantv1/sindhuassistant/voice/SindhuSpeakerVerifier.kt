package com.sindhuassistantv1.sindhuassistant.voice

import android.content.res.AssetManager
import com.k2fsa.sherpa.onnx.SpeakerEmbeddingExtractor
import com.k2fsa.sherpa.onnx.SpeakerEmbeddingExtractorConfig

class SindhuSpeakerVerifier(assets: AssetManager) {

    companion object {
        const val SAMPLE_RATE = 16000
        const val MODEL_PATH =
            "models/sindhu/speaker/3dspeaker_speech_eres2net_base_sv_zh-cn_3dspeaker_16k.onnx"
    }

    private val extractor: SpeakerEmbeddingExtractor =
        SpeakerEmbeddingExtractor(
            assets,
            SpeakerEmbeddingExtractorConfig(
                MODEL_PATH,
                2,
                false,
                "cpu"
            )
        )

    @Synchronized
    fun extractEmbedding(samples: FloatArray): FloatArray {
        require(samples.size >= SAMPLE_RATE) {
            "Voice sample must contain at least one second of audio"
        }

        val stream = extractor.createStream()

        return try {
            stream.acceptWaveform(samples, SAMPLE_RATE)
            stream.inputFinished()

            check(extractor.isReady(stream)) {
                "Speaker model is not ready to process this voice sample"
            }

            val embedding = extractor.compute(stream)

            check(embedding.isNotEmpty()) {
                "Speaker embedding generation failed"
            }

            embedding
        } finally {
            stream.release()
        }
    }

    @Synchronized
    fun release() {
        extractor.release()
    }
}
