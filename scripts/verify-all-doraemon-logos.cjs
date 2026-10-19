const { chromium } = require('playwright');
const http = require('http');
const path = require('path');
const fs = require('fs');

function startServer(port = 4178) {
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
  console.log('--- Starting verification test server on port 4178 ---');
  const server = await startServer(4178);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const results = [];
  function check(name, pass, detail) {
    results.push({ name, pass, detail });
    console.log(`${pass ? '✅ [PASS]' : '❌ [FAIL]'} ${name}: ${detail}`);
  }

  // Sample tests across eras
  const testMovies = [
    { search: "Birth of Doraemon", expectedLogo: "logo_doraemon_movie_1.png" },
    { search: "Undersea Devil", expectedLogo: "logo_doraemon_movie_3.png" },
    { search: "Animal Planet", expectedLogo: "logo_doraemon_movie_8.png" },
    { search: "Galaxy Super-Express", expectedLogo: "logo_doraemon_movie_14.png" },
    { search: "Legend of the Sun King", expectedLogo: "logo_doraemon_movie_18.png" },
    { search: "Treasure Island", expectedLogo: "logo_doraemon_movie_33.png" },
    { search: "Earth Symphony", expectedLogo: "logo_doraemon_movie_38.png" },
    { search: "Stand By Me 1", expectedLogo: "stand_by_me_doraemon_1_logo_en.png" }
  ];

  try {
    for (const movie of testMovies) {
      await page.goto('http://localhost:4178/', { waitUntil: 'networkidle' });
      const searchBtn = page.locator('button[aria-label="Search"], button:has-text("Search")').first();
      if (await searchBtn.isVisible()) {
        await searchBtn.click();
      }
      await page.waitForTimeout(400);

      const searchInput = page.locator('input[placeholder*="Search"]');
      await searchInput.waitFor({ timeout: 5000 });
      await searchInput.fill(movie.search);
      await page.waitForTimeout(800);

      const card = page.locator(`div:has-text("${movie.search}")`).last();
      await card.waitFor({ timeout: 5000 });
      await card.click();
      await page.waitForTimeout(1000);

      const logoImg = page.locator('div.absolute.top-0 img[src*="logo"]').first();
      const isLogoVisible = await logoImg.isVisible();
      const logoSrc = await logoImg.getAttribute('src');
      const matchesExpected = logoSrc && logoSrc.includes(movie.expectedLogo);

      check(
        `Movie: ${movie.search}`,
        isLogoVisible && matchesExpected,
        `Logo visible: ${isLogoVisible}, src: ${logoSrc}`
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
  console.log(`DORAEMON MOVIE LOGO TESTS PASSED: ${passed} / ${results.length}`);
  console.log(`===========================================`);
  if (passed !== results.length) {
    process.exit(1);
  }
}

run();
