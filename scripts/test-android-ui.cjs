// Comprehensive Android UI & Desktop Regression Test Suite
const { chromium } = require('playwright');

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE_URL = 'http://localhost:3000';

const VIEWPORTS = [
  { name: 'Desktop Large', width: 1440, height: 900, isMobile: false },
  { name: 'Desktop Standard', width: 1280, height: 800, isMobile: false },
  { name: 'Android Galaxy S20 / A50', width: 360, height: 780, isMobile: true },
  { name: 'Android Small', width: 320, height: 600, isMobile: true },
  { name: 'iPhone SE / Android Compact', width: 375, height: 667, isMobile: true },
  { name: 'iPhone 13/14 / Pixel standard', width: 390, height: 844, isMobile: true },
  { name: 'Android Pixel 7 / Galaxy S23', width: 412, height: 915, isMobile: true },
  { name: 'Android Max / Pro Max', width: 430, height: 932, isMobile: true },
  { name: 'Android Landscape (360x780)', width: 780, height: 360, isMobile: true },
  { name: 'Android Landscape (390x844)', width: 844, height: 390, isMobile: true },
];

async function runQaSuite() {
  console.log('📱 Starting Android OTT QA Automation Suite...\n');
  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true
  });

  let totalTests = 0;
  let passedTests = 0;
  let failedTests = 0;

  function assert(condition, message) {
    totalTests++;
    if (condition) {
      console.log(`  ✅ ${message}`);
      passedTests++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failedTests++;
    }
  }

  try {
    for (const vp of VIEWPORTS) {
      console.log(`\n==================================================`);
      console.log(`📐 TESTING VIEWPORT: ${vp.name} (${vp.width}x${vp.height})`);
      console.log(`==================================================`);

      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.isMobile
      });
      const page = await context.newPage();

      // Navigate to Home Page
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1000);

      // Check 1: No horizontal page overflow
      const horizontalOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth;
      });
      assert(!horizontalOverflow, `No horizontal page overflow (scrollWidth <= window.innerWidth)`);

      // Check 2: Hero section layout & visibility
      const heroData = await page.evaluate(() => {
        const titleEl = document.querySelector('h1');
        const heroSection = titleEl ? titleEl.closest('div.relative') : document;
        const playBtn = heroSection ? Array.from(heroSection.querySelectorAll('button')).find(b => b.textContent?.includes('Play Now')) : null;
        const trailerBtn = heroSection ? Array.from(heroSection.querySelectorAll('button')).find(b => b.textContent?.includes('Watch Trailer')) : null;
        const listBtn = heroSection ? Array.from(heroSection.querySelectorAll('button')).find(b => b.textContent?.includes('List')) : null;

        if (!titleEl || !playBtn || !trailerBtn || !listBtn) return null;

        const titleRect = titleEl.getBoundingClientRect();
        const playRect = playBtn.getBoundingClientRect();
        const trailerRect = trailerBtn.getBoundingClientRect();
        const listRect = listBtn.getBoundingClientRect();

        return {
          title: {
            text: titleEl.innerText,
            width: titleRect.width,
            height: titleRect.height,
            top: titleRect.top,
            visible: titleRect.height > 0 && titleRect.width > 0
          },
          playBtn: {
            width: playRect.width,
            height: playRect.height,
            left: playRect.left,
            right: playRect.right,
            visible: playRect.height > 0
          },
          trailerBtn: {
            width: trailerRect.width,
            height: trailerRect.height,
            left: trailerRect.left,
            right: trailerRect.right,
            visible: trailerRect.height > 0
          },
          listBtn: {
            width: listRect.width,
            height: listRect.height,
            left: listRect.left,
            right: listRect.right,
            visible: listRect.height > 0
          }
        };
      });

      assert(Boolean(heroData), `Hero section title and buttons exist in DOM`);
      if (heroData) {
        assert(heroData.title.visible && heroData.title.height >= 24, `Hero title "${heroData.title.text.substring(0, 20)}..." is cleanly visible (height: ${Math.round(heroData.title.height)}px)`);
        assert(heroData.playBtn.height >= 40, `Play Now button has touch-accessible height (${Math.round(heroData.playBtn.height)}px)`);
        assert(heroData.playBtn.right <= vp.width + 5, `Play Now button does not extend outside viewport`);
        assert(heroData.trailerBtn.right <= vp.width + 5, `Watch Trailer button does not extend outside viewport`);
        assert(heroData.listBtn.right <= vp.width + 5, `Add to My List button does not extend outside viewport`);

        if (vp.isMobile && vp.width <= 500) {
          assert(heroData.playBtn.width > (vp.width * 0.7), `Mobile Play Now is prominent full-width hero action (${Math.round(heroData.playBtn.width)}px wide)`);
          assert(heroData.trailerBtn.width > 100 && heroData.listBtn.width > 100, `Mobile secondary buttons sit in balanced grid`);
        }
      }

      // Check 3: Click "Play Now" and inspect Video Player
      console.log(`  🎬 Testing Video Player on ${vp.name}...`);
      const playBtn = page.locator('button:has-text("Play Now")').first();
      await playBtn.click();
      await page.waitForTimeout(1500);

      // Verify Watch Page & Video Player loaded
      const playerVisible = await page.locator('video').count() > 0;
      assert(playerVisible, `Native video element loaded successfully`);

      // Check Top HUD on Watch Page
      const hudData = await page.evaluate(() => {
        const backBtn = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('title')?.includes('Back') || b.textContent?.includes('Back'));
        const nextBtn = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('title')?.includes('Next Episode'));
        
        return {
          backBtn: backBtn ? backBtn.getBoundingClientRect() : null,
          nextBtn: nextBtn ? nextBtn.getBoundingClientRect() : null
        };
      });

      if (hudData.backBtn) {
        assert(hudData.backBtn.width >= 32 && hudData.backBtn.height >= 32, `Top HUD Back button touch target is accessible (${Math.round(hudData.backBtn.width)}x${Math.round(hudData.backBtn.height)}px)`);
      }
      if (hudData.nextBtn) {
        assert(hudData.nextBtn.right <= vp.width + 5, `Top HUD Next button fits within viewport (right: ${Math.round(hudData.nextBtn.right)}px <= ${vp.width}px)`);
      }

      // Check Bottom Controls Toolbar
      if (vp.isMobile && vp.width < 768) {
        // Mobile toolbar checks
        const mobileControls = await page.evaluate(() => {
          const rewindBtn = document.querySelector('button[title*="Rewind"]');
          const forwardBtn = document.querySelector('button[title*="Forward"]');
          const fullscreenBtn = document.querySelector('button[title*="Fullscreen"]');
          const settingsBtn = document.querySelector('button[title*="Playback Settings"]');
          const qualityBtn = document.querySelector('button[title*="Video Resolution"]');
          const scrubber = document.querySelector('input[type="range"]');

          return {
            hasRewind: Boolean(rewindBtn),
            hasForward: Boolean(forwardBtn),
            hasFullscreen: Boolean(fullscreenBtn),
            hasSettings: Boolean(settingsBtn),
            hasQuality: Boolean(qualityBtn),
            hasScrubber: Boolean(scrubber),
            fullscreenRect: fullscreenBtn ? fullscreenBtn.getBoundingClientRect() : null
          };
        });

        assert(mobileControls.hasRewind, `Mobile Rewind 10s button is present`);
        assert(mobileControls.hasForward, `Mobile Forward 10s button is present`);
        assert(mobileControls.hasFullscreen, `Mobile Fullscreen button is present`);
        assert(mobileControls.hasSettings, `Mobile Playback Settings button is present`);
        assert(mobileControls.hasQuality, `Mobile Video Resolution button is present`);
        assert(mobileControls.hasScrubber, `Scrubber seek bar is present`);

        if (mobileControls.fullscreenRect) {
          assert(mobileControls.fullscreenRect.right <= vp.width + 5, `Mobile Fullscreen button fits within viewport (${Math.round(mobileControls.fullscreenRect.right)}px <= ${vp.width}px)`);
        }

        // Test Settings Menu interaction on Mobile
        const settingsBtn = page.locator('button[title*="Playback Settings"]').first();
        if (await settingsBtn.count() > 0) {
          await settingsBtn.click();
          await page.waitForTimeout(300);

          const menuBounds = await page.evaluate(() => {
            const speedText = Array.from(document.querySelectorAll('span')).find(s => s.textContent?.includes('Playback Speed'));
            const menuContainer = speedText ? speedText.closest('div.bg-\\[\\#141824\\]') : null;
            if (!menuContainer) return null;
            const rect = menuContainer.getBoundingClientRect();
            return {
              width: rect.width,
              height: rect.height,
              left: rect.left,
              right: rect.right
            };
          });

          assert(Boolean(menuBounds), `Settings menu opens on mobile tap`);
          if (menuBounds) {
            assert(menuBounds.right <= vp.width + 5, `Settings menu does not overflow right screen edge (${Math.round(menuBounds.right)}px <= ${vp.width}px)`);
            assert(menuBounds.left >= 0, `Settings menu does not overflow left screen edge (${Math.round(menuBounds.left)}px >= 0)`);
          }

          // Tap outside to close menu
          await page.mouse.click(10, 10);
          await page.waitForTimeout(300);
        }
      } else {
        // Desktop toolbar checks
        const desktopControls = await page.evaluate(() => {
          const desktopBar = document.querySelector('div.hidden.md\\:flex') || Array.from(document.querySelectorAll('div')).find(d => d.className.includes('hidden md:flex'));
          const volSlider = document.querySelector('input[aria-label="Desktop Volume Slider"]') || (desktopBar ? desktopBar.querySelector('input[type="range"]') : null);
          return {
            desktopBarVisible: desktopBar ? window.getComputedStyle(desktopBar).display !== 'none' : false,
            hasVolumeSlider: Boolean(volSlider)
          };
        });

        assert(desktopControls.desktopBarVisible, `Desktop toolbar (.hidden.md:flex) is active and visible`);
        assert(desktopControls.hasVolumeSlider, `Desktop volume slider is present and functional`);
      }

      await context.close();
    }

    console.log(`\n==================================================`);
    console.log(`🏁 QA SUITE RESULTS: ${passedTests} Passed, ${failedTests} Failed (Total ${totalTests} Checks)`);
    console.log(`==================================================\n`);

    if (failedTests > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('Fatal test runner error:', err);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

runQaSuite();
