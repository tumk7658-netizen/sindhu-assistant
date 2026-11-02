package expo.modules.sindhuvoice

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import java.util.Locale

class SindhuVoiceService : Service() {
  private val mainHandler = Handler(Looper.getMainLooper())
  private var speechRecognizer: SpeechRecognizer? = null
  private var languageTag = DEFAULT_LANGUAGE_TAG
  private var emergencyPhrase: String? = null
  private var emergencyRaised = false
  private var stopping = false

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (intent?.action != ACTION_START) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
      emitState(false, "error", "microphone-permission-missing")
      stopSelf()
      return START_NOT_STICKY
    }

    languageTag = intent.getStringExtra(EXTRA_LANGUAGE_TAG)?.takeIf { it.isNotBlank() } ?: DEFAULT_LANGUAGE_TAG
    emergencyPhrase = intent.getStringExtra(EXTRA_EMERGENCY_PHRASE)?.trim()?.takeIf { it.isNotEmpty() }
    emergencyRaised = false
    stopping = false
    try {
      createNotificationChannel()
      val notification = buildNotification()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
      } else {
        startForeground(NOTIFICATION_ID, notification)
      }
    } catch (_: SecurityException) {
      emitState(false, "error", "foreground-service-start-denied")
      stopSelf()
      return START_NOT_STICKY
    } catch (_: IllegalStateException) {
      emitState(false, "error", "foreground-service-start-failed")
      stopSelf()
      return START_NOT_STICKY
    }

    isRunning = true
    emitState(true, "starting")
    startRecognition()
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    stopping = true
    cancelRecognitionRestart()
    speechRecognizer?.destroy()
    speechRecognizer = null
    isRunning = false
    emitState(false, "stopped")
    super.onDestroy()
  }

  private fun startRecognition() {
    if (stopping) return
    if (!SpeechRecognizer.isRecognitionAvailable(this)) {
      emitState(false, "error", "speech-recognition-unavailable")
      stopSelf()
      return
    }
    try {
      speechRecognizer?.destroy()
      speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
        setRecognitionListener(recognitionListener)
      }
      val request = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, languageTag)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, languageTag)
        putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
      }
      speechRecognizer?.startListening(request)
    } catch (_: SecurityException) {
      emitState(false, "error", "recognition-permission-denied")
      stopSelf()
    } catch (_: RuntimeException) {
      emitState(false, "error", "recognition-start-failed")
      stopSelf()
    }
  }

  private val recognitionListener = object : RecognitionListener {
    override fun onReadyForSpeech(params: Bundle?) {
      emitState(true, "listening")
    }

    override fun onBeginningOfSpeech() = Unit
    override fun onRmsChanged(rmsdB: Float) = Unit
    override fun onBufferReceived(buffer: ByteArray?) = Unit
    override fun onEndOfSpeech() = Unit
    override fun onEvent(eventType: Int, params: Bundle?) = Unit

    override fun onPartialResults(results: Bundle?) {
      emitTranscript(results, false)
    }

    override fun onResults(results: Bundle?) {
      emitTranscript(results, true)
      scheduleRecognitionRestart(250L)
    }

    override fun onError(error: Int) {
      if (stopping) return
      if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
        scheduleRecognitionRestart(450L)
      } else {
        emitState(false, "error", "recognition-error", error)
        stopSelf()
      }
    }
  }

  private fun emitTranscript(results: Bundle?, isFinal: Boolean) {
    val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
      ?.trim()?.takeIf { it.isNotEmpty() } ?: return
    SindhuVoiceEventBridge.emit(
      "onTranscript",
      mapOf("text" to text, "isFinal" to isFinal, "languageTag" to languageTag),
    )
    detectEmergencyPhrase(text)
  }

  private fun detectEmergencyPhrase(text: String) {
    val phrase = emergencyPhrase ?: return
    if (emergencyRaised) return
    val normalizedPhrase = normalizeForMatch(phrase)
    val normalizedText = normalizeForMatch(text)
    val phraseIsPresent = " $normalizedText ".contains(" $normalizedPhrase ")
    if (normalizedPhrase.isNotEmpty() && phraseIsPresent) {
      emergencyRaised = true
      updateForegroundNotification()
      SindhuVoiceEventBridge.emit(
        "onEmergencyPhraseDetected",
        mapOf("phrase" to phrase, "recognizedText" to text),
      )
    }
  }

  private fun normalizeForMatch(value: String): String = value.lowercase(Locale.ROOT)
    .replace(Regex("[^\\p{L}\\p{N}]+"), " ")
    .trim()

  private fun scheduleRecognitionRestart(delayMillis: Long) {
    cancelRecognitionRestart()
    mainHandler.postDelayed({
      if (!stopping && isRunning) startRecognition()
    }, delayMillis)
  }

  private fun cancelRecognitionRestart() {
    mainHandler.removeCallbacksAndMessages(null)
  }

  private fun emitState(active: Boolean, state: String, reason: String? = null, errorCode: Int? = null) {
    val payload = mutableMapOf<String, Any?>("active" to active, "state" to state)
    if (reason != null) payload["reason"] = reason
    if (errorCode != null) payload["errorCode"] = errorCode
    SindhuVoiceEventBridge.emit("onListeningStateChanged", payload)
  }

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val manager = getSystemService(NotificationManager::class.java)
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_ID, "Sindhu microphone", NotificationManager.IMPORTANCE_LOW).apply {
          description = "Visible status and stop control for an active Sindhu listening session."
        },
      )
    }
  }

  private fun buildNotification(): Notification {
    val stopIntent = Intent(this, SindhuVoiceService::class.java).apply { action = ACTION_STOP }
    val openIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
      addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
    val stopPendingIntent = PendingIntent.getService(
      this,
      STOP_REQUEST_CODE,
      stopIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    val openPendingIntent = openIntent?.let {
      PendingIntent.getActivity(
        this,
        OPEN_REQUEST_CODE,
        it,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }
    if (openPendingIntent != null) builder.setContentIntent(openPendingIntent)
    return builder
      .setSmallIcon(android.R.drawable.ic_btn_speak_now)
      .setContentTitle("Sindhu is listening")
      .setContentText(
        if (emergencyRaised) "Safety phrase heard — tap to review in Sindhu"
        else "Microphone session active — tap Stop to end",
      )
      .setOngoing(true)
      .setCategory(Notification.CATEGORY_SERVICE)
      .setVisibility(Notification.VISIBILITY_PRIVATE)
      .addAction(Notification.Action.Builder(null, "Stop", stopPendingIntent).build())
      .build()
  }

  private fun updateForegroundNotification() {
    val manager = getSystemService(NotificationManager::class.java)
    manager?.notify(NOTIFICATION_ID, buildNotification())
  }

  companion object {
    const val ACTION_START = "expo.modules.sindhuvoice.action.START"
    const val ACTION_STOP = "expo.modules.sindhuvoice.action.STOP"
    const val EXTRA_LANGUAGE_TAG = "languageTag"
    const val EXTRA_EMERGENCY_PHRASE = "emergencyPhrase"
    private const val DEFAULT_LANGUAGE_TAG = "en-IN"
    private const val CHANNEL_ID = "sindhu_microphone_session"
    private const val NOTIFICATION_ID = 5701
    private const val STOP_REQUEST_CODE = 5702
    private const val OPEN_REQUEST_CODE = 5703

    @Volatile
    var isRunning: Boolean = false
      private set
  }
}
