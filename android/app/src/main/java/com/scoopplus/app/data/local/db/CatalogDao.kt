package com.scoopplus.app.data.local.db

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import kotlinx.coroutines.flow.Flow

@Dao
interface CatalogDao {

    @Transaction
    @Query("SELECT * FROM shows ORDER BY displayOrder ASC")
    fun observeShowsWithSeasons(): Flow<List<ShowWithSeasons>>

    @Transaction
    @Query("SELECT * FROM shows ORDER BY displayOrder ASC")
    suspend fun getAllShowsWithSeasons(): List<ShowWithSeasons>

    @Transaction
    @Query("SELECT * FROM shows WHERE id = :id LIMIT 1")
    suspend fun getShowById(id: String): ShowWithSeasons?

    @Query("SELECT * FROM episodes WHERE id = :id LIMIT 1")
    suspend fun getEpisodeById(id: String): EpisodeEntity?

    @Query("SELECT * FROM episodes WHERE showId = :showId AND id != :excludeId LIMIT :limit")
    suspend fun getRelatedEpisodes(showId: String, excludeId: String, limit: Int): List<EpisodeEntity>

    @Query("""
        SELECT * FROM episodes 
        WHERE title LIKE '%' || :query || '%' 
           OR cleanTitle LIKE '%' || :query || '%' 
        LIMIT 100
    """)
    suspend fun searchEpisodes(query: String): List<EpisodeEntity>

    @Query("""
        SELECT * FROM episodes 
        WHERE showId = :showId 
          AND (title LIKE '%' || :query || '%' OR cleanTitle LIKE '%' || :query || '%') 
        LIMIT 100
    """)
    suspend fun searchEpisodesInShow(showId: String, query: String): List<EpisodeEntity>

    @Query("SELECT COUNT(*) FROM shows")
    suspend fun getShowsCount(): Int

    @Query("SELECT COUNT(*) FROM episodes")
    suspend fun getEpisodesCount(): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertShows(shows: List<ShowEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertSeasons(seasons: List<SeasonEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertEpisodes(episodes: List<EpisodeEntity>)

    @Query("DELETE FROM shows")
    suspend fun clearShows()

    @Query("DELETE FROM seasons")
    suspend fun clearSeasons()

    @Query("DELETE FROM episodes")
    suspend fun clearEpisodes()

    @Transaction
    suspend fun upsertCatalog(
        shows: List<ShowEntity>,
        seasons: List<SeasonEntity>,
        episodes: List<EpisodeEntity>
    ) {
        insertShows(shows)
        insertSeasons(seasons)
        insertEpisodes(episodes)
    }

    @Transaction
    suspend fun replaceCatalog(
        shows: List<ShowEntity>,
        seasons: List<SeasonEntity>,
        episodes: List<EpisodeEntity>
    ) {
        clearEpisodes()
        clearSeasons()
        clearShows()
        insertShows(shows)
        insertSeasons(seasons)
        insertEpisodes(episodes)
    }
}
