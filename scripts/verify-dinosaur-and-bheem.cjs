const { chromium } = require('playwright');
const http = require('http');
const path = require('path');
const fs = require('fs');

function startServer(port = 4175) {
  const mimeTypes = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
  };

  const distDir = path.resolve(__dirname, '../dist');
  const server = http.createServer((req, res) => {
    let filePath = path.join(distDir, req.url.split('?')[0]);
    if (filePath.endsWith('/') || !path.extname(filePath)) {
      filePath = path.join(distDir, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';

    fs.readFile(filePath, (err, content) => {
      if (err) {
        fs.readFile(path.join(distDir, 'index.html'), (err2, fallback) => {
          if (err2) {
            res.writeHead(404);
            res.end('Not Found');
          } else {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(fallback);
          }
        });
      } else {
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
      }
    });
  });

  return new Promise((resolve) => {
    server.listen(port, () => resolve(server));
  });
}

async function run() {
  console.log('--- Starting verification test server on port 4175 ---');
  const server = await startServer(4175);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const results = [];
  function check(name, pass, detail) {
    results.push({ name, pass, detail });
    console.log(`${pass ? '✅ [PASS]' : '❌ [FAIL]'} ${name}: ${detail}`);
  }

  try {
    await page.goto('http://localhost:4175/', { waitUntil: 'networkidle' });

    // 1. Test Nobita's Dinosaur (1980) or New Dinosaur (2020) via search
    console.log('\n--- Testing Doraemon: Nobita\'s Dinosaur Player Logo ---');
    const searchBtn = page.locator('button[aria-label="Search"], button:has-text("Search")').first();
    if (await searchBtn.isVisible()) {
      await searchBtn.click();
    } else {
      // Look for search input directly or press hotkey
      const input = page.locator('input[placeholder*="Search"]');
      if (await input.isVisible()) await input.fill('Nobita\'s Dinosaur');
    }
    await page.waitForTimeout(500);

    const searchInput = page.locator('input[placeholder*="Search"]');
    if (await searchInput.isVisible()) {
      await searchInput.fill("Nobita's Dinosaur");
      await page.waitForTimeout(800);

      const dinoCard = page.locator('div:has-text("Nobita\'s Dinosaur")').last();
      await dinoCard.waitFor({ timeout: 5000 });
      await dinoCard.click();
      await page.waitForTimeout(1000);

      const logoImg = page.locator('div.absolute.top-0 img[src*="logo"]').first();
      const isLogoVisible = await logoImg.isVisible();
      const logoSrc = await logoImg.getAttribute('src');
      check("Nobita's Dinosaur Player Logo Rendered", isLogoVisible, `Logo src: ${logoSrc}`);

      // Close player (Back button)
      const backBtn = page.locator('div.absolute.top-0 button:has-text("Back")').first();
      await backBtn.click();
      await page.waitForTimeout(600);
    }

    // 2. Test Chhota Bheem Player Logo
    console.log('\n--- Testing Chhota Bheem Player Logo ---');
    await page.goto('http://localhost:4175/', { waitUntil: 'networkidle' });
    const searchBtn2 = page.locator('button[aria-label="Search"], button:has-text("Search")').first();
    if (await searchBtn2.isVisible()) {
      await searchBtn2.click();
    }
    await page.waitForTimeout(500);

    const searchInput2 = page.locator('input[placeholder*="Search"]');
    await searchInput2.waitFor({ timeout: 5000 });
    await searchInput2.fill("Chhota Bheem");
    await page.waitForTimeout(800);

    const bheemCard = page.locator('div:has-text("Chhota Bheem")').last();
    await bheemCard.waitFor({ timeout: 5000 });
    await bheemCard.click();
    await page.waitForTimeout(1000);

    const bheemLogoImg = page.locator('div.absolute.top-0 img[src*="logo"]').first();
    const isBheemLogoVisible = await bheemLogoImg.isVisible();
    const bheemLogoSrc = await bheemLogoImg.getAttribute('src');
    check("Chhota Bheem Player Logo Rendered", isBheemLogoVisible, `Logo src: ${bheemLogoSrc}`);

  } catch (err) {
    console.error('Test error:', err);
    check('Test Execution', false, err.message);
  } finally {
    await browser.close();
    server.close();
  }

  const passed = results.filter(r => r.pass).length;
  console.log(`\n===========================================`);
  console.log(`TESTS PASSED: ${passed} / ${results.length}`);
  console.log(`===========================================`);
  if (passed !== results.length) {
    process.exit(1);
  }
}

run();
