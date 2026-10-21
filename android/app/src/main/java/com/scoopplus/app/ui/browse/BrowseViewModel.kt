package com.scoopplus.app.ui.browse

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.data.model.Franchise
import com.scoopplus.app.data.repository.CatalogRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

data class BrowseUiState(
    val isLoading: Boolean = true,
    val franchises: List<Franchise> = emptyList(),
    val selectedFranchiseId: String = "",
    val selectedSeasonNumber: Int = 1,
    val displayedEpisodes: List<Episode> = emptyList()
)

@HiltViewModel
class BrowseViewModel @Inject constructor(
    private val catalogRepository: CatalogRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow(BrowseUiState())
    val uiState: StateFlow<BrowseUiState> = _uiState.asStateFlow()

    init {
        observeCatalog()
        loadData()
    }

    private fun observeCatalog() {
        viewModelScope.launch {
            catalogRepository.observeFranchises().collect { list ->
                if (list.isNotEmpty()) {
                    val currentSelectedId = _uiState.value.selectedFranchiseId
                    val selected = list.find { it.id == currentSelectedId } ?: list.firstOrNull()
                    val selectedSeason = selected?.seasons?.find { it.seasonNumber == _uiState.value.selectedSeasonNumber }
                        ?: selected?.seasons?.firstOrNull()
                    val episodes = selectedSeason?.episodes.orEmpty()

                    _uiState.value = _uiState.value.copy(
                        isLoading = false,
                        franchises = list,
                        selectedFranchiseId = selected?.id.orEmpty(),
                        selectedSeasonNumber = selectedSeason?.seasonNumber ?: 1,
                        displayedEpisodes = episodes
                    )
                }
            }
        }
    }

    private fun loadData() {
        viewModelScope.launch {
            val list = catalogRepository.getFranchises()
            val firstId = list.firstOrNull()?.id.orEmpty()
            val firstFranchise = list.firstOrNull()
            val firstSeasonNumber = firstFranchise?.seasons?.firstOrNull()?.seasonNumber ?: 1
            val episodes = firstFranchise?.seasons?.firstOrNull()?.episodes.orEmpty()

            _uiState.value = BrowseUiState(
                isLoading = false,
                franchises = list,
                selectedFranchiseId = firstId,
                selectedSeasonNumber = firstSeasonNumber,
                displayedEpisodes = episodes
            )
        }
    }

    fun selectFranchise(franchiseId: String) {
        viewModelScope.launch {
            val franchise = catalogRepository.getFranchiseById(franchiseId) ?: return@launch
            val firstSeasonNumber = franchise.seasons.firstOrNull()?.seasonNumber ?: 1
            val episodes = franchise.seasons.firstOrNull()?.episodes
                ?: franchise.seasons.flatMap { it.episodes }

            _uiState.value = _uiState.value.copy(
                selectedFranchiseId = franchiseId,
                selectedSeasonNumber = firstSeasonNumber,
                displayedEpisodes = episodes
            )
        }
    }

    fun selectSeason(seasonNumber: Int) {
        val currFranchiseId = _uiState.value.selectedFranchiseId
        viewModelScope.launch {
            val franchise = catalogRepository.getFranchiseById(currFranchiseId) ?: return@launch
            val season = franchise.seasons.firstOrNull { it.seasonNumber == seasonNumber }
            val eps = season?.episodes ?: emptyList()
            _uiState.value = _uiState.value.copy(
                selectedSeasonNumber = seasonNumber,
                displayedEpisodes = eps
            )
        }
    }
}
