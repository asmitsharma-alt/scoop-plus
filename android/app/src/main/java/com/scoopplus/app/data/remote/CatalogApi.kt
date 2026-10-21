package com.scoopplus.app.data.remote

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST
import retrofit2.http.Path

@Serializable
data class CatalogVersionResponse(
    val version: String,
    @SerialName("last_updated") val lastUpdated: String? = null,
    @SerialName("shows_count") val showsCount: Int = 0,
    @SerialName("total_titles") val totalTitles: Int = 0,
    @SerialName("is_scanning") val isScanning: Boolean = false
)

@Serializable
data class CatalogSummarySeasonDto(
    val name: String,
    @SerialName("episode_count") val episodeCount: Int = 0
)

@Serializable
data class CatalogSummaryShowDto(
    val id: String,
    val title: String,
    val description: String? = null,
    val banner: String? = null,
    val seasons: List<CatalogSummarySeasonDto> = emptyList()
)

@Serializable
data class CatalogResponse(
    val version: String,
    @SerialName("last_updated") val lastUpdated: String? = null,
    val shows: List<CatalogSummaryShowDto> = emptyList()
)

@Serializable
data class RemoteEpisodeItemDto(
    val id: String? = null,
    val title: String,
    val filename: String? = null,
    @SerialName("episode_number") val episodeNumber: Int = 1,
    @SerialName("movie_number") val movieNumber: Int? = null,
    val key: String? = null,
    @SerialName("stream_url") val streamUrl: String? = null,
    @SerialName("size_mb") val sizeMb: String? = null
)

@Serializable
data class ShowDetailsResponse(
    val id: String,
    val title: String,
    val description: String? = null,
    val banner: String? = null,
    val seasons: Map<String, List<RemoteEpisodeItemDto>> = emptyMap()
)

@Serializable
data class RefreshResponse(
    val status: String,
    val version: String? = null,
    @SerialName("shows_count") val showsCount: Int = 0,
    @SerialName("total_titles") val totalTitles: Int = 0,
    @SerialName("scan_time_ms") val scanTimeMs: Long = 0L
)

interface CatalogApi {
    @GET("api/catalog/version")
    suspend fun getCatalogVersion(): Response<CatalogVersionResponse>

    @GET("api/catalog")
    suspend fun getCatalog(
        @Header("If-None-Match") ifNoneMatch: String? = null
    ): Response<CatalogResponse>

    @GET("api/show/{showId}")
    suspend fun getShowDetails(
        @Path("showId") showId: String
    ): Response<ShowDetailsResponse>

    @POST("api/catalog/refresh")
    suspend fun triggerRefresh(): Response<RefreshResponse>
}
