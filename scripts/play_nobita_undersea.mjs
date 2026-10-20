import { evalInWebview } from './cdp_eval.mjs';

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function run() {
  console.log('1. Pressing Back to return to catalog...');
  await evalInWebview(`window.handleAndroidBack ? window.handleAndroidBack() : false`);
  await sleep(1200);

  console.log('2. Finding and clicking Movie 04 (Castle of the Undersea Devil) card...');
  const clickRes = await evalInWebview(`
    (() => {
      // Find the card where the title specifically mentions Undersea
      const titleEls = Array.from(document.querySelectorAll('h3, h4, p, span')).filter(el => {
        const text = (el.textContent || '').trim();
        return text.includes('Castle of the Undersea Devil') || text.includes('Castle of the Undersea');
      });

      if (titleEls.length > 0) {
        // Pick the innermost element and click its closest card/clickable parent
        const target = titleEls[titleEls.length - 1];
        const card = target.closest('[class*="cursor-pointer"], .group, button') || target;
        card.scrollIntoView({ behavior: 'instant', block: 'center' });
        card.click();
        return { clicked: true, text: target.textContent.trim() };
      }
      return { clicked: false, found: titleEls.length };
    })()
  `);
  console.log('Undersea card click:', clickRes.result.value);
  await sleep(1500);

  // If in details modal, click Watch Now / Play
  const playRes = await evalInWebview(`
    (() => {
      const playBtn = Array.from(document.querySelectorAll('button')).find(b => {
        const t = (b.innerText || '').toLowerCase();
        return t.includes('watch') || t.includes('play') || t.includes('stream');
      });
      if (playBtn) {
        playBtn.click();
        return { clicked: true, text: playBtn.innerText };
      }
      return { clicked: false };
    })()
  `);
  console.log('Watch Now button click:', playRes.result.value);
  await sleep(3500);

  // Poll player status
  console.log('3. Polling Player Status and Audio Tracks for Undersea Movie...');
  for (let i = 1; i <= 6; i++) {
    await sleep(1000);
    const status = await evalInWebview(`
      (() => {
        const match = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
        const title = document.querySelector('h1, h2, h3')?.innerText;
        const audioBtn = document.querySelector('button[aria-label="Audio Language"]');
        const playBtn = document.querySelector('button[aria-label="Play"]');
        const pauseBtn = document.querySelector('button[aria-label="Pause"]');
        const audioBadge = document.querySelector('span[class*="bg-[#CCFF00]"]')?.innerText;

        return {
          second: ${i},
          title,
          time: match ? match[0] : '00:00',
          hasAudioBtn: !!audioBtn,
          isPlaying: !!pauseBtn,
          audioBadge
        };
      })()
    `);
    console.log(`[Status ${i}s]:`, status.result.value);
  }

  // If audio button is present, open bottom sheet and test
  console.log('4. Opening Audio Language Bottom Sheet...');
  const openSheetRes = await evalInWebview(`
    (() => {
      const audioBtn = document.querySelector('button[aria-label="Audio Language"]');
      if (audioBtn) {
        audioBtn.click();
        return { clicked: true };
      }
      return { clicked: false };
    })()
  `);
  console.log('Audio button clicked:', openSheetRes.result.value);
  await sleep(600);

  const sheetRes = await evalInWebview(`
    (() => {
      const sheet = document.querySelector('div[class*="rounded-t-3xl"]');
      const trackBtns = Array.from(document.querySelectorAll('button')).filter(b => {
        const t = b.innerText || '';
        return t.includes('Japanese') || t.includes('Hindi');
      }).map(b => ({
        label: b.innerText.trim(),
        height: Math.round(b.getBoundingClientRect().height)
      }));

      return {
        sheetOpen: !!sheet,
        tracks: trackBtns
      };
    })()
  `);
  console.log('Audio Sheet Tracks:', JSON.stringify(sheetRes.result.value, null, 2));

  // Test selecting Japanese (Original)
  console.log('5. Switching to Japanese (Original)...');
  const selJap = await evalInWebview(`
    (() => {
      const japBtn = Array.from(document.querySelectorAll('button')).find(b => (b.innerText || '').includes('Japanese'));
      if (japBtn) {
        japBtn.click();
        return { clicked: true, text: japBtn.innerText };
      }
      return { clicked: false };
    })()
  `);
  console.log('Japanese selection:', selJap.result.value);
  await sleep(1500);

  // Verify sheet closed and playback continues
  const postTrackStatus = await evalInWebview(`
    (() => {
      const sheet = document.querySelector('div[class*="rounded-t-3xl"]');
      const match = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      const isPauseVisible = !!document.querySelector('button[aria-label="Pause"]');
      return {
        sheetStillOpen: !!sheet,
        time: match ? match[0] : '00:00',
        isPlaying: isPauseVisible
      };
    })()
  `);
  console.log('Post Track Status:', postTrackStatus.result.value);

  // Take live screenshot
  import('child_process').then(cp => {
    cp.execSync('adb shell screencap -p /sdcard/undersea_redesign_live.png');
    cp.execSync('adb pull /sdcard/undersea_redesign_live.png ./undersea_redesign_live.png');
    console.log('Saved screenshot undersea_redesign_live.png');
  });
}

run().catch(console.error);
