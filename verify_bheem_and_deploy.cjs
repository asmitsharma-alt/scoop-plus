const { chromium } = require('C:/Users/admin/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright-core');

async function main() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // 1. Scroll down to Chhota Bheem Rail on Home Page
  console.log('Locating Chhota Bheem rail on Home page...');
  const bheemRail = page.locator('text=Chhota Bheem: Feature-Length Blockbusters').first();
  if (await bheemRail.count() > 0) {
    await bheemRail.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'verify_bheem_rail_home.png' });
    console.log('Saved verify_bheem_rail_home.png');
  }

  // 2. Navigate to Movies tab
  console.log('Navigating to Movies tab...');
  const moviesNav = page.locator('button:has-text("Movies")').first();
  if (await moviesNav.count() > 0) {
    await moviesNav.click();
    await page.waitForTimeout(1500);

    const bheemMovieHeader = page.locator('text=Chhota Bheem: Epic Blockbuster Films').first();
    if (await bheemMovieHeader.count() > 0) {
      await bheemMovieHeader.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
    }
    await page.screenshot({ path: 'verify_bheem_movies_tab.png' });
    console.log('Saved verify_bheem_movies_tab.png');
  }

  // 3. Click on one Chhota Bheem movie to verify WatchPage details
  console.log('Clicking on Mayanagari movie...');
  const movieCard = page.locator('text=Chhota Bheem & Krishna: Mayanagari').first();
  if (await movieCard.count() > 0) {
    await movieCard.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'verify_bheem_watch_page.png' });
    console.log('Saved verify_bheem_watch_page.png');
  }

  await browser.close();
  console.log('Chhota Bheem verification completed successfully!');
}

main().catch(err => {
  console.error('Error during verification:', err);
  process.exit(1);
});
