package com.scoopplus.app.ui.player

import android.content.Context
import android.os.SystemClock
import android.util.Log
import androidx.annotation.OptIn
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.common.TrackGroup
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.TrackSelectionParameters
import androidx.media3.common.Tracks
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.SimpleCache
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.upstream.DefaultAllocator
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.data.remote.ScoopcastApi
import com.scoopplus.app.data.remote.UpdateProgressRequest
import com.scoopplus.app.data.repository.AuthRepository
import com.scoopplus.app.data.repository.CatalogRepository
import com.scoopplus.app.data.repository.UserPreferencesRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.firstOrNull
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import javax.inject.Inject

data class AudioTrackOption(
    val groupIndex: Int,
    val trackIndex: Int,
    val mediaTrackGroup: TrackGroup,
    val language: String,
    val label: String,
    val isSelected: Boolean
)

data class PlayerUiState(
    val episode: Episode? = null,
    val isPlaying: Boolean = false,
    val isBuffering: Boolean = true,
    val currentPositionMs: Long = 0L,
    val durationMs: Long = 0L,
    val bufferedPositionMs: Long = 0L,
    val bufferedPercentage: Int = 0,
    val isFullscreen: Boolean = false,
    val isLocked: Boolean = false,
    val isControlsVisible: Boolean = true,
    val playbackSpeed: Float = 1.0f,
    val isFitToScreen: Boolean = true, // true = Fit, false = Fill/Zoom
    val timeToFirstFrameMs: Long? = null,
    val isWatchlisted: Boolean = false,
    val audioTracks: List<AudioTrackOption> = emptyList(),
    val preferredLanguage: String = "hi",
    val showAudioSheet: Boolean = false,
    val showSpeedSheet: Boolean = false,
    val showEpisodesSheet: Boolean = false,
    val relatedEpisodes: List<Episode> = emptyList(),
    val errorMessage: String? = null,
    val doubleTapSeekFeedback: String? = null
)

@OptIn(UnstableApi::class)
@HiltViewModel
class PlayerViewModel @Inject constructor(
    @ApplicationContext private val context: Context,
    private val catalogRepository: CatalogRepository,
    private val userPrefsRepository: UserPreferencesRepository,
    private val authRepository: AuthRepository,
    private val scoopcastApi: ScoopcastApi,
    okHttpClient: OkHttpClient,
    mediaCache: SimpleCache
) : ViewModel() {

    private val _uiState = MutableStateFlow(PlayerUiState())
    val uiState: StateFlow<PlayerUiState> = _uiState.asStateFlow()

    private var loadStartTimeMs: Long = 0L
    private var progressTrackingJob: Job? = null
    private var controlsDismissJob: Job? = null

    // Production OTT LoadControl tuned for smooth, buffer-free playback on mobile networks
    private val loadControl = DefaultLoadControl.Builder()
        .setAllocator(DefaultAllocator(true, C.DEFAULT_BUFFER_SEGMENT_SIZE))
        .setBufferDurationsMs(
            /* minBufferMs = */ 20_000,
            /* maxBufferMs = */ 60_000,
            /* bufferForPlaybackMs = */ 1_500,
            /* bufferForPlaybackAfterRebufferMs = */ 4_000
        )
        .setBackBuffer(15_000, false)
        .setPrioritizeTimeOverSizeThresholds(true)
        .build()

    private val upstreamFactory = OkHttpDataSource.Factory(okHttpClient)
        .setUserAgent("ScoopPlus/2.1 (Android; Mobile OTT; ExoPlayer)")

    // 200MB Disk Cache Data Source for instant sub-second TTFF warm starts
    private val cacheDataSourceFactory = CacheDataSource.Factory()
        .setCache(mediaCache)
        .setUpstreamDataSourceFactory(upstreamFactory)
        .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR)

    private val mediaSourceFactory = DefaultMediaSourceFactory(cacheDataSourceFactory)

    val player: ExoPlayer = ExoPlayer.Builder(context)
        .setLoadControl(loadControl)
        .setMediaSourceFactory(mediaSourceFactory)
        .setSeekBackIncrementMs(10000)
        .setSeekForwardIncrementMs(10000)
        .build().apply {
            playWhenReady = true

            // Set default audio language to Hindi with fallback list
            trackSelectionParameters = TrackSelectionParameters.Builder(context)
                .setPreferredAudioLanguage("hi")
                .setPreferredAudioLanguages("hi", "hin", "ja", "jpn", "en", "eng")
                .build()

            addListener(object : Player.Listener {
                override fun onPlaybackStateChanged(playbackState: Int) {
                    when (playbackState) {
                        Player.STATE_BUFFERING -> {
                            _uiState.update { it.copy(isBuffering = true) }
                        }
                        Player.STATE_READY -> {
                            _uiState.update {
                                it.copy(
                                    isBuffering = false,
                                    durationMs = duration.coerceAtLeast(0L)
                                )
                            }
                        }
                        Player.STATE_ENDED -> {
                            _uiState.update { it.copy(isPlaying = false) }
                        }
                        Player.STATE_IDLE -> {}
                    }
                }

                override fun onIsPlayingChanged(isPlaying: Boolean) {
                    _uiState.update { it.copy(isPlaying = isPlaying) }
                }

                override fun onPlayerError(error: androidx.media3.common.PlaybackException) {
                    Log.e("ScoopPlayer", "Playback error: ${error.message}", error)
                    _uiState.update {
                        it.copy(
                            isBuffering = false,
                            errorMessage = "Streaming error: ${error.errorCodeName}"
                        )
                    }
                }

                override fun onRenderedFirstFrame() {
                    if (loadStartTimeMs > 0) {
                        val ttff = SystemClock.elapsedRealtime() - loadStartTimeMs
                        Log.i("ScoopPlayer", "⚡ TTFF Time-To-First-Frame: ${ttff}ms")
                        _uiState.update { it.copy(timeToFirstFrameMs = ttff, isBuffering = false) }
                    }
                }

                override fun onTracksChanged(tracks: Tracks) {
                    val audioOptions = mutableListOf<AudioTrackOption>()
                    Log.i("ScoopPlayer", "▶ onTracksChanged: evaluating ${tracks.groups.size} track groups")
                    for (groupIndex in 0 until tracks.groups.size) {
                        val group = tracks.groups[groupIndex]
                        if (group.type == C.TRACK_TYPE_AUDIO) {
                            for (trackIndex in 0 until group.length) {
                                // Allow exceeds capabilities to support downmixed audio on budget hardware (Redmi 8)
                                if (group.isTrackSupported(trackIndex, true)) {
                                    val format = group.getTrackFormat(trackIndex)
                                    val lang = format.language ?: "und"
                                    val rawLabel = format.label
                                    val channelText = if (format.channelCount > 2) " (${format.channelCount}.1)" else ""
                                    val cleanLabel = when {
                                        lang.equals("hi", ignoreCase = true) || lang.equals("hin", ignoreCase = true) -> "Hindi (Dub)$channelText"
                                        lang.equals("ja", ignoreCase = true) || lang.equals("jpn", ignoreCase = true) -> "Japanese (Original)$channelText"
                                        lang.equals("en", ignoreCase = true) || lang.equals("eng", ignoreCase = true) -> "English$channelText"
                                        lang.equals("ta", ignoreCase = true) || lang.equals("tam", ignoreCase = true) -> "Tamil$channelText"
                                        lang.equals("te", ignoreCase = true) || lang.equals("tel", ignoreCase = true) -> "Telugu$channelText"
                                        lang.equals("ml", ignoreCase = true) || lang.equals("mal", ignoreCase = true) -> "Malayalam$channelText"
                                        !rawLabel.isNullOrBlank() && !rawLabel.contains("http", ignoreCase = true) && !rawLabel.contains("www.", ignoreCase = true) && !rawLabel.contains(".tw", ignoreCase = true) -> "$rawLabel$channelText"
                                        else -> if (lang != "und") "${lang.uppercase()}$channelText" else "Audio Track ${audioOptions.size + 1}$channelText"
                                    }
                                    val isSelected = group.isTrackSelected(trackIndex)
                                    Log.i("ScoopPlayer", "  [AudioTrack #$trackIndex] lang=$lang label=$cleanLabel selected=$isSelected")
                                    audioOptions.add(
                                        AudioTrackOption(
                                            groupIndex = groupIndex,
                                            trackIndex = trackIndex,
                                            mediaTrackGroup = group.mediaTrackGroup,
                                            language = lang,
                                            label = cleanLabel,
                                            isSelected = isSelected
                                        )
                                    )
                                }
                            }
                        }
                    }
                    if (audioOptions.isNotEmpty() && audioOptions.none { it.isSelected }) {
                        val first = audioOptions[0]
                        audioOptions[0] = first.copy(isSelected = true)
                    }
                    _uiState.update { it.copy(audioTracks = audioOptions) }
                    Log.i("ScoopPlayer", "  => Total supported audio tracks: ${audioOptions.size}")
                }
            })
        }

    init {
        startProgressTracking()
    }

    private fun resolveStreamUrl(url: String): String {
        if (url.startsWith("https://cartoon-server-50046883835.development.catalystappsail.in/api/stream")) {
            return url.replace(
                "https://cartoon-server-50046883835.development.catalystappsail.in/api/stream",
                "https://project-rainfall-60091937849.development.catalystserverless.in/server/scoopcast_api/api/stream"
            )
        }
        if (url.startsWith("https://cartoon-server-50046883835.development.catalystappsail.in")) {
            return url.replace(
                "https://cartoon-server-50046883835.development.catalystappsail.in",
                "https://project-rainfall-60091937849.development.catalystserverless.in/server/scoopcast_api"
            )
        }
        if (url.contains("drive.usercontent.google.com") || url.contains("drive.google.com") || url.contains("docs.google.com")) {
            val idRegex = Regex("""(?:id=|\/d\/|file\/d\/)([a-zA-Z0-9_-]{25,})""")
            val match = idRegex.find(url)
            if (match != null) {
                val fileId = match.groupValues[1]
                return "https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=$fileId"
            }
        }
        return url
    }

    fun loadEpisode(episodeId: String) {
        viewModelScope.launch {
            val ep = catalogRepository.getEpisodeById(episodeId) ?: return@launch
            val isSaved = userPrefsRepository.isInWatchlist(episodeId)
            val related = catalogRepository.getRelatedEpisodes(ep.franchiseId, ep.id, 12)

            _uiState.update {
                it.copy(
                    episode = ep,
                    isWatchlisted = isSaved,
                    relatedEpisodes = related,
                    isBuffering = true,
                    timeToFirstFrameMs = null,
                    errorMessage = null
                )
            }

            // Start measuring TTFF
            loadStartTimeMs = SystemClock.elapsedRealtime()
            val streamUrl = resolveStreamUrl(ep.streamUrl)
            Log.i("ScoopPlayer", "▶ loadEpisode: ${ep.id} - ${ep.title} -> $streamUrl")
            val mediaItem = MediaItem.fromUri(streamUrl)
            player.setMediaItem(mediaItem)

            // Auto-resume from saved position
            val savedList = userPrefsRepository.continueWatchingList.firstOrNull()
            val savedEntry = savedList?.firstOrNull { it.episodeId == episodeId }
            if (savedEntry != null && savedEntry.positionMs > 2000) {
                player.seekTo(savedEntry.positionMs)
            }

            player.prepare()
            player.play()
            resetControlsDismissTimer()
        }
    }

    fun togglePlayPause() {
        if (player.isPlaying) {
            player.pause()
        } else {
            player.play()
        }
        resetControlsDismissTimer()
    }

    fun seekRelative(offsetMs: Long) {
        val target = (player.currentPosition + offsetMs).coerceIn(0L, player.duration.coerceAtLeast(0L))
        player.seekTo(target)
        val feedback = if (offsetMs > 0) "+${offsetMs / 1000}s" else "${offsetMs / 1000}s"
        _uiState.update { it.copy(doubleTapSeekFeedback = feedback) }

        viewModelScope.launch {
            delay(600)
            _uiState.update { it.copy(doubleTapSeekFeedback = null) }
        }
        resetControlsDismissTimer()
    }

    fun seekToPosition(positionMs: Long) {
        player.seekTo(positionMs)
        _uiState.update { it.copy(currentPositionMs = positionMs) }
        resetControlsDismissTimer()
    }

    fun toggleFullscreen() {
        _uiState.update { it.copy(isFullscreen = !it.isFullscreen) }
        resetControlsDismissTimer()
    }

    fun exitFullscreen() {
        if (_uiState.value.isFullscreen) {
            _uiState.update { it.copy(isFullscreen = false) }
        }
    }

    fun toggleControlsVisibility() {
        if (_uiState.value.isLocked) return
        _uiState.update { it.copy(isControlsVisible = !it.isControlsVisible) }
        if (_uiState.value.isControlsVisible) {
            resetControlsDismissTimer()
        }
    }

    fun toggleLock() {
        _uiState.update { it.copy(isLocked = !it.isLocked, isControlsVisible = !it.isLocked) }
    }

    fun setPlaybackSpeed(speed: Float) {
        player.playbackParameters = PlaybackParameters(speed)
        _uiState.update { it.copy(playbackSpeed = speed, showSpeedSheet = false) }
        Log.i("ScoopPlayer", "Playback speed updated to ${speed}x")
    }

    fun toggleAspectRatio() {
        _uiState.update { it.copy(isFitToScreen = !it.isFitToScreen) }
    }

    fun setShowAudioSheet(show: Boolean) {
        _uiState.update { it.copy(showAudioSheet = show) }
    }

    fun setShowSpeedSheet(show: Boolean) {
        _uiState.update { it.copy(showSpeedSheet = show) }
    }

    fun setShowEpisodesSheet(show: Boolean) {
        _uiState.update { it.copy(showEpisodesSheet = show) }
    }

    fun selectAudioTrack(option: AudioTrackOption) {
        Log.i("ScoopPlayer", "⚡ Switching audio track to: ${option.label} (lang=${option.language}, index=${option.trackIndex}) via TrackSelectionOverride")
        val override = TrackSelectionOverride(option.mediaTrackGroup, option.trackIndex)
        player.trackSelectionParameters = player.trackSelectionParameters
            .buildUpon()
            .setOverrideForType(override)
            .setPreferredAudioLanguage(option.language)
            .build()

        val updated = _uiState.value.audioTracks.map {
            it.copy(isSelected = it.groupIndex == option.groupIndex && it.trackIndex == option.trackIndex)
        }
        _uiState.update { it.copy(audioTracks = updated, preferredLanguage = option.language, showAudioSheet = false) }
    }

    fun setPreferredAudioLanguage(languageCode: String) {
        Log.i("ScoopPlayer", "⚡ Setting preferred audio language to: $languageCode")
        val fallbackList = when (languageCode.lowercase()) {
            "hi", "hin" -> arrayOf("hi", "hin", "ja", "jpn", "en")
            "ja", "jpn" -> arrayOf("ja", "jpn", "hi", "hin", "en")
            "en", "eng" -> arrayOf("en", "eng", "hi", "hin", "ja")
            "ta", "tam" -> arrayOf("ta", "tam", "hi", "hin", "en")
            "te", "tel" -> arrayOf("te", "tel", "hi", "hin", "en")
            else -> arrayOf(languageCode, "hi", "en")
        }
        player.trackSelectionParameters = player.trackSelectionParameters
            .buildUpon()
            .clearOverridesOfType(C.TRACK_TYPE_AUDIO)
            .setPreferredAudioLanguage(languageCode)
            .setPreferredAudioLanguages(*fallbackList)
            .build()
        _uiState.update { it.copy(preferredLanguage = languageCode, showAudioSheet = false) }
    }

    fun toggleWatchlist() {
        val ep = _uiState.value.episode ?: return
        viewModelScope.launch {
            val newState = userPrefsRepository.toggleWatchlist(ep.id)
            _uiState.update { it.copy(isWatchlisted = newState) }
        }
    }

    private fun startProgressTracking() {
        progressTrackingJob?.cancel()
        progressTrackingJob = viewModelScope.launch {
            var saveCounter = 0
            while (isActive) {
                if (player.playbackState == Player.STATE_READY || player.playbackState == Player.STATE_BUFFERING) {
                    val currentPos = player.currentPosition.coerceAtLeast(0L)
                    val dur = player.duration.coerceAtLeast(0L)
                    val bufferedPos = player.bufferedPosition.coerceAtLeast(0L)
                    val pct = if (dur > 0) ((bufferedPos * 100) / dur).toInt().coerceIn(0, 100) else 0

                    _uiState.update {
                        it.copy(
                            currentPositionMs = currentPos,
                            durationMs = dur,
                            bufferedPositionMs = bufferedPos,
                            bufferedPercentage = pct
                        )
                    }

                    // Save position to DataStore and sync to Catalyst backend every 5s
                    saveCounter++
                    if (saveCounter >= 10) {
                        saveCounter = 0
                        val ep = _uiState.value.episode
                        if (ep != null && dur > 0) {
                            userPrefsRepository.savePlaybackPosition(ep.id, currentPos, dur)
                            viewModelScope.launch {
                                try {
                                    val targetMediaId = if (ep.id == "doraemon_movie_7" || ep.streamUrl.contains("Birth_of_Japan")) {
                                        "doraemon-movie-7gb"
                                    } else {
                                        ep.id
                                    }
                                    scoopcastApi.updateProgress(targetMediaId, UpdateProgressRequest(currentPos, dur))
                                    Log.d("ScoopPlayer", "⚡ Synced watch progress to Catalyst: $targetMediaId -> ${currentPos}ms")
                                } catch (e: Exception) {
                                    Log.w("ScoopPlayer", "Failed to sync progress to Catalyst: ${e.message}")
                                }
                            }
                        }
                    }
                }
                delay(500)
            }
        }
    }

    private fun resetControlsDismissTimer() {
        controlsDismissJob?.cancel()
        controlsDismissJob = viewModelScope.launch {
            delay(4000)
            if (_uiState.value.isPlaying && !_uiState.value.isLocked) {
                _uiState.update { it.copy(isControlsVisible = false) }
            }
        }
    }

    override fun onCleared() {
        super.onCleared()
        // Save current progress on exit
        val ep = _uiState.value.episode
        val currentPos = player.currentPosition
        val dur = player.duration
        if (ep != null && dur > 0) {
            viewModelScope.launch {
                userPrefsRepository.savePlaybackPosition(ep.id, currentPos, dur)
                try {
                    val targetMediaId = if (ep.id == "doraemon_movie_7" || ep.streamUrl.contains("Birth_of_Japan")) {
                        "doraemon-movie-7gb"
                    } else {
                        ep.id
                    }
                    scoopcastApi.updateProgress(targetMediaId, UpdateProgressRequest(currentPos, dur))
                    Log.d("ScoopPlayer", "⚡ Saved final progress to Catalyst: $targetMediaId -> ${currentPos}ms")
                } catch (e: Exception) {
                    Log.w("ScoopPlayer", "Failed to sync final progress: ${e.message}")
                }
            }
        }
        player.release()
    }
}
