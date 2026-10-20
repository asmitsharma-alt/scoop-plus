package com.scoopplus.app.ui.watchlist

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.data.repository.CatalogRepository
import com.scoopplus.app.data.repository.UserPreferencesRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

data class WatchlistUiState(
    val isLoading: Boolean = true,
    val items: List<Episode> = emptyList()
)

@HiltViewModel
class WatchlistViewModel @Inject constructor(
    private val catalogRepository: CatalogRepository,
    private val userPrefsRepository: UserPreferencesRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow(WatchlistUiState())
    val uiState: StateFlow<WatchlistUiState> = _uiState.asStateFlow()

    init {
        observeWatchlist()
    }

    private fun observeWatchlist() {
        viewModelScope.launch {
            userPrefsRepository.watchlistIds.collect { ids ->
                val episodes = ids.mapNotNull { id ->
                    catalogRepository.getEpisodeById(id)
                }
                _uiState.value = WatchlistUiState(
                    isLoading = false,
                    items = episodes
                )
            }
        }
    }

    fun removeFromWatchlist(episodeId: String) {
        viewModelScope.launch {
            userPrefsRepository.toggleWatchlist(episodeId)
        }
    }
}
