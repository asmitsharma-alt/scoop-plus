const { chromium } = require('C:/Users/admin/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright-core');

async function main() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // 1. Scroll to Pokémon rail
  console.log('Locating Pokémon rail...');
  const pokeRail = page.locator('text=Pokémon: Indigo League Classics').first();
  if (await pokeRail.count() > 0) {
    await pokeRail.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'verify_named_pokemon_rail.png' });
    console.log('Saved verify_named_pokemon_rail.png');
  }

  // 2. Scroll to Shin-chan rail
  console.log('Locating Shin-chan rail...');
  const shinRail = page.locator('text=Crayon Shin-chan: Laugh-Out-Loud Episodes').first();
  if (await shinRail.count() > 0) {
    await shinRail.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'verify_named_shinchan_rail.png' });
    console.log('Saved verify_named_shinchan_rail.png');
  }

  // 3. Scroll to Doraemon TV rail
  console.log('Locating Doraemon TV rail...');
  const doraRail = page.locator('text=Doraemon: Magical 22nd Century Inventions').first();
  if (await doraRail.count() > 0) {
    await doraRail.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'verify_named_doraemon_rail.png' });
    console.log('Saved verify_named_doraemon_rail.png');
  }

  // 4. Click first Pokémon episode to check Watch Page
  console.log('Clicking on Pokémon Episode 1 card...');
  const pokeCard = page.locator('text=Pokémon - I Choose You!').first();
  if (await pokeCard.count() > 0) {
    await pokeCard.click();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: 'verify_named_watch_page.png' });
    console.log('Saved verify_named_watch_page.png');
  }

  await browser.close();
  console.log('Verification completed successfully!');
}

main().catch(err => {
  console.error('Error during verification:', err);
  process.exit(1);
});
