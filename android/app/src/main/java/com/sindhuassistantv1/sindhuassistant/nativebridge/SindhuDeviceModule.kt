package com.sindhuassistantv1.sindhuassistant.nativebridge

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.media.AudioManager
import android.view.KeyEvent
import android.net.Uri
import android.provider.MediaStore
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.*
import com.facebook.react.module.annotations.ReactModule

@ReactModule(name = SindhuDeviceModule.NAME)
class SindhuDeviceModule(
    private val context: ReactApplicationContext
) : ReactContextBaseJavaModule(context) {

    companion object {
        const val NAME = "SindhuDeviceModule"
    }

    override fun getName(): String = NAME

    @ReactMethod
    fun openCamera(promise: Promise) {
        try {
            val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

            if (intent.resolveActivity(context.packageManager) == null) {
                promise.reject("CAMERA_UNAVAILABLE", "Camera application unavailable")
                return
            }

            context.startActivity(intent)
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("CAMERA_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun openDialer(number: String, promise: Promise) {
        try {
            val cleaned = number.trim()

            if (cleaned.isEmpty()) {
                promise.reject("INVALID_NUMBER", "Phone number is empty")
                return
            }

            val intent = Intent(
                Intent.ACTION_DIAL,
                Uri.parse("tel:${Uri.encode(cleaned)}")
            )

            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("DIALER_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun sendMediaKey(action: String, promise: Promise) {
        try {
            val keyCode = when (action.lowercase()) {
                "play", "pause", "play_pause" ->
                    KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE

                "next" ->
                    KeyEvent.KEYCODE_MEDIA_NEXT

                "previous" ->
                    KeyEvent.KEYCODE_MEDIA_PREVIOUS

                "stop" ->
                    KeyEvent.KEYCODE_MEDIA_STOP

                else -> {
                    promise.reject("INVALID_MEDIA_ACTION", "Unsupported media action")
                    return
                }
            }

            val audioManager =
                context.getSystemService(Context.AUDIO_SERVICE) as AudioManager

            val down = KeyEvent(KeyEvent.ACTION_DOWN, keyCode)
            val up = KeyEvent(KeyEvent.ACTION_UP, keyCode)

            audioManager.dispatchMediaKeyEvent(down)
            audioManager.dispatchMediaKeyEvent(up)

            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("MEDIA_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun getLastKnownLocation(promise: Promise) {
        try {
            val fineGranted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.ACCESS_FINE_LOCATION
            ) == PackageManager.PERMISSION_GRANTED

            val coarseGranted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.ACCESS_COARSE_LOCATION
            ) == PackageManager.PERMISSION_GRANTED

            if (!fineGranted && !coarseGranted) {
                promise.reject(
                    "LOCATION_PERMISSION_REQUIRED",
                    "Location permission has not been granted"
                )
                return
            }

            val manager = context.getSystemService(
                Context.LOCATION_SERVICE
            ) as LocationManager

            val providers = manager.getProviders(true)
            var best: Location? = null

            for (provider in providers) {
                val location = try {
                    manager.getLastKnownLocation(provider)
                } catch (_: SecurityException) {
                    null
                }

                if (location != null &&
                    (best == null || location.accuracy < best.accuracy)
                ) {
                    best = location
                }
            }

            if (best == null) {
                promise.reject(
                    "LOCATION_UNAVAILABLE",
                    "No last known location is available"
                )
                return
            }

            val result = Arguments.createMap().apply {
                putDouble("latitude", best.latitude)
                putDouble("longitude", best.longitude)
                putDouble("accuracy", best.accuracy.toDouble())
                putDouble("timestamp", best.time.toDouble())

                if (best.hasSpeed()) {
                    putDouble("speedMetersPerSecond", best.speed.toDouble())
                } else {
                    putNull("speedMetersPerSecond")
                }

                putString("provider", best.provider)
            }

            promise.resolve(result)
        } catch (error: Exception) {
            promise.reject("LOCATION_ERROR", error.message, error)
        }
    }
}
