const { chromium } = require('playwright');
const http = require('http');
const path = require('path');
const fs = require('fs');

function startServer(port = 4179) {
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
  console.log('--- Testing Mobile Player Refactor on port 4179 ---');
  const server = await startServer(4179);
  const browser = await chromium.launch({ headless: true });
  
  // Mobile viewport test (iPhone/Android width: 390, height: 844)
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  const results = [];
  function check(name, pass, detail) {
    results.push({ name, pass, detail });
    console.log(`${pass ? '✅ [PASS]' : '❌ [FAIL]'} ${name}: ${detail}`);
  }

  try {
    await page.goto('http://localhost:4179/', { waitUntil: 'networkidle' });

    // Click a card to launch the player
    const movieCard = page.locator('div:has-text("Adventures in Henderland")').last();
    await movieCard.waitFor({ timeout: 5000 });
    await movieCard.click();
    await page.waitForTimeout(1000);

    // 1. Verify 1080p FHD resolution badge is completely REMOVED from player
    const resBadgeCount = await page.locator('span:has-text("1080p FHD")').count();
    check('Resolution Badge Removed', resBadgeCount === 0, `1080p FHD badge count: ${resBadgeCount}`);

    // 2. Verify PiP button is NOT in the main mobile toolbar
    const mobilePipCount = await page.locator('.flex.md\\:hidden button[aria-label="Picture in Picture"]').count();
    check('No PiP Button in Mobile Bottom Bar', mobilePipCount === 0, `Mobile bar PiP count: ${mobilePipCount}`);

    // 3. Verify mobile settings button exists and opens the menu
    const settingsBtn = page.locator('.flex.md\\:hidden button[aria-label="Playback Settings"]').first();
    const isSettingsVisible = await settingsBtn.isVisible();
    check('Mobile Settings Button Visible', isSettingsVisible, 'Settings gear visible on mobile');

    await settingsBtn.click();
    await page.waitForTimeout(400);

    // 4. Verify Picture-in-Picture is INSIDE the mobile settings menu
    const pipInsideSettings = page.locator('.md\\:hidden button:has-text("Picture-in-Picture")').first();
    const isPipInsideSettingsVisible = await pipInsideSettings.isVisible();
    check('Picture-in-Picture Inside Settings Menu', isPipInsideSettingsVisible, 'PiP option available inside Settings');

    // 5. Verify Next Episode button is in the lowered thumb row on mobile
    const nextBtn = page.locator('.flex.md\\:hidden button[aria-label="Next Episode"]').first();
    const isNextBtnVisible = await nextBtn.isVisible();
    check('Next Episode in Lower Thumb Row', isNextBtnVisible, 'Next button visible in thumb row');

    // 6. Verify Progress Scrubber Slider is positioned lower between Row 1 and Row 3
    const mobileScrubber = page.locator('.flex.md\\:hidden .group\\/scrub input[type="range"]').first();
    const isScrubberVisible = await mobileScrubber.isVisible();
    check('Lowered Scrubber Slider Visible', isScrubberVisible, 'Scrubber slider visible in mobile layout');

  } catch (err) {
    console.error('Test error:', err);
    check('Test Execution', false, err.message);
  } finally {
    await browser.close();
    server.close();
  }

  const passed = results.filter(r => r.pass).length;
  console.log(`\n===========================================`);
  console.log(`MOBILE REFACTOR TESTS PASSED: ${passed} / ${results.length}`);
  console.log(`===========================================`);
  if (passed !== results.length) {
    process.exit(1);
  }
}

run();
