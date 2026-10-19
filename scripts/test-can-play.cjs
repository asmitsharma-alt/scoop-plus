const { chromium } = require('playwright');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

async function testCanPlayType() {
  const browser = await chromium.launch({ executablePath: EDGE_PATH, headless: true });
  const page = await browser.newPage();
  await page.goto('http://localhost:3000');
  
  const support = await page.evaluate(() => {
    const v = document.createElement('video');
    return {
      mp4: v.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'),
      mkvGeneric: v.canPlayType('video/x-matroska'),
      mkvAvc: v.canPlayType('video/x-matroska; codecs="avc1.42E01E"'),
      webm: v.canPlayType('video/webm; codecs="vp8, vorbis"')
    };
  });
  console.log('Browser Codec Support:', support);
  await browser.close();
}

testCanPlayType().catch(console.error);
