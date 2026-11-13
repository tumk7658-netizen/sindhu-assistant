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

internal class SindhuSpeakerStore(context: Context) {
    private val prefs = context.getSharedPreferences("sindhu_speaker_secure", Context.MODE_PRIVATE)
    private val alias = "sindhu_speaker_embedding_v1"

    private fun key(): java.security.Key {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = ks.getKey(alias, null)
        if (existing != null) return existing
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(alias,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true).build())
        return generator.generateKey()
    }

    fun save(vector: FloatArray) {
        require(vector.isNotEmpty())
        val bytes = ByteBuffer.allocate(vector.size * 4).apply { vector.forEach { putFloat(it) } }.array()
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val encrypted = cipher.doFinal(bytes)
        val ok = prefs.edit().putString("iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
            .putString("data", Base64.encodeToString(encrypted, Base64.NO_WRAP)).commit()
        check(ok) { "Could not save encrypted speaker profile" }
    }

    fun load(): FloatArray? {
        val ivText = prefs.getString("iv", null) ?: return null
        val dataText = prefs.getString("data", null) ?: return null
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, Base64.decode(ivText, Base64.NO_WRAP)))
        val raw = cipher.doFinal(Base64.decode(dataText, Base64.NO_WRAP))
        require(raw.size % 4 == 0) { "Stored speaker profile is invalid" }
        val buffer = ByteBuffer.wrap(raw)
        return FloatArray(raw.size / 4) { buffer.float }
    }

    fun clear() { prefs.edit().clear().commit() }
}
