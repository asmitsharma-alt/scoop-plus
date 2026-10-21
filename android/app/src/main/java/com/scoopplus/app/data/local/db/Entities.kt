package com.scoopplus.app.data.local.db

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "shows",
    indices = [Index("displayOrder")]
)
data class ShowEntity(
    @PrimaryKey val id: String,
    val name: String,
    val mediaType: String,
    val tmdbId: Long = 0,
    val rating: Double = 8.0,
    val year: String = "2024",
    val tagline: String = "",
    val overview: String = "",
    val badge: String = "",
    val accentColor: String = "#CCFF00",
    val posterUrl: String? = null,
    val backdropUrl: String? = null,
    val totalEpisodes: Int = 0,
    val displayOrder: Int = 0
)

@Entity(
    tableName = "seasons",
    foreignKeys = [
        ForeignKey(
            entity = ShowEntity::class,
            parentColumns = ["id"],
            childColumns = ["showId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index("showId"), Index("displayOrder")]
)
data class SeasonEntity(
    @PrimaryKey val id: String,
    val showId: String,
    val name: String,
    val seasonNumber: Int,
    val displayOrder: Int = 0
)

@Entity(
    tableName = "episodes",
    foreignKeys = [
        ForeignKey(
            entity = SeasonEntity::class,
            parentColumns = ["id"],
            childColumns = ["seasonId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index("seasonId"),
        Index("showId"),
        Index("title"),
        Index("cleanTitle")
    ]
)
data class EpisodeEntity(
    @PrimaryKey val id: String,
    val showId: String,
    val showName: String = "",
    val seasonId: String,
    val seasonNumber: Int,
    val seasonName: String,
    val episodeNumber: Int,
    val title: String,
    val cleanTitle: String,
    val streamUrl: String,
    val catalystKey: String? = null,
    val isMovie: Boolean = false,
    val posterUrl: String? = null,
    val backdropUrl: String? = null,
    val accentColor: String = "#CCFF00",
    val overview: String = ""
)
