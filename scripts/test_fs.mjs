import { evalInWebview } from './cdp_eval.mjs';

async function run() {
  const info = await evalInWebview(`
    (() => {
      const fsBtn = Array.from(document.querySelectorAll('button')).find(b => {
        const a = (b.getAttribute('aria-label') || '').toLowerCase();
        const t = (b.getAttribute('title') || '').toLowerCase();
        return a.includes('fullscreen') || t.includes('fullscreen');
      });
      const container = document.querySelector('div[class*="overflow-hidden"], div[class*="overflow-visible"]');
      const isFs = container ? (container.classList.contains('fixed') && container.classList.contains('inset-0')) : false;
      return {
        hasFsBtn: !!fsBtn,
        ariaLabel: fsBtn?.getAttribute('aria-label'),
        isFsCurrently: isFs,
        docFs: !!document.fullscreenElement
      };
    })()
  `);
  console.log('Before click:', info.result.value);

  // Click fullscreen button
  const clickRes = await evalInWebview(`
    (() => {
      const fsBtn = Array.from(document.querySelectorAll('button')).find(b => {
        const a = (b.getAttribute('aria-label') || '').toLowerCase();
        const t = (b.getAttribute('title') || '').toLowerCase();
        return a.includes('fullscreen') || t.includes('fullscreen');
      });
      if (fsBtn) {
        fsBtn.click();
        return { clicked: true };
      }
      return { clicked: false };
    })()
  `);
  console.log('Clicked fs button:', clickRes.result.value);

  await new Promise(r => setTimeout(r, 1000));

  const afterInfo = await evalInWebview(`
    (() => {
      const fsBtn = Array.from(document.querySelectorAll('button')).find(b => {
        const a = (b.getAttribute('aria-label') || '').toLowerCase();
        const t = (b.getAttribute('title') || '').toLowerCase();
        return a.includes('fullscreen') || t.includes('fullscreen');
      });
      const container = document.querySelector('div[class*="overflow-hidden"], div[class*="overflow-visible"]');
      const isFs = container ? (container.classList.contains('fixed') && container.classList.contains('inset-0')) : false;
      return {
        hasFsBtn: !!fsBtn,
        ariaLabel: fsBtn?.getAttribute('aria-label'),
        isFsCurrently: isFs,
        docFs: !!document.fullscreenElement,
        windowInnerWidth: window.innerWidth,
        windowInnerHeight: window.innerHeight
      };
    })()
  `);
  console.log('After click:', afterInfo.result.value);
}

run().catch(console.error);
