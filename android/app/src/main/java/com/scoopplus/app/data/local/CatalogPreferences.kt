package com.scoopplus.app.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import javax.inject.Inject
import javax.inject.Singleton

val Context.catalogDataStore: DataStore<Preferences> by preferencesDataStore(name = "scoop_catalog_prefs")

@Singleton
class CatalogPreferences @Inject constructor(
    @ApplicationContext private val context: Context
) {
    companion object {
        private val KEY_CATALOG_VERSION = stringPreferencesKey("catalog_version")
        private val KEY_LAST_SYNC_TIMESTAMP = longPreferencesKey("last_sync_timestamp")
        private val KEY_CATALOG_ETAG = stringPreferencesKey("catalog_etag")
        private val KEY_SHOWS_COUNT = intPreferencesKey("shows_count")
        private val KEY_TOTAL_TITLES = intPreferencesKey("total_titles")
    }

    val catalogVersion: Flow<String> = context.catalogDataStore.data.map { prefs ->
        prefs[KEY_CATALOG_VERSION].orEmpty()
    }

    suspend fun getCatalogVersion(): String {
        return context.catalogDataStore.data.first()[KEY_CATALOG_VERSION].orEmpty()
    }

    val lastSyncTimestamp: Flow<Long> = context.catalogDataStore.data.map { prefs ->
        prefs[KEY_LAST_SYNC_TIMESTAMP] ?: 0L
    }

    suspend fun getLastSyncTimestamp(): Long {
        return context.catalogDataStore.data.first()[KEY_LAST_SYNC_TIMESTAMP] ?: 0L
    }

    suspend fun getEtag(): String? {
        return context.catalogDataStore.data.first()[KEY_CATALOG_ETAG]
    }

    suspend fun updateCatalogMeta(
        version: String,
        lastSync: Long = System.currentTimeMillis(),
        etag: String? = null,
        showsCount: Int = 0,
        totalTitles: Int = 0
    ) {
        context.catalogDataStore.edit { prefs ->
            prefs[KEY_CATALOG_VERSION] = version
            prefs[KEY_LAST_SYNC_TIMESTAMP] = lastSync
            if (!etag.isNullOrBlank()) {
                prefs[KEY_CATALOG_ETAG] = etag
            }
            if (showsCount > 0) {
                prefs[KEY_SHOWS_COUNT] = showsCount
            }
            if (totalTitles > 0) {
                prefs[KEY_TOTAL_TITLES] = totalTitles
            }
        }
    }

    suspend fun clear() {
        context.catalogDataStore.edit { it.clear() }
    }
}
