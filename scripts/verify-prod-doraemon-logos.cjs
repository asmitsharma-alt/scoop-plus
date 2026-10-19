const { chromium } = require('playwright');

async function testLiveDoraemonLogos() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  console.log('--- Verifying Doraemon movie logos on live production: https://scoop-plus.vercel.app ---');

  const testList = [
    { search: "Birth of Doraemon", file: "logo_doraemon_movie_1.png" },
    { search: "Castle of the Undersea Devil", file: "logo_doraemon_movie_3.png" },
    { search: "Dorabian Nights", file: "logo_doraemon_movie_9.png" },
    { search: "Legend of the Sun King", file: "logo_doraemon_movie_18.png" },
    { search: "Secret Gadget Museum", file: "logo_doraemon_movie_29.png" },
    { search: "Earth Symphony", file: "logo_doraemon_movie_38.png" }
  ];

  let passed = 0;

  for (const item of testList) {
    await page.goto('https://scoop-plus.vercel.app', { waitUntil: 'networkidle' });
    const searchBtn = page.locator('button[aria-label="Search"], button:has-text("Search")').first();
    if (await searchBtn.isVisible()) await searchBtn.click();
    await page.waitForTimeout(400);

    const input = page.locator('input[placeholder*="Search"]');
    await input.waitFor({ timeout: 5000 });
    await input.fill(item.search);
    await page.waitForTimeout(900);

    const card = page.locator(`div:has-text("${item.search}")`).last();
    await card.waitFor({ timeout: 5000 });
    await card.click();
    await page.waitForTimeout(1200);

    const logoImg = page.locator('div.absolute.top-0 img[src*="logo"]').first();
    const visible = await logoImg.isVisible();
    const src = await logoImg.getAttribute('src');

    const ok = visible && src && src.includes(item.file);
    console.log(`${ok ? '✅ [PASS]' : '❌ [FAIL]'} ${item.search} -> Visible: ${visible}, Src: ${src}`);
    if (ok) passed++;
  }

  await browser.close();
  console.log(`\nLIVE PRODUCTION VERIFICATION: ${passed} / ${testList.length} PASSED!`);
  if (passed !== testList.length) process.exit(1);
}

testLiveDoraemonLogos().catch(e => {
  console.error(e);
  process.exit(1);
});
