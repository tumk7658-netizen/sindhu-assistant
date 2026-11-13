package com.sindhuassistantv1.sindhuassistant.nativebridge

import android.app.Activity
import android.os.Build
import android.os.CancellationSignal
import android.hardware.biometrics.BiometricPrompt
import android.content.Context
import android.content.pm.PackageManager
import androidx.annotation.RequiresApi
import com.facebook.react.bridge.*
import com.facebook.react.module.annotations.ReactModule
import java.util.concurrent.Executor

@ReactModule(name = SindhuBiometricModule.NAME)
class SindhuBiometricModule(
    private val context: ReactApplicationContext
) : ReactContextBaseJavaModule(context) {

    companion object {
        const val NAME = "SindhuBiometricModule"
    }

    private var cancellationSignal: CancellationSignal? = null

    override fun getName(): String = NAME

    @ReactMethod
    fun isBiometricAvailable(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
                promise.resolve(false)
                return
            }

            val available = context.packageManager.hasSystemFeature(
                PackageManager.FEATURE_FINGERPRINT
            ) || context.packageManager.hasSystemFeature(
                PackageManager.FEATURE_FACE
            )

            promise.resolve(available)
        } catch (error: Exception) {
            promise.reject("BIOMETRIC_CHECK_ERROR", error.message, error)
        }
    }

    @RequiresApi(Build.VERSION_CODES.P)
    @ReactMethod
    fun authenticate(reason: String, promise: Promise) {
        val activity: Activity = context.currentActivity
            ?: run {
                promise.reject("NO_ACTIVITY", "No active Android activity")
                return
            }

        try {
            val executor: Executor = activity.mainExecutor

            val signal = CancellationSignal()
            cancellationSignal = signal

            val prompt = BiometricPrompt.Builder(activity)
                .setTitle("Sindhu Master Verification")
                .setSubtitle(reason.ifBlank {
                    "Verify your identity to continue"
                })
                .setDescription("Use your registered device biometric")
                .setNegativeButton(
                    "Cancel",
                    executor
                ) { _, _ ->
                    cancellationSignal?.cancel()
                    promise.resolve(false)
                }
                .build()

            prompt.authenticate(
                signal,
                executor,
                object : BiometricPrompt.AuthenticationCallback() {

                    override fun onAuthenticationSucceeded(
                        result: BiometricPrompt.AuthenticationResult
                    ) {
                        cancellationSignal = null
                        promise.resolve(true)
                    }

                    override fun onAuthenticationFailed() {
                        // A failed biometric attempt does not authorize access.
                    }

                    override fun onAuthenticationError(
                        errorCode: Int,
                        errString: CharSequence
                    ) {
                        cancellationSignal = null
                        promise.resolve(false)
                    }
                }
            )
        } catch (error: Exception) {
            cancellationSignal = null
            promise.reject("BIOMETRIC_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun cancelAuthentication(promise: Promise) {
        try {
            cancellationSignal?.cancel()
            cancellationSignal = null
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("BIOMETRIC_CANCEL_ERROR", error.message, error)
        }
    }
}
