package com.scoopplus.app.ui.search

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
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.ui.components.BrutalBadge
import com.scoopplus.app.ui.components.BrutalCard
import com.scoopplus.app.ui.components.BrutalChip
import com.scoopplus.app.ui.components.brutalBorder
import com.scoopplus.app.ui.components.brutalShadow
import com.scoopplus.app.ui.theme.BorderBlack
import com.scoopplus.app.ui.theme.CardDark
import com.scoopplus.app.ui.theme.CyberGold
import com.scoopplus.app.ui.theme.NeonLime
import com.scoopplus.app.ui.theme.PastelLilac
import com.scoopplus.app.ui.theme.ScoopTheme
import com.scoopplus.app.ui.theme.TextMuted
import com.scoopplus.app.ui.theme.TextPrimary
import com.scoopplus.app.ui.theme.TextSecondary

@Composable
fun SearchScreen(
    viewModel: SearchViewModel,
    onPlayEpisode: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val uiState by viewModel.uiState.collectAsState()

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(ScoopTheme.colors.background),
        contentPadding = PaddingValues(bottom = 96.dp)
    ) {
        // Search Input Box
        item(key = "search_header") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 16.dp, vertical = 12.dp)
            ) {
                Text(
                    text = "SEARCH CATALOG",
                    style = ScoopTheme.typography.displayMedium,
                    color = NeonLime
                )
                Spacer(modifier = Modifier.height(12.dp))

                // Brutal Search Bar
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .brutalShadow(offsetX = 3.dp, offsetY = 3.dp, cornerRadius = 6.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(CardDark)
                        .brutalBorder(width = 2.dp, cornerRadius = 6.dp, color = BorderBlack)
                        .padding(horizontal = 12.dp, vertical = 12.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            imageVector = Icons.Default.Search,
                            contentDescription = "Search",
                            tint = NeonLime
                        )
                        Spacer(modifier = Modifier.width(8.dp))

                        Box(modifier = Modifier.weight(1f)) {
                            if (uiState.query.isEmpty()) {
                                Text(
                                    text = "Search 3,500+ anime episodes & movies...",
                                    style = ScoopTheme.typography.bodyMedium,
                                    color = TextMuted
                                )
                            }
                            BasicTextField(
                                value = uiState.query,
                                onValueChange = { viewModel.onQueryChange(it) },
                                singleLine = true,
                                textStyle = ScoopTheme.typography.bodyLarge.copy(color = TextPrimary),
                                cursorBrush = SolidColor(NeonLime),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }

                        if (uiState.query.isNotEmpty()) {
                            IconButton(onClick = { viewModel.clearQuery() }) {
                                Icon(
                                    imageVector = Icons.Default.Clear,
                                    contentDescription = "Clear search",
                                    tint = TextSecondary
                                )
                            }
                        }
                    }
                }
            }
        }

        // Filter Pills
        item(key = "search_filters") {
            val filters = listOf("ALL", "POKÉMON", "DORAEMON", "SHINCHAN", "MOVIES")
            LazyRow(
                contentPadding = PaddingValues(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.padding(bottom = 12.dp)
            ) {
                items(filters) { filter ->
                    BrutalChip(
                        text = filter,
                        selected = filter == uiState.selectedFilter,
                        onClick = { viewModel.selectFilter(filter) }
                    )
                }
            }
        }

        // Recent Searches (if query is empty)
        if (uiState.query.isEmpty() && uiState.recentSearches.isNotEmpty()) {
            item(key = "recent_searches_section") {
                Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "RECENT SEARCHES",
                            style = ScoopTheme.typography.titleMedium,
                            color = CyberGold
                        )
                        Spacer(modifier = Modifier.weight(1f))
                        Text(
                            text = "CLEAR",
                            style = ScoopTheme.typography.labelSmall,
                            color = TextMuted,
                            modifier = Modifier.clickable { viewModel.clearRecentSearches() }
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(uiState.recentSearches) { tag ->
                            BrutalChip(
                                text = tag,
                                selected = false,
                                unselectedBackground = ScoopTheme.colors.card,
                                unselectedTextColor = TextPrimary,
                                onClick = { viewModel.selectRecentSearch(tag) }
                            )
                        }
                    }
                }
            }
        }

        // Results Status
        item(key = "search_status") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (uiState.isSearching) {
                    CircularProgressIndicator(
                        color = NeonLime,
                        modifier = Modifier.width(18.dp).height(18.dp),
                        strokeWidth = 2.dp
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                }
                Text(
                    text = "${uiState.results.size} RESULTS FOUND",
                    style = ScoopTheme.typography.titleMedium,
                    color = ScoopTheme.colors.textSecondary
                )
            }
        }

        // Results List
        items(
            items = uiState.results,
            key = { it.id }
        ) { episode ->
            SearchResultItem(
                episode = episode,
                onClick = { onPlayEpisode(episode.id) }
            )
        }
    }
}

@Composable
fun SearchResultItem(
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
            Box(
                modifier = Modifier
                    .width(100.dp)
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
                    val epText = if (episode.isMovie) "MOVIE" else "S${episode.seasonNumber} E${episode.episodeNumber}"
                    BrutalBadge(text = epText, backgroundColor = NeonLime)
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
        }
    }
}
