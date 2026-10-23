package com.scoopplus.app.data.remote

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.Query

@Serializable
data class LoginRequest(
    val email: String,
    val password: String
)

@Serializable
data class AuthUserDto(
    @SerialName("user_id") val userId: String? = null,
    val email: String? = null,
    @SerialName("display_name") val displayName: String? = null,
    val role: String? = null
)

@Serializable
data class LoginResponse(
    val user: AuthUserDto? = null,
    val accessToken: String,
    val refreshToken: String,
    val expiresIn: Long = 900
)

@Serializable
data class RefreshRequest(
    val refreshToken: String
)

@Serializable
data class PlaybackSessionRequest(
    val mediaId: String
)

@Serializable
data class PlaybackSessionDto(
    val sessionId: String,
    val mediaId: String,
    val title: String? = null,
    val deliveryMode: String,
    val playbackUrl: String,
    val expiresAt: String? = null,
    val refreshWindowSeconds: Long = 300,
    val resumePositionMs: Long = 0,
    val deliveryCompatibility: String? = null
)

@Serializable
data class UpdateProgressRequest(
    val positionMs: Long,
    val durationMs: Long
)

@Serializable
data class ProgressItemDto(
    val mediaId: String,
    val title: String? = null,
    val type: String? = null,
    val positionMs: String? = null,
    val durationMs: String? = null,
    val progressPercent: Int = 0,
    val lastWatchedAt: String? = null
)

@Serializable
data class ContinueWatchingResponse(
    val items: List<ProgressItemDto> = emptyList()
)

interface ScoopcastApi {
    @POST("v1/auth/login")
    suspend fun login(@Body req: LoginRequest): Response<LoginResponse>

    @POST("v1/auth/refresh")
    suspend fun refresh(@Body req: RefreshRequest): Response<LoginResponse>

    @POST("v1/playback/sessions")
    suspend fun createPlaybackSession(@Body req: PlaybackSessionRequest): Response<PlaybackSessionDto>

    @PUT("v1/progress/{mediaId}")
    suspend fun updateProgress(
        @Path("mediaId") mediaId: String,
        @Body req: UpdateProgressRequest
    ): Response<Map<String, String>>

    @GET("v1/progress/continue-watching")
    suspend fun getContinueWatching(
        @Query("limit") limit: Int = 20
    ): Response<ContinueWatchingResponse>
}
