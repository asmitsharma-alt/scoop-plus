import { evalInWebview } from './cdp_eval.mjs';

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function run() {
  console.log('1. Selecting Doraemon Theatrical Movies...');
  const catRes = await evalInWebview(`
    (() => {
      // Find franchise or category button for movies
      const movieBtn = Array.from(document.querySelectorAll('button, div')).find(b => {
        const t = (b.innerText || '').toLowerCase();
        return t === 'doraemon movies' || t.includes('theatrical films') || t.includes('movies (');
      });
      if (movieBtn) {
        movieBtn.click();
        return { clicked: true, text: movieBtn.innerText };
      }
      return { clicked: false };
    })()
  `);
  console.log('Category select:', catRes.result.value);
  await sleep(1000);

  console.log('2. Clicking Castle of the Undersea Devil card...');
  const cardRes = await evalInWebview(`
    (() => {
      const el = Array.from(document.querySelectorAll('h3, h4, p, span, div'))
        .find(e => (e.innerText || '').includes('Castle of the Undersea'));
      if (el) {
        const card = el.closest('.group') || el.closest('[class*="cursor-pointer"]') || el;
        card.click();
        return { clicked: true, text: el.innerText };
      }
      return { clicked: false };
    })()
  `);
  console.log('Card click:', cardRes.result.value);
  await sleep(1500);

  // If in details modal, click Watch Now
  const playBtnRes = await evalInWebview(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => {
        const t = (b.innerText || '').toLowerCase();
        return t.includes('watch') || t.includes('play') || t.includes('stream');
      });
      if (btn) {
        btn.click();
        return { clicked: true, text: btn.innerText };
      }
      return { clicked: false };
    })()
  `);
  console.log('Watch Now click:', playBtnRes.result.value);
  await sleep(3500);

  // Poll player status
  console.log('3. Polling Player Status and Audio Tracks...');
  for (let i = 1; i <= 5; i++) {
    await sleep(1000);
    const status = await evalInWebview(`
      (() => {
        const match = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
        const title = document.querySelector('h1, h2, h3')?.innerText;
        const audioBtn = document.querySelector('button[aria-label="Audio Language"]');
        const playBtn = document.querySelector('button[aria-label="Play"]');
        const pauseBtn = document.querySelector('button[aria-label="Pause"]');
        return {
          second: ${i},
          title,
          time: match ? match[0] : '00:00',
          hasAudioBtn: !!audioBtn,
          isPlaying: !!pauseBtn
        };
      })()
    `);
    console.log(`[Status ${i}s]:`, status.result.value);
  }

  // 4. Test Audio Sheet if available
  console.log('4. Testing Audio Sheet...');
  const audioSheetRes = await evalInWebview(`
    (() => {
      const audioBtn = document.querySelector('button[aria-label="Audio Language"]');
      if (audioBtn) {
        audioBtn.click();
        return { clicked: true };
      }
      return { clicked: false };
    })()
  `);
  console.log('Audio button clicked:', audioSheetRes.result.value);
  await sleep(600);

  const tracksRes = await evalInWebview(`
    (() => {
      const sheet = document.querySelector('div[class*="rounded-t-3xl"]');
      const trackBtns = Array.from(document.querySelectorAll('button')).filter(b => {
        const t = b.innerText || '';
        return t.includes('Japanese') || t.includes('Hindi');
      }).map(b => b.innerText.trim());

      return {
        sheetOpen: !!sheet,
        tracks: trackBtns
      };
    })()
  `);
  console.log('Audio Sheet Tracks:', tracksRes.result.value);

  // Close sheet with back navigation
  console.log('5. Testing Hardware Back closes Audio Sheet...');
  const backRes = await evalInWebview(`
    (() => {
      const handled = window.handleAndroidBack ? window.handleAndroidBack() : false;
      const sheetAfter = !!document.querySelector('div[class*="rounded-t-3xl"]');
      return { handled, sheetClosed: !sheetAfter };
    })()
  `);
  console.log('Back closes sheet:', backRes.result.value);
}

run().catch(console.error);
