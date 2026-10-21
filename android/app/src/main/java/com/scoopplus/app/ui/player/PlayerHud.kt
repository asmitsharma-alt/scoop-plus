package com.scoopplus.app.ui.player

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.AspectRatio
import androidx.compose.material.icons.filled.FastForward
import androidx.compose.material.icons.filled.FastRewind
import androidx.compose.material.icons.filled.Forward10
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.FullscreenExit
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Replay10
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.scoopplus.app.ui.components.BrutalBadge
import com.scoopplus.app.ui.components.brutalBorder
import com.scoopplus.app.ui.components.brutalShadow
import com.scoopplus.app.ui.theme.BorderBlack
import com.scoopplus.app.ui.theme.CyberGold
import com.scoopplus.app.ui.theme.JetBrainsMonoFontFamily
import com.scoopplus.app.ui.theme.LaserRed
import com.scoopplus.app.ui.theme.NeonLime
import com.scoopplus.app.ui.theme.NeonMint
import com.scoopplus.app.ui.theme.PastelLilac
import com.scoopplus.app.ui.theme.ScoopTheme
import com.scoopplus.app.ui.theme.TextPrimary
import com.scoopplus.app.ui.theme.TextSecondary
import java.util.Locale

@Composable
fun PlayerHud(
    uiState: PlayerUiState,
    onTogglePlayPause: () -> Unit,
    onSeekRelative: (Long) -> Unit,
    onSeekToPosition: (Long) -> Unit,
    onToggleFullscreen: () -> Unit,
    onToggleLock: () -> Unit,
    onToggleAspectRatio: () -> Unit,
    onOpenSpeedSheet: () -> Unit,
    onOpenAudioSheet: () -> Unit,
    onBack: () -> Unit,
    onTapSurface: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier.fillMaxSize()
    ) {
        // Double-tap left/right gesture & surface tap detector placed BEHIND HUD controls
        Box(
            modifier = Modifier
                .fillMaxSize()
                .pointerInput(uiState.isLocked) {
                    detectTapGestures(
                        onTap = { onTapSurface() },
                        onDoubleTap = { offset ->
                            if (!uiState.isLocked) {
                                val halfWidth = size.width / 2f
                                if (offset.x < halfWidth) {
                                    onSeekRelative(-10000L)
                                } else {
                                    onSeekRelative(10000L)
                                }
                            }
                        }
                    )
                }
        )

        // Double-Tap Animated Feedback Pill
        AnimatedVisibility(
            visible = uiState.doubleTapSeekFeedback != null,
            enter = fadeIn() + scaleIn(),
            exit = fadeOut() + scaleOut(),
            modifier = Modifier.align(Alignment.Center)
        ) {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(NeonLime)
                    .brutalBorder(width = 2.dp, cornerRadius = 8.dp, color = BorderBlack)
                    .padding(horizontal = 20.dp, vertical = 10.dp)
            ) {
                Text(
                    text = uiState.doubleTapSeekFeedback.orEmpty(),
                    fontFamily = JetBrainsMonoFontFamily,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 18.sp,
                    color = BorderBlack
                )
            }
        }

        // Locked mode overlay: floating unlock button
        if (uiState.isLocked) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(24.dp)
                    .clip(CircleShape)
                    .background(Color.Black.copy(alpha = 0.7f))
                    .brutalBorder(width = 2.dp, cornerRadius = 24.dp, color = NeonLime)
                    .clickable { onToggleLock() }
                    .padding(12.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Lock,
                    contentDescription = "Unlock",
                    tint = NeonLime,
                    modifier = Modifier.size(24.dp)
                )
            }
            return@Box
        }

        // Error state HUD
        if (uiState.errorMessage != null) {
            Column(
                modifier = Modifier.align(Alignment.Center),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                BrutalBadge(text = uiState.errorMessage, backgroundColor = LaserRed)
                Spacer(modifier = Modifier.height(10.dp))
                BrutalBadge(
                    text = "TAP TO RETRY",
                    backgroundColor = NeonLime,
                    modifier = Modifier.clickable { onTogglePlayPause() }
                )
            }
        }

        // Buffering Indicator in Center
        if (uiState.isBuffering && !uiState.isPlaying && uiState.errorMessage == null) {
            Column(
                modifier = Modifier.align(Alignment.Center),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                CircularProgressIndicator(
                    color = NeonLime,
                    strokeWidth = 3.dp,
                    modifier = Modifier.size(48.dp)
                )
                if (uiState.bufferedPercentage > 0) {
                    Spacer(modifier = Modifier.height(8.dp))
                    BrutalBadge(
                        text = "BUFFERING ${uiState.bufferedPercentage}%",
                        backgroundColor = CyberGold
                    )
                }
            }
        }

        // Animated HUD Controls (Top Bar, Center Play, Bottom Scrubber)
        AnimatedVisibility(
            visible = uiState.isControlsVisible,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier.fillMaxSize()
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            listOf(
                                Color.Black.copy(alpha = 0.75f),
                                Color.Transparent,
                                Color.Black.copy(alpha = 0.85f)
                            )
                        )
                    )
            ) {
                // Audio track badge label for HUD buttons
                val activeTrack = uiState.audioTracks.firstOrNull { it.isSelected }
                val activeBadge = when (activeTrack?.language?.lowercase()) {
                    "hi", "hin" -> "HINDI"
                    "ja", "jpn" -> "JAPANESE"
                    "en", "eng" -> "ENGLISH"
                    "ta", "tam" -> "TAMIL"
                    "te", "tel" -> "TELUGU"
                    "ml", "mal" -> "MALAYALAM"
                    else -> if (!activeTrack?.language.isNullOrBlank() && activeTrack?.language != "und") {
                        activeTrack!!.language.take(6).uppercase()
                    } else if (uiState.preferredLanguage.isNotBlank()) {
                        when (uiState.preferredLanguage.lowercase()) {
                            "hi" -> "HINDI"
                            "ja" -> "JAPANESE"
                            "en" -> "ENGLISH"
                            "ta" -> "TAMIL"
                            "te" -> "TELUGU"
                            else -> uiState.preferredLanguage.uppercase()
                        }
                    } else {
                        "AUDIO"
                    }
                }

                // Top Bar
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .align(Alignment.TopStart)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Back",
                            tint = TextPrimary
                        )
                    }

                    Column(modifier = Modifier.weight(1f).padding(horizontal = 4.dp)) {
                        Text(
                            text = uiState.episode?.cleanTitle.orEmpty(),
                            style = ScoopTheme.typography.titleMedium,
                            color = TextPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = uiState.episode?.franchiseName.orEmpty(),
                            style = ScoopTheme.typography.labelSmall,
                            color = TextSecondary,
                            maxLines = 1
                        )
                    }

                    // TTFF Badge if measured
                    uiState.timeToFirstFrameMs?.let { ttff ->
                        BrutalBadge(
                            text = "⚡ ${ttff}ms",
                            backgroundColor = NeonMint,
                            modifier = Modifier.padding(end = 6.dp)
                        )
                    }

                    // Audio Track Pill - Always accessible for multiple language switching
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(4.dp))
                            .background(PastelLilac)
                            .brutalBorder(width = 1.5.dp, cornerRadius = 4.dp, color = BorderBlack)
                            .clickable { onOpenAudioSheet() }
                            .padding(horizontal = 8.dp, vertical = 4.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.VolumeUp,
                                contentDescription = "Audio track",
                                tint = BorderBlack,
                                modifier = Modifier.size(14.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = activeBadge,
                                fontFamily = JetBrainsMonoFontFamily,
                                fontWeight = FontWeight.Bold,
                                fontSize = 10.sp,
                                color = BorderBlack
                            )
                        }
                    }

                    if (uiState.isFullscreen) {
                        IconButton(onClick = onToggleLock) {
                            Icon(
                                imageVector = Icons.Default.LockOpen,
                                contentDescription = "Lock controls",
                                tint = TextPrimary
                            )
                        }
                    }
                }

                // Center Controls (Rewind 10s, Large 64dp Play/Pause, Forward 10s)
                Row(
                    modifier = Modifier.align(Alignment.Center),
                    horizontalArrangement = Arrangement.spacedBy(28.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // Rewind 10
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .clip(CircleShape)
                            .background(Color.Black.copy(alpha = 0.6f))
                            .brutalBorder(width = 2.dp, cornerRadius = 24.dp, color = BorderBlack)
                            .clickable { onSeekRelative(-10000L) },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Replay10,
                            contentDescription = "Rewind 10s",
                            tint = TextPrimary,
                            modifier = Modifier.size(28.dp)
                        )
                    }

                    // Play / Pause (64dp Large Brutal Button)
                    Box(
                        modifier = Modifier
                            .size(64.dp)
                            .brutalShadow(offsetX = 3.dp, offsetY = 3.dp, cornerRadius = 32.dp)
                            .clip(CircleShape)
                            .background(NeonLime)
                            .brutalBorder(width = 2.5.dp, cornerRadius = 32.dp, color = BorderBlack)
                            .clickable { onTogglePlayPause() },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (uiState.isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                            contentDescription = if (uiState.isPlaying) "Pause" else "Play",
                            tint = BorderBlack,
                            modifier = Modifier.size(36.dp)
                        )
                    }

                    // Forward 10
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .clip(CircleShape)
                            .background(Color.Black.copy(alpha = 0.6f))
                            .brutalBorder(width = 2.dp, cornerRadius = 24.dp, color = BorderBlack)
                            .clickable { onSeekRelative(10000L) },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Forward10,
                            contentDescription = "Forward 10s",
                            tint = TextPrimary,
                            modifier = Modifier.size(28.dp)
                        )
                    }
                }

                // Bottom HUD (Timeline, Scrubber, Speed, Fullscreen)
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .align(Alignment.BottomCenter)
                        .padding(horizontal = 14.dp, vertical = 6.dp)
                ) {
                    var isSeeking by remember { mutableStateOf(false) }
                    var seekProgress by remember { mutableFloatStateOf(0f) }

                    val currentSec = if (isSeeking) {
                        (seekProgress * (uiState.durationMs / 1000f)).toLong()
                    } else {
                        uiState.currentPositionMs / 1000L
                    }
                    val totalSec = uiState.durationMs / 1000L

                    // Scrubber with large touch area
                    Slider(
                        value = if (isSeeking) seekProgress else {
                            if (uiState.durationMs > 0) {
                                (uiState.currentPositionMs.toFloat() / uiState.durationMs.toFloat()).coerceIn(0f, 1f)
                            } else 0f
                        },
                        onValueChange = {
                            isSeeking = true
                            seekProgress = it
                        },
                        onValueChangeFinished = {
                            val targetMs = (seekProgress * uiState.durationMs).toLong()
                            onSeekToPosition(targetMs)
                            isSeeking = false
                        },
                        colors = SliderDefaults.colors(
                            thumbColor = NeonLime,
                            activeTrackColor = NeonLime,
                            inactiveTrackColor = Color(0x66FFFFFF)
                        ),
                        modifier = Modifier.fillMaxWidth().height(24.dp)
                    )

                    // Bottom Row: Timecodes + Action Pills
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "${formatDuration(currentSec)} / ${formatDuration(totalSec)}",
                            fontFamily = JetBrainsMonoFontFamily,
                            fontWeight = FontWeight.Bold,
                            fontSize = 11.sp,
                            color = TextPrimary
                        )

                        Spacer(modifier = Modifier.weight(1f))

                        // Playback Speed Pill
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(4.dp))
                                .background(Color.Black.copy(alpha = 0.5f))
                                .brutalBorder(width = 1.dp, cornerRadius = 4.dp, color = BorderBlack)
                                .clickable { onOpenSpeedSheet() }
                                .padding(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Text(
                                text = "${uiState.playbackSpeed}x",
                                fontFamily = JetBrainsMonoFontFamily,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                color = CyberGold
                            )
                        }

                        Spacer(modifier = Modifier.width(6.dp))

                        // Audio Track Language Pill in Bottom Bar
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(4.dp))
                                .background(Color.Black.copy(alpha = 0.5f))
                                .brutalBorder(width = 1.dp, cornerRadius = 4.dp, color = BorderBlack)
                                .clickable { onOpenAudioSheet() }
                                .padding(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.VolumeUp,
                                    contentDescription = "Audio track",
                                    tint = PastelLilac,
                                    modifier = Modifier.size(12.dp)
                                )
                                Spacer(modifier = Modifier.width(3.dp))
                                Text(
                                    text = activeBadge,
                                    fontFamily = JetBrainsMonoFontFamily,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 11.sp,
                                    color = PastelLilac
                                )
                            }
                        }

                        // Aspect Ratio button
                        IconButton(onClick = onToggleAspectRatio) {
                            Icon(
                                imageVector = Icons.Default.AspectRatio,
                                contentDescription = "Aspect ratio",
                                tint = if (uiState.isFitToScreen) TextSecondary else NeonLime,
                                modifier = Modifier.size(20.dp)
                            )
                        }

                        // Fullscreen Toggle button
                        IconButton(onClick = onToggleFullscreen) {
                            Icon(
                                imageVector = if (uiState.isFullscreen) Icons.Default.FullscreenExit else Icons.Default.Fullscreen,
                                contentDescription = "Toggle Fullscreen",
                                tint = NeonLime,
                                modifier = Modifier.size(24.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

fun formatDuration(totalSeconds: Long): String {
    val hours = totalSeconds / 3600
    val minutes = (totalSeconds % 3600) / 60
    val seconds = totalSeconds % 60
    return if (hours > 0) {
        String.format(Locale.US, "%d:%02d:%02d", hours, minutes, seconds)
    } else {
        String.format(Locale.US, "%02d:%02d", minutes, seconds)
    }
}
