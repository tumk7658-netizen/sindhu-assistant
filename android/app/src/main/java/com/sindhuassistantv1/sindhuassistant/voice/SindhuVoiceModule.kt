package com.sindhuassistantv1.sindhuassistant.voice
import androidx.fragment.app.FragmentActivity
import androidx.core.content.ContextCompat
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import android.Manifest
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.IntentFilter
import android.content.Intent
import android.os.Build
import com.google.android.gms.location.ActivityRecognition
import com.google.android.gms.location.ActivityRecognitionClient
import com.google.android.gms.location.ActivityTransition
import com.google.android.gms.location.ActivityTransitionRequest
import com.google.android.gms.location.DetectedActivity
import android.app.Activity
import android.content.Context
import android.content.ComponentName
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.provider.Settings
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import kotlin.math.sqrt

import android.os.Bundle
import android.os.Looper

import android.speech.tts.TextToSpeech
import java.util.Locale
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.modules.core.PermissionAwareActivity
import com.facebook.react.modules.core.PermissionListener
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

class SindhuVoiceModule(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context), PermissionListener, ActivityEventListener {

    // SINDHU_TRAVEL_PERMISSION_V1
    private var travelPermissionPromise: Promise? = null

    init {
        reactContextRef = context
        context.addActivityEventListener(this)
    }
    @Volatile private var geminiLiveClient: GeminiLiveAudioClient? = null

    @ReactMethod
    fun startGeminiLive(token: String, model: String, promise: Promise) {
        if (reactApplicationContext.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            promise.reject("MICROPHONE_PERMISSION_REQUIRED", "மைக்ரோஃபோன் அனுமதி தேவை")
            return
        }
        try {
            geminiLiveClient?.close()
            val client = GeminiLiveAudioClient(reactApplicationContext) { event, detail ->
                emitGeminiLiveEvent(event, detail)
            }
            geminiLiveClient = client
            client.connect(token, model)
            promise.resolve(true)
        } catch (error: Exception) {
            geminiLiveClient?.close()
            geminiLiveClient = null
            promise.reject("GEMINI_LIVE_START_FAILED", error)
        }
    }

    @ReactMethod
    fun stopGeminiLive(promise: Promise) {
        try { geminiLiveClient?.close(); geminiLiveClient = null; promise.resolve(true) }
        catch (error: Exception) { promise.reject("GEMINI_LIVE_STOP_FAILED", error) }
    }

    // SINDHU_TRANSCRIPT_BRIDGE_V1
    @ReactMethod fun addListener(eventName: String) { }
    @ReactMethod fun removeListeners(count: Int) { }

    @ReactMethod fun startListening(promise: Promise) {
        val context = reactApplicationContext
        if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            promise.reject("MICROPHONE_PERMISSION_REQUIRED", "மைக்ரோஃபோன் அனுமதி தேவை"); return
        }
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            promise.reject("NOTIFICATION_PERMISSION_REQUIRED", "அறிவிப்பு அனுமதி தேவை"); return
        }
        try { startVoiceServiceInternal(); promise.resolve(true) }
        catch (error: Exception) { promise.reject("VOICE_SERVICE_START_FAILED", error) }
    }

    @ReactMethod fun stopListening(promise: Promise) {
        try {
            reactApplicationContext.startService(Intent(reactApplicationContext, SindhuVoiceService::class.java).setAction(SindhuVoiceService.ACTION_STOP))
            promise.resolve(true)
        } catch (error: Exception) { promise.reject("VOICE_SERVICE_STOP_FAILED", error) }
    }

    @ReactMethod fun getStatus(promise: Promise) {
        val context = reactApplicationContext
        promise.resolve(Arguments.createMap().apply {
            putBoolean("isListening", isRunning)
            putBoolean("hasNotificationAccess", SindhuNotificationListener.hasAccess(context))
            putBoolean("hasRecordAudioPermission", context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED)
            putBoolean("hasPostNotificationsPermission", Build.VERSION.SDK_INT < 33 || context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
        })
    }

    @ReactMethod fun hasNotificationAccess(promise: Promise) {
        promise.resolve(SindhuNotificationListener.hasAccess(reactApplicationContext))
    }

    @ReactMethod fun openNotificationAccessSettings(promise: Promise) {
        try {
            reactApplicationContext.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            promise.resolve(true)
        } catch (error: Exception) { promise.reject("NOTIFICATION_SETTINGS_FAILED", error) }
    }

    @ReactMethod fun setNotificationAllowlist(packageNames: ReadableArray) {
        SindhuNotificationListener.setAllowlist(reactApplicationContext, (0 until packageNames.size()).mapNotNull { packageNames.getString(it) })
    }

    @ReactMethod fun setNotificationReadAloud(enabled: Boolean, whileLocked: Boolean, languageTag: String) {
        SindhuNotificationListener.setReadAloud(reactApplicationContext, enabled, whileLocked, languageTag)
    }

    @ReactMethod fun sendNotificationReply(notificationKey: String, text: String, promise: Promise) {
        if (text.isBlank()) { promise.reject("EMPTY_NOTIFICATION_REPLY", "பதில் காலியாக இருக்கக்கூடாது"); return }
        promise.resolve(SindhuNotificationListener.sendReply(notificationKey, text))
    }

    @ReactMethod fun controlMedia(action: String, promise: Promise) {
        val context = reactApplicationContext
        if (!SindhuNotificationListener.hasAccess(context)) { promise.resolve(false); return }
        val manager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager
        if (manager == null) { promise.resolve(false); return }
        try {
            val controllers = manager.getActiveSessions(ComponentName(context, SindhuNotificationListener::class.java))
            val required = when (action.lowercase()) {
                "play" -> PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PLAY_PAUSE
                "pause" -> PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY_PAUSE
                "next" -> PlaybackState.ACTION_SKIP_TO_NEXT
                "previous" -> PlaybackState.ACTION_SKIP_TO_PREVIOUS
                "stop" -> PlaybackState.ACTION_STOP
                else -> { promise.resolve(false); return }
            }
            val controller = controllers.firstOrNull { ((it.playbackState?.actions ?: 0L) and required) != 0L }
            if (controller == null) { promise.resolve(false); return }
            when (action.lowercase()) {
                "play" -> controller.transportControls.play()
                "pause" -> controller.transportControls.pause()
                "next" -> controller.transportControls.skipToNext()
                "previous" -> controller.transportControls.skipToPrevious()
                "stop" -> controller.transportControls.stop()
            }
            promise.resolve(true)
        } catch (_: SecurityException) { promise.resolve(false) }
          catch (_: RuntimeException) { promise.resolve(false) }
    }
    companion object {
        fun emitGeminiLiveEvent(event: String, detail: String?) {
            val ctx = reactContextRef ?: return
            try {
                val payload = Arguments.createMap().apply {
                    putString("event", event)
                    if (detail != null) putString("detail", detail)
                }
                ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit("onGeminiLiveEvent", payload)
            } catch (_: Exception) { }
        }

        @Volatile private var reactContextRef: ReactApplicationContext? = null
        private const val TRAVEL_PERMISSION_REQUEST = 7412

        fun emitTravelUpdate(payload: com.facebook.react.bridge.WritableMap) {
            val ctx = reactContextRef ?: return
            try {
                ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit("onTravelUpdate", payload)
            } catch (_: Exception) { }
        }

        @Volatile var isRunning: Boolean = false
        fun emitTranscript(text: String) {
            val ctx = reactContextRef ?: return
            try {
                val payload = Arguments.createMap().apply { putString("text", text); putBoolean("isFinal", true); putString("languageTag", "ta-IN") }
                ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit("onTranscript", payload)
            } catch (_: Exception) { }
        }
        fun emitNotification(payload: com.facebook.react.bridge.WritableMap) {
            val ctx = reactContextRef ?: return
            try { ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit("onNotification", payload) }
            catch (_: Exception) { }
        }
    }

    override fun getName() = "SindhuVoice"

    private var familyTts: TextToSpeech? = null

    private fun startVoiceServiceInternal() {
        val intent = Intent(reactApplicationContext, SindhuVoiceService::class.java).setAction(SindhuVoiceService.ACTION_START)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) reactApplicationContext.startForegroundService(intent)
        else reactApplicationContext.startService(intent)
    }

    private fun canEnrollMasterSpeaker(): Boolean {
        return try {
            val profileExists =
                SindhuSpeakerStore(reactApplicationContext).load() != null
            !profileExists || SindhuMasterSecurity(reactApplicationContext).isSessionActive()
        } catch (_: Exception) {
            false
        }
    }

    @ReactMethod fun beginSpeakerEnrollment() {
        val prefs = reactApplicationContext.getSharedPreferences("sindhu_voice_security", 0)
        if (!canEnrollMasterSpeaker()) {
            prefs.edit()
                .putString("SINDHU_SPEAKER_STATUS", "master_reauth_required")
                .putString("SINDHU_SPEAKER_MODE", "")
                .apply()
            return
        }
        prefs.edit()
            .putString("SINDHU_SPEAKER_STATUS", "enrolling")
            .putString("SINDHU_SPEAKER_MODE", "enroll")
            .apply()
        startVoiceServiceInternal()
    }

    @ReactMethod fun beginSpeakerVerification() {
        reactApplicationContext.getSharedPreferences("sindhu_voice_security", 0).edit()
            .putString("SINDHU_SPEAKER_STATUS", "verifying").putString("SINDHU_SPEAKER_MODE", "verify").apply()
        startVoiceServiceInternal()
    }

    @ReactMethod fun getSpeakerStatus(promise: Promise) {
        promise.resolve(reactApplicationContext.getSharedPreferences("sindhu_voice_security", 0)
            .getString("SINDHU_SPEAKER_STATUS", "not_enrolled"))
    }

    @ReactMethod fun speakFamily(text: String, gender: String) {
        val wanted = if (gender == "female") "female" else "male"
        familyTts?.stop(); familyTts?.shutdown()
        familyTts = TextToSpeech(reactApplicationContext) { status ->
            if (status == TextToSpeech.SUCCESS) {
                val engine = familyTts ?: return@TextToSpeech
                engine.language = Locale("ta", "IN")
                val taVoices = engine.voices.orEmpty().filter { it.locale.language == "ta" }
                val chosen = taVoices.firstOrNull { it.name.contains(wanted, ignoreCase = true) }
                if (chosen != null) engine.voice = chosen
                engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, "sindhu-family-voice")
            }
        }
    }

    @ReactMethod
    fun startService() { startVoiceServiceInternal() }

    // SINDHU_MASTER_TRUSTED_SESSION_V1
    @ReactMethod
    fun createMasterSecretCodes(promise: Promise) {
        requestSpeakerForMaster(promise) {
            try {
                val codes = SindhuMasterSecurity(reactApplicationContext).generateAndStoreCodes()
                val array = Arguments.createArray()
                codes.forEach { array.pushString(it) }
                promise.resolve(array)
            } catch (error: Exception) { promise.reject("MASTER_CODE_SETUP_FAILED", error) }
        }
    }

    @ReactMethod
    fun verifyMasterTrustedSession(codes: ReadableArray, promise: Promise) {
        val supplied = (0 until codes.size()).mapNotNull { index -> codes.getString(index) }
        if (supplied.size != 3 || supplied.any { it.isBlank() }) {
            promise.reject("MASTER_CODE_INVALID", "மூன்று ரகசியக் குறியீடுகளும் தேவை")
            return
        }
        authenticateMasterBiometric(promise) {
            requestSpeakerForMaster(promise) {
                try {
                    val security = SindhuMasterSecurity(reactApplicationContext)
                    if (!security.verifyCodes(supplied)) {
                        promise.reject("MASTER_CODE_INVALID", "மூன்று ரகசியக் குறியீடுகளும் சரியாக இருக்க வேண்டும்")
                        return@requestSpeakerForMaster
                    }
                    security.startSession()
                    val result = Arguments.createMap()
                    result.putBoolean("active", true)
                    result.putDouble("durationMs", 86_400_000.0)
                    promise.resolve(result)
                } catch (error: Exception) {
                    promise.reject("MASTER_SESSION_FAILED", error)
                }
            }
        }
    }

    @ReactMethod
    fun isMasterTrustedSessionActive(promise: Promise) {
        val security = SindhuMasterSecurity(reactApplicationContext)
        val result = Arguments.createMap()
        result.putBoolean("active", security.isSessionActive())
        result.putDouble("remainingMs", security.remainingMs().toDouble())
        promise.resolve(result)
    }

    // SINDHU_MASTER_BIOMETRIC_GATE_V1
    private fun authenticateMasterBiometric(promise: Promise, onAuthenticated: () -> Unit) {
        val activity = reactApplicationContext.currentActivity as? FragmentActivity
        if (activity == null || activity.isFinishing || activity.isDestroyed) {
            promise.reject("MASTER_BIOMETRIC_UNAVAILABLE", "பாதுகாப்பான biometric திரை கிடைக்கவில்லை")
            return
        }

        val manager = BiometricManager.from(activity)
        val capability = manager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
        if (capability != BiometricManager.BIOMETRIC_SUCCESS) {
            promise.reject("MASTER_BIOMETRIC_NOT_READY", "சாதனத்தில் வலுவான biometric பதிவு அல்லது ஆதரவு கிடைக்கவில்லை")
            return
        }

        val promptInfo = BiometricPrompt.PromptInfo.Builder()
            .setTitle("சிந்து Master Security")
            .setSubtitle("Master அணுகலுக்கான biometric சரிபார்ப்பு")
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
            .build()

        val prompt = BiometricPrompt(
            activity,
            ContextCompat.getMainExecutor(activity),
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    onAuthenticated()
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    promise.reject("MASTER_BIOMETRIC_FAILED", errString.toString())
                }

                override fun onAuthenticationFailed() {
                    // Prompt remains active; another biometric attempt may be made.
                }
            }
        )
        prompt.authenticate(promptInfo)
    }

    private fun requestSpeakerForMaster(promise: Promise, onVerified: () -> Unit) {
        try {
            SindhuVoiceService.requestSpeakerAction("verify") { success, _, error ->
                if (success) onVerified()
                else promise.reject("MASTER_VOICE_MISMATCH", error ?: "Master குரல் சரிபார்ப்பு தோல்வியடைந்தது")
            }
            val intent = Intent(reactApplicationContext, SindhuVoiceService::class.java)
                .setAction(SindhuVoiceService.ACTION_START)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) reactApplicationContext.startForegroundService(intent)
            else reactApplicationContext.startService(intent)
        } catch (error: Exception) { promise.reject("MASTER_VOICE_ERROR", error) }
    }

    @ReactMethod
    fun enrollMasterSpeaker(promise: Promise) { requestSpeaker("enroll", promise) }

    @ReactMethod
    fun verifyMasterSpeaker(promise: Promise) { requestSpeaker("verify", promise) }

    private fun requestSpeaker(action: String, promise: Promise) {
        if (action == "enroll" && !canEnrollMasterSpeaker()) {
            promise.reject(
                "MASTER_REAUTH_REQUIRED",
                "Master குரலை மீண்டும் பதிவு செய்ய முதலில் Master சரிபார்ப்பு தேவை"
            )
            return
        }
        try {
            SindhuVoiceService.requestSpeakerAction(action) { success, score, error ->
                if (success) {
                    val result = com.facebook.react.bridge.Arguments.createMap()
                    result.putBoolean("success", true)
                    if (score != null) result.putDouble("similarity", score)
                    promise.resolve(result)
                } else {
                    promise.reject("SPEAKER_AUTH_FAILED", error ?: "Speaker authentication failed")
                }
            }
            val intent = Intent(reactApplicationContext, SindhuVoiceService::class.java)
                .setAction(SindhuVoiceService.ACTION_START)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) reactApplicationContext.startForegroundService(intent)
            else reactApplicationContext.startService(intent)
        } catch (error: Exception) {
            promise.reject("SPEAKER_AUTH_ERROR", error)
        }
    }


    // SINDHU_TRAVEL_GPS_V1
    private var travelLocationManager: LocationManager? = null
    private var travelLocationListener: LocationListener? = null
    private var travelTrackingSession = 0L

    private var travelSensorManager: SensorManager? = null
    private var travelAccelerometer: Sensor? = null
    private var travelAcceleration = 0.0
    private var travelSensorListener: SensorEventListener? = null
    private var travelGravity = DoubleArray(3)
    private var travelUsingLinearAcceleration = false

    private fun startTravelMotionSensor() {
        stopTravelMotionSensor()
        val session = travelTrackingSession
        val manager = reactApplicationContext.getSystemService(Context.SENSOR_SERVICE) as SensorManager
        val sensor = manager.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION)
            ?: manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
            ?: return

        travelUsingLinearAcceleration = sensor.type == Sensor.TYPE_LINEAR_ACCELERATION
        travelGravity = DoubleArray(3)

        val listener = object : SensorEventListener {
            override fun onSensorChanged(event: SensorEvent) {
                if (session != travelTrackingSession || travelSensorListener !== this) return
                if (event.values.size >= 3) {
                    val alpha = 0.8
                    val values = DoubleArray(3) { event.values[it].toDouble() }

                    if (travelUsingLinearAcceleration) {
                        travelAcceleration = sqrt(
                            values[0] * values[0] +
                            values[1] * values[1] +
                            values[2] * values[2]
                        )
                    } else {
                        for (i in 0..2) {
                            travelGravity[i] =
                                alpha * travelGravity[i] + (1.0 - alpha) * values[i]
                        }
                        val x = values[0] - travelGravity[0]
                        val y = values[1] - travelGravity[1]
                        val z = values[2] - travelGravity[2]
                        travelAcceleration = sqrt(x * x + y * y + z * z)
                    }
                }
            }
            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) { }
        }

        travelSensorManager = manager
        travelAccelerometer = sensor
        travelSensorListener = listener
        manager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_NORMAL)
    }

    private fun stopTravelMotionSensor() {
        try {
            val manager = travelSensorManager
            val listener = travelSensorListener
            if (manager != null && listener != null) manager.unregisterListener(listener)
        } catch (_: Exception) { }
        travelSensorManager = null
        travelAccelerometer = null
        travelSensorListener = null
        travelAcceleration = 0.0
        travelGravity = DoubleArray(3)
        travelUsingLinearAcceleration = false
    }



    // SINDHU_ACTIVITY_RECOGNITION_V1
    private var activityRecognitionClient: ActivityRecognitionClient? = null
    private var activityRecognitionPendingIntent: PendingIntent? = null

    private fun activityRecognitionPermissionGranted(): Boolean {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
            reactApplicationContext.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED
    }

    private var activityRecognitionSession = 0L

    private fun startActivityRecognition() {
        val context = reactApplicationContext
        val prefs = context.getSharedPreferences(
            "sindhu_travel",
            android.content.Context.MODE_PRIVATE
        )

        activityRecognitionSession += 1
        val session = activityRecognitionSession

        prefs.edit()
            .putBoolean("activity_updates_registered", false)
            .remove("detected_activity")
            .remove("activity_confidence")
            .remove("activity_timestamp")
            .apply()

        if (!activityRecognitionPermissionGranted()) return

        try {
            val intent = Intent(
                context,
                SindhuActivityRecognitionReceiver::class.java
            )
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M)
                    PendingIntent.FLAG_MUTABLE else 0

            val pendingIntent = PendingIntent.getBroadcast(
                context, 7413, intent, flags
            )
            activityRecognitionPendingIntent = pendingIntent

            val client = ActivityRecognition.getClient(context)
            activityRecognitionClient = client

            client.requestActivityUpdates(5000L, pendingIntent)
                .addOnSuccessListener {
                    if (activityRecognitionSession == session) {
                        prefs.edit()
                            .putBoolean("activity_updates_registered", true)
                            .apply()
                    }
                }
                .addOnFailureListener {
                    if (activityRecognitionSession == session) {
                        prefs.edit()
                            .putBoolean("activity_updates_registered", false)
                            .apply()

                        try {
                            pendingIntent.cancel()
                        } catch (_: Exception) { }

                        if (activityRecognitionPendingIntent === pendingIntent) {
                            activityRecognitionPendingIntent = null
                            activityRecognitionClient = null
                        }
                    }
                }
        } catch (_: Exception) {
            if (activityRecognitionSession == session) {
                prefs.edit()
                    .putBoolean("activity_updates_registered", false)
                    .apply()

                try {
                    activityRecognitionPendingIntent?.cancel()
                } catch (_: Exception) { }

                activityRecognitionPendingIntent = null
                activityRecognitionClient = null
            }
        }
    }

    private fun stopActivityRecognition() {
        activityRecognitionSession += 1

        try {
            val pendingIntent = activityRecognitionPendingIntent
            if (pendingIntent != null) {
                activityRecognitionClient?.removeActivityUpdates(pendingIntent)
                pendingIntent.cancel()
            }
        } catch (_: Exception) { }

        try {
            reactApplicationContext
                .getSharedPreferences(
                    "sindhu_travel",
                    android.content.Context.MODE_PRIVATE
                )
                .edit()
                .putBoolean("activity_updates_registered", false)
                .remove("detected_activity")
                .remove("activity_confidence")
                .remove("activity_timestamp")
                .apply()
        } catch (_: Exception) { }

        activityRecognitionPendingIntent = null
        activityRecognitionClient = null
    }

    private fun hasTravelLocationPermission(): Boolean {
        val context = reactApplicationContext
        return context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
            context.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
    }

    @ReactMethod
    fun requestTravelLocationPermission(promise: Promise) {
        if (hasTravelLocationPermission()) {
            promise.resolve(true)
            return
        }
        if (travelPermissionPromise != null) {
            promise.reject("PERMISSION_REQUEST_IN_PROGRESS", "A location permission request is already active")
            return
        }
        val activity = reactApplicationContext.currentActivity as? PermissionAwareActivity
        if (activity == null) {
            promise.reject("NO_PERMISSION_ACTIVITY", "Open the app before requesting location permission")
            return
        }
        travelPermissionPromise = promise
        try {
            val requestedPermissions = mutableListOf(
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
            )
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                requestedPermissions.add(Manifest.permission.ACTIVITY_RECOGNITION)
            }
            activity.requestPermissions(
                requestedPermissions.toTypedArray(),
                TRAVEL_PERMISSION_REQUEST,
                this
            )
        } catch (error: Exception) {
            travelPermissionPromise = null
            promise.reject("LOCATION_PERMISSION_REQUEST_FAILED", error)
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<String>,
        grantResults: IntArray
    ): Boolean {
        if (requestCode != TRAVEL_PERMISSION_REQUEST) return false
        val granted = hasTravelLocationPermission()
        travelPermissionPromise?.resolve(granted)
        travelPermissionPromise = null
        return true
    }

    override fun onActivityResult(
        activity: Activity,
        requestCode: Int,
        resultCode: Int,
        data: Intent?
    ) { }

    override fun onNewIntent(intent: Intent) { }

    @ReactMethod
    fun hasTravelLocationPermission(promise: Promise) {
        promise.resolve(hasTravelLocationPermission())
    }

    @ReactMethod
    fun startTravelTracking(promise: Promise) {
        if (!hasTravelLocationPermission()) {
            promise.reject("LOCATION_PERMISSION_REQUIRED", "GPS location permission is required")
            return
        }
        try {
            val manager = reactApplicationContext.getSystemService(Context.LOCATION_SERVICE) as LocationManager
            if (!manager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                promise.reject("GPS_DISABLED", "Please enable device location/GPS")
                return
            }
            stopTravelTrackingInternal()
            travelTrackingSession += 1
            val session = travelTrackingSession
            startTravelMotionSensor()
            startActivityRecognition()
            val listener = object : LocationListener {
                override fun onLocationChanged(location: Location) {
                    if (session != travelTrackingSession || travelLocationListener !== this) return
                    val rawSpeedKmh = if (location.hasSpeed()) {
                        location.speed.toDouble() * 3.6
                    } else {
                        0.0
                    }
                    val locationAgeMs = System.currentTimeMillis() - location.time
                    val gpsLocationFresh = locationAgeMs in 0L..20000L
                    val gpsCoordinatesValid =
                        location.latitude.isFinite() &&
                        location.longitude.isFinite() &&
                        location.latitude in -90.0..90.0 &&
                        location.longitude in -180.0..180.0

                    val gpsSpeedValid =
                        gpsLocationFresh &&
                        gpsCoordinatesValid &&
                        location.hasSpeed() &&
                        location.speed.isFinite() &&
                        location.speed >= 0f &&
                        location.speed <= (250f / 3.6f) &&
                        location.accuracy.isFinite() &&
                        location.accuracy > 0f && location.accuracy <= 40f
                    val speedKmh = if (gpsSpeedValid) {
                        rawSpeedKmh
                    } else {
                        0.0
                    }
                    val travelPrefs = reactApplicationContext.getSharedPreferences("sindhu_travel", Context.MODE_PRIVATE)
                    val detectedAt = travelPrefs.getLong("activity_timestamp", 0L)
                    val detectedMode = travelPrefs.getString("detected_activity", null)
                    val detectedConfidence = travelPrefs.getInt("activity_confidence", 0)
                    val recognitionAge = System.currentTimeMillis() - detectedAt
                    val recognitionFresh =
                        detectedMode != null &&
                        detectedMode != "UNCERTAIN" &&
                        detectedConfidence >= 60 &&
                        recognitionAge in 0L..20000L
                    val gpsMode = if (!gpsSpeedValid) "UNCERTAIN" else when {
                        speedKmh < 2.0 -> "STATIONARY_OR_SLOW"
                        speedKmh <= 7.0 -> "WALKING_LIKELY"
                        else -> "VEHICLE_LIKELY"
                    }

                    val recognitionConflictsWithGps =
                        recognitionFresh &&
                        gpsSpeedValid &&
                        when (detectedMode) {
                            "STATIONARY_OR_SLOW" -> speedKmh > 7.0
                            "WALKING_LIKELY" -> speedKmh > 12.0
                            "BICYCLE_LIKELY" -> speedKmh < 2.0 || speedKmh > 40.0
                            "VEHICLE_LIKELY" -> speedKmh < 3.0
                            else -> true
                        }

                    val useActivityRecognition =
                        recognitionFresh &&
                        (!gpsSpeedValid || !recognitionConflictsWithGps)

                    val mode = if (useActivityRecognition) {
                        detectedMode!!
                    } else {
                        gpsMode
                    }
                    val payload = Arguments.createMap().apply {
                        putDouble("latitude", location.latitude)
                        putDouble("longitude", location.longitude)
                        putDouble("speedKmh", speedKmh)
                        putBoolean("gpsSpeedValid", gpsSpeedValid)
                        putDouble("accuracyMeters", location.accuracy.toDouble())
                        putString("activity", mode)
                        putString("activitySource", if (useActivityRecognition) "ANDROID_ACTIVITY_RECOGNITION" else "GPS_SPEED_ESTIMATE")
                        putInt("activityConfidence", if (useActivityRecognition) detectedConfidence else 0)
                        putBoolean(
                            "activityRecognitionRegistered",
                            reactApplicationContext
                                .getSharedPreferences("sindhu_travel", android.content.Context.MODE_PRIVATE)
                                .getBoolean("activity_updates_registered", false)
                        )
                        putDouble("motionMagnitude", travelAcceleration)
                        putDouble("timestamp", location.time.toDouble())
                    }
                    emitTravelUpdate(payload)
                }
                @Deprecated("Deprecated by Android")
                override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) { }
                override fun onProviderEnabled(provider: String) { }
                override fun onProviderDisabled(provider: String) { }
            }
            travelLocationManager = manager
            travelLocationListener = listener
            manager.requestLocationUpdates(
                LocationManager.GPS_PROVIDER, 2000L, 2f,
                listener, Looper.getMainLooper()
            )
            promise.resolve(true)
        } catch (error: SecurityException) {
                stopTravelTrackingInternal()
            promise.reject("LOCATION_PERMISSION_DENIED", error)
        } catch (error: Exception) {
                stopTravelTrackingInternal()
            promise.reject("TRAVEL_TRACKING_FAILED", error)
        }
    }

    @ReactMethod
    fun stopTravelTracking(promise: Promise) {
        stopTravelTrackingInternal()
        promise.resolve(true)
    }

    private fun stopTravelTrackingInternal() {
        travelTrackingSession += 1
        stopActivityRecognition()
        stopTravelMotionSensor()
        try {
            val manager = travelLocationManager
            val listener = travelLocationListener
            if (manager != null && listener != null) manager.removeUpdates(listener)
        } catch (_: Exception) { }
        travelLocationManager = null
        travelLocationListener = null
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
