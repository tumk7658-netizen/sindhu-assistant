package expo.modules.sindhuvoice

import android.Manifest
import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.ComponentName
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SindhuVoiceModule : Module() {
  @Volatile
  private var activityVisible = false

  override fun definition() = ModuleDefinition {
    Name("SindhuVoice")
    Events(
      "onListeningStateChanged",
      "onTranscript",
      "onEmergencyPhraseDetected",
      "onNotification",
    )

    OnCreate {
      SindhuVoiceEventBridge.install { eventName, payload ->
        sendEvent(eventName, payload)
      }
      activityVisible = isProcessForeground() && appContext.activityProvider?.currentActivity != null
    }

    OnDestroy {
      SindhuVoiceEventBridge.clear()
    }

    OnActivityEntersForeground {
      activityVisible = true
    }

    OnActivityEntersBackground {
      activityVisible = false
    }

    AsyncFunction("startListening") { languageTag: String?, emergencyPhrase: String? ->
      val context = requireContext()
      if (!activityVisible || appContext.activityProvider?.currentActivity == null || !isProcessForeground()) {
        throw IllegalStateException("Open Sindhu and start listening while the app is visible.")
      }
      if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
        throw SecurityException("Microphone permission is required before listening can start.")
      }
      if (Build.VERSION.SDK_INT >= 33 &&
        context.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED
      ) {
        throw SecurityException("Notification permission is required for the visible listening notification.")
      }
      val phrase = emergencyPhrase?.trim()?.takeIf { it.isNotEmpty() }
      if (phrase != null && phrase.length > 100) {
        throw IllegalArgumentException("Emergency phrase must be 100 characters or fewer.")
      }
      val tag = languageTag?.trim()?.takeIf { it.isNotEmpty() } ?: "en-IN"
      val intent = Intent(context, SindhuVoiceService::class.java).apply {
        action = SindhuVoiceService.ACTION_START
        putExtra(SindhuVoiceService.EXTRA_LANGUAGE_TAG, tag)
        putExtra(SindhuVoiceService.EXTRA_EMERGENCY_PHRASE, phrase)
      }
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          context.startForegroundService(intent)
        } else {
          context.startService(intent)
        }
      } catch (error: SecurityException) {
        throw IllegalStateException("Android refused to start the microphone foreground service.", error)
      } catch (error: IllegalStateException) {
        throw IllegalStateException("The microphone service could not start. Return to Sindhu and try again.", error)
      }
      true
    }

    AsyncFunction("stopListening") {
      val context = requireContext()
      context.stopService(Intent(context, SindhuVoiceService::class.java))
      Unit
    }

    Function("getStatus") {
      val context = requireContext()
      mapOf(
        "isListening" to SindhuVoiceService.isRunning,
        "hasNotificationAccess" to SindhuNotificationListener.hasAccess(context),
        "hasRecordAudioPermission" to (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED),
        "hasPostNotificationsPermission" to (Build.VERSION.SDK_INT < 33 || context.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED),
      )
    }

    Function("hasNotificationAccess") {
      SindhuNotificationListener.hasAccess(requireContext())
    }

    Function("controlMedia") { action: String ->
      controlActiveMedia(action)
    }

    AsyncFunction("openNotificationAccessSettings") {
      val context = requireContext()
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
      val activity = appContext.activityProvider?.currentActivity
      if (activity != null) {
        activity.startActivity(intent)
      } else {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
      }
      Unit
    }

    Function("setNotificationAllowlist") { packageNames: List<String> ->
      SindhuNotificationListener.setAllowlist(requireContext(), packageNames)
      Unit
    }

    Function("setNotificationReadAloud") { enabled: Boolean, whileLocked: Boolean, languageTag: String ->
      SindhuNotificationListener.setReadAloud(requireContext(), enabled, whileLocked, languageTag)
      Unit
    }

    AsyncFunction("sendNotificationReply") { notificationKey: String, text: String ->
      if (text.isBlank()) {
        throw IllegalArgumentException("Reply text cannot be empty.")
      }
      SindhuNotificationListener.sendReply(notificationKey, text)
    }
  }

  private fun requireContext(): Context = appContext.reactContext
    ?: throw IllegalStateException("SindhuVoice is not attached to an Android context.")

  private fun controlActiveMedia(action: String): Boolean {
    val context = requireContext()
    if (!SindhuNotificationListener.hasAccess(context)) return false
    val manager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager ?: return false
    val controllers = try {
      manager.getActiveSessions(ComponentName(context, SindhuNotificationListener::class.java))
    } catch (_: SecurityException) {
      return false
    } catch (_: RuntimeException) {
      return false
    }

    for (controller in controllers) {
      val actions = controller.playbackState?.actions ?: continue
      val requiredAction = when (action.lowercase()) {
        "play" -> PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PLAY_PAUSE
        "pause" -> PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY_PAUSE
        "next" -> PlaybackState.ACTION_SKIP_TO_NEXT
        "previous" -> PlaybackState.ACTION_SKIP_TO_PREVIOUS
        "stop" -> PlaybackState.ACTION_STOP
        else -> return false
      }
      if ((actions and requiredAction) == 0L) continue
      try {
        when (action.lowercase()) {
          "play" -> controller.transportControls.play()
          "pause" -> controller.transportControls.pause()
          "next" -> controller.transportControls.skipToNext()
          "previous" -> controller.transportControls.skipToPrevious()
          "stop" -> controller.transportControls.stop()
        }
        return true
      } catch (_: RuntimeException) {
        // The target session may disappear between enumeration and dispatch.
      }
    }
    return false
  }

  private fun isProcessForeground(): Boolean {
    val context = appContext.reactContext ?: return false
    val manager = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return false
    val processInfo = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(processInfo)
    return processInfo.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }
}

internal object SindhuVoiceEventBridge {
  @Volatile
  private var sink: ((String, Map<String, Any?>) -> Unit)? = null

  fun install(eventSink: (String, Map<String, Any?>) -> Unit) {
    sink = eventSink
  }

  fun clear() {
    sink = null
  }

  fun emit(eventName: String, payload: Map<String, Any?>) {
    sink?.invoke(eventName, payload)
  }
}
