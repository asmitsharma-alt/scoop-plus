package com.scoopplus.app.ui.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.data.model.Franchise
import com.scoopplus.app.data.repository.CatalogRepository
import com.scoopplus.app.data.repository.ContinueWatchingItem
import com.scoopplus.app.data.repository.UserPreferencesRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

data class ContinueWatchingCardModel(
    val episode: Episode,
    val positionMs: Long,
    val durationMs: Long,
    val progressFraction: Float
)

data class HomeUiState(
    val isLoading: Boolean = true,
    val heroEpisode: Episode? = null,
    val isHeroSaved: Boolean = false,
    val franchises: List<Franchise> = emptyList(),
    val continueWatching: List<ContinueWatchingCardModel> = emptyList()
)

@HiltViewModel
class HomeViewModel @Inject constructor(
    private val catalogRepository: CatalogRepository,
    private val userPrefsRepository: UserPreferencesRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow(HomeUiState())
    val uiState: StateFlow<HomeUiState> = _uiState.asStateFlow()

    init {
        loadCatalog()
        observeContinueWatching()
        observeWatchlist()
    }

    private fun observeWatchlist() {
        viewModelScope.launch {
            userPrefsRepository.watchlistIds.collect { ids ->
                val heroId = _uiState.value.heroEpisode?.id
                _uiState.value = _uiState.value.copy(
                    isHeroSaved = heroId != null && ids.contains(heroId)
                )
            }
        }
    }

    private fun loadCatalog() {
        viewModelScope.launch {
            val franchises = catalogRepository.getFranchises()
            val hero = catalogRepository.getFeaturedHero()
            _uiState.value = _uiState.value.copy(
                isLoading = false,
                heroEpisode = hero,
                franchises = franchises
            )
        }
    }

    private fun observeContinueWatching() {
        viewModelScope.launch {
            userPrefsRepository.continueWatchingList.collect { list ->
                val cardModels = list.mapNotNull { item ->
                    val ep = catalogRepository.getEpisodeById(item.episodeId)
                    if (ep != null) {
                        val fraction = if (item.durationMs > 0) {
                            (item.positionMs.toFloat() / item.durationMs.toFloat()).coerceIn(0f, 1f)
                        } else 0f
                        ContinueWatchingCardModel(
                            episode = ep,
                            positionMs = item.positionMs,
                            durationMs = item.durationMs,
                            progressFraction = fraction
                        )
                    } else null
                }
                _uiState.value = _uiState.value.copy(continueWatching = cardModels)
            }
        }
    }

    fun toggleWatchlist(episodeId: String) {
        viewModelScope.launch {
            userPrefsRepository.toggleWatchlist(episodeId)
        }
    }
}
