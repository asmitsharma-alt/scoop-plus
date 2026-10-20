package com.scoopplus.app.ui.watchlist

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
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.ui.components.BrutalBadge
import com.scoopplus.app.ui.components.BrutalButton
import com.scoopplus.app.ui.components.BrutalCard
import com.scoopplus.app.ui.theme.CyberGold
import com.scoopplus.app.ui.theme.LaserRed
import com.scoopplus.app.ui.theme.NeonLime
import com.scoopplus.app.ui.theme.PastelLilac
import com.scoopplus.app.ui.theme.ScoopTheme

@Composable
fun WatchlistScreen(
    viewModel: WatchlistViewModel,
    onPlayEpisode: (String) -> Unit,
    onBrowseCatalog: () -> Unit,
    modifier: Modifier = Modifier
) {
    val uiState by viewModel.uiState.collectAsState()

    if (uiState.isLoading) {
        Box(
            modifier = modifier
                .fillMaxSize()
                .background(ScoopTheme.colors.background),
            contentAlignment = Alignment.Center
        ) {
            CircularProgressIndicator(color = NeonLime)
        }
        return
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(ScoopTheme.colors.background),
        contentPadding = PaddingValues(bottom = 96.dp)
    ) {
        // Header
        item(key = "watchlist_header") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 16.dp, vertical = 12.dp)
            ) {
                Text(
                    text = "SAVED WATCHLIST",
                    style = ScoopTheme.typography.displayMedium,
                    color = NeonLime
                )
                Text(
                    text = "${uiState.items.size} titles ready for offline & instant binge.",
                    style = ScoopTheme.typography.bodyMedium,
                    color = ScoopTheme.colors.textSecondary
                )
            }
        }

        // Empty State
        if (uiState.items.isEmpty()) {
            item(key = "empty_state") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 24.dp, vertical = 48.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Text(
                        text = "NO TITLES SAVED YET",
                        style = ScoopTheme.typography.titleLarge,
                        color = CyberGold
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Bookmark your favorite Pokémon seasons, Doraemon movies, or Shinchan episodes to watch anytime.",
                        style = ScoopTheme.typography.bodyMedium,
                        color = ScoopTheme.colors.textSecondary,
                        modifier = Modifier.padding(horizontal = 16.dp)
                    )
                    Spacer(modifier = Modifier.height(20.dp))
                    BrutalButton(
                        onClick = onBrowseCatalog,
                        backgroundColor = NeonLime
                    ) {
                        Text(text = "BROWSE CATALOG")
                    }
                }
            }
        }

        // Items
        items(
            items = uiState.items,
            key = { it.id }
        ) { episode ->
            WatchlistItemCard(
                episode = episode,
                onPlay = { onPlayEpisode(episode.id) },
                onRemove = { viewModel.removeFromWatchlist(episode.id) }
            )
        }
    }
}

@Composable
fun WatchlistItemCard(
    episode: Episode,
    onPlay: () -> Unit,
    onRemove: () -> Unit
) {
    BrutalCard(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 6.dp)
            .clickable(onClick = onPlay),
        cornerRadius = 6.dp
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .width(110.dp)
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
                        .background(ScoopTheme.colors.scrim.copy(alpha = 0.3f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.PlayArrow,
                        contentDescription = "Play",
                        tint = NeonLime
                    )
                }
            }

            Spacer(modifier = Modifier.width(12.dp))

            Column(modifier = Modifier.weight(1f)) {
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    val badge = if (episode.isMovie) "MOVIE" else "EP ${episode.episodeNumber}"
                    BrutalBadge(text = badge, backgroundColor = NeonLime)
                    BrutalBadge(text = episode.franchiseName.uppercase(), backgroundColor = CyberGold)
                }

                Spacer(modifier = Modifier.height(4.dp))

                Text(
                    text = episode.cleanTitle,
                    style = ScoopTheme.typography.titleMedium,
                    fontSize = 14.sp,
                    color = ScoopTheme.colors.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                Text(
                    text = episode.seasonName,
                    style = ScoopTheme.typography.bodyMedium,
                    fontSize = 12.sp,
                    color = ScoopTheme.colors.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            IconButton(onClick = onRemove) {
                Icon(
                    imageVector = Icons.Default.DeleteOutline,
                    contentDescription = "Remove from watchlist",
                    tint = LaserRed
                )
            }
        }
    }
}
