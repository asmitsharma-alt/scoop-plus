import { evalInWebview } from './cdp_eval.mjs';
import { execSync } from 'child_process';

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function takeScreenshot(filename) {
  execSync(`adb shell screencap -p /sdcard/${filename}`);
  execSync(`adb pull /sdcard/${filename} ./${filename}`);
  console.log(`Saved screenshot ${filename}`);
}

async function run() {
  console.log('1. Clicking Movie 04 (Nobita and the Castle of the Undersea Devil)...');
  const clickRes = await evalInWebview(`
    (() => {
      const el = Array.from(document.querySelectorAll('h3, h4, p, span'))
        .find(e => (e.innerText || '').includes('Castle of the Undersea'));
      if (el) {
        const card = el.closest('.group');
        if (card) {
          card.click();
          return { clicked: true, text: el.innerText };
        }
      }
      return { clicked: false };
    })()
  `);
  console.log('Click result:', clickRes.result.value);

  // Poll for 8 seconds and log timestamp
  for (let i = 1; i <= 8; i++) {
    await sleep(1000);
    const status = await evalInWebview(`
      (() => {
        const match = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
        const title = document.querySelector('h1, h2, h3')?.innerText;
        return {
          second: ${i},
          title,
          time: match ? match[0] : '00:00',
          hasNativePlayerClass: document.body.classList.contains('has-native-player')
        };
      })()
    `);
    console.log(`[Playback Status ${i}s]:`, status.result.value);
  }

  takeScreenshot('screen_movie4_live_playing.png');
}

run().catch(console.error);
