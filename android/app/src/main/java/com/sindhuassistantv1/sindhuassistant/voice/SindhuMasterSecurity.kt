package com.sindhuassistantv1.sindhuassistant.voice

import android.content.Context
import android.os.SystemClock
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import android.util.Base64

internal class SindhuMasterSecurity(context: Context) {
    private val prefs = context.getSharedPreferences("sindhu_master_security_v1", Context.MODE_PRIVATE)
    private val random = SecureRandom()
    private val sessionDurationMs = 24L * 60L * 60L * 1000L

    @Synchronized fun generateAndStoreCodes(): List<String> {
        check(!prefs.getBoolean("codes_ready", false)) { "Master secret codes are already configured" }
        val codes = mutableSetOf<String>()
        while (codes.size < 3) {
            val value = random.nextInt(10_000)
            if (value != 1989) codes.add(value.toString().padStart(4, '0'))
        }
        val generated = codes.toList()
        val editor = prefs.edit()
        generated.forEachIndexed { index, code ->
            val salt = ByteArray(16).also { random.nextBytes(it) }
            editor.putString("salt_$index", Base64.encodeToString(salt, Base64.NO_WRAP))
            editor.putString("hash_$index", Base64.encodeToString(hash(code, salt), Base64.NO_WRAP))
        }
        check(editor.putBoolean("codes_ready", true).commit()) { "Could not save Master secret codes" }
        return generated
    }

    @Synchronized fun verifyCodes(codes: List<String>): Boolean {
        if (!prefs.getBoolean("codes_ready", false) || codes.size != 3) return false
        val nowElapsed = SystemClock.elapsedRealtime()
        val lockedUntil = prefs.getLong("codes_locked_until_elapsed", 0L)
        if (nowElapsed < lockedUntil) return false
        val valid = codes.indices.all { index ->
            val saltText = prefs.getString("salt_$index", null) ?: return@all false
            val hashText = prefs.getString("hash_$index", null) ?: return@all false
            val salt = Base64.decode(saltText, Base64.NO_WRAP)
            val expected = Base64.decode(hashText, Base64.NO_WRAP)
            MessageDigest.isEqual(expected, hash(codes[index], salt))
        }
        if (valid) {
            prefs.edit().putInt("failed_attempts", 0).putLong("codes_locked_until", 0L).commit()
        } else {
            val attempts = prefs.getInt("failed_attempts", 0) + 1
            val editor = prefs.edit().putInt("failed_attempts", attempts)
            if (attempts >= 5) {
                editor.putLong(
                    "codes_locked_until_elapsed",
                    SystemClock.elapsedRealtime() + 15L * 60L * 1000L
                )
            }
            editor.commit()
        }
        return valid
    }

    @Synchronized fun startSession() {
        check(prefs.edit().putLong("session_started_elapsed", SystemClock.elapsedRealtime())
            .putBoolean("session_active", true).commit()) { "Could not start trusted session" }
    }

    @Synchronized fun isSessionActive(): Boolean {
        if (!prefs.getBoolean("session_active", false)) return false
        val started = prefs.getLong("session_started_elapsed", -1L)
        val now = SystemClock.elapsedRealtime()
        val valid = started >= 0L && now >= started && now - started < sessionDurationMs
        if (!valid) prefs.edit().putBoolean("session_active", false).commit()
        return valid
    }

    @Synchronized fun remainingMs(): Long {
        if (!isSessionActive()) return 0L
        return (sessionDurationMs - (SystemClock.elapsedRealtime() - prefs.getLong("session_started_elapsed", 0L))).coerceAtLeast(0L)
    }

    private fun hash(code: String, salt: ByteArray): ByteArray {
        val spec = PBEKeySpec(code.toCharArray(), salt, 150_000, 256)
        return try { SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded }
        finally { spec.clearPassword() }
    }
}
