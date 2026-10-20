package com.scoopplus.app.data.repository

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import javax.inject.Inject
import javax.inject.Singleton

val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "scoop_user_prefs")

@Serializable
data class ContinueWatchingItem(
    val episodeId: String,
    val positionMs: Long,
    val durationMs: Long,
    val timestamp: Long
)

@Singleton
class UserPreferencesRepository @Inject constructor(
    @ApplicationContext private val context: Context
) {
    private val json = Json { ignoreUnknownKeys = true }

    companion object {
        private val KEY_WATCHLIST_JSON = stringPreferencesKey("watchlist_json")
        private val KEY_CONTINUE_WATCHING = stringPreferencesKey("continue_watching_json")
        private val KEY_RECENT_SEARCHES = stringPreferencesKey("recent_searches_json")
    }

    val watchlistIds: Flow<Set<String>> = context.dataStore.data.map { prefs ->
        val raw = prefs[KEY_WATCHLIST_JSON]
        if (raw.isNullOrBlank()) {
            emptySet()
        } else {
            try {
                json.decodeFromString<List<String>>(raw).toSet()
            } catch (e: Exception) {
                emptySet()
            }
        }
    }

    suspend fun toggleWatchlist(episodeId: String): Boolean {
        var isAdded = false
        context.dataStore.edit { prefs ->
            val raw = prefs[KEY_WATCHLIST_JSON]
            val currentList = if (!raw.isNullOrBlank()) {
                try {
                    json.decodeFromString<List<String>>(raw).toMutableList()
                } catch (e: Exception) {
                    mutableListOf()
                }
            } else {
                mutableListOf()
            }

            if (currentList.contains(episodeId)) {
                currentList.remove(episodeId)
                isAdded = false
            } else {
                currentList.add(0, episodeId)
                isAdded = true
            }
            prefs[KEY_WATCHLIST_JSON] = json.encodeToString(currentList)
        }
        return isAdded
    }

    suspend fun isInWatchlist(episodeId: String): Boolean {
        var found = false
        context.dataStore.edit { prefs ->
            val raw = prefs[KEY_WATCHLIST_JSON]
            val set = if (!raw.isNullOrBlank()) {
                try {
                    json.decodeFromString<List<String>>(raw).toSet()
                } catch (e: Exception) {
                    emptySet()
                }
            } else emptySet()
            found = set.contains(episodeId)
        }
        return found
    }

    val continueWatchingList: Flow<List<ContinueWatchingItem>> = context.dataStore.data.map { prefs ->
        val raw = prefs[KEY_CONTINUE_WATCHING]
        if (raw.isNullOrBlank()) {
            emptyList()
        } else {
            try {
                json.decodeFromString<List<ContinueWatchingItem>>(raw)
            } catch (e: Exception) {
                emptyList()
            }
        }
    }

    suspend fun savePlaybackPosition(episodeId: String, positionMs: Long, durationMs: Long) {
        if (durationMs <= 0) return
        // Don't save if watched less than 5 seconds or already completed >95%
        if (positionMs < 5000 && durationMs > 60000) return
        val isCompleted = positionMs >= (durationMs * 0.95f)

        context.dataStore.edit { prefs ->
            val raw = prefs[KEY_CONTINUE_WATCHING]
            val currentList = if (!raw.isNullOrBlank()) {
                try {
                    json.decodeFromString<List<ContinueWatchingItem>>(raw).toMutableList()
                } catch (e: Exception) {
                    mutableListOf()
                }
            } else {
                mutableListOf()
            }

            // Remove existing entry for this episode
            currentList.removeAll { it.episodeId == episodeId }

            if (!isCompleted) {
                // Add to head
                currentList.add(
                    0,
                    ContinueWatchingItem(
                        episodeId = episodeId,
                        positionMs = positionMs,
                        durationMs = durationMs,
                        timestamp = System.currentTimeMillis()
                    )
                )
            }

            // Keep max 20 items
            val trimmed = currentList.take(20)
            prefs[KEY_CONTINUE_WATCHING] = json.encodeToString(trimmed)
        }
    }

    val recentSearches: Flow<List<String>> = context.dataStore.data.map { prefs ->
        val raw = prefs[KEY_RECENT_SEARCHES]
        if (raw.isNullOrBlank()) {
            listOf("Pokémon", "Doraemon", "Shinchan", "Movie")
        } else {
            try {
                json.decodeFromString<List<String>>(raw)
            } catch (e: Exception) {
                listOf("Pokémon", "Doraemon", "Shinchan")
            }
        }
    }

    suspend fun addRecentSearch(query: String) {
        val trimmed = query.trim()
        if (trimmed.isBlank()) return

        context.dataStore.edit { prefs ->
            val raw = prefs[KEY_RECENT_SEARCHES]
            val currentList = if (!raw.isNullOrBlank()) {
                try {
                    json.decodeFromString<List<String>>(raw).toMutableList()
                } catch (e: Exception) {
                    mutableListOf()
                }
            } else {
                mutableListOf()
            }

            currentList.remove(trimmed)
            currentList.add(0, trimmed)
            val trimmedList = currentList.take(10)
            prefs[KEY_RECENT_SEARCHES] = json.encodeToString(trimmedList)
        }
    }

    suspend fun clearRecentSearches() {
        context.dataStore.edit { prefs ->
            prefs.remove(KEY_RECENT_SEARCHES)
        }
    }
}
