const { chromium } = require('playwright');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

async function debugPokemonPlayback() {
  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });

  const page = await browser.newPage();

  page.on('console', msg => console.log('CONSOLE:', msg.type(), msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err));

  page.on('requestfailed', req => {
    console.log('REQUEST FAILED:', req.url(), req.failure() ? req.failure().errorText : '');
  });

  page.on('response', res => {
    if (res.url().includes('cinestream-proxy') || res.url().includes('drive.usercontent') || res.url().includes('drive.google')) {
      console.log('RESPONSE:', res.status(), res.url(), res.headers()['content-type'], res.headers()['content-range']);
    }
  });

  console.log('Navigating to http://localhost:3000/?franchise=pokemon&s=1&e=1 ...');
  await page.goto('http://localhost:3000/?franchise=pokemon&s=1&e=1');

  // Wait 8 seconds to capture everything
  await page.waitForTimeout(8000);

  const finalState = await page.evaluate(() => {
    const v = document.querySelector('video');
    const iframe = document.querySelector('iframe');
    return {
      hasVideo: Boolean(v),
      videoSrc: v ? v.src : null,
      videoCurrentSrc: v ? v.currentSrc : null,
      videoError: v && v.error ? { code: v.error.code, message: v.error.message } : null,
      videoReadyState: v ? v.readyState : 0,
      videoNetworkState: v ? v.networkState : 0,
      hasIframe: Boolean(iframe),
      iframeSrc: iframe ? iframe.src : null
    };
  });

  console.log('\nFINAL STATE:', finalState);
  await browser.close();
}

debugPokemonPlayback().catch(console.error);
