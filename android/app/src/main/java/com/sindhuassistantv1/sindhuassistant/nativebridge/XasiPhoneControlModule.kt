package com.sindhuassistantv1.sindhuassistant.nativebridge

import android.content.Intent
import android.hardware.camera2.CameraManager
import android.net.Uri
import android.provider.Settings
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class XasiPhoneControlModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = "XasiPhoneControl"

  @ReactMethod fun launchApp(packageName: String, promise: Promise) {
    try {
      val intent = context.packageManager.getLaunchIntentForPackage(packageName)
        ?: throw IllegalArgumentException("App நிறுவப்படவில்லை அல்லது Android-ல் திறக்க அனுமதி இல்லை: $packageName")
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      promise.resolve(true)
    } catch (e: Exception) { promise.reject("APP_LAUNCH_FAILED", e) }
  }

  @ReactMethod fun openUrl(url: String, promise: Promise) {
    try {
      val uri = Uri.parse(url)
      if (uri.scheme != "https" && uri.scheme != "http") throw IllegalArgumentException("HTTP(S) URL மட்டும் அனுமதி")
      val intent = Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      promise.resolve(true)
    } catch (e: Exception) { promise.reject("OPEN_URL_FAILED", e) }
  }

  @ReactMethod fun setTorch(enabled: Boolean, promise: Promise) {
    try {
      val manager = context.getSystemService(CameraManager::class.java)
      val cameraId = manager.cameraIdList.firstOrNull { id ->
        manager.getCameraCharacteristics(id).get(android.hardware.camera2.CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
      } ?: throw IllegalStateException("Flash கிடைக்கவில்லை")
      manager.setTorchMode(cameraId, enabled)
      promise.resolve(true)
    } catch (e: Exception) { promise.reject("TORCH_FAILED", e) }
  }

  @ReactMethod fun openAirplaneModeSettings(promise: Promise) {
    try {
      val intent = Intent(Settings.ACTION_AIRPLANE_MODE_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      promise.resolve(true)
    } catch (e: Exception) { promise.reject("AIRPLANE_SETTINGS_FAILED", e) }
  }

  @ReactMethod fun openDialer(number: String, promise: Promise) {
    try {
      val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(number)))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      promise.resolve(true)
    } catch (e: Exception) { promise.reject("DIALER_FAILED", e) }
  }
}
