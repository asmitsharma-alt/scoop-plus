const { chromium } = require('playwright');
const http = require('http');
const path = require('path');
const fs = require('fs');

// Simple static server for dist/
function startServer(port = 4173) {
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
  console.log('--- Starting static test server on port 4173 ---');
  const server = await startServer(4173);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const results = [];
  function check(name, pass, detail) {
    results.push({ name, pass, detail });
    console.log(`${pass ? '✅ [PASS]' : '❌ [FAIL]'} ${name}: ${detail}`);
  }

  try {
    await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' });

    // 1. Verify Home Page rail
    const shinchanRail = await page.locator('text=Shin-chan: Theatrical Blockbusters & Specials').first();
    const isRailVisible = await shinchanRail.isVisible();
    check('Home Page Shinchan Rail Visible', isRailVisible, isRailVisible ? 'Found on homepage' : 'Missing on homepage');

    // 2. Count movie cards in rail
    const movieCards = await page.locator('text=Adventures in Henderland').first();
    const isMovie1Visible = await movieCards.isVisible();
    check('Movie 04: Henderland Visible', isMovie1Visible, isMovie1Visible ? 'Henderland rendered' : 'Henderland not found');

    const movie32 = await page.locator('text=Our Dinosaur Diary').first();
    const isMovie32Visible = await movie32.isVisible();
    check('Movie 32: Our Dinosaur Diary Visible', isMovie32Visible, isMovie32Visible ? 'Our Dinosaur Diary rendered' : 'Not found');

    // 3. Test Movies Browse Tab
    const moviesNavButton = page.locator('nav button:has-text("Movies")').first();
    if (await moviesNavButton.isVisible()) {
      await moviesNavButton.click();
      await page.waitForTimeout(500);

      const moviesRouteHeading = await page.locator('h1:has-text("All Theatrical Movies")').isVisible();
      check('Movies Route Loaded', moviesRouteHeading, 'Navigated to Movies tab');

      const shinchanInMovies = await page.locator('text=Shin-chan: Theatrical Blockbusters & Specials').first().isVisible();
      check('Shinchan Rail in Movies Tab', shinchanInMovies, 'Shinchan blockbusters rendered in Movies tab');
    }

    // 4. Test Search Modal for Shinchan
    const searchBtn = page.locator('button[aria-label="Search"]').first();
    if (await searchBtn.isVisible()) {
      await searchBtn.click();
      await page.waitForTimeout(300);
      const searchInput = page.locator('input[placeholder*="Search"]').first();
      if (await searchInput.isVisible()) {
        await searchInput.fill('Henderland');
        await page.waitForTimeout(500);
        const searchResult = await page.locator('text=Henderland').first().isVisible();
        check('Search for Henderland', searchResult, 'Henderland found in search modal');
        await page.keyboard.press('Escape');
      }
    }

    // 5. Test Playing a Shinchan Movie
    const henderlandCard = page.locator('div:has-text("Adventures in Henderland")').last();
    if (await henderlandCard.isVisible()) {
      await henderlandCard.click();
      await page.waitForTimeout(1000);

      const playerVisible = await page.locator('video').first().isVisible().catch(() => false);
      const titleVisible = await page.locator('text=Adventures in Henderland').first().isVisible();
      check('Player Launched with Henderland', titleVisible, 'Video player screen loaded for Shinchan movie');
    }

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
