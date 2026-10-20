import { evalInWebview } from './cdp_eval.mjs';
import { execSync } from 'child_process';
import fs from 'fs';

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getLogcatRecent() {
  try {
    return execSync('adb logcat -d -t 50 -s NativeVlcPlayer Chromium WebConsole', { encoding: 'utf8' });
  } catch (e) {
    return '';
  }
}

function takeScreenshot(filename) {
  try {
    execSync(`adb shell screencap -p /sdcard/${filename}`);
    execSync(`adb pull /sdcard/${filename} ./${filename}`);
    console.log(`[Screenshot] Saved ${filename}`);
  } catch (e) {
    console.error(`[Screenshot Failed] ${e.message}`);
  }
}

async function evalCode(code) {
  const res = await evalInWebview(code);
  if (res && res.result && res.result.value !== undefined) {
    return res.result.value;
  }
  return res;
}

async function run() {
  console.log('====================================================');
  console.log('   STARTING SCOOP+ FULL PLAYER & APP TEST SUITE     ');
  console.log('====================================================\n');

  const results = {};

  // Helper to ensure controls are visible
  async function wakeControls() {
    await evalCode(`
      (() => {
        // Trigger pointer move/click on video container
        const container = document.querySelector('div[class*="group/player"]');
        if (container) {
          container.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
          container.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        }
        return true;
      })()
    `);
    await sleep(200);
  }

  // --- TEST 1: Play / Pause ---
  console.log('--- TEST 1: Play / Pause ---');
  await wakeControls();
  const timeBeforePause = await evalCode(`
    (() => {
      const el = document.querySelector('.font-mono');
      const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      return timeMatch ? timeMatch[1] : (el ? el.innerText : 'unknown');
    })()
  `);
  console.log('Time before pause:', timeBeforePause);

  // Click Pause
  const pauseClicked = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Pause"]') ||
                  document.querySelector('button[title*="Pause"]');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Pause button clicked:', pauseClicked);
  await sleep(1500);

  // Check state after pause
  const stateAfterPause = await evalCode(`
    (() => {
      const isPlayVisible = !!(document.querySelector('button[aria-label="Play"]') || document.querySelector('button[title*="Play"]'));
      const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      return {
        isPlayVisible,
        time: timeMatch ? timeMatch[1] : 'unknown'
      };
    })()
  `);
  console.log('State after pause:', stateAfterPause);

  // Click Play (Resume)
  const resumeClicked = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Play"]') ||
                  document.querySelector('button[title*="Play"]');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Play button clicked to resume:', resumeClicked);
  await sleep(2000);

  const timeAfterResume = await evalCode(`
    (() => {
      const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      return timeMatch ? timeMatch[1] : 'unknown';
    })()
  `);
  console.log('Time after resume:', timeAfterResume);
  results.playPause = { pauseClicked, stateAfterPause, resumeClicked, timeAfterResume };

  // --- TEST 2: Rewind 10s & Forward 10s ---
  console.log('\n--- TEST 2: Rewind 10s & Forward 10s ---');
  await wakeControls();
  const timeBeforeRewind = await evalCode(`
    (() => {
      const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      return timeMatch ? timeMatch[1] : 'unknown';
    })()
  `);
  console.log('Time before rewind:', timeBeforeRewind);

  const rewindClicked = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Rewind 10 Seconds"]');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Rewind clicked:', rewindClicked);
  await sleep(1000);

  const timeAfterRewind = await evalCode(`
    (() => {
      const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      return timeMatch ? timeMatch[1] : 'unknown';
    })()
  `);
  console.log('Time after rewind:', timeAfterRewind);

  // Forward 10s
  await wakeControls();
  const fwdClicked = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Forward 10 Seconds"]');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Forward 10s clicked:', fwdClicked);
  await sleep(1000);

  const timeAfterFwd = await evalCode(`
    (() => {
      const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      return timeMatch ? timeMatch[1] : 'unknown';
    })()
  `);
  console.log('Time after forward:', timeAfterFwd);
  results.seek10s = { timeBeforeRewind, timeAfterRewind, timeAfterFwd };

  // --- TEST 3: Scrubber Progress Seek ---
  console.log('\n--- TEST 3: Scrubber Progress Bar ---');
  await wakeControls();
  const scrubberResult = await evalCode(`
    (() => {
      const scrubber = document.querySelector('div[role="slider"]') ||
                       document.querySelector('.group\\/scrubber') ||
                       document.querySelector('div[class*="h-1.5"][class*="rounded-full"]')?.parentElement;
      if (!scrubber) return { found: false };
      const rect = scrubber.getBoundingClientRect();
      // Click at 25% of scrubber width
      const clientX = rect.left + rect.width * 0.25;
      const clientY = rect.top + rect.height / 2;
      
      const evt = new MouseEvent('click', {
        bubbles: true,
        clientX,
        clientY
      });
      scrubber.dispatchEvent(evt);
      return { found: true, rect, clickX: clientX };
    })()
  `);
  console.log('Scrubber clicked at 25%:', scrubberResult);
  await sleep(2000);

  const timeAfterScrubber = await evalCode(`
    (() => {
      const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      return timeMatch ? timeMatch[1] : 'unknown';
    })()
  `);
  console.log('Time after scrubber seek:', timeAfterScrubber);
  takeScreenshot('screen_test_scrubber.png');
  results.scrubber = { scrubberResult, timeAfterScrubber };

  // --- TEST 4: Audio Language Selector (文A) ---
  console.log('\n--- TEST 4: Audio Language Selector ---');
  await wakeControls();
  const langBtnClicked = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Audio Language"]') ||
                  document.querySelector('button[aria-label="Audio Track"]');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Language button clicked:', langBtnClicked);
  await sleep(500);

  // Check popup options
  const langPopup = await evalCode(`
    (() => {
      const btns = Array.from(document.querySelectorAll('button')).map(b => ({
        text: b.innerText.trim(),
        aria: b.getAttribute('aria-label')
      }));
      const trackBtns = btns.filter(b => b.text.includes('Japanese') || b.text.includes('Hindi') || b.text.includes('Track') || b.text.includes('Original') || b.text.includes('Dub'));
      return {
        trackBtns,
        allNewButtons: btns.slice(-10)
      };
    })()
  `);
  console.log('Audio language popup buttons:', langPopup);
  takeScreenshot('screen_test_lang_menu.png');

  // Click Japanese Original track
  const switchedToJapanese = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Japanese') || b.innerText.includes('Original'));
      if (btn) {
        btn.click();
        return { clicked: true, text: btn.innerText };
      }
      return { clicked: false };
    })()
  `);
  console.log('Switched to Japanese:', switchedToJapanese);
  await sleep(1500);

  // Verify NativeVlcPlayer logcat
  console.log('Logcat after Japanese track switch:');
  console.log(getLogcatRecent());

  // Click Audio Language again to reopen menu
  await wakeControls();
  await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Audio Language"]') ||
                  document.querySelector('button[aria-label="Audio Track"]');
      if (btn) btn.click();
    })()
  `);
  await sleep(500);

  // Click Hindi Dub track
  const switchedToHindi = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Hindi') || b.innerText.includes('Dub'));
      if (btn) {
        btn.click();
        return { clicked: true, text: btn.innerText };
      }
      return { clicked: false };
    })()
  `);
  console.log('Switched to Hindi:', switchedToHindi);
  await sleep(1500);

  console.log('Logcat after Hindi track switch:');
  console.log(getLogcatRecent());
  results.audioTracks = { langBtnClicked, langPopup, switchedToJapanese, switchedToHindi };

  // --- TEST 5: Playback Settings (Speed) ---
  console.log('\n--- TEST 5: Playback Settings Menu (Gear) ---');
  await wakeControls();
  const settingsClicked = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Playback Settings"]');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Settings button clicked:', settingsClicked);
  await sleep(500);

  const speedOptions = await evalCode(`
    (() => {
      const speedBtns = Array.from(document.querySelectorAll('button')).map(b => b.innerText.trim()).filter(t => /\\d+(\\.\\d+)?x/.test(t));
      return speedBtns;
    })()
  `);
  console.log('Speed options visible:', speedOptions);

  // Click 1.25x
  const speed125Clicked = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === '1.25x');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('1.25x clicked:', speed125Clicked);
  await sleep(500);

  // Reopen settings and click 1x (Normal)
  await wakeControls();
  await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Playback Settings"]');
      if (btn) btn.click();
    })()
  `);
  await sleep(500);
  const speed1xClicked = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === '1x' || b.innerText.trim() === '1.0x');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('1x reset clicked:', speed1xClicked);
  results.settings = { settingsClicked, speedOptions, speed125Clicked, speed1xClicked };

  // --- TEST 6: Next Episode / Movie Button ---
  console.log('\n--- TEST 6: Next Episode Button ---');
  await wakeControls();
  const currentTitle = await evalCode(`
    (() => {
      const h1 = document.querySelector('h1, h2, h3');
      return h1 ? h1.innerText : 'unknown';
    })()
  `);
  console.log('Current Title before Next:', currentTitle);

  const nextClicked = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Next Episode"]') ||
                  Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Next');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Next button clicked:', nextClicked);
  await sleep(3000);

  const newTitle = await evalCode(`
    (() => {
      const h1 = document.querySelector('h1, h2, h3');
      return {
        title: h1 ? h1.innerText : 'unknown',
        url: location.href
      };
    })()
  `);
  console.log('New Title after Next:', newTitle);
  takeScreenshot('screen_test_next_movie.png');
  results.nextEpisode = { currentTitle, nextClicked, newTitle };

  // Check if new movie is playing
  await sleep(2000);
  const nextMovieTime = await evalCode(`
    (() => {
      const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      return timeMatch ? timeMatch[1] : 'unknown';
    })()
  `);
  console.log('Next movie playback time:', nextMovieTime);

  // --- TEST 7: Episode Rail Selection ---
  console.log('\n--- TEST 7: Episode Rail Tap ---');
  const railTapResult = await evalCode(`
    (() => {
      // Find an episode button in the rail (not currently playing)
      const railButtons = Array.from(document.querySelectorAll('button')).filter(b => {
        const text = b.innerText;
        return text && text.includes('Movie') && !text.includes('NOW PLAYING');
      });
      if (railButtons.length > 0) {
        const target = railButtons[0];
        const titleText = target.innerText;
        target.click();
        return { clicked: true, text: titleText };
      }
      return { clicked: false };
    })()
  `);
  console.log('Rail episode clicked:', railTapResult);
  await sleep(3000);

  const railNewTitle = await evalCode(`
    (() => {
      const h1 = document.querySelector('h1, h2, h3');
      return {
        title: h1 ? h1.innerText : 'unknown',
        url: location.href
      };
    })()
  `);
  console.log('Title after rail click:', railNewTitle);
  takeScreenshot('screen_test_rail_movie.png');
  results.railEpisode = { railTapResult, railNewTitle };

  // --- TEST 8: Fullscreen Toggle ---
  console.log('\n--- TEST 8: Fullscreen Toggle ---');
  await wakeControls();
  const fsClicked = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Fullscreen"]');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Fullscreen enter clicked:', fsClicked);
  await sleep(2000);
  takeScreenshot('screen_test_fullscreen_landscape.png');

  // Exit Fullscreen
  await wakeControls();
  const fsExitClicked = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Exit Fullscreen"]') ||
                  document.querySelector('button[aria-label="Fullscreen"]');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Fullscreen exit clicked:', fsExitClicked);
  await sleep(1500);
  takeScreenshot('screen_test_fullscreen_exit.png');
  results.fullscreen = { fsClicked, fsExitClicked };

  // --- TEST 9: Back to Browse ---
  console.log('\n--- TEST 9: Back to Browse ---');
  const backClicked = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Back to Browse') || b.getAttribute('aria-label') === 'Back');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    })()
  `);
  console.log('Back to Browse clicked:', backClicked);
  await sleep(2000);

  const catalogView = await evalCode(`
    (() => {
      return {
        url: location.href,
        hasPlayer: !!document.querySelector('.group\\/player'),
        headings: Array.from(document.querySelectorAll('h1, h2, h3, button')).map(e => e.innerText.trim()).filter(Boolean).slice(0, 10)
      };
    })()
  `);
  console.log('Catalog view state after Back:', catalogView);
  takeScreenshot('screen_test_back_catalog.png');
  results.backToBrowse = { backClicked, catalogView };

  // Save report
  fs.writeFileSync('player_test_results.json', JSON.stringify(results, null, 2));
  console.log('\n====================================================');
  console.log('       TEST SUITE COMPLETED SUCCESSFULLY!           ');
  console.log('====================================================');
}

run().catch(console.error);
