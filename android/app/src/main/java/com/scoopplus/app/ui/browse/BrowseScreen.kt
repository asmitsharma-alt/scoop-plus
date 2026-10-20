package com.scoopplus.app.ui.browse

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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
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
import com.scoopplus.app.ui.components.BrutalCard
import com.scoopplus.app.ui.components.BrutalChip
import com.scoopplus.app.ui.theme.BorderBlack
import com.scoopplus.app.ui.theme.CyberGold
import com.scoopplus.app.ui.theme.NeonLime
import com.scoopplus.app.ui.theme.NeonMint
import com.scoopplus.app.ui.theme.PastelLilac
import com.scoopplus.app.ui.theme.ScoopTheme

@Composable
fun BrowseScreen(
    viewModel: BrowseViewModel,
    onPlayEpisode: (String) -> Unit,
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

    val selectedFranchise = uiState.franchises.firstOrNull { it.id == uiState.selectedFranchiseId }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(ScoopTheme.colors.background),
        contentPadding = PaddingValues(bottom = 96.dp)
    ) {
        // Header
        item(key = "browse_header") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 16.dp, vertical = 12.dp)
            ) {
                Text(
                    text = "FRANCHISES & SEASONS",
                    style = ScoopTheme.typography.displayMedium,
                    color = NeonLime
                )
                Text(
                    text = "Explore the full catalog of uncut Hindi dubbed anime & cinema.",
                    style = ScoopTheme.typography.bodyMedium,
                    color = ScoopTheme.colors.textSecondary
                )
            }
        }

        // Franchise Pills
        item(key = "franchise_pills") {
            LazyRow(
                contentPadding = PaddingValues(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.padding(bottom = 12.dp)
            ) {
                items(uiState.franchises, key = { it.id }) { franchise ->
                    BrutalChip(
                        text = franchise.name.uppercase(),
                        selected = franchise.id == uiState.selectedFranchiseId,
                        onClick = { viewModel.selectFranchise(franchise.id) }
                    )
                }
            }
        }

        // Season Selector (if TV franchise)
        if (selectedFranchise != null && selectedFranchise.seasons.size > 1) {
            item(key = "season_pills") {
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.padding(bottom = 16.dp)
                ) {
                    items(selectedFranchise.seasons, key = { it.id }) { season ->
                        BrutalChip(
                            text = season.name.uppercase(),
                            selected = season.seasonNumber == uiState.selectedSeasonNumber,
                            selectedBackground = CyberGold,
                            onClick = { viewModel.selectSeason(season.seasonNumber) }
                        )
                    }
                }
            }
        }

        // Episodes Header
        item(key = "episodes_count_header") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "${uiState.displayedEpisodes.size} EPISODES",
                    style = ScoopTheme.typography.titleMedium,
                    color = ScoopTheme.colors.textPrimary
                )
                Spacer(modifier = Modifier.width(8.dp))
                BrutalBadge(text = "UNLOCKED", backgroundColor = NeonMint)
            }
        }

        // Episode List
        items(
            items = uiState.displayedEpisodes,
            key = { it.id }
        ) { episode ->
            BrowseEpisodeListItem(
                episode = episode,
                onClick = { onPlayEpisode(episode.id) }
            )
        }
    }
}

@Composable
fun BrowseEpisodeListItem(
    episode: Episode,
    onClick: () -> Unit
) {
    BrutalCard(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 6.dp)
            .clickable(onClick = onClick),
        cornerRadius = 6.dp
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Thumbnail
            Box(
                modifier = Modifier
                    .width(110.dp)
                    .aspectRatio(1.4f)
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
                    val badgeText = if (episode.isMovie) "MOVIE" else "EP ${episode.episodeNumber}"
                    BrutalBadge(text = badgeText, backgroundColor = CyberGold)
                    BrutalBadge(text = "HINDI", backgroundColor = PastelLilac)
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
        }
    }
}
