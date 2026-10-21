@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
package com.scoopplus.app.ui.player

import android.app.Activity
import android.content.Intent
import android.content.pm.ActivityInfo
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.common.util.UnstableApi
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.ui.components.BrutalBadge
import com.scoopplus.app.ui.components.BrutalButton
import com.scoopplus.app.ui.components.BrutalCard
import com.scoopplus.app.ui.components.BrutalChip
import com.scoopplus.app.ui.components.BrutalSheet
import com.scoopplus.app.ui.components.brutalBorder
import com.scoopplus.app.ui.theme.BorderBlack
import com.scoopplus.app.ui.theme.CyberGold
import com.scoopplus.app.ui.theme.JetBrainsMonoFontFamily
import com.scoopplus.app.ui.theme.LaserRed
import com.scoopplus.app.ui.theme.NeonLime
import com.scoopplus.app.ui.theme.NeonMint
import com.scoopplus.app.ui.theme.PanelDark
import com.scoopplus.app.ui.theme.PastelLilac
import com.scoopplus.app.ui.theme.ScoopTheme
import com.scoopplus.app.ui.theme.TextPrimary
import com.scoopplus.app.ui.theme.TextSecondary

@androidx.annotation.OptIn(UnstableApi::class)
@Composable
fun PlayerScreen(
    episodeId: String,
    viewModel: PlayerViewModel,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val uiState by viewModel.uiState.collectAsState()
    val context = LocalContext.current
    val activity = context as? Activity

    // Initialize or load episode
    LaunchedEffect(episodeId) {
        viewModel.loadEpisode(episodeId)
    }

    // Manage system bars and orientation during fullscreen
    DisposableEffect(uiState.isFullscreen) {
        val window = activity?.window
        if (window != null) {
            val insetsController = WindowCompat.getInsetsController(window, window.decorView)
            insetsController.systemBarsBehavior =
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE

            if (uiState.isFullscreen) {
                activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                insetsController.hide(WindowInsetsCompat.Type.systemBars())
            } else {
                activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
                insetsController.show(WindowInsetsCompat.Type.systemBars())
            }
        }

        onDispose {
            if (activity != null && !activity.isChangingConfigurations) {
                activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
                val targetWindow = activity.window
                val insetsController = WindowCompat.getInsetsController(targetWindow, targetWindow.decorView)
                insetsController.show(WindowInsetsCompat.Type.systemBars())
            }
        }
    }

    // Intercept system back: if fullscreen, exit fullscreen first and continue playback
    BackHandler {
        if (uiState.isFullscreen) {
            viewModel.exitFullscreen()
        } else {
            onNavigateBack()
        }
    }

    // Render Fullscreen Landscape vs Normal Portrait
    if (uiState.isFullscreen) {
        // Landscape Fullscreen: Video fills screen, overlays HUD
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black)
        ) {
            AndroidView(
                factory = { ctx ->
                    PlayerView(ctx).apply {
                        player = viewModel.player
                        useController = false
                        resizeMode = if (uiState.isFitToScreen) {
                            AspectRatioFrameLayout.RESIZE_MODE_FIT
                        } else {
                            AspectRatioFrameLayout.RESIZE_MODE_ZOOM
                        }
                        layoutParams = FrameLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                    }
                },
                update = { playerView ->
                    playerView.player = viewModel.player
                    playerView.resizeMode = if (uiState.isFitToScreen) {
                        AspectRatioFrameLayout.RESIZE_MODE_FIT
                    } else {
                        AspectRatioFrameLayout.RESIZE_MODE_ZOOM
                    }
                },
                modifier = Modifier.fillMaxSize()
            )

            PlayerHud(
                uiState = uiState,
                onTogglePlayPause = { viewModel.togglePlayPause() },
                onSeekRelative = { offset -> viewModel.seekRelative(offset) },
                onSeekToPosition = { pos -> viewModel.seekToPosition(pos) },
                onToggleFullscreen = { viewModel.toggleFullscreen() },
                onToggleLock = { viewModel.toggleLock() },
                onToggleAspectRatio = { viewModel.toggleAspectRatio() },
                onOpenSpeedSheet = { viewModel.setShowSpeedSheet(true) },
                onOpenAudioSheet = { viewModel.setShowAudioSheet(true) },
                onBack = { viewModel.exitFullscreen() },
                onTapSurface = { viewModel.toggleControlsVisibility() }
            )
        }
    } else {
        // Portrait Mode: 16:9 Video at Top, Details and Episodes below
        Column(
            modifier = modifier
                .fillMaxSize()
                .background(ScoopTheme.colors.background)
        ) {
            // Player Container (16:9 ratio with status bar padding)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .aspectRatio(16f / 9f)
                    .background(Color.Black)
            ) {
                AndroidView(
                    factory = { ctx ->
                        PlayerView(ctx).apply {
                            player = viewModel.player
                            useController = false
                            resizeMode = if (uiState.isFitToScreen) {
                                AspectRatioFrameLayout.RESIZE_MODE_FIT
                            } else {
                                AspectRatioFrameLayout.RESIZE_MODE_ZOOM
                            }
                            layoutParams = FrameLayout.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT
                            )
                        }
                    },
                    update = { playerView ->
                        playerView.player = viewModel.player
                        playerView.resizeMode = if (uiState.isFitToScreen) {
                            AspectRatioFrameLayout.RESIZE_MODE_FIT
                        } else {
                            AspectRatioFrameLayout.RESIZE_MODE_ZOOM
                        }
                    },
                    modifier = Modifier.fillMaxSize()
                )

                PlayerHud(
                    uiState = uiState,
                    onTogglePlayPause = { viewModel.togglePlayPause() },
                    onSeekRelative = { offset -> viewModel.seekRelative(offset) },
                    onSeekToPosition = { pos -> viewModel.seekToPosition(pos) },
                    onToggleFullscreen = { viewModel.toggleFullscreen() },
                    onToggleLock = { viewModel.toggleLock() },
                    onToggleAspectRatio = { viewModel.toggleAspectRatio() },
                    onOpenSpeedSheet = { viewModel.setShowSpeedSheet(true) },
                    onOpenAudioSheet = { viewModel.setShowAudioSheet(true) },
                    onBack = onNavigateBack,
                    onTapSurface = { viewModel.toggleControlsVisibility() }
                )
            }

            // Episode Details & Scrollable Recommendations Below Player
            uiState.episode?.let { ep ->
                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp)
                ) {
                    // Badges Row
                    item(key = "badges_row") {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            val epText = if (ep.isMovie) "MOVIE" else "S${ep.seasonNumber} E${ep.episodeNumber}"
                            val activeAudioTrack = uiState.audioTracks.firstOrNull { it.isSelected }
                            val audioLabel = when (activeAudioTrack?.language?.lowercase()) {
                                "hi", "hin" -> "HINDI DUB"
                                "ja", "jpn" -> "JAPANESE (ORIG)"
                                "en", "eng" -> "ENGLISH"
                                "ta", "tam" -> "TAMIL"
                                "te", "tel" -> "TELUGU"
                                else -> if (!activeAudioTrack?.language.isNullOrBlank() && activeAudioTrack?.language != "und") {
                                    activeAudioTrack!!.language.uppercase()
                                } else {
                                    "AUDIO DUB"
                                }
                            }

                            BrutalBadge(text = epText, backgroundColor = NeonLime)
                            BrutalBadge(text = ep.franchiseName.uppercase(), backgroundColor = CyberGold)
                            BrutalBadge(
                                text = audioLabel,
                                backgroundColor = NeonMint,
                                modifier = Modifier.clickable { viewModel.setShowAudioSheet(true) }
                            )
                            BrutalBadge(text = "1080P", backgroundColor = PastelLilac)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                    }

                    // Title
                    item(key = "title_section") {
                        Text(
                            text = ep.cleanTitle,
                            style = ScoopTheme.typography.titleLarge,
                            color = ScoopTheme.colors.textPrimary
                        )
                        Text(
                            text = ep.seasonName,
                            style = ScoopTheme.typography.bodyMedium,
                            color = ScoopTheme.colors.textSecondary,
                            modifier = Modifier.padding(top = 2.dp)
                        )
                        Spacer(modifier = Modifier.height(14.dp))
                    }

                    // Action Row (Save to Watchlist, Share, Autoplay)
                    item(key = "actions_row") {
                        var autoplayEnabled by remember { mutableStateOf(true) }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            BrutalButton(
                                onClick = { viewModel.toggleWatchlist() },
                                modifier = Modifier.weight(1f),
                                backgroundColor = if (uiState.isWatchlisted) CyberGold else ScoopTheme.colors.card,
                                contentColor = if (uiState.isWatchlisted) BorderBlack else TextPrimary
                            ) {
                                Icon(
                                    imageVector = if (uiState.isWatchlisted) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                                    contentDescription = null,
                                    tint = if (uiState.isWatchlisted) BorderBlack else NeonLime
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(text = if (uiState.isWatchlisted) "SAVED" else "SAVE")
                            }

                            BrutalButton(
                                onClick = {
                                    val sendIntent = Intent().apply {
                                        action = Intent.ACTION_SEND
                                        putExtra(Intent.EXTRA_TEXT, "Watch ${ep.cleanTitle} on SCOOP+ OTT: ${ep.streamUrl}")
                                        type = "text/plain"
                                    }
                                    context.startActivity(Intent.createChooser(sendIntent, "Share Episode"))
                                },
                                modifier = Modifier.weight(1f),
                                backgroundColor = ScoopTheme.colors.card,
                                contentColor = TextPrimary
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Share,
                                    contentDescription = null,
                                    tint = NeonMint
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(text = "SHARE")
                            }

                            BrutalButton(
                                onClick = { viewModel.setShowAudioSheet(true) },
                                modifier = Modifier.weight(1f),
                                backgroundColor = ScoopTheme.colors.card,
                                contentColor = TextPrimary
                            ) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.VolumeUp,
                                    contentDescription = "Audio Language",
                                    tint = PastelLilac
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                val activeAudio = uiState.audioTracks.firstOrNull { it.isSelected }
                                val langShort = when (activeAudio?.language?.lowercase()) {
                                    "hi", "hin" -> "HINDI"
                                    "ja", "jpn" -> "JAPANESE"
                                    "en", "eng" -> "ENGLISH"
                                    "ta", "tam" -> "TAMIL"
                                    "te", "tel" -> "TELUGU"
                                    else -> if (!activeAudio?.language.isNullOrBlank() && activeAudio?.language != "und") activeAudio!!.language.uppercase() else "AUDIO"
                                }
                                Text(text = langShort)
                            }

                            BrutalChip(
                                text = if (autoplayEnabled) "AUTOPLAY ON" else "AUTOPLAY OFF",
                                selected = autoplayEnabled,
                                selectedBackground = NeonLime,
                                onClick = { autoplayEnabled = !autoplayEnabled }
                            )
                        }

                        Spacer(modifier = Modifier.height(16.dp))
                    }

                    // Synopsis / Overview
                    if (ep.overview.isNotBlank()) {
                        item(key = "overview_section") {
                            Text(
                                text = ep.overview,
                                style = ScoopTheme.typography.bodyLarge,
                                color = ScoopTheme.colors.textSecondary,
                                lineHeight = 20.sp
                            )
                            Spacer(modifier = Modifier.height(18.dp))
                        }
                    }

                    // Related Episodes Rail
                    if (uiState.relatedEpisodes.isNotEmpty()) {
                        item(key = "more_episodes_header") {
                            Text(
                                text = "MORE FROM THIS SERIES",
                                style = ScoopTheme.typography.titleMedium,
                                color = NeonLime,
                                modifier = Modifier.padding(bottom = 8.dp)
                            )
                        }

                        items(
                            items = uiState.relatedEpisodes,
                            key = { it.id }
                        ) { relatedEp ->
                            RelatedEpisodeRow(
                                episode = relatedEp,
                                onClick = { viewModel.loadEpisode(relatedEp.id) }
                            )
                        }
                    }
                }
            }
        }
    }

    // Audio Selection Bottom Sheet (Supports embedded container tracks + preferred language selection)
    if (uiState.showAudioSheet) {
        BrutalSheet(
            onDismissRequest = { viewModel.setShowAudioSheet(false) },
            title = "Audio Tracks & Languages"
        ) {
            if (uiState.audioTracks.isNotEmpty()) {
                Text(
                    text = "AVAILABLE STREAM TRACKS",
                    style = ScoopTheme.typography.labelSmall,
                    color = TextSecondary,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp)
                )
                uiState.audioTracks.forEach { track ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(6.dp))
                            .clickable { viewModel.selectAudioTrack(track) }
                            .padding(vertical = 12.dp, horizontal = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = track.label,
                            style = ScoopTheme.typography.bodyLarge,
                            color = if (track.isSelected) NeonLime else TextPrimary,
                            modifier = Modifier.weight(1f)
                        )
                        if (track.isSelected) {
                            BrutalBadge(text = "ACTIVE", backgroundColor = NeonLime)
                        }
                    }
                }
                Spacer(modifier = Modifier.height(14.dp))
            }

            Text(
                text = "PREFERRED AUDIO LANGUAGE",
                style = ScoopTheme.typography.labelSmall,
                color = TextSecondary,
                modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp)
            )
            val languages = listOf(
                "hi" to "Hindi (Dub / Default)",
                "ja" to "Japanese (Original)",
                "en" to "English",
                "ta" to "Tamil",
                "te" to "Telugu"
            )
            languages.forEach { (code, name) ->
                val isSelected = uiState.preferredLanguage.equals(code, ignoreCase = true)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(6.dp))
                        .clickable { viewModel.setPreferredAudioLanguage(code) }
                        .padding(vertical = 10.dp, horizontal = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = name,
                        style = ScoopTheme.typography.bodyMedium,
                        color = if (isSelected) CyberGold else TextPrimary,
                        modifier = Modifier.weight(1f)
                    )
                    if (isSelected) {
                        Icon(
                            imageVector = Icons.Default.Check,
                            contentDescription = "Selected",
                            tint = CyberGold
                        )
                    }
                }
            }
        }
    }

    // Playback Speed Bottom Sheet
    if (uiState.showSpeedSheet) {
        BrutalSheet(
            onDismissRequest = { viewModel.setShowSpeedSheet(false) },
            title = "Playback Speed"
        ) {
            val speeds = listOf(0.75f, 1.0f, 1.25f, 1.5f, 2.0f)
            speeds.forEach { speed ->
                val isSelected = uiState.playbackSpeed == speed
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(6.dp))
                        .clickable { viewModel.setPlaybackSpeed(speed) }
                        .padding(vertical = 12.dp, horizontal = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${speed}x Normal Speed",
                        fontFamily = JetBrainsMonoFontFamily,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                        fontSize = 15.sp,
                        color = if (isSelected) CyberGold else TextPrimary,
                        modifier = Modifier.weight(1f)
                    )
                    if (isSelected) {
                        Icon(
                            imageVector = Icons.Default.Check,
                            contentDescription = "Selected",
                            tint = CyberGold
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun RelatedEpisodeRow(
    episode: Episode,
    onClick: () -> Unit
) {
    BrutalCard(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 5.dp),
        cornerRadius = 6.dp,
        onClick = onClick
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .width(90.dp)
                    .aspectRatio(1.35f)
            ) {
                val img = episode.backdropUrl ?: episode.posterUrl
                if (!img.isNullOrBlank()) {
                    AsyncImage(
                        model = img,
                        contentDescription = episode.cleanTitle,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                }
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.3f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.PlayArrow,
                        contentDescription = "Play",
                        tint = NeonLime
                    )
                }
            }

            Spacer(modifier = Modifier.width(10.dp))

            Column(modifier = Modifier.weight(1f)) {
                val badge = if (episode.isMovie) "MOVIE" else "EP ${episode.episodeNumber}"
                BrutalBadge(text = badge, backgroundColor = NeonLime)
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = episode.cleanTitle,
                    style = ScoopTheme.typography.titleMedium,
                    fontSize = 13.sp,
                    color = TextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}
