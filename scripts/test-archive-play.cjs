const { chromium } = require('playwright');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

async function testArchiveOrgPlayback() {
  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });

  const page = await browser.newPage();
  const testUrl = 'https://archive.org/download/pokemon-s-01-e-02-pokemon-emergency-1080p-voot-kids-web-dl-x-264-aac/PokeS01E01~1.mp4';

  await page.setContent(`
    <html>
      <body style="background: black;">
        <video id="v" src="${testUrl}" controls autoplay muted style="width: 640px; height: 360px;"></video>
      </body>
    </html>
  `);

  console.log('Testing video element loading with Archive.org MP4...');
  await page.waitForTimeout(4000);

  const videoState = await page.evaluate(() => {
    const v = document.getElementById('v');
    return {
      duration: v.duration,
      currentTime: v.currentTime,
      readyState: v.readyState,
      paused: v.paused,
      videoWidth: v.videoWidth,
      videoHeight: v.videoHeight,
      error: v.error ? { code: v.error.code, message: v.error.message } : null
    };
  });

  console.log('Video state on Archive.org:', videoState);

  // Seek test
  const seekResult = await page.evaluate(async () => {
    const v = document.getElementById('v');
    v.currentTime = 30;
    await new Promise(r => setTimeout(r, 1000));
    return {
      currentTime: v.currentTime,
      paused: v.paused,
      readyState: v.readyState
    };
  });

  console.log('Seek result on Archive.org:', seekResult);
  await browser.close();
}

testArchiveOrgPlayback().catch(console.error);
