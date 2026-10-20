package com.scoopplus.app.ui.search

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.scoopplus.app.data.model.Episode
import com.scoopplus.app.data.repository.CatalogRepository
import com.scoopplus.app.data.repository.UserPreferencesRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.launch
import javax.inject.Inject

data class SearchUiState(
    val query: String = "",
    val selectedFilter: String = "ALL",
    val recentSearches: List<String> = emptyList(),
    val results: List<Episode> = emptyList(),
    val isSearching: Boolean = false
)

@OptIn(FlowPreview::class)
@HiltViewModel
class SearchViewModel @Inject constructor(
    private val catalogRepository: CatalogRepository,
    private val userPrefsRepository: UserPreferencesRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow(SearchUiState())
    val uiState: StateFlow<SearchUiState> = _uiState.asStateFlow()

    private val queryFlow = MutableStateFlow("")

    init {
        observeRecentSearches()
        observeQuery()
    }

    private fun observeRecentSearches() {
        viewModelScope.launch {
            userPrefsRepository.recentSearches.collect { list ->
                _uiState.value = _uiState.value.copy(recentSearches = list)
            }
        }
    }

    private fun observeQuery() {
        viewModelScope.launch {
            queryFlow
                .debounce(200)
                .distinctUntilChanged()
                .collectLatest { query ->
                    performSearch(query, _uiState.value.selectedFilter)
                }
        }
    }

    fun onQueryChange(newQuery: String) {
        _uiState.value = _uiState.value.copy(query = newQuery)
        queryFlow.value = newQuery
    }

    fun selectFilter(filter: String) {
        _uiState.value = _uiState.value.copy(selectedFilter = filter)
        performSearch(_uiState.value.query, filter)
    }

    fun selectRecentSearch(query: String) {
        onQueryChange(query)
    }

    private fun performSearch(query: String, filter: String) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isSearching = true)

            val franchiseFilter = when (filter) {
                "POKÉMON" -> "pokemon"
                "DORAEMON" -> "doraemon"
                "SHINCHAN" -> "shinchan"
                "MOVIES" -> "doraemon_movies"
                else -> null
            }

            val list = catalogRepository.search(query, franchiseFilter)
            _uiState.value = _uiState.value.copy(
                results = list,
                isSearching = false
            )

            if (query.trim().length >= 3) {
                userPrefsRepository.addRecentSearch(query)
            }
        }
    }

    fun clearQuery() {
        onQueryChange("")
    }

    fun clearRecentSearches() {
        viewModelScope.launch {
            userPrefsRepository.clearRecentSearches()
        }
    }
}
