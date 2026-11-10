package com.sindhuassistantv1.sindhuassistant.voice

import android.content.Intent
import android.os.Build
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

class SindhuVoiceModule(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

    override fun getName() = "SindhuVoice"

    @ReactMethod
    fun startService() {
        val intent = Intent(reactApplicationContext, SindhuVoiceService::class.java)
            .setAction(SindhuVoiceService.ACTION_START)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            reactApplicationContext.startForegroundService(intent)
        } else {
            reactApplicationContext.startService(intent)
        }
    }

    @ReactMethod
    fun stopService() {
        val intent = Intent(reactApplicationContext, SindhuVoiceService::class.java)
            .setAction(SindhuVoiceService.ACTION_STOP)
        reactApplicationContext.startService(intent)
    }
}

class SindhuVoicePackage : ReactPackage {
    override fun createNativeModules(
        context: ReactApplicationContext
    ): List<NativeModule> = listOf(SindhuVoiceModule(context))

    override fun createViewManagers(
        context: ReactApplicationContext
    ): List<ViewManager<*, *>> = emptyList()
}
