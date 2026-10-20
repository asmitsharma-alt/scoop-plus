package com.scoopplus.app

import android.app.Activity
import android.content.Intent
import android.content.pm.ActivityInfo
import android.net.Uri
import android.webkit.JavascriptInterface
import android.widget.Toast
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class AndroidBridge(
    private val activity: Activity,
    private val nativePlayer: NativeVlcPlayer? = null
) {

    @JavascriptInterface
    fun isAndroidApp(): Boolean = true

    @JavascriptInterface
    fun hasNativeVlc(): Boolean = true

    @JavascriptInterface
    fun getAppVersion(): String = "2.0.0"

    @JavascriptInterface
    fun showToast(message: String) {
        activity.runOnUiThread {
            Toast.makeText(activity, message, Toast.LENGTH_SHORT).show()
        }
    }

    // Native LibVLC Player In-App Multi-Audio Controls
    @JavascriptInterface
    fun play(url: String, title: String = "", startTimeSec: Float = 0f) {
        activity.runOnUiThread {
            nativePlayer?.play(url, title, startTimeSec)
        }
    }

    @JavascriptInterface
    fun pause() {
        activity.runOnUiThread {
            nativePlayer?.pause()
        }
    }

    @JavascriptInterface
    fun resume() {
        activity.runOnUiThread {
            nativePlayer?.resume()
        }
    }

    @JavascriptInterface
    fun seek(timeSec: Float) {
        activity.runOnUiThread {
            nativePlayer?.seek(timeSec)
        }
    }

    @JavascriptInterface
    fun setAudioTrack(trackId: Int) {
        activity.runOnUiThread {
            nativePlayer?.setAudioTrack(trackId)
        }
    }

    @JavascriptInterface
    fun queryTracks() {
        activity.runOnUiThread {
            nativePlayer?.queryTracks()
        }
    }

    @JavascriptInterface
    fun setVolume(volume: Int) {
        activity.runOnUiThread {
            nativePlayer?.setVolume(volume)
        }
    }

    @JavascriptInterface
    fun setRate(rate: Float) {
        activity.runOnUiThread {
            nativePlayer?.setRate(rate)
        }
    }

    @JavascriptInterface
    fun stop() {
        activity.runOnUiThread {
            nativePlayer?.stop()
        }
    }

    @JavascriptInterface
    fun setBounds(left: Int, top: Int, width: Int, height: Int) {
        activity.runOnUiThread {
            nativePlayer?.setBounds(left, top, width, height)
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
            WindowCompat.setDecorFitsSystemWindows(activity.window, !enabled)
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
    fun setScaleType(scaleType: String) {
        activity.runOnUiThread {
            nativePlayer?.setScaleType(scaleType)
        }
    }

    @JavascriptInterface
    fun triggerHaptic(type: String = "light") {
        activity.runOnUiThread {
            try {
                activity.window.decorView.performHapticFeedback(
                    android.view.HapticFeedbackConstants.KEYBOARD_TAP,
                    android.view.HapticFeedbackConstants.FLAG_IGNORE_GLOBAL_SETTING
                )
            } catch (_: Exception) {}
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
                    "org.videolan.vlc",                  // VLC for Android
                    "com.mxtech.videoplayer.ad",         // MX Player Free
                    "com.mxtech.videoplayer.pro",        // MX Player Pro
                    "is.xyz.mpv",                        // mpv-android
                    "com.brouken.player"                 // Just Player
                )

                val packageManager = activity.packageManager
                var targetPackage: String? = null

                for (pkg in knownPlayers) {
                    try {
                        packageManager.getPackageInfo(pkg, 0)
                        targetPackage = pkg
                        break
                    } catch (_: Exception) {
                        // Package not installed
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

                activity.startActivity(launchIntent)
            } catch (e: Exception) {
                try {
                    val chooser = Intent.createChooser(
                        Intent(Intent.ACTION_VIEW).apply {
                            setDataAndTypeAndNormalize(Uri.parse(streamUrl.trim()), "video/*")
                            putExtra("title", title)
                            flags = Intent.FLAG_ACTIVITY_NEW_TASK
                        },
                        "Play with"
                    )
                    chooser.flags = Intent.FLAG_ACTIVITY_NEW_TASK
                    activity.startActivity(chooser)
                } catch (ex: Exception) {
                    Toast.makeText(activity, "Could not open video: ${ex.message}", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }
}
