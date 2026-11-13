package com.sindhuassistantv1.sindhuassistant.voice

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.nio.ByteBuffer
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.spec.GCMParameterSpec
import kotlin.math.sqrt

object SindhuSpeakerVault {
    private const val ALIAS = "sindhu_speaker_embedding_v1"
    private const val PREFS = "sindhu_voice_security"
    private const val VALUE = "SINDHU_ENCRYPTED_SPEAKER"
    private fun key(): java.security.Key {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        store.getKey(ALIAS, null)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true).build())
        return generator.generateKey()
    }
    fun save(context: Context, embedding: FloatArray) {
        require(embedding.isNotEmpty())
        val raw = ByteBuffer.allocate(embedding.size * 4).apply { embedding.forEach { putFloat(it) } }.array()
        val cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, key())
        val packed = cipher.iv + cipher.doFinal(raw)
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(VALUE, Base64.encodeToString(packed, Base64.NO_WRAP)).apply()
    }
    fun load(context: Context): FloatArray? {
        val encoded = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(VALUE, null) ?: return null
        return try {
            val packed = Base64.decode(encoded, Base64.NO_WRAP); if (packed.size <= 12) return null
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, packed.copyOfRange(0, 12)))
            val bytes = ByteBuffer.wrap(cipher.doFinal(packed.copyOfRange(12, packed.size)))
            FloatArray(bytes.remaining() / 4) { bytes.float }
        } catch (_: Exception) { null }
    }
    fun cosineSimilarity(a: FloatArray, b: FloatArray): Float {
        if (a.isEmpty() || a.size != b.size) return -1f
        var dot=0.0; var aa=0.0; var bb=0.0
        for (i in a.indices) { dot += a[i]*b[i]; aa += a[i]*a[i]; bb += b[i]*b[i] }
        if (aa <= 0.0 || bb <= 0.0) return -1f
        return (dot / (sqrt(aa)*sqrt(bb))).toFloat()
    }
}
