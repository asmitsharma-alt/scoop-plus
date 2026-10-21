package com.scoopplus.app.data.repository

import android.content.Context
import com.scoopplus.app.data.model.CatalogRootJson
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.data.model.Franchise
import com.scoopplus.app.data.model.Season
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import javax.inject.Inject
import javax.inject.Singleton

interface CatalogRepository {
    suspend fun getFranchises(): List<Franchise>
    suspend fun getFranchiseById(id: String): Franchise?
    suspend fun getEpisodeById(id: String): Episode?
    suspend fun getFeaturedHero(): Episode?
    suspend fun search(query: String, franchiseFilter: String? = null): List<Episode>
    suspend fun getRelatedEpisodes(franchiseId: String, excludeEpisodeId: String, limit: Int = 10): List<Episode>
}

@Singleton
class AssetCatalogRepository @Inject constructor(
    @ApplicationContext private val context: Context
) : CatalogRepository {

    private val jsonParser = Json {
        ignoreUnknownKeys = true
        isLenient = true
    }

    private val mutex = Mutex()
    private var cachedFranchises: List<Franchise>? = null
    private var cachedEpisodes: List<Episode>? = null
    private var episodeMap: Map<String, Episode>? = null
    private var franchiseMap: Map<String, Franchise>? = null

    private suspend fun ensureLoaded() = mutex.withLock {
        if (cachedFranchises != null && cachedEpisodes != null) return@withLock

        withContext(Dispatchers.IO) {
            val jsonString = context.assets.open("catalog.json").bufferedReader().use { it.readText() }
            val root = jsonParser.decodeFromString<CatalogRootJson>(jsonString)

            val tmdbBase = "https://image.tmdb.org/t/p/w500"
            val tmdbBackdropBase = "https://image.tmdb.org/t/p/w780"

            val allEpisodes = mutableListOf<Episode>()
            val franchisesList = root.franchises.map { fJson ->
                val posterUrl = fJson.posterPath?.let { if (it.startsWith("http")) it else "$tmdbBase$it" }
                val backdropUrl = fJson.backdropPath?.let { if (it.startsWith("http")) it else "$tmdbBackdropBase$it" }

                val seasons = fJson.seasons.map { sJson ->
                    val epList = sJson.episodes.map { epJson ->
                        val clean = epJson.cleanTitle ?: epJson.title
                        val directUrl = epJson.directStreamUrl ?: epJson.streamUrl
                        val resolvedUrl = normalizeStreamUrl(directUrl)
                        Episode(
                            id = epJson.id,
                            franchiseId = fJson.id,
                            franchiseName = fJson.name,
                            seasonId = sJson.id,
                            seasonNumber = sJson.seasonNumber,
                            seasonName = sJson.name,
                            episodeNumber = epJson.episodeNumber,
                            title = epJson.title,
                            cleanTitle = clean,
                            streamUrl = resolvedUrl,
                            isMovie = epJson.isMovie || fJson.mediaType == "movie",
                            posterUrl = posterUrl,
                            backdropUrl = backdropUrl,
                            accentColor = fJson.accentColor.ifBlank { "#CCFF00" },
                            overview = fJson.overview
                        ).also { allEpisodes.add(it) }
                    }
                    Season(
                        id = sJson.id,
                        name = sJson.name,
                        seasonNumber = sJson.seasonNumber,
                        episodes = epList
                    )
                }

                Franchise(
                    id = fJson.id,
                    name = fJson.name,
                    mediaType = fJson.mediaType,
                    tmdbId = fJson.tmdbId,
                    rating = fJson.rating,
                    year = fJson.year,
                    tagline = fJson.tagline,
                    overview = fJson.overview,
                    badge = fJson.badge,
                    accentColor = fJson.accentColor.ifBlank { "#CCFF00" },
                    posterUrl = posterUrl,
                    backdropUrl = backdropUrl,
                    totalEpisodes = fJson.totalEpisodes,
                    seasons = seasons
                )
            }

            cachedFranchises = franchisesList
            cachedEpisodes = allEpisodes
            episodeMap = allEpisodes.associateBy { it.id }
            franchiseMap = franchisesList.associateBy { it.id }
        }
    }

    override suspend fun getFranchises(): List<Franchise> {
        ensureLoaded()
        return cachedFranchises.orEmpty()
    }

    override suspend fun getFranchiseById(id: String): Franchise? {
        ensureLoaded()
        return franchiseMap?.get(id)
    }

    override suspend fun getEpisodeById(id: String): Episode? {
        ensureLoaded()
        return episodeMap?.get(id)
    }

    override suspend fun getFeaturedHero(): Episode? {
        ensureLoaded()
        return episodeMap?.get("shinchan_movie_5")
            ?: episodeMap?.get("shinchan_movie_adult_empire")
            ?: episodeMap?.get("doraemon_movie_2")
            ?: cachedEpisodes?.firstOrNull()
    }

    override suspend fun search(query: String, franchiseFilter: String?): List<Episode> {
        ensureLoaded()
        val all = cachedEpisodes.orEmpty()
        val trimmed = query.trim().lowercase()

        var filtered = if (!franchiseFilter.isNullOrBlank() && franchiseFilter != "all") {
            all.filter { it.franchiseId.equals(franchiseFilter, ignoreCase = true) }
        } else {
            all
        }

        if (trimmed.isNotBlank()) {
            filtered = filtered.filter { ep ->
                ep.title.lowercase().contains(trimmed) ||
                ep.cleanTitle.lowercase().contains(trimmed) ||
                ep.franchiseName.lowercase().contains(trimmed) ||
                ep.seasonName.lowercase().contains(trimmed)
            }
        }

        return filtered.take(100)
    }

    override suspend fun getRelatedEpisodes(
        franchiseId: String,
        excludeEpisodeId: String,
        limit: Int
    ): List<Episode> {
        ensureLoaded()
        val episodes = cachedEpisodes.orEmpty()
        return episodes
            .filter { it.franchiseId == franchiseId && it.id != excludeEpisodeId }
            .take(limit)
    }

    private fun normalizeStreamUrl(url: String): String {
        if (url.startsWith("https://cartoon-server-50046883835.development.catalystappsail.in")) {
            return url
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
}
