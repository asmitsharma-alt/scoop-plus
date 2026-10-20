package com.scoopplus.app.ui.components

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.scoopplus.app.ui.theme.BorderBlack
import com.scoopplus.app.ui.theme.JetBrainsMonoFontFamily
import com.scoopplus.app.ui.theme.NeonLime
import com.scoopplus.app.ui.theme.PanelDark
import com.scoopplus.app.ui.theme.TextPrimary

@Composable
fun BrutalChip(
    text: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    selectedBackground: Color = NeonLime,
    selectedTextColor: Color = BorderBlack,
    unselectedBackground: Color = PanelDark,
    unselectedTextColor: Color = TextPrimary,
    borderColor: Color = BorderBlack,
    cornerRadius: Dp = 4.dp
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()

    val shadowOffset by animateDpAsState(
        targetValue = if (isPressed) 1.dp else 2.dp,
        animationSpec = tween(durationMillis = 60),
        label = "brutalChipShadow"
    )

    val translationOffset by animateDpAsState(
        targetValue = if (isPressed) 1.dp else 0.dp,
        animationSpec = tween(durationMillis = 60),
        label = "brutalChipTranslate"
    )

    val shape = RoundedCornerShape(cornerRadius)

    Box(
        modifier = modifier
            .padding(end = 2.dp, bottom = 2.dp)
            .offset(x = translationOffset, y = translationOffset)
            .brutalShadow(
                offsetX = shadowOffset,
                offsetY = shadowOffset,
                cornerRadius = cornerRadius,
                color = borderColor
            )
            .clip(shape)
            .background(if (selected) selectedBackground else unselectedBackground)
            .brutalBorder(width = 2.dp, cornerRadius = cornerRadius, color = borderColor)
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                role = Role.RadioButton,
                onClick = onClick
            )
            .defaultMinSize(minHeight = 40.dp)
            .padding(horizontal = 14.dp, vertical = 8.dp),
        contentAlignment = Alignment.Center
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = text,
                fontFamily = JetBrainsMonoFontFamily,
                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                fontSize = 12.sp,
                color = if (selected) selectedTextColor else unselectedTextColor
            )
        }
    }
}
