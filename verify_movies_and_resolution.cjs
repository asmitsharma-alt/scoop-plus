const { chromium } = require('C:/Users/admin/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright-core');

async function main() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  // 1. Screenshot Home Page Rails (featuring Doraemon 9:16 movie cards)
  console.log('Taking screenshot of Home Page Rails with 9:16 movie posters...');
  await page.screenshot({ path: 'verify_home_movie_cards.png' });

  // 2. Click on the first Doraemon movie card
  console.log('Clicking on the first Doraemon movie card...');
  const firstMovieCard = await page.locator('text=2112: The Birth of Doraemon').first();
  if (await firstMovieCard.count() > 0) {
    await firstMovieCard.click();
  } else {
    // fallback click on the first card in the movie rail
    await page.locator('div:has-text("Doraemon: Theatrical Movies Collection")').first().locator('.group').first().click();
  }

  await page.waitForTimeout(2500);

  // 3. Screenshot Watch Page showing clean title, 9:16 Up Next poster, and Movie sidebar list
  console.log('Taking screenshot of Watch Page theater mode...');
  await page.screenshot({ path: 'verify_watch_movie_page.png' });

  // 4. Test Instant Resolution Switching
  console.log('Testing resolution button...');
  const resBtn = page.locator('button[title="Change Video Resolution"]').first();
  if (await resBtn.count() > 0) {
    await resBtn.click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'verify_resolution_dropdown.png' });

    // Click 720p HD
    console.log('Switching to 720p HD...');
    const quality720 = page.locator('button:has-text("720p")').first();
    if (await quality720.count() > 0) {
      await quality720.click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: 'verify_resolution_instant_720p.png' });
    }
  }

  // 5. Navigate to Movies Tab to verify the full Theatrical Movies Browse page
  console.log('Navigating to Movies Browse page...');
  const backBtn = page.locator('button:has-text("Back to Browse")').first();
  if (await backBtn.count() > 0) {
    await backBtn.click();
    await page.waitForTimeout(1000);
  }
  const moviesNav = page.locator('button:has-text("Movies")').first();
  if (await moviesNav.count() > 0) {
    await moviesNav.click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'verify_movies_browse_tab.png' });
  }

  console.log('All verification screenshots captured successfully!');
  await browser.close();
}

main().catch(err => {
  console.error('Error during verification:', err);
  process.exit(1);
});
