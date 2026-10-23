package com.scoopplus.app.data.repository

import android.content.Context
import android.util.Log
import com.scoopplus.app.data.local.CatalogPreferences
import com.scoopplus.app.data.local.db.CatalogDao
import com.scoopplus.app.data.local.db.EpisodeEntity
import com.scoopplus.app.data.local.db.SeasonEntity
import com.scoopplus.app.data.local.db.ShowEntity
import com.scoopplus.app.data.local.db.toDomain
import com.scoopplus.app.data.model.CatalogRootJson
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.data.model.Franchise
import com.scoopplus.app.data.remote.CatalogApi
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import java.net.URLEncoder
import javax.inject.Inject
import javax.inject.Singleton

interface CatalogRepository {
    fun observeFranchises(): Flow<List<Franchise>>
    suspend fun getFranchises(): List<Franchise>
    suspend fun getFranchiseById(id: String): Franchise?
    suspend fun getEpisodeById(id: String): Episode?
    suspend fun getFeaturedHero(): Episode?
    suspend fun search(query: String, franchiseFilter: String? = null): List<Episode>
    suspend fun getRelatedEpisodes(franchiseId: String, excludeEpisodeId: String, limit: Int = 10): List<Episode>
    suspend fun syncCatalog(force: Boolean = false): Result<Boolean>
}

@Singleton
class RoomCatalogRepository @Inject constructor(
    @ApplicationContext private val context: Context,
    private val catalogDao: CatalogDao,
    private val catalogApi: CatalogApi,
    private val catalogPreferences: CatalogPreferences
) : CatalogRepository {

    private val tag = "RoomCatalogRepo"

    private val jsonParser = Json {
        ignoreUnknownKeys = true
        isLenient = true
    }

    private val seedMutex = Mutex()
    private var isSeeded = false

    private suspend fun ensureSeeded() {
        if (isSeeded) return
        seedMutex.withLock {
            if (isSeeded) return@withLock
            val count = catalogDao.getShowsCount()
            if (count > 0) {
                isSeeded = true
                return@withLock
            }

            withContext(Dispatchers.IO) {
                try {
                    Log.d(tag, "Room database empty. Seeding catalog from assets...")
                    val jsonString = context.assets.open("catalog.json").bufferedReader().use { it.readText() }
                    val root = jsonParser.decodeFromString<CatalogRootJson>(jsonString)

                    val tmdbBase = "https://image.tmdb.org/t/p/w500"
                    val tmdbBackdropBase = "https://image.tmdb.org/t/p/w780"

                    val shows = mutableListOf<ShowEntity>()
                    val seasons = mutableListOf<SeasonEntity>()
                    val episodes = mutableListOf<EpisodeEntity>()

                    root.franchises.forEachIndexed { fIndex, fJson ->
                        val posterUrl = fJson.posterPath?.let { if (it.startsWith("http")) it else "$tmdbBase$it" }
                        val backdropUrl = fJson.backdropPath?.let { if (it.startsWith("http")) it else "$tmdbBackdropBase$it" }

                        shows.add(
                            ShowEntity(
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
                                displayOrder = fIndex
                            )
                        )

                        fJson.seasons.forEachIndexed { sIndex, sJson ->
                            seasons.add(
                                SeasonEntity(
                                    id = sJson.id,
                                    showId = fJson.id,
                                    name = sJson.name,
                                    seasonNumber = sJson.seasonNumber,
                                    displayOrder = sIndex
                                )
                            )

                            sJson.episodes.forEach { epJson ->
                                val clean = epJson.cleanTitle ?: epJson.title
                                val directUrl = epJson.directStreamUrl ?: epJson.streamUrl
                                val resolvedUrl = normalizeStreamUrl(directUrl)

                                episodes.add(
                                    EpisodeEntity(
                                        id = epJson.id,
                                        showId = fJson.id,
                                        showName = fJson.name,
                                        seasonId = sJson.id,
                                        seasonNumber = sJson.seasonNumber,
                                        seasonName = sJson.name,
                                        episodeNumber = epJson.episodeNumber,
                                        title = epJson.title,
                                        cleanTitle = clean,
                                        streamUrl = resolvedUrl,
                                        catalystKey = epJson.fileId,
                                        isMovie = epJson.isMovie || fJson.mediaType == "movie",
                                        posterUrl = posterUrl,
                                        backdropUrl = backdropUrl,
                                        accentColor = fJson.accentColor.ifBlank { "#CCFF00" },
                                        overview = fJson.overview
                                    )
                                )
                            }
                        }
                    }

                    catalogDao.upsertCatalog(shows, seasons, episodes)
                    val initialVersion = root.version ?: "1792600799836"
                    catalogPreferences.updateCatalogMeta(
                        version = initialVersion,
                        lastSync = System.currentTimeMillis(),
                        etag = "cat-$initialVersion",
                        showsCount = shows.size,
                        totalTitles = episodes.size
                    )
                    Log.d(tag, "Seeded ${shows.size} shows and ${episodes.size} episodes into Room.")
                    isSeeded = true
                } catch (e: Exception) {
                    Log.e(tag, "Failed to seed catalog from assets", e)
                }
            }
        }
    }

    override fun observeFranchises(): Flow<List<Franchise>> {
        return catalogDao.observeShowsWithSeasons().map { list ->
            list.map { it.toDomain() }
        }
    }

    override suspend fun getFranchises(): List<Franchise> {
        ensureSeeded()
        return catalogDao.getAllShowsWithSeasons().map { it.toDomain() }
    }

    override suspend fun getFranchiseById(id: String): Franchise? {
        ensureSeeded()
        return catalogDao.getShowById(id)?.toDomain()
    }

    override suspend fun getEpisodeById(id: String): Episode? {
        ensureSeeded()
        return catalogDao.getEpisodeById(id)?.toDomain()
    }

    override suspend fun getFeaturedHero(): Episode? {
        ensureSeeded()
        val preferredHeroIds = listOf(
            "shinchan_movie_5",
            "shinchan_movie_adult_empire",
            "doraemon_movie_2"
        )
        for (id in preferredHeroIds) {
            val candidate = catalogDao.getEpisodeById(id)
            if (candidate != null) return candidate.toDomain()
        }
        val firstShow = catalogDao.getAllShowsWithSeasons().firstOrNull()
        return firstShow?.seasons?.firstOrNull()?.episodes?.firstOrNull()?.toDomain()
    }

    override suspend fun search(query: String, franchiseFilter: String?): List<Episode> {
        ensureSeeded()
        val trimmed = query.trim()
        val entities = if (!franchiseFilter.isNullOrBlank() && franchiseFilter != "all") {
            catalogDao.searchEpisodesInShow(franchiseFilter, trimmed)
        } else {
            catalogDao.searchEpisodes(trimmed)
        }
        return entities.map { it.toDomain() }
    }

    override suspend fun getRelatedEpisodes(
        franchiseId: String,
        excludeEpisodeId: String,
        limit: Int
    ): List<Episode> {
        ensureSeeded()
        return catalogDao.getRelatedEpisodes(franchiseId, excludeEpisodeId, limit).map { it.toDomain() }
    }

    override suspend fun syncCatalog(force: Boolean): Result<Boolean> = withContext(Dispatchers.IO) {
        runCatching {
            ensureSeeded()

            Log.d(tag, "Checking remote catalog version (force=$force)...")
            val versionResp = catalogApi.getCatalogVersion()
            if (!versionResp.isSuccessful || versionResp.body() == null) {
                Log.w(tag, "Version check failed: HTTP ${versionResp.code()}")
                return@runCatching false
            }

            val remoteMeta = versionResp.body()!!
            val remoteVersion = remoteMeta.version
            val localVersion = catalogPreferences.getCatalogVersion()
            val cachedEtag = catalogPreferences.getEtag()

            Log.d(tag, "remoteVersion=$remoteVersion, localVersion=$localVersion, cachedEtag=$cachedEtag")

            if (!force && localVersion.isNotBlank() && remoteVersion == localVersion) {
                Log.d(tag, "Local catalog is identical to remote ($localVersion). 0 network/CPU wasted.")
                catalogPreferences.updateCatalogMeta(
                    version = localVersion,
                    lastSync = System.currentTimeMillis()
                )
                return@runCatching false
            }

            // Version differs or sync forced: Fetch full catalog with ETag header
            val ifNoneMatchHeader = cachedEtag ?: if (localVersion.isNotBlank()) "cat-$localVersion" else null
            Log.d(tag, "Fetching /api/catalog with If-None-Match: $ifNoneMatchHeader")
            val catalogResp = catalogApi.getCatalog(ifNoneMatch = ifNoneMatchHeader)

            if (catalogResp.code() == 304) {
                Log.d(tag, "Server returned 304 Not Modified. Catalog unchanged.")
                catalogPreferences.updateCatalogMeta(
                    version = remoteVersion,
                    lastSync = System.currentTimeMillis(),
                    etag = ifNoneMatchHeader
                )
                return@runCatching false
            }

            if (!catalogResp.isSuccessful || catalogResp.body() == null) {
                Log.w(tag, "Catalog download failed: HTTP ${catalogResp.code()}")
                return@runCatching false
            }

            val catalogData = catalogResp.body()!!
            val newEtag = catalogResp.headers()["etag"]
            val existingShows = catalogDao.getAllShowsWithSeasons().associateBy { it.show.id }

            val showsToUpsert = mutableListOf<ShowEntity>()
            val seasonsToUpsert = mutableListOf<SeasonEntity>()
            val episodesToUpsert = mutableListOf<EpisodeEntity>()

            for ((showIdx, summaryShow) in catalogData.shows.withIndex()) {
                val existing = existingShows[summaryShow.id]
                val showEntity = ShowEntity(
                    id = summaryShow.id,
                    name = summaryShow.title,
                    mediaType = existing?.show?.mediaType ?: if (summaryShow.id.contains("movie")) "movie" else "tv",
                    tmdbId = existing?.show?.tmdbId ?: 0L,
                    rating = existing?.show?.rating ?: 8.0,
                    year = existing?.show?.year ?: "2024",
                    tagline = existing?.show?.tagline.orEmpty(),
                    overview = summaryShow.description ?: existing?.show?.overview.orEmpty(),
                    badge = existing?.show?.badge.orEmpty(),
                    accentColor = existing?.show?.accentColor ?: "#CCFF00",
                    posterUrl = summaryShow.banner ?: existing?.show?.posterUrl,
                    backdropUrl = existing?.show?.backdropUrl ?: summaryShow.banner,
                    totalEpisodes = summaryShow.seasons.sumOf { it.episodeCount },
                    displayOrder = showIdx
                )
                showsToUpsert.add(showEntity)

                // Fetch full episode details for this show
                val detailsResp = runCatching { catalogApi.getShowDetails(summaryShow.id) }.getOrNull()
                if (detailsResp != null && detailsResp.isSuccessful && detailsResp.body() != null) {
                    val details = detailsResp.body()!!
                    var sOrder = 0
                    for ((seasonName, epList) in details.seasons) {
                        val seasonNum = Regex("""\d+""").find(seasonName)?.value?.toIntOrNull() ?: (sOrder + 1)
                        val seasonId = "${summaryShow.id}_${seasonName.lowercase().replace(" ", "_")}"
                        seasonsToUpsert.add(
                            SeasonEntity(
                                id = seasonId,
                                showId = summaryShow.id,
                                name = seasonName,
                                seasonNumber = seasonNum,
                                displayOrder = sOrder++
                            )
                        )

                        for (dto in epList) {
                            val epId = dto.id ?: "${summaryShow.id}_${seasonNum}_${dto.episodeNumber}"
                            val streamUrl = if (!dto.key.isNullOrBlank()) {
                                "https://project-rainfall-60091937849.development.catalystserverless.in/server/scoopcast_api/api/stream?key=" + URLEncoder.encode(dto.key, "UTF-8")
                            } else if (!dto.streamUrl.isNullOrBlank()) {
                                normalizeStreamUrl(dto.streamUrl)
                            } else {
                                ""
                            }

                            episodesToUpsert.add(
                                EpisodeEntity(
                                    id = epId,
                                    showId = summaryShow.id,
                                    showName = summaryShow.title,
                                    seasonId = seasonId,
                                    seasonNumber = seasonNum,
                                    seasonName = seasonName,
                                    episodeNumber = dto.episodeNumber,
                                    title = dto.title,
                                    cleanTitle = dto.title,
                                    streamUrl = streamUrl,
                                    catalystKey = dto.key,
                                    isMovie = showEntity.mediaType == "movie" || dto.movieNumber != null,
                                    posterUrl = showEntity.posterUrl,
                                    backdropUrl = showEntity.backdropUrl,
                                    accentColor = showEntity.accentColor,
                                    overview = showEntity.overview
                                )
                            )
                        }
                    }
                } else if (existing != null) {
                    // Retain existing cached seasons and episodes if remote fetch for show was unavailable
                    for (sw in existing.seasons) {
                        seasonsToUpsert.add(sw.season)
                        episodesToUpsert.addAll(sw.episodes)
                    }
                }
            }

            if (showsToUpsert.isNotEmpty()) {
                catalogDao.upsertCatalog(showsToUpsert, seasonsToUpsert, episodesToUpsert)
                Log.d(tag, "Successfully synced ${showsToUpsert.size} shows and ${episodesToUpsert.size} episodes.")
            }

            catalogPreferences.updateCatalogMeta(
                version = catalogData.version,
                lastSync = System.currentTimeMillis(),
                etag = newEtag,
                showsCount = showsToUpsert.size,
                totalTitles = episodesToUpsert.size
            )

            true
        }
    }

    private fun normalizeStreamUrl(url: String): String {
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
}
