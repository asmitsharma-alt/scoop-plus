package com.scoopplus.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.scoopplus.app.ui.components.BrutalBadge
import com.scoopplus.app.ui.components.BrutalButton
import com.scoopplus.app.ui.components.BrutalCard
import com.scoopplus.app.ui.components.BrutalChip
import com.scoopplus.app.ui.theme.CyberGold
import com.scoopplus.app.ui.theme.LaserRed
import com.scoopplus.app.ui.theme.NeonLime
import com.scoopplus.app.ui.theme.NeonMint
import com.scoopplus.app.ui.theme.PastelLilac
import com.scoopplus.app.ui.theme.ScoopTheme
import dagger.hilt.android.AndroidEntryPoint

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            ScoopTheme {
                BrutalScaffoldPreview()
            }
        }
    }
}

@Composable
fun BrutalScaffoldPreview() {
    var selectedChip by remember { mutableStateOf(0) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ScoopTheme.colors.background)
            .systemBarsPadding()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            text = "SCOOP+ NEODRIVE",
            style = ScoopTheme.typography.displayMedium,
            color = ScoopTheme.colors.primary
        )

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            BrutalBadge(text = "23 SEASONS", backgroundColor = NeonLime)
            BrutalBadge(text = "HINDI DUB", backgroundColor = CyberGold)
            BrutalBadge(text = "1080P", backgroundColor = NeonMint)
        }

        BrutalCard(
            modifier = Modifier.fillMaxWidth(),
            backgroundColor = ScoopTheme.colors.card
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text(
                    text = "CYBERPUNK ANIME OTT",
                    style = ScoopTheme.typography.titleMedium,
                    color = ScoopTheme.colors.textPrimary
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Pure Jetpack Compose & Media3 ExoPlayer architecture.",
                    style = ScoopTheme.typography.bodyMedium,
                    color = ScoopTheme.colors.textSecondary
                )
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("ALL", "POKÉMON", "DORAEMON", "SHINCHAN").forEachIndexed { index, label ->
                BrutalChip(
                    text = label,
                    selected = selectedChip == index,
                    onClick = { selectedChip = index }
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            BrutalButton(
                onClick = {},
                modifier = Modifier.weight(1f),
                backgroundColor = NeonLime
            ) {
                Text(text = "PLAY EPISODE")
            }
            BrutalButton(
                onClick = {},
                modifier = Modifier.weight(1f),
                backgroundColor = PastelLilac
            ) {
                Text(text = "+ WATCHLIST")
            }
        }
    }
}

@Preview(showBackground = true)
@Composable
fun PreviewBrutalSystem() {
    ScoopTheme {
        BrutalScaffoldPreview()
    }
}
