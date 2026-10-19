const { chromium } = require('C:/Users/admin/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright-core');

async function testProd() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('Navigating to production: https://scoop-plus.vercel.app...');
  await page.goto('https://scoop-plus.vercel.app', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // Take production screenshot
  await page.screenshot({ path: 'verify_prod_live.png' });
  console.log('Production screenshot saved to verify_prod_live.png');

  await browser.close();
}

testProd().catch(err => {
  console.error('Prod test error:', err);
  process.exit(1);
});
