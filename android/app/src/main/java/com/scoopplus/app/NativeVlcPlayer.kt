package com.scoopplus.app

import android.content.Context
import android.net.Uri
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import android.widget.FrameLayout
import org.json.JSONArray
import org.json.JSONObject
import org.videolan.libvlc.LibVLC
import org.videolan.libvlc.Media
import org.videolan.libvlc.MediaPlayer
import org.videolan.libvlc.util.VLCVideoLayout

class NativeVlcPlayer(
    private val context: Context,
    private val videoLayout: VLCVideoLayout,
    private val webView: WebView
) {
    private var libVLC: LibVLC? = null
    private var mediaPlayer: MediaPlayer? = null
    private var isInitialized = false

    fun init() {
        if (isInitialized) return
        try {
            val options = arrayListOf(
                "--no-drop-late-frames",
                "--no-skip-frames",
                "--rtsp-tcp",
                "-vvv"
            )
            libVLC = LibVLC(context, options)
            mediaPlayer = MediaPlayer(libVLC)
            mediaPlayer?.attachViews(videoLayout, null, false, true)

            setupEvents()
            isInitialized = true
            Log.d("NativeVlcPlayer", "LibVLC initialized successfully with TextureView")
        } catch (e: Exception) {
            Log.e("NativeVlcPlayer", "Failed to init LibVLC", e)
        }
    }

    private fun setupEvents() {
        mediaPlayer?.setEventListener { event ->
            when (event.type) {
                MediaPlayer.Event.Playing -> {
                    sendEvent("PLAYING", JSONObject())
                    // Delay slightly to let streams initialize before querying tracks
                    videoLayout.postDelayed({
                        queryTracks()
                    }, 500)
                }
                MediaPlayer.Event.Paused -> {
                    sendEvent("PAUSED", JSONObject())
                }
                MediaPlayer.Event.Stopped -> {
                    sendEvent("STOPPED", JSONObject())
                }
                MediaPlayer.Event.EndReached -> {
                    sendEvent("ENDED", JSONObject())
                }
                MediaPlayer.Event.Buffering -> {
                    val isBuffering = event.buffering < 100.0f && (mediaPlayer?.isPlaying != true)
                    val data = JSONObject().put("isBuffering", isBuffering)
                    sendEvent("BUFFERING", data)
                }
                MediaPlayer.Event.TimeChanged -> {
                    val duration = (mediaPlayer?.length ?: 0L) / 1000.0
                    val current = event.timeChanged / 1000.0
                    val data = JSONObject()
                        .put("currentTime", current)
                        .put("duration", duration)
                    sendEvent("TIME_UPDATE", data)
                }
                MediaPlayer.Event.EncounteredError -> {
                    val data = JSONObject().put("message", "Playback error in native LibVLC engine")
                    sendEvent("ERROR", data)
                }
            }
        }
    }

    fun play(url: String, title: String? = null, startTimeSec: Float? = null) {
        init()
        try {
            videoLayout.post {
                videoLayout.visibility = View.VISIBLE
            }

            val uri = Uri.parse(url)
            val media = Media(libVLC, uri).apply {
                setHWDecoderEnabled(true, false)
                addOption(":network-caching=2500")
                if (startTimeSec != null && startTimeSec > 0) {
                    addOption(":start-time=${startTimeSec.toInt()}")
                }
            }

            mediaPlayer?.media = media
            media.release()
            mediaPlayer?.play()
            Log.d("NativeVlcPlayer", "Playing stream: $url")
        } catch (e: Exception) {
            Log.e("NativeVlcPlayer", "Error playing media", e)
        }
    }

    fun pause() {
        mediaPlayer?.pause()
    }

    fun resume() {
        mediaPlayer?.play()
    }

    fun seek(timeSec: Float) {
        val ms = (timeSec * 1000).toLong()
        mediaPlayer?.time = ms
    }

    fun setAudioTrack(trackId: Int) {
        try {
            mediaPlayer?.setAudioTrack(trackId)
            Log.d("NativeVlcPlayer", "Set audio track to: $trackId")
            queryTracks()
        } catch (e: Exception) {
            Log.e("NativeVlcPlayer", "Failed to set audio track", e)
        }
    }

    fun queryTracks() {
        try {
            val tracks = mediaPlayer?.audioTracks
            if (tracks != null && tracks.isNotEmpty()) {
                val jsonTracks = JSONArray()
                var hindiTrackId: Int? = null
                for (t in tracks) {
                    if (t.id != -1) {
                        val obj = JSONObject()
                            .put("id", t.id)
                            .put("label", t.name ?: "Track ${t.id}")
                        jsonTracks.put(obj)
                        val nameLower = (t.name ?: "").lowercase()
                        if (nameLower.contains("hin") || nameLower.contains("hindi") || t.id == 2) {
                            hindiTrackId = t.id
                        }
                    }
                }

                if (hindiTrackId != null && mediaPlayer?.audioTrack != hindiTrackId) {
                    mediaPlayer?.setAudioTrack(hindiTrackId)
                    Log.d("NativeVlcPlayer", "Auto-selected Hindi track: $hindiTrackId")
                }

                val currentTrack = mediaPlayer?.audioTrack ?: -1
                val data = JSONObject()
                    .put("tracks", jsonTracks)
                    .put("currentTrack", currentTrack)
                sendEvent("AUDIO_TRACKS", data)
                Log.d("NativeVlcPlayer", "Reported audio tracks: $jsonTracks (current: $currentTrack)")
            }
        } catch (e: Exception) {
            Log.e("NativeVlcPlayer", "Failed to query tracks", e)
        }
    }

    fun setVolume(volumePercent: Int) {
        mediaPlayer?.volume = volumePercent.coerceIn(0, 100)
    }

    fun setRate(rate: Float) {
        mediaPlayer?.rate = rate
    }

    fun setScaleType(scaleType: String) {
        try {
            when (scaleType.uppercase()) {
                "FILL" -> {
                    mediaPlayer?.scale = 0f
                    mediaPlayer?.aspectRatio = null
                }
                "16:9" -> {
                    mediaPlayer?.aspectRatio = "16:9"
                }
                "4:3" -> {
                    mediaPlayer?.aspectRatio = "4:3"
                }
                else -> {
                    mediaPlayer?.scale = 0f
                    mediaPlayer?.aspectRatio = null
                }
            }
            Log.d("NativeVlcPlayer", "Set scale type: $scaleType")
        } catch (e: Exception) {
            Log.e("NativeVlcPlayer", "Failed to set scale type", e)
        }
    }

    fun setBounds(left: Int, top: Int, width: Int, height: Int) {
        videoLayout.post {
            val lp = videoLayout.layoutParams as? FrameLayout.LayoutParams ?: FrameLayout.LayoutParams(width, height)
            lp.leftMargin = left
            lp.topMargin = top
            lp.width = if (width > 0) width else ViewGroup.LayoutParams.MATCH_PARENT
            lp.height = if (height > 0) height else ViewGroup.LayoutParams.MATCH_PARENT
            videoLayout.layoutParams = lp
            videoLayout.visibility = View.VISIBLE
            videoLayout.requestLayout()
        }
    }

    fun stop() {
        try {
            mediaPlayer?.stop()
            videoLayout.post {
                videoLayout.visibility = View.GONE
            }
        } catch (e: Exception) {
            Log.e("NativeVlcPlayer", "Error stopping", e)
        }
    }

    fun release() {
        try {
            mediaPlayer?.detachViews()
            mediaPlayer?.release()
            mediaPlayer = null
            libVLC?.release()
            libVLC = null
            isInitialized = false
        } catch (e: Exception) {
            Log.e("NativeVlcPlayer", "Error releasing LibVLC", e)
        }
    }

    private fun sendEvent(type: String, data: JSONObject) {
        data.put("type", type)
        val script = "window.dispatchEvent(new CustomEvent('native-player-event', { detail: $data }));"
        webView.post {
            webView.evaluateJavascript(script, null)
        }
    }
}
