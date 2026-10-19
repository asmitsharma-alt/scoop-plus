const { chromium } = require('playwright');

async function runProductionReadinessSuite() {
  console.log('===============================================================');
  console.log('🚀 RUNNING COMPLETE OTT PRODUCTION READINESS TEST SUITE');
  console.log('===============================================================');

  const browser = await chromium.launch({ headless: true });
  let totalTests = 0;
  let passedTests = 0;
  const failedTests = [];

  function record(name, passed, detail = '') {
    totalTests++;
    if (passed) {
      passedTests++;
      console.log(`  ✅ [PASS] ${name}${detail ? ` — ${detail}` : ''}`);
    } else {
      failedTests.push({ name, detail });
      console.log(`  ❌ [FAIL] ${name}${detail ? ` — ${detail}` : ''}`);
    }
  }

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 }
    });
    const page = await context.newPage();

    // ─────────────────────────────────────────────────────────────
    // TEST SECTION 1: HOMEPAGE INITIALIZATION & METADATA
    // ─────────────────────────────────────────────────────────────
    console.log('\n--- Section 1: Homepage & Core Components ---');
    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(2000);

    const title = await page.title();
    record('Page Title', title.includes('SCOOP+'), title);

    const hasHero = await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      const playBtn = document.querySelector('button');
      return !!h1 && !!playBtn;
    });
    record('Hero Section Rendered', hasHero);

    const franchiseCount = await page.evaluate(() => {
      const cards = document.querySelectorAll('section div.group.relative.rounded-3xl');
      return cards.length;
    });
    record('Franchise Grid Count', franchiseCount >= 6, `Found ${franchiseCount} franchises`);

    const railsCount = await page.evaluate(() => {
      const rails = document.querySelectorAll('section');
      return rails.length;
    });
    record('Curated Rails Count', railsCount >= 7, `Found ${railsCount} content sections`);

    // ─────────────────────────────────────────────────────────────
    // TEST SECTION 2: SEARCH OVERLAY & KEYBOARD SHORTCUTS
    // ─────────────────────────────────────────────────────────────
    console.log('\n--- Section 2: Instant Search & Keyboard Interactions ---');
    
    // Test Ctrl + K to open search
    await page.keyboard.press('Control+KeyK');
    await page.waitForTimeout(500);

    let isSearchOpen = await page.evaluate(() => {
      const input = document.querySelector('input[placeholder*="Search 3,557"]');
      return !!input;
    });
    record('Ctrl+K Opens Search Overlay', isSearchOpen);

    // Type query "Pikachu"
    await page.fill('input[placeholder*="Search 3,557"]', 'Pikachu');
    await page.waitForTimeout(600);

    const searchResultsCount = await page.evaluate(() => {
      const items = document.querySelectorAll('div.group.flex.items-center.justify-between.gap-3');
      return items.length;
    });
    record('Search Results for "Pikachu"', searchResultsCount > 0, `Returned ${searchResultsCount} matching episodes`);

    // Press Escape to close search
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);

    isSearchOpen = await page.evaluate(() => {
      const input = document.querySelector('input[placeholder*="Search 3,557"]');
      return !!input;
    });
    record('Escape Closes Search Overlay', !isSearchOpen);

    // ─────────────────────────────────────────────────────────────
    // TEST SECTION 3: MODALS & ACCESSIBILITY (ESCAPE & BACKDROP)
    // ─────────────────────────────────────────────────────────────
    console.log('\n--- Section 3: Franchise Modal & Dialog Accessibility ---');

    // Click Browse All on first franchise
    const browseButtons = await page.$$('button:has-text("Browse All")');
    if (browseButtons.length > 0) {
      await browseButtons[0].click();
      await page.waitForTimeout(600);

      const isModalOpen = await page.evaluate(() => {
        return !!document.querySelector('div[role="dialog"], div.fixed.inset-0.z-50');
      });
      record('Franchise Modal Opens', isModalOpen);

      // Verify body scroll lock
      const isBodyLocked = await page.evaluate(() => {
        return document.body.style.overflow === 'hidden';
      });
      record('Body Scroll Locked when Modal Open', isBodyLocked);

      // Press Escape to close modal
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);

      const isModalClosed = await page.evaluate(() => {
        return !document.querySelector('div.fixed.inset-0.z-50.bg-black\\/85');
      });
      record('Escape Closes Franchise Modal', isModalClosed);

      // Verify body scroll restored
      const isBodyRestored = await page.evaluate(() => {
        return document.body.style.overflow !== 'hidden';
      });
      record('Body Scroll Restored on Modal Close', isBodyRestored);
    }

    // ─────────────────────────────────────────────────────────────
    // TEST SECTION 4: NAVIGATION & ROUTES (MOVIES, TV, WATCHLIST)
    // ─────────────────────────────────────────────────────────────
    console.log('\n--- Section 4: Navigation Routes & Watchlist ---');

    // Movies route
    await page.click('header nav button:has-text("Movies")');
    await page.waitForTimeout(600);
    const isMoviesRoute = await page.evaluate(() => {
      return /all theatrical movies/i.test(document.body.innerText);
    });
    record('Movies Route Navigation', isMoviesRoute);

    // TV route
    await page.click('header nav button:has-text("TV Series")');
    await page.waitForTimeout(600);
    const isTvRoute = await page.evaluate(() => {
      return /complete tv series catalog/i.test(document.body.innerText);
    });
    record('TV Series Route Navigation', isTvRoute);

    // Watchlist route
    await page.click('header nav button:has-text("My List")');
    await page.waitForTimeout(600);
    const isWatchlistRoute = await page.evaluate(() => {
      return /my watchlist/i.test(document.body.innerText);
    });
    record('Watchlist Route Navigation', isWatchlistRoute);

    // Return to Home
    await page.click('header div[aria-label="SCOOP+ Home"]');
    await page.waitForTimeout(600);
    const isBackHome = await page.evaluate(() => {
      return /legendary anime & cartoons/i.test(document.body.innerText);
    });
    record('Logo Navigates Back to Home', isBackHome);

    // ─────────────────────────────────────────────────────────────
    // TEST SECTION 5: PLAYBACK, CONTROLS, & URL DEEP-LINKING
    // ─────────────────────────────────────────────────────────────
    console.log('\n--- Section 5: Native Video Playback & URL Sync ---');

    // Navigate to deep-link URL: ?franchise=pokemon&s=1&e=1
    await page.goto('http://localhost:3000/?franchise=pokemon&s=1&e=1', { waitUntil: 'domcontentloaded', timeout: 20000 });
    
    // Wait for video element and media metadata
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return v && v.readyState >= 1;
    }, { timeout: 15000 });

    const playbackState = await page.evaluate(() => {
      const video = document.querySelector('video');
      const iframe = document.querySelector('iframe');
      return {
        hasVideo: !!video,
        hasIframe: !!iframe,
        duration: video ? video.duration : 0,
        readyState: video ? video.readyState : 0,
        error: video && video.error ? video.error.message : null
      };
    });

    record('Deep-Link Loads Custom Video Player', playbackState.hasVideo && !playbackState.hasIframe);
    record('Video Media Ready & Playable', playbackState.readyState >= 1 && playbackState.duration > 0, `Duration: ${playbackState.duration.toFixed(1)}s, readyState: ${playbackState.readyState}`);

    // Verify current URL has query parameters
    const currentUrl = page.url();
    record('URL Parameters Preserved in Browser', currentUrl.includes('franchise=pokemon') && currentUrl.includes('s=1'), currentUrl);

    // Test Back Button in WatchPage
    const backBtn = await page.$('button[aria-label="Back to browse"], button:has-text("Back")');
    if (backBtn) {
      await backBtn.click();
      await page.waitForTimeout(800);

      const afterBackUrl = page.url();
      const isParamCleared = !afterBackUrl.includes('franchise=') && !afterBackUrl.includes('&s=');
      record('Back Button Clears URL Deep-Link Parameters', isParamCleared, afterBackUrl);
    }

    // ─────────────────────────────────────────────────────────────
    // TEST SECTION 6: RESPONSIVE VIEWPORT CHECKS
    // ─────────────────────────────────────────────────────────────
    console.log('\n--- Section 6: Responsive Viewports & Overflow Checks ---');

    const viewports = [
      { name: 'Android Mobile (360px)', width: 360, height: 740 },
      { name: 'iPhone / Pixel Mobile (390px)', width: 390, height: 844 },
      { name: 'Mobile Landscape (844x390)', width: 844, height: 390 },
      { name: 'Tablet Portrait (768px)', width: 768, height: 1024 },
      { name: 'Desktop Standard (1280px)', width: 1280, height: 800 },
      { name: 'Ultra-wide Desktop (1920px)', width: 1920, height: 1080 }
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(400);

      const hasHorizontalOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });

      record(`${vp.name} — No Horizontal Overflow`, !hasHorizontalOverflow, `scrollWidth: ${await page.evaluate(() => document.documentElement.scrollWidth)}px vs clientWidth: ${vp.width}px`);
    }

    await context.close();
  } catch (err) {
    console.error('Test Suite encountered error:', err);
    record('Suite Execution', false, err.message);
  } finally {
    await browser.close();
  }

  console.log('\n===============================================================');
  console.log(`🏁 TEST SUITE FINISHED: ${passedTests} / ${totalTests} PASSED`);
  if (failedTests.length > 0) {
    console.log('❌ FAILED TESTS:');
    failedTests.forEach(f => console.log(`   - ${f.name}: ${f.detail}`));
  }
  console.log('===============================================================\n');

  if (failedTests.length > 0) {
    process.exit(1);
  }
}

runProductionReadinessSuite();
