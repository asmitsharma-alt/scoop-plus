package com.scoopplus.app

import android.app.Application
import androidx.hilt.work.HiltWorkerFactory
import androidx.lifecycle.ProcessLifecycleOwner
import androidx.work.Configuration
import com.scoopplus.app.data.repository.CatalogSyncObserver
import com.scoopplus.app.data.repository.CatalogSyncWorker
import dagger.hilt.android.HiltAndroidApp
import javax.inject.Inject

@HiltAndroidApp
class ScoopApplication : Application(), Configuration.Provider {

    @Inject
    lateinit var workerFactory: HiltWorkerFactory

    @Inject
    lateinit var catalogSyncObserver: CatalogSyncObserver

    override fun onCreate() {
        super.onCreate()

        // Attach lifecycle observer for SWR auto-sync on foreground events
        ProcessLifecycleOwner.get().lifecycle.addObserver(catalogSyncObserver)

        // Enqueue periodic background catalog sync with WorkManager
        CatalogSyncWorker.schedule(this)
    }

    override val workManagerConfiguration: Configuration
        get() = Configuration.Builder()
            .setWorkerFactory(workerFactory)
            .build()
}
