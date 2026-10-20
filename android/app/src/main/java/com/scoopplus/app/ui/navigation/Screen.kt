package com.scoopplus.app.ui.navigation

sealed class Screen(val route: String) {
    object Home : Screen("home")
    object Browse : Screen("browse")
    object Search : Screen("search")
    object MyList : Screen("my_list")
    object Player : Screen("player/{episodeId}") {
        fun createRoute(episodeId: String) = "player/$episodeId"
    }
}
