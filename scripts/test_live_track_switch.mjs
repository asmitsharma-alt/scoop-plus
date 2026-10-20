import { evalInWebview } from './cdp_eval.mjs';
import { execSync } from 'child_process';

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function run() {
  console.log('1. Waking up player controls...');
  await evalInWebview(`
    (() => {
      const container = document.querySelector('div[class*="group/player"]');
      if (container) {
        container.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
        container.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      }
      return true;
    })()
  `);
  await sleep(300);

  console.log('2. Opening Audio Language popup...');
  await evalInWebview(`
    (() => {
      const btn = document.querySelector('button[aria-label="Audio Language"]') ||
                  document.querySelector('button[title*="Audio Language"]');
      if (btn) btn.click();
      return !!btn;
    })()
  `);
  await sleep(400);

  execSync('adb shell screencap -p /sdcard/screen_lang_open_live.png');
  execSync('adb pull /sdcard/screen_lang_open_live.png ./screen_lang_open_live.png');
  console.log('Saved screen_lang_open_live.png');

  console.log('3. Selecting Japanese (Original)...');
  const selJap = await evalInWebview(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Japanese'));
      if (btn) {
        btn.click();
        return { clicked: true, text: btn.innerText };
      }
      return { clicked: false };
    })()
  `);
  console.log('Japanese selection:', selJap.result.value);
  await sleep(1000);

  console.log('4. Checking Logcat:');
  const logcat = execSync('adb logcat -d -t 30 -s NativeVlcPlayer', { encoding: 'utf8' });
  console.log(logcat);

  console.log('5. Reopening Audio Language popup...');
  await evalInWebview(`
    (() => {
      const container = document.querySelector('div[class*="group/player"]');
      if (container) {
        container.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
        container.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      }
      const btn = document.querySelector('button[aria-label="Audio Language"]');
      if (btn) btn.click();
    })()
  `);
  await sleep(400);

  console.log('6. Switching back to Hindi (Dub)...');
  const selHin = await evalInWebview(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Hindi'));
      if (btn) {
        btn.click();
        return { clicked: true, text: btn.innerText };
      }
      return { clicked: false };
    })()
  `);
  console.log('Hindi selection:', selHin.result.value);
  await sleep(1000);

  const logcat2 = execSync('adb logcat -d -t 30 -s NativeVlcPlayer', { encoding: 'utf8' });
  console.log(logcat2);
}

run().catch(console.error);
