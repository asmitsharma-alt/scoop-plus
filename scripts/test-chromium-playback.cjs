const { chromium } = require('playwright');

async function testPlayback() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.message));

  console.log('Navigating to http://localhost:3000/watch/doraemon/1/1 ...');
  await page.goto('http://localhost:3000/watch/doraemon/1/1', { waitUntil: 'networkidle' });

  // Wait for video element
  const video = await page.waitForSelector('video', { timeout: 10000 });
  console.log('Found video element!');

  // Check readyState and duration
  const videoState = await page.evaluate(() => {
    const v = document.querySelector('video');
    return {
      src: v ? v.src : null,
      readyState: v ? v.readyState : 0,
      duration: v ? v.duration : 0,
      paused: v ? v.paused : true,
      error: v && v.error ? { code: v.error.code, message: v.error.message } : null
    };
  });
  console.log('Doraemon S1 E1 Video State:', videoState);

  // Now let's test Pokemon S2 E1 (the MKV)
  console.log('\nNavigating to http://localhost:3000/watch/pokemon/2/1 ...');
  await page.goto('http://localhost:3000/watch/pokemon/2/1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  const pokemonState = await page.evaluate(() => {
    const v = document.querySelector('video');
    const iframe = document.querySelector('iframe');
    const errorNotice = document.querySelector('h3');
    return {
      videoSrc: v ? v.src : null,
      videoReadyState: v ? v.readyState : 0,
      videoDuration: v ? v.duration : 0,
      videoError: v && v.error ? { code: v.error.code, message: v.error.message } : null,
      hasIframe: Boolean(iframe),
      iframeSrc: iframe ? iframe.src : null,
      noticeText: errorNotice ? errorNotice.innerText : null
    };
  });
  console.log('Pokemon S2 E1 State:', pokemonState);

  await browser.close();
}

testPlayback().catch(console.error);
