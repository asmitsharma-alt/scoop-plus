package com.scoopplus.app.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color

val BgDark = Color(0xFF07090E)
val CardDark = Color(0xFF0F131F)
val PanelDark = Color(0xFF161B2A)
val SheetDark = Color(0xFF0C0F17)

// Neo-Brutalist Accents
val NeonLime = Color(0xFFCCFF00)
val CyberGold = Color(0xFFFFD600)
val LaserRed = Color(0xFFFF5353)
val PastelLilac = Color(0xFFC4B5FD)
val NeonMint = Color(0xFF00F5A0)

// Neutrals
val BorderBlack = Color(0xFF000000)
val TextPrimary = Color(0xFFF3F4F6)
val TextSecondary = Color(0xFF9CA3AF)
val TextMuted = Color(0xFF6B7280)
val ScrimDark = Color(0xCC000000)

@Immutable
data class ScoopColors(
    val background: Color = BgDark,
    val card: Color = CardDark,
    val panel: Color = PanelDark,
    val sheet: Color = SheetDark,
    val primary: Color = NeonLime,
    val gold: Color = CyberGold,
    val red: Color = LaserRed,
    val lilac: Color = PastelLilac,
    val mint: Color = NeonMint,
    val border: Color = BorderBlack,
    val textPrimary: Color = TextPrimary,
    val textSecondary: Color = TextSecondary,
    val textMuted: Color = TextMuted,
    val scrim: Color = ScrimDark
)
