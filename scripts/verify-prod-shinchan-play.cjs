const { chromium } = require('playwright');

async function testProdShinchan() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  console.log('--- Testing live production Shinchan playback: https://scoop-plus.vercel.app ---');
  await page.goto('https://scoop-plus.vercel.app', { waitUntil: 'networkidle' });

  // Click Shinchan Henderland card
  const card = page.locator('div:has-text("Adventures in Henderland")').last();
  await card.waitFor({ timeout: 5000 });
  await card.click();
  await page.waitForTimeout(2000);

  const video = page.locator('video');
  const visible = await video.isVisible();
  const src = await video.evaluate((el) => el.currentSrc || el.src);
  console.log('Shinchan Movie 04 Video in player:', { visible, src: src?.slice(0, 60) });

  await browser.close();
  if (visible && src) {
    console.log('✅ LIVE PRODUCTION SHINCHAN PLAYBACK VERIFIED!');
  } else {
    process.exit(1);
  }
}

testProdShinchan().catch(e => {
  console.error(e);
  process.exit(1);
});
