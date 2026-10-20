import { evalInWebview } from './cdp_eval.mjs';

async function check() {
  const res = await evalInWebview(`
    (() => {
      const match = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      const isPlayVisible = !!document.querySelector('button[aria-label="Play"]');
      const isPauseVisible = !!document.querySelector('button[aria-label="Pause"]');
      const title = document.querySelector('h1, h2, h3')?.innerText;
      return {
        title,
        timeMatch: match ? match[0] : 'none',
        isPlayVisible,
        isPauseVisible,
        url: location.href
      };
    })()
  `);
  console.log(JSON.stringify(res.result.value, null, 2));
}

check().catch(console.error);
