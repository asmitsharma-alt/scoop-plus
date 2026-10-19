const { chromium } = require('C:/Users/admin/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright-core');

async function main() {
  console.log('Connecting to Brave over CDP...');
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const context = browser.contexts()[0];
  const pages = context.pages();
  console.log(`Found ${pages.length} pages:`);
  pages.forEach((p, idx) => console.log(`[${idx}] ${p.url()}`));

  const credPage = pages.find(p => p.url().includes('credentials') || p.url().includes('serviceaccounts') || p.url().includes('iam-admin'));
  if (credPage) {
    console.log('Focusing credPage:', credPage.url());
    await credPage.bringToFront();
    await credPage.waitForTimeout(2000);
    await credPage.screenshot({ path: 'gcp_credentials_brave.png' });
    console.log('Screenshot saved to gcp_credentials_brave.png');

    // Let's also check visible text on credPage
    const text = await credPage.evaluate(() => document.body.innerText.slice(0, 1500));
    console.log('PAGE TEXT SAMPLE:\n', text);
  } else {
    console.log('No credentials page found among open pages.');
  }

  process.exit(0);
}

main().catch(err => {
  console.error('ERROR:', err);
  process.exit(1);
});
