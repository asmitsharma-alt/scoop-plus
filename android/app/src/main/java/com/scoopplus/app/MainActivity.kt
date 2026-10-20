package com.scoopplus.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navDeepLink
import com.scoopplus.app.ui.browse.BrowseScreen
import com.scoopplus.app.ui.browse.BrowseViewModel
import com.scoopplus.app.ui.components.BrutalBottomBar
import com.scoopplus.app.ui.home.HomeScreen
import com.scoopplus.app.ui.home.HomeViewModel
import com.scoopplus.app.ui.navigation.Screen
import com.scoopplus.app.ui.player.PlayerScreen
import com.scoopplus.app.ui.player.PlayerViewModel
import com.scoopplus.app.ui.search.SearchScreen
import com.scoopplus.app.ui.search.SearchViewModel
import com.scoopplus.app.ui.theme.ScoopTheme
import com.scoopplus.app.ui.watchlist.WatchlistScreen
import com.scoopplus.app.ui.watchlist.WatchlistViewModel
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import dagger.hilt.android.AndroidEntryPoint

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            ScoopTheme {
                MainAppScaffold()
            }
        }
    }
}

@Composable
fun MainAppScaffold() {
    val navController = rememberNavController()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route

    val isPlayerRoute = currentRoute?.startsWith("player/") == true

    Scaffold(
        modifier = Modifier.fillMaxSize(),
        bottomBar = {
            if (!isPlayerRoute) {
                BrutalBottomBar(
                    currentRoute = currentRoute,
                    onNavigate = { screen ->
                        navController.navigate(screen.route) {
                            popUpTo(navController.graph.findStartDestination().id) {
                                saveState = true
                            }
                            launchSingleTop = true
                            restoreState = true
                        }
                    }
                )
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(ScoopTheme.colors.background)
                .padding(bottom = if (isPlayerRoute) 0.dp else innerPadding.calculateBottomPadding())
        ) {
            NavHost(
                navController = navController,
                startDestination = Screen.Home.route,
                modifier = Modifier.fillMaxSize()
            ) {
                composable(Screen.Home.route) {
                    val viewModel = hiltViewModel<HomeViewModel>()
                    HomeScreen(
                        viewModel = viewModel,
                        onPlayEpisode = { episodeId ->
                            navController.navigate(Screen.Player.createRoute(episodeId))
                        }
                    )
                }

                composable(Screen.Browse.route) {
                    val viewModel = hiltViewModel<BrowseViewModel>()
                    BrowseScreen(
                        viewModel = viewModel,
                        onPlayEpisode = { episodeId ->
                            navController.navigate(Screen.Player.createRoute(episodeId))
                        }
                    )
                }

                composable(Screen.Search.route) {
                    val viewModel = hiltViewModel<SearchViewModel>()
                    SearchScreen(
                        viewModel = viewModel,
                        onPlayEpisode = { episodeId ->
                            navController.navigate(Screen.Player.createRoute(episodeId))
                        }
                    )
                }

                composable(Screen.MyList.route) {
                    val viewModel = hiltViewModel<WatchlistViewModel>()
                    WatchlistScreen(
                        viewModel = viewModel,
                        onPlayEpisode = { episodeId ->
                            navController.navigate(Screen.Player.createRoute(episodeId))
                        },
                        onBrowseCatalog = {
                            navController.navigate(Screen.Browse.route)
                        }
                    )
                }

                composable(
                    route = Screen.Player.route,
                    deepLinks = listOf(
                        navDeepLink { uriPattern = "scoopplus://player/{episodeId}" }
                    )
                ) { backStackEntry ->
                    val episodeId = backStackEntry.arguments?.getString("episodeId").orEmpty()
                    val viewModel = hiltViewModel<PlayerViewModel>()
                    PlayerScreen(
                        episodeId = episodeId,
                        viewModel = viewModel,
                        onNavigateBack = {
                            navController.popBackStack()
                        }
                    )
                }
            }
        }
    }
}
