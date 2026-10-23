package com.scoopplus.app.di

import android.content.Context
import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.media3.database.StandaloneDatabaseProvider
import androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor
import androidx.media3.datasource.cache.SimpleCache
import androidx.room.Room
import com.scoopplus.app.data.local.db.CatalogDao
import com.scoopplus.app.data.local.db.CatalogDatabase
import com.scoopplus.app.data.remote.AuthHeaderInterceptor
import com.scoopplus.app.data.remote.CatalogApi
import com.scoopplus.app.data.remote.ScoopcastApi
import com.scoopplus.app.data.repository.CatalogRepository
import com.scoopplus.app.data.repository.RoomCatalogRepository
import com.scoopplus.app.data.security.SecureTokenStorage
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.serialization.json.Json
import okhttp3.Cache
import okhttp3.ConnectionPool
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import java.io.File
import java.util.concurrent.TimeUnit
import javax.inject.Qualifier
import javax.inject.Singleton

@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class ApplicationScope

@OptIn(UnstableApi::class)
@Module
@InstallIn(SingletonComponent::class)
object AppModule {

    @Provides
    @Singleton
    fun provideSecureTokenStorage(
        @ApplicationContext context: Context
    ): SecureTokenStorage {
        return SecureTokenStorage(context)
    }

    @Provides
    @Singleton
    fun provideAuthHeaderInterceptor(
        tokenStorage: SecureTokenStorage
    ): AuthHeaderInterceptor {
        return AuthHeaderInterceptor(tokenStorage)
    }

    @Provides
    @Singleton
    fun provideOkHttpClient(
        @ApplicationContext context: Context,
        authHeaderInterceptor: AuthHeaderInterceptor
    ): OkHttpClient {
        val cacheDir = File(context.cacheDir, "media_http_cache")
        val cache = Cache(cacheDir, 250L * 1024 * 1024) // 250 MB disk cache for HTTP

        return OkHttpClient.Builder()
            .cache(cache)
            .addInterceptor(authHeaderInterceptor)
            .connectionPool(ConnectionPool(16, 5, TimeUnit.MINUTES))
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .followRedirects(true)
            .followSslRedirects(true)
            .retryOnConnectionFailure(true)
            .build()
    }

    @Provides
    @Singleton
    fun provideMediaCache(
        @ApplicationContext context: Context
    ): SimpleCache {
        val cacheDir = File(context.cacheDir, "media_exo_cache")
        val evictor = LeastRecentlyUsedCacheEvictor(500L * 1024 * 1024) // 500 MB disk cache
        val databaseProvider = StandaloneDatabaseProvider(context)
        return SimpleCache(cacheDir, evictor, databaseProvider)
    }

    @Provides
    @Singleton
    fun provideCatalogDatabase(
        @ApplicationContext context: Context
    ): CatalogDatabase {
        return Room.databaseBuilder(
            context,
            CatalogDatabase::class.java,
            "scoop_catalog.db"
        )
            .fallbackToDestructiveMigration()
            .build()
    }

    @Provides
    @Singleton
    fun provideCatalogDao(database: CatalogDatabase): CatalogDao {
        return database.catalogDao()
    }

    @Provides
    @Singleton
    fun provideRetrofit(okHttpClient: OkHttpClient): Retrofit {
        val json = Json {
            ignoreUnknownKeys = true
            isLenient = true
        }
        val contentType = "application/json".toMediaType()
        return Retrofit.Builder()
            .baseUrl("https://project-rainfall-60091937849.development.catalystserverless.in/server/scoopcast_api/")
            .client(okHttpClient)
            .addConverterFactory(json.asConverterFactory(contentType))
            .build()
    }

    @Provides
    @Singleton
    fun provideCatalogApi(retrofit: Retrofit): CatalogApi {
        return retrofit.create(CatalogApi::class.java)
    }

    @Provides
    @Singleton
    fun provideScoopcastApi(retrofit: Retrofit): ScoopcastApi {
        return retrofit.create(ScoopcastApi::class.java)
    }

    @Provides
    @Singleton
    @ApplicationScope
    fun provideApplicationScope(): CoroutineScope {
        return CoroutineScope(SupervisorJob() + Dispatchers.Default)
    }

    @Provides
    @Singleton
    fun provideCatalogRepository(
        roomCatalogRepository: RoomCatalogRepository
    ): CatalogRepository {
        return roomCatalogRepository
    }
}
