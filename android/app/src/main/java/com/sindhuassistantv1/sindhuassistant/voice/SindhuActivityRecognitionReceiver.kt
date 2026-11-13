package com.sindhuassistantv1.sindhuassistant.voice

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.google.android.gms.location.ActivityRecognitionResult
import com.google.android.gms.location.DetectedActivity

class SindhuActivityRecognitionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val result = ActivityRecognitionResult.extractResult(intent) ?: return
        val activity = result.mostProbableActivity ?: return

        // Reject delayed or stale Android activity detections.
        val detectionAgeMs =
            android.os.SystemClock.elapsedRealtime() - result.elapsedRealtimeMillis
        if (detectionAgeMs !in 0L..20000L || activity.confidence < 60) return

        val name = when (activity.type) {
            DetectedActivity.STILL -> "STATIONARY_OR_SLOW"
            DetectedActivity.WALKING, DetectedActivity.RUNNING -> "WALKING_LIKELY"
            DetectedActivity.ON_BICYCLE -> "BICYCLE_LIKELY"
            DetectedActivity.IN_VEHICLE -> "VEHICLE_LIKELY"
            else -> "UNCERTAIN"
        }
        context.getSharedPreferences("sindhu_travel", Context.MODE_PRIVATE)
            .edit()
            .putString("detected_activity", name)
            .putInt("activity_confidence", activity.confidence)
            .putLong("activity_timestamp", System.currentTimeMillis() - detectionAgeMs)
            .apply()
    }
}
