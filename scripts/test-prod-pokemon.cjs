const { chromium } = require('playwright');

(async () => {
  console.log('Testing live production Pokemon playback on https://scoop-plus.vercel.app/?franchise=pokemon&s=1&e=1');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto('https://scoop-plus.vercel.app/?franchise=pokemon&s=1&e=1', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(4000);

  const evaluation = await page.evaluate(() => {
    const video = document.querySelector('video');
    const iframe = document.querySelector('iframe');
    return {
      hasVideo: !!video,
      hasIframe: !!iframe,
      videoSrc: video ? video.currentSrc || video.src : null,
      readyState: video ? video.readyState : null,
      duration: video ? video.duration : null,
      error: video && video.error ? video.error.message || video.error.code : null,
      iframeSrc: iframe ? iframe.src : null
    };
  });

  console.log('Production Evaluation:', evaluation);
  await browser.close();

  if (evaluation.hasVideo && !evaluation.hasIframe) {
    console.log('SUCCESS: Live production is playing Pokemon in the custom video player without Google Drive fallback!');
  } else {
    console.log('FAIL or Still Pending: ', evaluation);
  }
})();
