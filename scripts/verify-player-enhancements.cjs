const { chromium } = require('playwright');
const http = require('http');
const path = require('path');
const fs = require('fs');

function startServer(port = 4174) {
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
  console.log('--- Starting verification test server on port 4174 ---');
  const server = await startServer(4174);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const results = [];
  function check(name, pass, detail) {
    results.push({ name, pass, detail });
    console.log(`${pass ? '✅ [PASS]' : '❌ [FAIL]'} ${name}: ${detail}`);
  }

  try {
    await page.goto('http://localhost:4174/', { waitUntil: 'networkidle' });

    // Click Shinchan Henderland movie card to launch player
    const henderlandCard = page.locator('div:has-text("Adventures in Henderland")').last();
    await henderlandCard.waitFor({ timeout: 5000 });
    await henderlandCard.click();
    await page.waitForTimeout(1000);

    // 1. Verify player is open
    const video = page.locator('video');
    const isVideoVisible = await video.isVisible();
    check('Player Launched', isVideoVisible, 'Video player mounted');

    // 2. Verify Transparent Logo in player top header
    const logoImg = page.locator('div.absolute.top-0 img[src*="logo"]').first();
    const isLogoVisible = await logoImg.isVisible();
    check('Transparent Title Logo Rendered', isLogoVisible, 'Logo treatment visible in player top HUD');

    // 3. Verify S1 : E1 is removed from the player overlay
    const s1e1InPlayer = await page.$$eval('.fixed.inset-0 *', els => 
      els.filter(el => el.children.length === 0 && /S\d+\s*:\s*E\d+/.test(el.textContent || '')).length
    );
    check('S1:E1 Badge Removed from Player', s1e1InPlayer === 0, `Player S:E occurrences: ${s1e1InPlayer}`);

    // 4. Verify Next Episode is in Bottom Bar, not Top Bar
    const topBarNext = await page.locator('div.absolute.top-0 button:has-text("Next")').count();
    check('No Next Button in Top Bar', topBarNext === 0, `Top bar Next count: ${topBarNext}`);

    const bottomBarNextCount = await page.locator('div.absolute.bottom-0 button[title*="Next Episode"]').count();
    check('Next Episode in Bottom Bar', bottomBarNextCount > 0, `Bottom bar Next Episode button count: ${bottomBarNextCount}`);

  } catch (err) {
    console.error('Test error:', err);
    check('Test Execution', false, err.message);
  } finally {
    await browser.close();
    server.close();
  }

  const passed = results.filter(r => r.pass).length;
  console.log(`\n===========================================`);
  console.log(`PLAYER UPGRADE TESTS PASSED: ${passed} / ${results.length}`);
  console.log(`===========================================`);
  if (passed !== results.length) {
    process.exit(1);
  }
}

run();
