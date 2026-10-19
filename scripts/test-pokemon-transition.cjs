const { chromium } = require('playwright');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

async function checkPokemonFallback() {
  const browser = await chromium.launch({ executablePath: EDGE_PATH, headless: true });
  const page = await browser.newPage();

  page.on('console', msg => console.log('PAGE LOG:', msg.text()));

  console.log('Visiting Pokemon S1 E1...');
  await page.goto('http://localhost:3000/?franchise=pokemon&s=1&e=1', { waitUntil: 'domcontentloaded' });

  for (let i = 1; i <= 6; i++) {
    await page.waitForTimeout(1000);
    const state = await page.evaluate(() => {
      const v = document.querySelector('video');
      const iframe = document.querySelector('iframe');
      const modal = document.querySelector('h3');
      return {
        hasVideo: Boolean(v),
        videoError: v && v.error ? v.error.code : null,
        hasIframe: Boolean(iframe),
        iframeSrc: iframe ? iframe.src : null,
        modalText: modal ? modal.innerText : null
      };
    });
    console.log(`Second ${i}:`, state);
    if (state.hasIframe) {
      console.log('✅ Player seamlessly transitioned to Google Drive Preview player!');
      break;
    }
  }

  await browser.close();
}

checkPokemonFallback().catch(console.error);
