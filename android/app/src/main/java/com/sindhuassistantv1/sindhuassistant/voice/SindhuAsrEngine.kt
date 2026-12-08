package com.sindhuassistantv1.sindhuassistant.voice

interface SindhuAsrEngine {
    fun recognize(samples: FloatArray): String
    fun release()
}
