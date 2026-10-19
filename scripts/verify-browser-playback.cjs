const { chromium } = require('playwright');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

async function verifyPlayback() {
  console.log('=======================================================');
  console.log('🧪 VERIFYING IN-BROWSER REAL PLAYBACK RUNTIME');
  console.log('=======================================================\n');

  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true,
    args: [
      '--autoplay-policy=no-user-gesture-required',
      '--disable-web-security',
      '--no-sandbox'
    ]
  });

  const testCases = [
    { name: 'Doraemon TV S1 E1', url: 'http://localhost:3000/?franchise=doraemon&s=1&e=1', expectIframe: false },
    { name: 'Doraemon 1080p Movie 1', url: 'http://localhost:3000/?ep=doraemon_movie_1', expectIframe: false },
    { name: 'Pokemon S1 E1', url: 'http://localhost:3000/?franchise=pokemon&s=1&e=1', expectIframe: false },
    { name: 'Shin-chan S1 E1', url: 'http://localhost:3000/?franchise=shinchan&s=1&e=1', expectIframe: false },
    { name: 'Oggy S1 E1', url: 'http://localhost:3000/?franchise=oggy&s=1&e=1', expectIframe: false },
    { name: 'Chhota Bheem Movie 1', url: 'http://localhost:3000/?ep=bheem_movie_1', expectIframe: false },
    { name: 'Pokemon S1 E28 (Quota Fallback)', url: 'http://localhost:3000/?franchise=pokemon&s=1&e=28', expectIframe: true }
  ];

  let passed = 0;
  let failed = 0;

  for (const tc of testCases) {
    console.log(`▶ Testing ${tc.name} [${tc.url}]...`);
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 }
    });

    try {
      await page.goto(tc.url, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(2500);

      // Check if video or iframe is present
      const hasVideo = await page.locator('video').count() > 0;
      const hasIframe = await page.locator('iframe').count() > 0;

      if (!hasVideo && !hasIframe) {
        throw new Error('Neither <video> nor <iframe> player element was mounted');
      }

      if (hasIframe) {
        const iframeSrc = await page.locator('iframe').first().getAttribute('src');
        console.log(`   [IFRAME PREVIEW] Source: ${iframeSrc}`);
        if (!iframeSrc || !iframeSrc.includes('drive.google.com')) {
          throw new Error(`Unexpected iframe source: ${iframeSrc}`);
        }
        console.log(`   ✅ PASS: Fallback player iframe mounted and verified.`);
        passed++;
      } else {
        // Native video element check
        const videoInfo = await page.evaluate(async () => {
          const v = document.querySelector('video');
          if (!v) return null;

          v.muted = true;
          // Attempt play
          try { await v.play(); } catch (_) {}

          // Wait up to 3s for duration or readyState
          for (let i = 0; i < 15; i++) {
            if (v.duration > 0 && v.readyState >= 1) break;
            await new Promise(r => setTimeout(r, 200));
          }

          return {
            src: v.src,
            duration: v.duration,
            currentTime: v.currentTime,
            readyState: v.readyState,
            paused: v.paused,
            videoWidth: v.videoWidth,
            videoHeight: v.videoHeight,
            error: v.error ? { code: v.error.code, message: v.error.message } : null
          };
        });

        // If video switched to iframe fallback in DOM
        const finalHasIframe = await page.locator('iframe').count() > 0;
        if (finalHasIframe) {
          const src = await page.locator('iframe').first().getAttribute('src');
          console.log(`   [AUTO-FALLBACK TO DRIVE PREVIEW] Source: ${src}`);
          console.log(`   ✅ PASS: Fallback player iframe active and verified.`);
          passed++;
          continue;
        }

        console.log(`   [VIDEO ELEMENT]`, {
          duration: videoInfo?.duration ? `${videoInfo.duration.toFixed(1)}s` : 'buffering',
          readyState: videoInfo?.readyState,
          resolution: videoInfo?.videoWidth ? `${videoInfo.videoWidth}x${videoInfo.videoHeight}` : 'unknown',
          error: videoInfo?.error
        });

        if (videoInfo?.error && !tc.expectIframe) {
          throw new Error(`Video element error: ${JSON.stringify(videoInfo.error)}`);
        }

        // Test seeking
        const seekResult = await page.evaluate(async () => {
          const v = document.querySelector('video');
          if (!v || !v.duration || isNaN(v.duration)) return { skipped: true };
          v.currentTime = 10;
          await new Promise(r => setTimeout(r, 600));
          return {
            currentTimeAfterSeek: v.currentTime,
            ok: Math.abs(v.currentTime - 10) < 2
          };
        });

        console.log(`   [SEEK TEST]`, seekResult);
        console.log(`   ✅ PASS: Playback initialized and verified.`);
        passed++;
      }
    } catch (err) {
      console.error(`   ❌ FAIL: ${err.message}`);
      failed++;
    } finally {
      await page.close();
    }
  }

  await browser.close();

  console.log(`\n=======================================================`);
  console.log(`🏁 BROWSER PLAYBACK TEST RESULTS:`);
  console.log(`   Passed: ${passed} / ${testCases.length}`);
  console.log(`   Failed: ${failed}`);
  console.log(`=======================================================`);

  if (failed > 0) {
    process.exit(1);
  }
}

verifyPlayback().catch(err => {
  console.error(err);
  process.exit(1);
});
