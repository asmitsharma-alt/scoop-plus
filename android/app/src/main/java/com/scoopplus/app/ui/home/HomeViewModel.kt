package com.scoopplus.app.ui.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.data.model.Franchise
import com.scoopplus.app.data.repository.AuthRepository
import com.scoopplus.app.data.repository.CatalogRepository
import com.scoopplus.app.data.repository.UserPreferencesRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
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
    val isRefreshing: Boolean = false,
    val heroEpisode: Episode? = null,
    val isHeroSaved: Boolean = false,
    val franchises: List<Franchise> = emptyList(),
    val continueWatching: List<ContinueWatchingCardModel> = emptyList(),
    val syncMessage: String? = null
)

@HiltViewModel
class HomeViewModel @Inject constructor(
    private val catalogRepository: CatalogRepository,
    private val userPrefsRepository: UserPreferencesRepository,
    private val authRepository: AuthRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow(HomeUiState())
    val uiState: StateFlow<HomeUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            authRepository.ensureAuthenticated()
        }
        observeCatalogFlow()
        loadInitialCatalog()
        observeContinueWatching()
        observeWatchlist()
    }

    private fun observeCatalogFlow() {
        viewModelScope.launch {
            catalogRepository.observeFranchises().collect { franchises ->
                if (franchises.isNotEmpty()) {
                    val hero = _uiState.value.heroEpisode ?: catalogRepository.getFeaturedHero()
                    _uiState.update { current ->
                        current.copy(
                            isLoading = false,
                            franchises = franchises,
                            heroEpisode = hero
                        )
                    }
                }
            }
        }
    }

    private fun loadInitialCatalog() {
        viewModelScope.launch {
            val list = catalogRepository.getFranchises()
            val hero = catalogRepository.getFeaturedHero()
            _uiState.update { current ->
                current.copy(
                    isLoading = false,
                    franchises = list,
                    heroEpisode = hero
                )
            }
        }
    }

    private fun observeWatchlist() {
        viewModelScope.launch {
            userPrefsRepository.watchlistIds.collect { ids ->
                val heroId = _uiState.value.heroEpisode?.id
                _uiState.update { current ->
                    current.copy(isHeroSaved = heroId != null && ids.contains(heroId))
                }
            }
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
                _uiState.update { it.copy(continueWatching = cardModels) }
            }
        }
    }

    fun refreshCatalog() {
        viewModelScope.launch {
            _uiState.update { it.copy(isRefreshing = true, syncMessage = null) }
            try {
                val updated = catalogRepository.syncCatalog(force = true).getOrDefault(false)
                val msg = if (updated) {
                    "Catalog updated with new episodes!"
                } else {
                    "Catalog is already up to date!"
                }
                _uiState.update { it.copy(isRefreshing = false, syncMessage = msg) }
                delay(3500)
                _uiState.update { it.copy(syncMessage = null) }
            } catch (e: Exception) {
                _uiState.update { it.copy(isRefreshing = false, syncMessage = "Sync failed: ${e.message}") }
                delay(3500)
                _uiState.update { it.copy(syncMessage = null) }
            }
        }
    }

    fun dismissSyncMessage() {
        _uiState.update { it.copy(syncMessage = null) }
    }

    fun toggleWatchlist(episodeId: String) {
        viewModelScope.launch {
            userPrefsRepository.toggleWatchlist(episodeId)
        }
    }
}
