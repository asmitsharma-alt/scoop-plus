const { chromium } = require('playwright');

(async () => {
  console.log('🚀 Testing SCOOP+ Hybrid AppSail Multi-Audio Playback on Live Production...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
  });
  const page = await context.newPage();

  // Test Movie 01 Nobita's Dinosaur (episodeNumber: 2, id: doraemon_movie_2)
  const url = 'https://scoop-plus.vercel.app/?franchise=doraemon_movies&s=1&e=2&id=doraemon_movie_2';
  console.log(`Navigating to: ${url}`);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

  await page.waitForSelector('video', { timeout: 15000 });
  console.log('✅ Video element found in DOM.');

  // Check audio element
  const audioHandle = await page.$('audio');
  if (!audioHandle) {
    throw new Error('❌ Audio element not found!');
  }
  const audioSrc = await audioHandle.getAttribute('src');
  console.log(`✅ Separate Audio Element src: ${audioSrc}`);

  if (!audioSrc || !audioSrc.includes('catalystappsail.in')) {
    throw new Error(`❌ Audio src does not point to Catalyst AppSail! Found: ${audioSrc}`);
  }

  // Check Play Button and click
  const playBtn = await page.$('button[aria-label="Play Video"]');
  if (playBtn) {
    console.log('Clicking center Play Video button...');
    await playBtn.click();
  }

  // Wait 4 seconds for streams to buffer and advance
  await page.waitForTimeout(4000);

  const playbackMetrics = await page.evaluate(() => {
    const v = document.querySelector('video');
    const a = document.querySelector('audio');
    return {
      vPaused: v ? v.paused : null,
      vTime: v ? v.currentTime : null,
      aPaused: a ? a.paused : null,
      aTime: a ? a.currentTime : null,
      aReady: a ? a.readyState : null,
      vReady: v ? v.readyState : null
    };
  });

  console.log('📊 Playback Metrics:', playbackMetrics);

  // Check for Audio Language button
  const audioBtn = await page.$('button[title="Audio Track (Language)"]');
  if (audioBtn) {
    console.log('✅ Found Audio Track (Language) button! Clicking to test menu...');
    await audioBtn.click();
    await page.waitForTimeout(500);
    const menuText = await page.innerText('.absolute.bottom-12');
    console.log('✅ Audio Menu Content:\n', menuText);
  }

  await page.screenshot({ path: 'scripts/appsail_playback_live.png' });
  console.log('📸 Screenshot saved to scripts/appsail_playback_live.png');

  await browser.close();
  console.log('🎉 Live Hybrid System Verification Complete!');
})();
