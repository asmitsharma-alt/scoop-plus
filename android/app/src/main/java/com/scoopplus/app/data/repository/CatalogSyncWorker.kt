package com.scoopplus.app.data.repository

import android.content.Context
import android.util.Log
import androidx.hilt.work.HiltWorker
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject
import java.util.concurrent.TimeUnit

@HiltWorker
class CatalogSyncWorker @AssistedInject constructor(
    @Assisted appContext: Context,
    @Assisted workerParams: WorkerParameters,
    private val catalogRepository: CatalogRepository
) : CoroutineWorker(appContext, workerParams) {

    private val tag = "CatalogSyncWorker"

    override suspend fun doWork(): Result {
        Log.d(tag, "Background periodic catalog sync started...")
        return try {
            val updated = catalogRepository.syncCatalog(force = false).getOrDefault(false)
            Log.d(tag, "Background periodic catalog sync finished. Updated = $updated")
            Result.success()
        } catch (e: Exception) {
            Log.e(tag, "Background periodic catalog sync failed", e)
            if (runAttemptCount < 3) Result.retry() else Result.failure()
        }
    }

    companion object {
        const val WORK_NAME = "scoop_periodic_catalog_sync"

        fun schedule(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val request = PeriodicWorkRequestBuilder<CatalogSyncWorker>(
                12, TimeUnit.HOURS,
                1, TimeUnit.HOURS
            )
                .setConstraints(constraints)
                .build()

            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request
            )
            Log.d("CatalogSyncWorker", "Catalog periodic sync enqueued (12h interval).")
        }
    }
}
