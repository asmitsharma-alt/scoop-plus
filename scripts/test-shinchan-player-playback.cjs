const { chromium } = require('playwright');
const http = require('http');
const path = require('path');
const fs = require('fs');

function startServer(port = 4180) {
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
  console.log('--- Testing Shinchan Movies Playback in Custom Player ---');
  const server = await startServer(4180);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const testMovies = [
    { title: "Adventures in Henderland", desc: "Movie 04 (549 MB)" },
    { title: "Dark Tama Tama", desc: "Movie 05 (553 MB)" },
    { title: "Villain Aur Dulhan", desc: "Movie 08 (1,016 MB)" },
    { title: "The Adult Empire Strikes Back", desc: "Movie 09 (512 MB)" },
    { title: "The Adventures of Kasukabe Boys", desc: "Movie 12 (368 MB)" },
    { title: "Our Dinosaur Diary", desc: "Movie 32 (964 MB)" }
  ];

  const results = [];
  function check(name, pass, detail) {
    results.push({ name, pass, detail });
    console.log(`${pass ? '✅ [PASS]' : '❌ [FAIL]'} ${name}: ${detail}`);
  }

  try {
    for (const m of testMovies) {
      await page.goto('http://localhost:4180/', { waitUntil: 'networkidle' });

      // Search for the movie
      const searchBtn = page.locator('button[aria-label="Search"], button:has-text("Search")').first();
      if (await searchBtn.isVisible()) await searchBtn.click();
      await page.waitForTimeout(400);

      const input = page.locator('input[placeholder*="Search"]');
      await input.waitFor({ timeout: 5000 });
      await input.fill(m.title);
      await page.waitForTimeout(900);

      const card = page.locator(`div:has-text("${m.title}")`).last();
      await card.waitFor({ timeout: 5000 });
      await card.click();
      await page.waitForTimeout(1500);

      // Check video element
      const video = page.locator('video');
      const isVideoVisible = await video.isVisible();

      // Check current src
      const currentSrc = await video.evaluate((el) => el.currentSrc || el.src);
      const isReady = await video.evaluate((el) => el.readyState >= 1);
      const duration = await video.evaluate((el) => el.duration || 0);

      check(
        `Shinchan Playback: ${m.title}`,
        isVideoVisible && Boolean(currentSrc),
        `${m.desc} | src: ${currentSrc?.slice(0, 50)}... | readyState: ${isReady} | duration: ${duration.toFixed(0)}s`
      );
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
  console.log(`SHINCHAN PLAYBACK TESTS PASSED: ${passed} / ${results.length}`);
  console.log(`===========================================`);
  if (passed !== results.length) {
    process.exit(1);
  }
}

run();
