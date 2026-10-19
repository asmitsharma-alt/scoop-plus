const { chromium } = require('playwright');

async function verifyProd() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  console.log('--- Testing live production: https://scoop-plus.vercel.app ---');
  await page.goto('https://scoop-plus.vercel.app', { waitUntil: 'networkidle' });

  // 1. Check Nobita's Dinosaur
  const searchBtn = page.locator('button[aria-label="Search"], button:has-text("Search")').first();
  if (await searchBtn.isVisible()) await searchBtn.click();
  await page.waitForTimeout(500);

  const searchInput = page.locator('input[placeholder*="Search"]');
  await searchInput.fill("Nobita's Dinosaur");
  await page.waitForTimeout(1000);

  const dinoCard = page.locator('div:has-text("Nobita\'s Dinosaur")').last();
  await dinoCard.click();
  await page.waitForTimeout(1500);

  const dinoLogo = page.locator('div.absolute.top-0 img[src*="logo"]').first();
  const dinoVisible = await dinoLogo.isVisible();
  const dinoSrc = await dinoLogo.getAttribute('src');
  console.log("Prod Nobita's Dinosaur Logo:", { visible: dinoVisible, src: dinoSrc });

  // 2. Check Chhota Bheem
  await page.goto('https://scoop-plus.vercel.app', { waitUntil: 'networkidle' });
  const searchBtn2 = page.locator('button[aria-label="Search"], button:has-text("Search")').first();
  if (await searchBtn2.isVisible()) await searchBtn2.click();
  await page.waitForTimeout(500);

  const searchInput2 = page.locator('input[placeholder*="Search"]');
  await searchInput2.fill("Chhota Bheem");
  await page.waitForTimeout(1000);

  const bheemCard = page.locator('div:has-text("Chhota Bheem")').last();
  await bheemCard.click();
  await page.waitForTimeout(1500);

  const bheemLogo = page.locator('div.absolute.top-0 img[src*="logo"]').first();
  const bheemVisible = await bheemLogo.isVisible();
  const bheemSrc = await bheemLogo.getAttribute('src');
  console.log("Prod Chhota Bheem Logo:", { visible: bheemVisible, src: bheemSrc });

  await browser.close();
  if (dinoVisible && bheemVisible) {
    console.log('✅ ALL PRODUCTION LOGO TESTS PASSED!');
  } else {
    process.exit(1);
  }
}

verifyProd().catch(e => {
  console.error(e);
  process.exit(1);
});
