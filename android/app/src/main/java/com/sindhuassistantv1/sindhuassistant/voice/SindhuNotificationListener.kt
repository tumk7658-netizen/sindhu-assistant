package com.sindhuassistantv1.sindhuassistant.voice

import android.app.Notification
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.app.RemoteInput
import android.app.KeyguardManager
import java.util.LinkedHashMap
import java.util.Locale
import android.speech.tts.TextToSpeech

class SindhuNotificationListener : NotificationListenerService() {
  private var textToSpeech: TextToSpeech? = null
  @Volatile private var speechReady = false

  override fun onListenerConnected() {
    super.onListenerConnected()
    activeListener = this
    textToSpeech = TextToSpeech(this) { status ->
      if (status == TextToSpeech.SUCCESS) {
        val languageTag = getPreferences(this).getString(READ_ALOUD_LANGUAGE_KEY, DEFAULT_LANGUAGE_TAG)
          ?: DEFAULT_LANGUAGE_TAG
        applySpeechLanguage(languageTag)
      }
    }
  }

  override fun onListenerDisconnected() {
    synchronized(replyTargets) { replyTargets.clear() }
    if (activeListener === this) activeListener = null
    speechReady = false
    textToSpeech?.stop()
    textToSpeech?.shutdown()
    textToSpeech = null
    super.onListenerDisconnected()
  }

  override fun onDestroy() {
    speechReady = false
    textToSpeech?.stop()
    textToSpeech?.shutdown()
    textToSpeech = null
    if (activeListener === this) activeListener = null
    super.onDestroy()
  }

  override fun onNotificationPosted(sbn: StatusBarNotification) {
    if (!hasAccess(this)) return
    val allowedPackages = getAllowlist(this)
    if (allowedPackages.isEmpty() || sbn.packageName !in allowedPackages) return

    val notification = sbn.notification ?: return
    val extras = notification.extras ?: Bundle.EMPTY
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.take(MAX_TEXT_LENGTH)
    val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
      ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString()?.take(MAX_TEXT_LENGTH)
    val replyTarget = findReplyTarget(notification)
    if (replyTarget != null) {
      synchronized(replyTargets) {
        replyTargets[sbn.key] = replyTarget
        while (replyTargets.size > MAX_REPLY_TARGETS) {
          val oldest = replyTargets.keys.firstOrNull() ?: break
          replyTargets.remove(oldest)
        }
      }
    } else {
      synchronized(replyTargets) { replyTargets.remove(sbn.key) }
    }

    // Message text is emitted only to the in-process JS listener; it is never persisted or logged.
    val payload = com.facebook.react.bridge.Arguments.createMap().apply {
      putString("key", sbn.key)
      putString("packageName", sbn.packageName)
      if (title == null) putNull("title") else putString("title", title)
      if (text == null) putNull("text") else putString("text", text)
      putDouble("postedAt", sbn.postTime.toDouble())
      putBoolean("hasReply", replyTarget != null)
    }
    SindhuVoiceModule.emitNotification(payload)
    readNotificationAloud(title, text, sbn.key)
  }

  override fun onNotificationRemoved(sbn: StatusBarNotification) {
    synchronized(replyTargets) { replyTargets.remove(sbn.key) }
  }

  private fun findReplyTarget(notification: Notification): ReplyTarget? {
    val actions = notification.actions ?: return null
    for (action in actions) {
      val inputs = action.remoteInputs?.filter { it.allowFreeFormInput } ?: emptyList()
      val pendingIntent = action.actionIntent
      if (inputs.isNotEmpty() && pendingIntent != null) {
        return ReplyTarget(pendingIntent, inputs)
      }
    }
    return null
  }

  data class ReplyTarget(val pendingIntent: PendingIntent, val remoteInputs: List<RemoteInput>)

  companion object {
    private const val PREFS_NAME = "sindhu_notification_settings"
    private const val ALLOWLIST_KEY = "package_allowlist"
    private const val READ_ALOUD_ENABLED_KEY = "read_aloud_enabled"
    private const val READ_ALOUD_WHILE_LOCKED_KEY = "read_aloud_while_locked"
    private const val READ_ALOUD_LANGUAGE_KEY = "read_aloud_language"
    private const val DEFAULT_LANGUAGE_TAG = "ta-IN"
    private const val MAX_TEXT_LENGTH = 4000
    private const val MAX_REPLY_TARGETS = 100

    private val replyTargets = LinkedHashMap<String, ReplyTarget>()

    @Volatile
    private var activeListener: SindhuNotificationListener? = null

    fun hasAccess(context: Context): Boolean {
      val enabled = Settings.Secure.getString(
        context.contentResolver,
        "enabled_notification_listeners",
      ) ?: return false
      val expected = ComponentName(context, SindhuNotificationListener::class.java)
      return enabled.split(':').any { ComponentName.unflattenFromString(it) == expected }
    }

    fun setAllowlist(context: Context, packageNames: List<String>) {
      val cleaned = packageNames.map { it.trim() }
        .filter { it.isNotEmpty() && it.length <= 255 }
        .toSet()
      context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putStringSet(ALLOWLIST_KEY, cleaned)
        .apply()
    }

    private fun getPreferences(context: Context) = context
      .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    private fun getAllowlist(context: Context): Set<String> = getPreferences(context)
      .getStringSet(ALLOWLIST_KEY, emptySet())
      ?.toSet() ?: emptySet()

    fun setReadAloud(context: Context, enabled: Boolean, whileLocked: Boolean, languageTag: String) {
      val tag = languageTag.trim().takeIf { it.isNotEmpty() } ?: DEFAULT_LANGUAGE_TAG
      getPreferences(context).edit()
        .putBoolean(READ_ALOUD_ENABLED_KEY, enabled)
        .putBoolean(READ_ALOUD_WHILE_LOCKED_KEY, whileLocked)
        .putString(READ_ALOUD_LANGUAGE_KEY, tag)
        .apply()
      activeListener?.applySpeechLanguage(tag)
    }

    fun isReadAloudEnabled(context: Context): Boolean = getPreferences(context)
      .getBoolean(READ_ALOUD_ENABLED_KEY, false)

    fun isReadAloudWhileLocked(context: Context): Boolean = getPreferences(context)
      .getBoolean(READ_ALOUD_WHILE_LOCKED_KEY, false)

    fun sendReply(notificationKey: String, text: String): Boolean {
      val listener = activeListener ?: return false
      val target = synchronized(replyTargets) { replyTargets[notificationKey] } ?: return false
      if (target.remoteInputs.isEmpty()) return false
      val fillInIntent = Intent()
      val results = Bundle().apply {
        target.remoteInputs.forEach { putCharSequence(it.resultKey, text) }
      }
      RemoteInput.addResultsToIntent(target.remoteInputs.toTypedArray(), fillInIntent, results)
      return try {
        target.pendingIntent.send(listener, 0, fillInIntent)
        synchronized(replyTargets) { replyTargets.remove(notificationKey) }
        true
      } catch (_: PendingIntent.CanceledException) {
        synchronized(replyTargets) { replyTargets.remove(notificationKey) }
        false
      } catch (_: RuntimeException) {
        synchronized(replyTargets) { replyTargets.remove(notificationKey) }
        false
      }
    }
  }

  private fun applySpeechLanguage(languageTag: String) {
    val engine = textToSpeech ?: return
    val locale = Locale.forLanguageTag(languageTag)
    val languageStatus = engine.setLanguage(locale)
    if (languageStatus < TextToSpeech.LANG_AVAILABLE) {
      speechReady = false
      return
    }
    // Prefer an installed offline Tamil voice, but do not disable TTS when
    // the device exposes Tamil only through its default/network voice.
    val bestVoice = engine.voices
      ?.filter { it.locale.language == locale.language && !it.isNetworkConnectionRequired }
      ?.sortedWith(compareBy({ !it.name.contains("female", ignoreCase = true) }, { it.name }))
      ?.firstOrNull()
    if (bestVoice != null) engine.voice = bestVoice
    // setLanguage() above confirms the engine can speak this locale. If no
    // dedicated Tamil voice is installed, Android's selected default voice
    // remains usable (it may require network access).
    engine.setSpeechRate(0.92f)
    engine.setPitch(1.02f)
    speechReady = true
  }

  private fun readNotificationAloud(title: String?, text: String?, key: String) {
    val preferences = getPreferences(this)
    if (!preferences.getBoolean(READ_ALOUD_ENABLED_KEY, false)) return
    val keyguard = getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
    if (keyguard?.isKeyguardLocked == true &&
      !preferences.getBoolean(READ_ALOUD_WHILE_LOCKED_KEY, false)
    ) return
    val message = listOfNotNull(title?.takeIf { it.isNotBlank() }, text?.takeIf { it.isNotBlank() })
      .joinToString(". ")
      .take(MAX_TEXT_LENGTH * 2)
    if (message.isBlank() || !speechReady) return
    textToSpeech?.speak(message, TextToSpeech.QUEUE_ADD, Bundle(), "sindhu-${key.hashCode()}")
  }
}
