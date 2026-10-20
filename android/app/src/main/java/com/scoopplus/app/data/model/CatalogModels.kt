package com.scoopplus.app.data.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class CatalogRootJson(
    val version: String? = null,
    val totalFranchises: Int = 0,
    val totalEpisodes: Int = 0,
    val generatedAt: String? = null,
    val franchises: List<FranchiseJson> = emptyList()
)

@Serializable
data class FranchiseJson(
    val id: String,
    val name: String,
    val mediaType: String = "tv",
    val tmdbId: Long = 0,
    val rating: Double = 8.0,
    val year: String = "2024",
    val tagline: String = "",
    val overview: String = "",
    val badge: String = "",
    val accentColor: String = "#CCFF00",
    val posterPath: String? = null,
    val backdropPath: String? = null,
    val totalEpisodes: Int = 0,
    val seasons: List<SeasonJson> = emptyList()
)

@Serializable
data class SeasonJson(
    val id: String,
    val name: String,
    val seasonNumber: Int = 1,
    val episodes: List<EpisodeJson> = emptyList()
)

@Serializable
data class EpisodeJson(
    val id: String,
    val title: String,
    val cleanTitle: String? = null,
    val seasonNumber: Int = 1,
    val episodeNumber: Int = 1,
    val filename: String? = null,
    val sizeMb: Double? = null,
    val fileId: String? = null,
    val streamUrl: String,
    val directStreamUrl: String? = null,
    val isMovie: Boolean = false,
    val stillPath: String? = null
)

// Domain Models
data class Franchise(
    val id: String,
    val name: String,
    val mediaType: String,
    val tmdbId: Long,
    val rating: Double,
    val year: String,
    val tagline: String,
    val overview: String,
    val badge: String,
    val accentColor: String,
    val posterUrl: String?,
    val backdropUrl: String?,
    val totalEpisodes: Int,
    val seasons: List<Season>
)

data class Season(
    val id: String,
    val name: String,
    val seasonNumber: Int,
    val episodes: List<Episode>
)

data class Episode(
    val id: String,
    val franchiseId: String,
    val franchiseName: String,
    val seasonId: String,
    val seasonNumber: Int,
    val seasonName: String,
    val episodeNumber: Int,
    val title: String,
    val cleanTitle: String,
    val streamUrl: String,
    val isMovie: Boolean,
    val posterUrl: String?,
    val backdropUrl: String?,
    val accentColor: String,
    val overview: String
)
