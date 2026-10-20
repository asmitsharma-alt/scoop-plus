package com.scoopplus.app

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.net.Uri
import android.webkit.JavascriptInterface
import android.widget.Toast
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class AndroidBridge(private val activity: Activity) {

    @JavascriptInterface
    fun isAndroidApp(): Boolean {
        return true
    }

    @JavascriptInterface
    fun getAppVersion(): String {
        return "2.0.0"
    }

    @JavascriptInterface
    fun showToast(message: String) {
        activity.runOnUiThread {
            Toast.makeText(activity, message, Toast.LENGTH_SHORT).show()
        }
    }

    @JavascriptInterface
    fun setOrientation(orientation: String) {
        activity.runOnUiThread {
            when (orientation.lowercase()) {
                "landscape" -> activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                "portrait" -> activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
                else -> activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            }
        }
    }

    @JavascriptInterface
    fun setImmersive(enabled: Boolean) {
        activity.runOnUiThread {
            val controller = WindowCompat.getInsetsController(activity.window, activity.window.decorView)
            if (enabled) {
                controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                controller.hide(WindowInsetsCompat.Type.systemBars())
            } else {
                controller.show(WindowInsetsCompat.Type.systemBars())
            }
        }
    }

    @JavascriptInterface
    fun openInExternalPlayer(streamUrl: String, title: String = "Stream") {
        if (streamUrl.isBlank()) return

        activity.runOnUiThread {
            try {
                val uri = Uri.parse(streamUrl.trim())

                // Candidate video players in priority order
                val knownPlayers = listOf(
                    "org.videolan.vlc",                  // VLC for Android (Top Priority)
                    "com.mxtech.videoplayer.ad",         // MX Player Free
                    "com.mxtech.videoplayer.pro",        // MX Player Pro
                    "is.xyz.mpv",                        // mpv-android
                    "com.brouken.player"                 // Just Player
                )

                val packageManager = activity.packageManager
                var targetPackage: String? = null

                for (pkg in knownPlayers) {
                    val intent = Intent(Intent.ACTION_VIEW).apply {
                        setDataAndTypeAndNormalize(uri, "video/*")
                        setPackage(pkg)
                    }
                    if (intent.resolveActivity(packageManager) != null) {
                        targetPackage = pkg
                        break
                    }
                }

                val launchIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndTypeAndNormalize(uri, "video/*")
                    putExtra("title", title)
                    putExtra("android.intent.extra.TITLE", title)
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK
                    if (targetPackage != null) {
                        setPackage(targetPackage)
                    }
                }

                if (targetPackage != null) {
                    activity.startActivity(launchIntent)
                } else {
                    // Fallback to system app chooser
                    val chooser = Intent.createChooser(launchIntent, "Open with Media Player")
                    activity.startActivity(chooser)
                }
            } catch (e: Exception) {
                Toast.makeText(activity, "Could not launch external player: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }
}
