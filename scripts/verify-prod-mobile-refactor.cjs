const { chromium } = require('playwright');

async function verifyProdMobile() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });

  console.log('--- Testing Mobile Refactor on live production: https://scoop-plus.vercel.app ---');
  await page.goto('https://scoop-plus.vercel.app', { waitUntil: 'networkidle' });

  // Click first movie card
  const card = page.locator('div:has-text("Adventures in Henderland")').last();
  await card.waitFor({ timeout: 5000 });
  await card.click();
  await page.waitForTimeout(1500);

  // 1. Verify resolution badge removed
  const resBadgeCount = await page.locator('span:has-text("1080p FHD")').count();
  console.log('1. Resolution badge count (should be 0):', resBadgeCount);

  // 2. Verify no PiP in mobile bar
  const mobilePip = await page.locator('.flex.md\\:hidden button[aria-label="Picture in Picture"]').count();
  console.log('2. Mobile bar PiP count (should be 0):', mobilePip);

  // 3. Open settings
  const settingsBtn = page.locator('.flex.md\\:hidden button[aria-label="Playback Settings"]').first();
  await settingsBtn.click();
  await page.waitForTimeout(500);

  // 4. Verify PiP inside settings
  const pipInSettings = await page.locator('.md\\:hidden button:has-text("Picture-in-Picture")').isVisible();
  console.log('3. PiP visible inside settings menu:', pipInSettings);

  // 5. Verify Next Episode button in lower row
  const nextBtn = await page.locator('.flex.md\\:hidden button[aria-label="Next Episode"]').isVisible();
  console.log('4. Next Episode visible in lower row:', nextBtn);

  await browser.close();

  if (resBadgeCount === 0 && mobilePip === 0 && pipInSettings && nextBtn) {
    console.log('✅ ALL LIVE PRODUCTION MOBILE TESTS PASSED!');
  } else {
    process.exit(1);
  }
}

verifyProdMobile().catch(e => {
  console.error(e);
  process.exit(1);
});
