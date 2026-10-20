package com.scoopplus.app.ui.components

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.scoopplus.app.ui.theme.BorderBlack
import com.scoopplus.app.ui.theme.CardDark

@Composable
fun BrutalCard(
    modifier: Modifier = Modifier,
    backgroundColor: Color = CardDark,
    borderColor: Color = BorderBlack,
    borderWidth: Dp = 2.dp,
    shadowOffset: Dp = 3.dp,
    cornerRadius: Dp = 6.dp,
    onClick: (() -> Unit)? = null,
    content: @Composable BoxScope.() -> Unit
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()

    val currentShadowOffset by animateDpAsState(
        targetValue = if (onClick != null && isPressed) 1.dp else shadowOffset,
        animationSpec = tween(durationMillis = 60),
        label = "brutalCardShadow"
    )

    val translationOffset by animateDpAsState(
        targetValue = if (onClick != null && isPressed) 2.dp else 0.dp,
        animationSpec = tween(durationMillis = 60),
        label = "brutalCardTranslate"
    )

    val shape = RoundedCornerShape(cornerRadius)

    val clickableModifier = if (onClick != null) {
        Modifier.clickable(
            interactionSource = interactionSource,
            indication = null,
            onClick = onClick
        )
    } else {
        Modifier
    }

    Box(
        modifier = modifier
            .padding(end = shadowOffset, bottom = shadowOffset)
            .offset(x = translationOffset, y = translationOffset)
            .brutalShadow(
                offsetX = currentShadowOffset,
                offsetY = currentShadowOffset,
                cornerRadius = cornerRadius,
                color = borderColor
            )
            .clip(shape)
            .background(backgroundColor)
            .brutalBorder(width = borderWidth, cornerRadius = cornerRadius, color = borderColor)
            .then(clickableModifier),
        content = content
    )
}
