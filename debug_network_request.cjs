const { chromium } = require('C:/Users/admin/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright-core');

async function main() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();

  page.on('request', req => {
    console.log('>>> REQ:', req.method(), req.url());
    console.log('    HEADERS:', JSON.stringify(req.headers()));
  });

  page.on('response', async res => {
    console.log('<<< RES:', res.status(), res.url());
    console.log('    HEADERS:', JSON.stringify(res.headers()));
  });

  page.on('requestfailed', req => {
    console.log('XXX FAILED:', req.url(), req.failure()?.errorText);
  });

  const url = 'https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=1KVJlqwTIdr2lxrHQuzf6fnbR10Djm4OI';
  await page.setContent(`<video controls autoplay src="${url}"></video>`);
  await page.waitForTimeout(4000);

  await browser.close();
}

main().catch(console.error);
