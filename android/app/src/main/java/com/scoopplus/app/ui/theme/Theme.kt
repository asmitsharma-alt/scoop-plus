package com.scoopplus.app.ui.theme

import android.app.Activity
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat

val LocalScoopColors = staticCompositionLocalOf { ScoopColors() }

private val DarkColorScheme = darkColorScheme(
    primary = NeonLime,
    onPrimary = BorderBlack,
    secondary = CyberGold,
    onSecondary = BorderBlack,
    tertiary = PastelLilac,
    onTertiary = BorderBlack,
    background = BgDark,
    onBackground = TextPrimary,
    surface = CardDark,
    onSurface = TextPrimary,
    surfaceVariant = PanelDark,
    onSurfaceVariant = TextSecondary,
    error = LaserRed,
    onError = BorderBlack
)

@Composable
fun ScoopTheme(
    colors: ScoopColors = ScoopColors(),
    content: @Composable () -> Unit
) {
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                window.statusBarColor = BgDark.toArgb()
                window.navigationBarColor = BgDark.toArgb()
                val controller = WindowCompat.getInsetsController(window, view)
                controller.isAppearanceLightStatusBars = false
                controller.isAppearanceLightNavigationBars = false
            }
        }
    }

    CompositionLocalProvider(
        LocalScoopColors provides colors
    ) {
        MaterialTheme(
            colorScheme = DarkColorScheme,
            typography = ScoopTypography,
            content = content
        )
    }
}

object ScoopTheme {
    val colors: ScoopColors
        @Composable
        @ReadOnlyComposable
        get() = LocalScoopColors.current

    val typography = ScoopTypography
}
