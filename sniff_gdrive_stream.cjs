const { chromium } = require('C:/Users/admin/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright-core');

async function sniff() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  page.on('request', req => {
    const u = req.url();
    if (u.includes('videoplayback') || u.includes('stream') || u.includes('drive.google.com') || u.includes('googlevideo.com') || u.includes('video')) {
      console.log('[SNIFF REQ]:', req.method(), u.slice(0, 120));
    }
  });

  page.on('response', res => {
    const u = res.url();
    if (u.includes('videoplayback') || u.includes('googlevideo.com')) {
      console.log('[SNIFF RES]:', res.status(), res.headers()['content-type'], u.slice(0, 120));
    }
  });

  console.log('Navigating to Google Drive preview...');
  await page.goto('https://drive.google.com/file/d/1Xh3ivVSmdsOrb5g8MLncwjzQg8NVwop7/preview', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  console.log('Clicking center to play...');
  await page.mouse.click(640, 400);

  await page.waitForTimeout(6000);

  // Check all video elements on the page
  const videoSrcs = await page.evaluate(() => {
    const videos = Array.from(document.querySelectorAll('video'));
    return videos.map(v => ({
      src: v.src,
      currentSrc: v.currentSrc,
      paused: v.paused,
      currentTime: v.currentTime,
      duration: v.duration
    }));
  });

  console.log('\n--- VIDEO ELEMENTS FOUND ON PREVIEW PAGE ---');
  console.log(JSON.stringify(videoSrcs, null, 2));

  await browser.close();
}

sniff();
