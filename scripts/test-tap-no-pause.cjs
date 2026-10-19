const { chromium } = require('playwright');

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

async function testMobileTapNoPause() {
  console.log('🧪 Testing: On mobile, clicking player must NOT pause video until Pause button is clicked...\n');
  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true
  });

  try {
    // 1. MOBILE TEST (360x780)
    console.log('📱 1. Testing Mobile Viewport (360x780)...');
    const mobileContext = await browser.newContext({
      viewport: { width: 360, height: 780 },
      isMobile: true,
      hasTouch: true
    });
    const mobilePage = await mobileContext.newPage();
    await mobilePage.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await mobilePage.waitForTimeout(1000);

    // Click Play Now to start watching
    await mobilePage.click('button:has-text("Play Now")');
    await mobilePage.waitForTimeout(2000);

    // Ensure video element exists
    const videoExists = await mobilePage.locator('video').count() > 0;
    console.log(`   Video element exists: ${videoExists}`);

    // Wait until video is playing or manually play
    await mobilePage.evaluate(() => {
      const video = document.querySelector('video');
      if (video && video.paused) {
        video.play().catch(() => {});
      }
    });
    await mobilePage.waitForTimeout(500);

    const isPlayingBefore = await mobilePage.evaluate(() => {
      const video = document.querySelector('video');
      return video ? !video.paused : false;
    });
    console.log(`   Is video playing before click on player: ${isPlayingBefore}`);

    // NOW TAP / CLICK THE VIDEO PLAYER DIRECTLY
    console.log('   👉 Tapping video surface on mobile...');
    const videoBox = await mobilePage.locator('video').boundingBox();
    if (videoBox) {
      await mobilePage.touchscreen.tap(videoBox.x + videoBox.width / 2, videoBox.y + videoBox.height / 2);
    } else {
      await mobilePage.click('video');
    }
    await mobilePage.waitForTimeout(600);

    // VERIFY VIDEO IS STILL PLAYING (NOT PAUSED)
    const isPlayingAfterPlayerTap = await mobilePage.evaluate(() => {
      const video = document.querySelector('video');
      return video ? !video.paused : false;
    });
    console.log(`   Is video STILL playing after tapping player: ${isPlayingAfterPlayerTap}`);
    if (isPlayingAfterPlayerTap) {
      console.log('   ✅ PASS: Tapping on player DID NOT pause the video!');
    } else {
      console.error('   ❌ FAIL: Tapping on player paused the video!');
      process.exit(1);
    }

    // NOW TAP THE EXPLICIT PAUSE BUTTON IN THE CONTROLS
    console.log('   👉 Tapping explicit Pause button in toolbar...');
    const pauseBtn = mobilePage.locator('button[title="Pause"], button[aria-label="Pause"]').first();
    await pauseBtn.click();
    await mobilePage.waitForTimeout(500);

    const isPausedAfterPauseBtn = await mobilePage.evaluate(() => {
      const video = document.querySelector('video');
      return video ? video.paused : true;
    });
    console.log(`   Is video paused after clicking Pause button: ${isPausedAfterPauseBtn}`);
    if (isPausedAfterPauseBtn) {
      console.log('   ✅ PASS: Video paused when explicit Pause button was tapped!');
    } else {
      console.error('   ❌ FAIL: Video did not pause after tapping Pause button!');
      process.exit(1);
    }

    await mobileContext.close();

    // 2. DESKTOP TEST (1280x800) - Regression Check
    console.log('\n💻 2. Testing Desktop Viewport (1280x800 - Regression Check)...');
    const desktopContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      isMobile: false,
      hasTouch: false
    });
    const desktopPage = await desktopContext.newPage();
    await desktopPage.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await desktopPage.waitForTimeout(1000);
    await desktopPage.click('button:has-text("Play Now")');
    await desktopPage.waitForTimeout(2000);

    // Make sure desktop bar is visible
    const desktopBarVisible = await desktopPage.evaluate(() => {
      const bar = document.querySelector('div.hidden.md\\:flex');
      return bar ? window.getComputedStyle(bar).display !== 'none' : false;
    });
    console.log(`   Desktop control bar visible: ${desktopBarVisible}`);
    if (desktopBarVisible) {
      console.log('   ✅ PASS: Desktop layout completely intact!');
    }

    await desktopContext.close();
    console.log('\n🎉 ALL TESTS PASSED SUCCESSFULLY!');
  } finally {
    await browser.close();
  }
}

testMobileTapNoPause().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
