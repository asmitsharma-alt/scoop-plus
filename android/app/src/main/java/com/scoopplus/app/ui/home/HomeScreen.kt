package com.scoopplus.app.ui.home

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshContainer
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.data.model.Franchise
import com.scoopplus.app.ui.components.BrutalBadge
import com.scoopplus.app.ui.components.BrutalButton
import com.scoopplus.app.ui.components.BrutalCard
import com.scoopplus.app.ui.components.brutalBorder
import com.scoopplus.app.ui.components.brutalShadow
import com.scoopplus.app.ui.theme.BorderBlack
import com.scoopplus.app.ui.theme.CyberGold
import com.scoopplus.app.ui.theme.NeonLime
import com.scoopplus.app.ui.theme.NeonMint
import com.scoopplus.app.ui.theme.PastelLilac
import com.scoopplus.app.ui.theme.ScoopTheme

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    viewModel: HomeViewModel,
    onPlayEpisode: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val uiState by viewModel.uiState.collectAsState()

    val pullRefreshState = rememberPullToRefreshState()
    if (pullRefreshState.isRefreshing) {
        LaunchedEffect(true) {
            viewModel.refreshCatalog()
        }
    }
    LaunchedEffect(uiState.isRefreshing) {
        if (uiState.isRefreshing) {
            pullRefreshState.startRefresh()
        } else {
            pullRefreshState.endRefresh()
        }
    }

    if (uiState.isLoading && uiState.franchises.isEmpty()) {
        Box(
            modifier = modifier
                .fillMaxSize()
                .background(ScoopTheme.colors.background),
            contentAlignment = Alignment.Center
        ) {
            CircularProgressIndicator(color = CyberGold)
        }
        return
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(ScoopTheme.colors.background)
            .nestedScroll(pullRefreshState.nestedScrollConnection)
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(bottom = 96.dp)
        ) {
            // App Header
            item(key = "header") {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "SCOOP+",
                        style = ScoopTheme.typography.displayMedium,
                        color = NeonLime
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    BrutalBadge(text = "OTT", backgroundColor = CyberGold)
                }
            }

            // Hero Banner
            uiState.heroEpisode?.let { hero ->
                item(key = "hero_banner") {
                    HeroBanner(
                        hero = hero,
                        isSaved = uiState.isHeroSaved,
                        onPlay = { onPlayEpisode(hero.id) },
                        onSave = { viewModel.toggleWatchlist(hero.id) }
                    )
                }
            }

            // Continue Watching Rail
            if (uiState.continueWatching.isNotEmpty()) {
                item(key = "continue_watching_rail") {
                    Column(modifier = Modifier.padding(top = 20.dp)) {
                        Text(
                            text = "CONTINUE WATCHING",
                            style = ScoopTheme.typography.titleLarge,
                            color = NeonLime,
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)
                        )
                        LazyRow(
                            contentPadding = PaddingValues(horizontal = 16.dp),
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            items(
                                items = uiState.continueWatching,
                                key = { it.episode.id }
                            ) { item ->
                                ContinueWatchingCard(
                                    item = item,
                                    onClick = { onPlayEpisode(item.episode.id) }
                                )
                            }
                        }
                    }
                }
            }

            // Franchise Rails
            items(
                items = uiState.franchises,
                key = { it.id }
            ) { franchise ->
                FranchiseRail(
                    franchise = franchise,
                    onPlayEpisode = onPlayEpisode
                )
            }
        }

        // Neo-Brutalist Pull-To-Refresh Indicator with 3dp black border & CyberGold spinner
        PullToRefreshContainer(
            state = pullRefreshState,
            modifier = Modifier
                .align(Alignment.TopCenter)
                .statusBarsPadding()
                .padding(top = 8.dp)
                .brutalShadow(offsetX = 3.dp, offsetY = 3.dp, cornerRadius = 8.dp)
                .brutalBorder(width = 3.dp, cornerRadius = 8.dp, color = BorderBlack),
            containerColor = Color.White,
            contentColor = CyberGold
        )

        // Neo-Brutalist Sync Toast / Notification
        AnimatedVisibility(
            visible = uiState.syncMessage != null,
            enter = slideInVertically(initialOffsetY = { -it }) + fadeIn(),
            exit = slideOutVertically(targetOffsetY = { -it }) + fadeOut(),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .statusBarsPadding()
                .padding(top = 16.dp, start = 16.dp, end = 16.dp)
        ) {
            uiState.syncMessage?.let { msg ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .brutalShadow(offsetX = 4.dp, offsetY = 4.dp, cornerRadius = 8.dp)
                        .brutalBorder(width = 3.dp, cornerRadius = 8.dp, color = BorderBlack)
                        .background(CyberGold, RoundedCornerShape(8.dp))
                        .padding(horizontal = 16.dp, vertical = 12.dp)
                        .clickable { viewModel.dismissSyncMessage() },
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Default.Check,
                        contentDescription = null,
                        tint = Color.Black,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Text(
                        text = msg,
                        style = ScoopTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Black,
                        color = Color.Black
                    )
                }
            }
        }
    }
}

@Composable
fun HeroBanner(
    hero: Episode,
    isSaved: Boolean,
    onPlay: () -> Unit,
    onSave: () -> Unit
) {
    BrutalCard(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp),
        backgroundColor = ScoopTheme.colors.card,
        cornerRadius = 8.dp
    ) {
        Box(modifier = Modifier.fillMaxWidth().height(260.dp)) {
            // Backdrop Image
            val imageUrl = hero.backdropUrl ?: hero.posterUrl
            if (!imageUrl.isNullOrBlank()) {
                AsyncImage(
                    model = imageUrl,
                    contentDescription = hero.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            }

            // Dark Gradient Overlay for high-contrast Neo-Brutalist readability
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                Color.Transparent,
                                Color(0x9907090E),
                                Color(0xF507090E)
                            )
                        )
                    )
            )

            // Content on bottom
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(16.dp),
                verticalArrangement = Arrangement.Bottom
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    BrutalBadge(text = "FEATURED", backgroundColor = CyberGold)
                    BrutalBadge(text = hero.franchiseName.uppercase(), backgroundColor = NeonLime)
                    BrutalBadge(text = "HINDI DUB", backgroundColor = NeonMint)
                }

                Spacer(modifier = Modifier.height(6.dp))

                Text(
                    text = hero.cleanTitle,
                    style = ScoopTheme.typography.titleLarge,
                    color = ScoopTheme.colors.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                if (hero.overview.isNotBlank()) {
                    Text(
                        text = hero.overview,
                        style = ScoopTheme.typography.bodyMedium,
                        color = ScoopTheme.colors.textSecondary,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(top = 2.dp)
                    )
                }

                Spacer(modifier = Modifier.height(12.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    BrutalButton(
                        onClick = onPlay,
                        modifier = Modifier.weight(1.2f),
                        backgroundColor = NeonLime
                    ) {
                        Icon(imageVector = Icons.Default.PlayArrow, contentDescription = null)
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(text = "WATCH NOW")
                    }

                    BrutalButton(
                        onClick = onSave,
                        modifier = Modifier.weight(1f),
                        backgroundColor = if (isSaved) CyberGold else PastelLilac,
                        contentColor = BorderBlack
                    ) {
                        Icon(
                            imageVector = if (isSaved) Icons.Default.Check else Icons.Default.Bookmark,
                            contentDescription = null
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(text = if (isSaved) "SAVED" else "+ LIST")
                    }
                }
            }
        }
    }
}

@Composable
fun ContinueWatchingCard(
    item: ContinueWatchingCardModel,
    onClick: () -> Unit
) {
    BrutalCard(
        modifier = Modifier.width(220.dp),
        cornerRadius = 6.dp,
        onClick = onClick
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(120.dp)
            ) {
                val img = item.episode.backdropUrl ?: item.episode.posterUrl
                if (!img.isNullOrBlank()) {
                    AsyncImage(
                        model = img,
                        contentDescription = item.episode.cleanTitle,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                }
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.35f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.PlayArrow,
                        contentDescription = "Resume",
                        tint = NeonLime,
                        modifier = Modifier.width(36.dp).height(36.dp)
                    )
                }
            }

            // Progress bar
            LinearProgressIndicator(
                progress = { item.progressFraction },
                modifier = Modifier.fillMaxWidth().height(4.dp),
                color = NeonLime,
                trackColor = Color(0xFF1E2433)
            )

            Column(modifier = Modifier.padding(10.dp)) {
                Text(
                    text = item.episode.cleanTitle,
                    style = ScoopTheme.typography.titleMedium,
                    color = ScoopTheme.colors.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = item.episode.franchiseName,
                    style = ScoopTheme.typography.labelSmall,
                    color = ScoopTheme.colors.textSecondary
                )
            }
        }
    }
}

@Composable
fun FranchiseRail(
    franchise: Franchise,
    onPlayEpisode: (String) -> Unit
) {
    val allEpisodes = franchise.seasons.flatMap { it.episodes }
    if (allEpisodes.isEmpty()) return

    Column(modifier = Modifier.padding(top = 20.dp)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = franchise.name.uppercase(),
                style = ScoopTheme.typography.titleLarge,
                color = NeonLime
            )
            Spacer(modifier = Modifier.width(8.dp))
            BrutalBadge(
                text = "${franchise.totalEpisodes} EPS",
                backgroundColor = CyberGold
            )
        }

        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            items(
                items = allEpisodes.take(20),
                key = { it.id }
            ) { episode ->
                EpisodeRailCard(
                    episode = episode,
                    onClick = { onPlayEpisode(episode.id) }
                )
            }
        }
    }
}

@Composable
fun EpisodeRailCard(
    episode: Episode,
    onClick: () -> Unit
) {
    BrutalCard(
        modifier = Modifier.width(140.dp),
        cornerRadius = 6.dp,
        onClick = onClick
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(0.72f)
            ) {
                val img = episode.posterUrl ?: episode.backdropUrl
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
                        .align(Alignment.BottomStart)
                        .padding(6.dp)
                ) {
                    val epLabel = if (episode.isMovie) "MOVIE" else "S${episode.seasonNumber} E${episode.episodeNumber}"
                    BrutalBadge(text = epLabel, backgroundColor = NeonLime)
                }
            }

            Column(modifier = Modifier.padding(8.dp)) {
                Text(
                    text = episode.cleanTitle,
                    style = ScoopTheme.typography.titleMedium,
                    color = ScoopTheme.colors.textPrimary,
                    fontSize = 13.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}
