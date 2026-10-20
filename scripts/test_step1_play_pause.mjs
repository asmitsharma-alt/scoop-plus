import { evalInWebview } from './cdp_eval.mjs';

async function run() {
  const info = await evalInWebview(`
    (() => {
      const monoEls = Array.from(document.querySelectorAll('.font-mono')).map(e => e.innerText);
      const isAndroidAvailable = !!window.Android;
      const isDesktopAvailable = !!window.desktopPlayer;
      const buttons = Array.from(document.querySelectorAll('button')).map(b => b.getAttribute('aria-label') || b.innerText).filter(Boolean);
      return {
        monoEls,
        isAndroidAvailable,
        isDesktopAvailable,
        buttons: buttons.slice(0, 15)
      };
    })()
  `);
  console.log('Player Info:', JSON.stringify(info, null, 2));
}

run().catch(console.error);
