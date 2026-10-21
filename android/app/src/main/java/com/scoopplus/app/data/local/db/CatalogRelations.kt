package com.scoopplus.app.data.local.db

import androidx.room.Embedded
import androidx.room.Relation
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.data.model.Franchise
import com.scoopplus.app.data.model.Season

data class SeasonWithEpisodes(
    @Embedded val season: SeasonEntity,
    @Relation(
        parentColumn = "id",
        entityColumn = "seasonId"
    )
    val episodes: List<EpisodeEntity>
) {
    fun toDomain(franchiseName: String): Season {
        return Season(
            id = season.id,
            name = season.name,
            seasonNumber = season.seasonNumber,
            episodes = episodes.map { it.toDomain(franchiseName) }
        )
    }
}

data class ShowWithSeasons(
    @Embedded val show: ShowEntity,
    @Relation(
        entity = SeasonEntity::class,
        parentColumn = "id",
        entityColumn = "showId"
    )
    val seasons: List<SeasonWithEpisodes>
) {
    fun toDomain(): Franchise {
        val domainSeasons = seasons.map { it.toDomain(show.name) }
        val allEpisodesCount = domainSeasons.sumOf { it.episodes.size }
        return Franchise(
            id = show.id,
            name = show.name,
            mediaType = show.mediaType,
            tmdbId = show.tmdbId,
            rating = show.rating,
            year = show.year,
            tagline = show.tagline,
            overview = show.overview,
            badge = show.badge,
            accentColor = show.accentColor,
            posterUrl = show.posterUrl,
            backdropUrl = show.backdropUrl,
            totalEpisodes = if (show.totalEpisodes > 0) show.totalEpisodes else allEpisodesCount,
            seasons = domainSeasons
        )
    }
}

fun EpisodeEntity.toDomain(franchiseName: String = this.showName): Episode {
    return Episode(
        id = id,
        franchiseId = showId,
        franchiseName = if (franchiseName.isNotBlank()) franchiseName else showName,
        seasonId = seasonId,
        seasonNumber = seasonNumber,
        seasonName = seasonName,
        episodeNumber = episodeNumber,
        title = title,
        cleanTitle = cleanTitle,
        streamUrl = streamUrl,
        isMovie = isMovie,
        posterUrl = posterUrl,
        backdropUrl = backdropUrl,
        accentColor = accentColor,
        overview = overview
    )
}
