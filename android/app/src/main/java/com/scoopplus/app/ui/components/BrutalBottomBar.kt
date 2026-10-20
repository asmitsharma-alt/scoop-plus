package com.scoopplus.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.scoopplus.app.ui.navigation.Screen
import com.scoopplus.app.ui.theme.BorderBlack
import com.scoopplus.app.ui.theme.CardDark
import com.scoopplus.app.ui.theme.JetBrainsMonoFontFamily
import com.scoopplus.app.ui.theme.NeonLime
import com.scoopplus.app.ui.theme.TextMuted
import com.scoopplus.app.ui.theme.TextPrimary

data class NavigationTabItem(
    val screen: Screen,
    val title: String,
    val icon: ImageVector
)

val NavigationTabs = listOf(
    NavigationTabItem(Screen.Home, "HOME", Icons.Default.Home),
    NavigationTabItem(Screen.Browse, "BROWSE", Icons.Default.GridView),
    NavigationTabItem(Screen.Search, "SEARCH", Icons.Default.Search),
    NavigationTabItem(Screen.MyList, "MY LIST", Icons.Default.Bookmark)
)

@Composable
fun BrutalBottomBar(
    currentRoute: String?,
    onNavigate: (Screen) -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(CardDark)
    ) {
        // Top 2dp solid black border
        Spacer(
            modifier = Modifier
                .fillMaxWidth()
                .height(2.dp)
                .background(BorderBlack)
        )

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .height(64.dp)
                .padding(horizontal = 8.dp),
            horizontalArrangement = Arrangement.SpaceAround,
            verticalAlignment = Alignment.CenterVertically
        ) {
            NavigationTabs.forEach { tab ->
                val isSelected = currentRoute == tab.screen.route
                val interactionSource = remember { MutableInteractionSource() }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(52.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .clickable(
                            interactionSource = interactionSource,
                            indication = null,
                            onClick = { onNavigate(tab.screen) }
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(4.dp))
                                .background(if (isSelected) NeonLime else Color.Transparent)
                                .padding(horizontal = 14.dp, vertical = 4.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = tab.icon,
                                contentDescription = tab.title,
                                modifier = Modifier.size(20.dp),
                                tint = if (isSelected) BorderBlack else TextMuted
                            )
                        }

                        Text(
                            text = tab.title,
                            fontFamily = JetBrainsMonoFontFamily,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                            fontSize = 10.sp,
                            color = if (isSelected) NeonLime else TextMuted
                        )
                    }
                }
            }
        }
    }
}
