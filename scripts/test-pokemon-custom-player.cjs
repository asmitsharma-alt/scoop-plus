const { chromium } = require('playwright');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

async function testPokemonCustomPlayer() {
  console.log('=======================================================');
  console.log('🧪 VERIFYING POKEMON PLAYBACK IN CUSTOM VIDEO PLAYER');
  console.log('=======================================================\n');

  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });

  const testCases = [
    { name: 'Pokemon S1 E1', url: 'http://localhost:3000/?franchise=pokemon&s=1&e=1' },
    { name: 'Pokemon S1 E2', url: 'http://localhost:3000/?franchise=pokemon&s=1&e=2' },
    { name: 'Pokemon S1 E3', url: 'http://localhost:3000/?franchise=pokemon&s=1&e=3' },
    { name: 'Pokemon S2 E1', url: 'http://localhost:3000/?franchise=pokemon&s=2&e=1' },
    { name: 'Pokemon S3 E1', url: 'http://localhost:3000/?franchise=pokemon&s=3&e=1' },
    { name: 'Pokemon S4 E1', url: 'http://localhost:3000/?franchise=pokemon&s=4&e=1' }
  ];

  let passed = 0;

  for (const tc of testCases) {
    console.log(`▶ Testing ${tc.name} [${tc.url}]...`);
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 }
    });

    try {
      await page.goto(tc.url, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(3000);

      const state = await page.evaluate(async () => {
        const v = document.querySelector('video');
        const iframe = document.querySelector('iframe');
        const errorModal = document.querySelector('h3');

        if (v) {
          v.muted = true;
          try { await v.play(); } catch (_) {}
          // Wait up to 2s
          for (let i = 0; i < 10; i++) {
            if (v.duration > 0 && v.readyState >= 2) break;
            await new Promise(r => setTimeout(r, 200));
          }
        }

        return {
          hasVideo: Boolean(v),
          hasIframe: Boolean(iframe),
          iframeSrc: iframe ? iframe.src : null,
          videoSrc: v ? v.src : null,
          duration: v ? v.duration : 0,
          currentTime: v ? v.currentTime : 0,
          readyState: v ? v.readyState : 0,
          paused: v ? v.paused : true,
          videoWidth: v ? v.videoWidth : 0,
          videoHeight: v ? v.videoHeight : 0,
          error: v && v.error ? { code: v.error.code, message: v.error.message } : null,
          modalNotice: errorModal ? errorModal.innerText : null
        };
      });

      console.log(`   State:`, {
        hasVideo: state.hasVideo,
        hasIframe: state.hasIframe,
        duration: state.duration ? `${state.duration.toFixed(1)}s` : '0',
        readyState: state.readyState,
        resolution: state.videoWidth ? `${state.videoWidth}x${state.videoHeight}` : 'none',
        error: state.error,
        videoSrc: state.videoSrc?.slice(0, 70) + '...'
      });

      if (state.hasIframe) {
        throw new Error(`Fell back to Google Drive iframe! Src: ${state.iframeSrc}`);
      }

      if (!state.hasVideo) {
        throw new Error(`Video element not found in DOM`);
      }

      if (state.error) {
        throw new Error(`Video error encountered: ${JSON.stringify(state.error)}`);
      }

      if (state.duration <= 0) {
        throw new Error(`Invalid video duration: ${state.duration}`);
      }

      console.log(`   ✅ PASS: ${tc.name} is playing directly in the Custom Video Player!`);
      passed++;
    } catch (err) {
      console.error(`   ❌ FAIL: ${err.message}`);
    } finally {
      await page.close();
    }
  }

  await browser.close();

  console.log(`\n=======================================================`);
  console.log(`🏁 POKEMON CUSTOM PLAYER TEST RESULTS:`);
  console.log(`   Passed: ${passed} / ${testCases.length}`);
  console.log(`=======================================================`);

  if (passed !== testCases.length) {
    process.exit(1);
  }
}

testPokemonCustomPlayer().catch(err => {
  console.error(err);
  process.exit(1);
});
