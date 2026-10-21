package com.scoopplus.app.data.repository

import android.util.Log
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import com.scoopplus.app.di.ApplicationScope
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class CatalogSyncObserver @Inject constructor(
    private val catalogRepository: CatalogRepository,
    @ApplicationScope private val applicationScope: CoroutineScope
) : DefaultLifecycleObserver {

    private val tag = "CatalogSyncObserver"
    private var syncJob: Job? = null
    private var lastForegroundCheckMs: Long = 0L

    override fun onStart(owner: LifecycleOwner) {
        val now = System.currentTimeMillis()
        // Debounce foreground returns within 15 seconds to avoid spamming on quick app switches
        if (now - lastForegroundCheckMs < 15_000) {
            Log.d(tag, "Skipping onStart check (debounced within 15s).")
            return
        }
        lastForegroundCheckMs = now

        Log.d(tag, "App entered foreground (ON_START). Triggering SWR catalog check...")
        syncJob?.cancel()
        syncJob = applicationScope.launch {
            try {
                val updated = catalogRepository.syncCatalog(force = false).getOrDefault(false)
                Log.d(tag, "Foreground SWR catalog sync finished. Updated = $updated")
            } catch (e: Exception) {
                Log.w(tag, "Foreground SWR catalog check encountered error: ${e.message}")
            }
        }
    }
}
