import { evalInWebview } from './cdp_eval.mjs';
import { execSync } from 'child_process';
import fs from 'fs';

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function takeScreenshot(filename) {
  try {
    execSync(`adb shell screencap -p /sdcard/${filename}`);
    execSync(`adb pull /sdcard/${filename} ./e2e_${filename}`);
    console.log(`[Screenshot] Saved e2e_${filename}`);
  } catch (e) {
    console.error(`[Screenshot Failed] ${e.message}`);
  }
}

function getLogcat() {
  try {
    return execSync('adb logcat -d -t 40 -s NativeVlcPlayer Chromium WebConsole', { encoding: 'utf8' });
  } catch (e) {
    return '';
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
  console.log('===========================================================');
  console.log('   RUNNING COMPLETE END-TO-END APP & PLAYER TEST SUITE     ');
  console.log('===========================================================\n');

  const report = {};

  // ─────────────────────────────────────────────────────────────────
  // SECTION 1: BOTTOM NAVIGATION BUTTONS
  // ─────────────────────────────────────────────────────────────────
  console.log('=== SECTION 1: BOTTOM NAVIGATION BUTTONS ===');

  // 1A. Movies Tab
  console.log('\n--- Navigating to Movies Tab ---');
  const moviesTabRes = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Movies');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('Movies tab clicked:', moviesTabRes);
  await sleep(1000);
  takeScreenshot('01_movies_tab.png');

  const moviesState = await evalCode(`
    (() => {
      return {
        url: location.href,
        hasMovieCards: document.querySelectorAll('.group').length,
        heading: Array.from(document.querySelectorAll('h1, h2, h3')).map(h => h.innerText).slice(0, 3)
      };
    })()
  `);
  console.log('Movies state:', moviesState);
  report.moviesTab = moviesState;

  // 1B. TV Series Tab
  console.log('\n--- Navigating to TV Series Tab ---');
  const tvTabRes = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'TV');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('TV tab clicked:', tvTabRes);
  await sleep(1000);
  takeScreenshot('02_tv_tab.png');

  const tvState = await evalCode(`
    (() => {
      return {
        url: location.href,
        cards: document.querySelectorAll('.group').length,
        heading: Array.from(document.querySelectorAll('h1, h2, h3')).map(h => h.innerText).slice(0, 3)
      };
    })()
  `);
  console.log('TV state:', tvState);
  report.tvTab = tvState;

  // 1C. Search Tab
  console.log('\n--- Navigating to Search Tab ---');
  const searchTabRes = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Search');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('Search tab clicked:', searchTabRes);
  await sleep(1000);
  takeScreenshot('03_search_tab.png');

  // Type search query
  const searchInputRes = await evalCode(`
    (() => {
      const input = document.querySelector('input[type="text"], input[type="search"], input[placeholder*="Search"]');
      if (input) {
        input.value = 'Doraemon';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return { typed: true, value: input.value };
      }
      return { typed: false };
    })()
  `);
  console.log('Search input typed:', searchInputRes);
  await sleep(1000);
  takeScreenshot('04_search_results.png');

  // 1D. My List Tab
  console.log('\n--- Navigating to My List Tab ---');
  const myListRes = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'My List');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('My List tab clicked:', myListRes);
  await sleep(1000);
  takeScreenshot('05_mylist_tab.png');

  // 1E. Home Tab
  console.log('\n--- Navigating back to Home Tab ---');
  const homeTabRes = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Home');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('Home tab clicked:', homeTabRes);
  await sleep(1000);
  takeScreenshot('06_home_tab.png');

  // ─────────────────────────────────────────────────────────────────
  // SECTION 2: INSTANT VIDEO PLAYBACK FROM HOME HERO
  // ─────────────────────────────────────────────────────────────────
  console.log('\n=== SECTION 2: INSTANT PLAYBACK FROM HOME HERO ===');
  const playNowRes = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Play Now'));
      if (btn) {
        btn.click();
        return { clicked: true, text: btn.innerText };
      }
      return { clicked: false };
    })()
  `);
  console.log('Play Now clicked:', playNowRes);

  // Monitor loading and playback start
  let startedPlaying = false;
  let playTime = '00:00';
  for (let i = 0; i < 10; i++) {
    await sleep(1000);
    const check = await evalCode(`
      (() => {
        const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
        const hasControls = !!document.querySelector('button[aria-label="Pause"], button[aria-label="Play"]');
        return {
          time: timeMatch ? timeMatch[1] : '00:00',
          hasControls
        };
      })()
    `);
    console.log(`[Playback Check ${i + 1}s]`, check);
    if (check.time !== '00:00' && check.time !== 'unknown') {
      startedPlaying = true;
      playTime = check.time;
      break;
    }
  }
  console.log('Instant Playback Result:', { startedPlaying, playTime });
  takeScreenshot('07_hero_playback_live.png');
  report.heroPlayback = { playNowRes, startedPlaying, playTime };

  // ─────────────────────────────────────────────────────────────────
  // SECTION 3: IN-APP CUSTOM PLAYER BUTTONS
  // ─────────────────────────────────────────────────────────────────
  console.log('\n=== SECTION 3: IN-APP CUSTOM PLAYER CONTROLS ===');

  async function wake() {
    await evalCode(`
      (() => {
        const container = document.querySelector('div[class*="group/player"]') || document.body;
        container.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
        container.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        return true;
      })()
    `);
    await sleep(250);
  }

  // 3A. Pause
  console.log('\n--- 3A. Testing Pause ---');
  await wake();
  const pauseRes = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Pause"]');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('Pause clicked:', pauseRes);
  await sleep(1500);
  const pausedState = await evalCode(`
    (() => {
      const isPlayVisible = !!document.querySelector('button[aria-label="Play"]');
      const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      return { isPlayVisible, time: timeMatch ? timeMatch[1] : '00:00' };
    })()
  `);
  console.log('Paused state:', pausedState);

  // 3B. Resume (Play)
  console.log('\n--- 3B. Testing Resume (Play) ---');
  await wake();
  const resumeRes = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Play"]');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('Play clicked to resume:', resumeRes);
  await sleep(2000);
  const resumedState = await evalCode(`
    (() => {
      const isPauseVisible = !!document.querySelector('button[aria-label="Pause"]');
      const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      return { isPauseVisible, time: timeMatch ? timeMatch[1] : '00:00' };
    })()
  `);
  console.log('Resumed state:', resumedState);
  report.playPause = { pauseRes, pausedState, resumeRes, resumedState };

  // 3C. Rewind 10s & Forward 10s
  console.log('\n--- 3C. Testing Rewind 10s & Forward 10s ---');
  await wake();
  const timePreSeek = (await evalCode(`
    (() => document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/)?.[1] || 'unknown')()
  `));
  console.log('Time before seek:', timePreSeek);

  await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Rewind 10 Seconds"]');
      if (btn) btn.click();
    })()
  `);
  await sleep(1000);
  const timePostRewind = (await evalCode(`
    (() => document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/)?.[1] || 'unknown')()
  `));
  console.log('Time after rewind 10s:', timePostRewind);

  await wake();
  await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Forward 10 Seconds"]');
      if (btn) btn.click();
    })()
  `);
  await sleep(1000);
  const timePostForward = (await evalCode(`
    (() => document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/)?.[1] || 'unknown')()
  `));
  console.log('Time after forward 10s:', timePostForward);
  report.seekButtons = { timePreSeek, timePostRewind, timePostForward };

  // 3D. Scrubber Progress Slider
  console.log('\n--- 3D. Testing Scrubber Slider ---');
  await wake();
  const scrubberRes = await evalCode(`
    (() => {
      const slider = document.querySelector('input[aria-label="Seek Video Progress"]');
      if (slider) {
        slider.value = 180;
        slider.dispatchEvent(new Event('change', { bubbles: true }));
        return { seeked: true, value: slider.value };
      }
      return { seeked: false };
    })()
  `);
  console.log('Scrubber slider seek:', scrubberRes);
  await sleep(2000);
  const timePostScrubber = (await evalCode(`
    (() => document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/)?.[1] || 'unknown')()
  `));
  console.log('Time after scrubber seek to 180s:', timePostScrubber);
  takeScreenshot('08_scrubber_seek.png');
  report.scrubber = { scrubberRes, timePostScrubber };

  // 3E. Toggle Mute
  console.log('\n--- 3E. Testing Toggle Mute ---');
  await wake();
  const muteRes = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Toggle Mute"]') ||
                  document.querySelector('button[title*="Mute"]');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('Mute clicked:', muteRes);
  await sleep(500);

  // Unmute
  await wake();
  const unmuteRes = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Toggle Mute"]') ||
                  document.querySelector('button[title*="Unmute"]') ||
                  document.querySelector('button[title*="Mute"]');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('Unmute clicked:', unmuteRes);
  report.mute = { muteRes, unmuteRes };

  // 3F. Audio Language Selector (文A)
  console.log('\n--- 3F. Testing In-App Multi-Audio Switcher (文A) ---');
  await wake();
  const langBtnRes = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Audio Language"]') ||
                  document.querySelector('button[aria-label="Audio Track"]');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('Audio Language button clicked:', langBtnRes);
  await sleep(500);
  takeScreenshot('09_audio_menu_open.png');

  const availableAudio = await evalCode(`
    (() => {
      return Array.from(document.querySelectorAll('button'))
        .map(b => b.innerText.trim())
        .filter(t => t.includes('Japanese') || t.includes('Hindi') || t.includes('Track'));
    })()
  `);
  console.log('Available audio tracks in menu:', availableAudio);

  // Switch to Japanese
  const switchJap = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Japanese'));
      if (btn) { btn.click(); return { clicked: true, text: btn.innerText }; }
      return { clicked: false };
    })()
  `);
  console.log('Switched to Japanese:', switchJap);
  await sleep(1500);
  console.log('Logcat after Japanese switch:');
  console.log(getLogcat());

  // Reopen and switch back to Hindi
  await wake();
  await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Audio Language"]') ||
                  document.querySelector('button[aria-label="Audio Track"]');
      if (btn) btn.click();
    })()
  `);
  await sleep(500);
  const switchHin = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Hindi'));
      if (btn) { btn.click(); return { clicked: true, text: btn.innerText }; }
      return { clicked: false };
    })()
  `);
  console.log('Switched back to Hindi:', switchHin);
  await sleep(1500);
  console.log('Logcat after Hindi switch:');
  console.log(getLogcat());
  report.audioTracks = { availableAudio, switchJap, switchHin };

  // 3G. Playback Settings (Speed)
  console.log('\n--- 3G. Testing Playback Speed Settings (Gear) ---');
  await wake();
  await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Playback Settings"]');
      if (btn) btn.click();
    })()
  `);
  await sleep(500);
  takeScreenshot('10_settings_menu_open.png');

  const speeds = await evalCode(`
    (() => {
      return Array.from(document.querySelectorAll('button'))
        .map(b => b.innerText.trim())
        .filter(t => /\\d+(\\.\\d+)?x/.test(t));
    })()
  `);
  console.log('Speed options in settings:', speeds);

  // Select 1.5x
  const speed15 = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === '1.5x');
      if (btn) { btn.click(); return true; }
      return false;
    })()
  `);
  console.log('Speed 1.5x clicked:', speed15);
  await sleep(500);

  // Reopen settings and select 1x
  await wake();
  await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Playback Settings"]');
      if (btn) btn.click();
    })()
  `);
  await sleep(500);
  const speed10 = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === '1x' || b.innerText.trim() === '1.0x');
      if (btn) { btn.click(); return true; }
      return false;
    })()
  `);
  console.log('Speed 1x reset clicked:', speed10);
  report.speed = { speeds, speed15, speed10 };

  // 3H. Next Episode Button
  console.log('\n--- 3H. Testing Next Episode Button ---');
  await wake();
  const titleBeforeNext = await evalCode(`
    (() => document.querySelector('h1, h2, h3')?.innerText || 'unknown')()
  `);
  console.log('Title before Next Episode:', titleBeforeNext);

  await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Next Episode"]') ||
                  Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Next');
      if (btn) btn.click();
    })()
  `);
  await sleep(3000);

  const titleAfterNext = await evalCode(`
    (() => document.querySelector('h1, h2, h3')?.innerText || 'unknown')()
  `);
  console.log('Title after Next Episode:', titleAfterNext);
  takeScreenshot('11_next_episode_playing.png');
  report.nextEpisode = { titleBeforeNext, titleAfterNext };

  // 3I. Fullscreen Mode
  console.log('\n--- 3I. Testing Fullscreen Toggle (Landscape & Back) ---');
  await wake();
  const fsEnter = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Fullscreen"]');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('Fullscreen enter clicked:', fsEnter);
  await sleep(2000);
  takeScreenshot('12_fullscreen_landscape.png');

  // Exit fullscreen
  await wake();
  const fsExit = await evalCode(`
    (() => {
      const btn = document.querySelector('button[aria-label="Exit Fullscreen"]') ||
                  document.querySelector('button[aria-label="Fullscreen"]');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('Fullscreen exit clicked:', fsExit);
  await sleep(1500);
  takeScreenshot('13_fullscreen_portrait_restored.png');
  report.fullscreen = { fsEnter, fsExit };

  // 3J. Back to Browse
  console.log('\n--- 3J. Testing Back to Browse Button ---');
  const backRes = await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Back to Browse') || b.getAttribute('aria-label') === 'Back');
      if (btn) { btn.click(); return { clicked: true }; }
      return { clicked: false };
    })()
  `);
  console.log('Back to Browse clicked:', backRes);
  await sleep(2000);
  takeScreenshot('14_back_to_browse_catalog.png');

  const backState = await evalCode(`
    (() => {
      return {
        url: location.href,
        hasPlayer: !!document.querySelector('.group\\/player'),
        onCatalog: !!document.querySelector('button[class*="rounded"]')
      };
    })()
  `);
  console.log('State after back to browse:', backState);
  report.backToBrowse = { backRes, backState };

  // ─────────────────────────────────────────────────────────────────
  // SECTION 4: MOVIES CATALOG PLAYBACK TEST
  // ─────────────────────────────────────────────────────────────────
  console.log('\n=== SECTION 4: MOVIES CATALOG PLAYBACK TEST ===');
  // Click Movies tab
  await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Movies');
      if (btn) btn.click();
    })()
  `);
  await sleep(1000);

  // Click Movie 04
  const movieClickRes = await evalCode(`
    (() => {
      const el = Array.from(document.querySelectorAll('h3, h4, p, span'))
        .find(e => (e.innerText || '').includes('Castle of the Undersea'));
      if (el) {
        const card = el.closest('.group');
        if (card) { card.click(); return { clicked: true, text: el.innerText }; }
      }
      return { clicked: false };
    })()
  `);
  console.log('Movie 04 clicked:', movieClickRes);
  await sleep(3000);

  const moviePlaybackState = await evalCode(`
    (() => {
      const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      return {
        title: document.querySelector('h1, h2, h3')?.innerText || 'unknown',
        time: timeMatch ? timeMatch[1] : '00:00'
      };
    })()
  `);
  console.log('Movie Playback State:', moviePlaybackState);
  takeScreenshot('15_movie_playback_live.png');
  report.moviePlayback = { movieClickRes, moviePlaybackState };

  // Clean exit
  await evalCode(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Back to Browse') || b.getAttribute('aria-label') === 'Back');
      if (btn) btn.click();
    })()
  `);
  await sleep(1000);

  fs.writeFileSync('e2e_full_report.json', JSON.stringify(report, null, 2));
  console.log('\n===========================================================');
  console.log('       ALL E2E APP & PLAYER TESTS COMPLETED!               ');
  console.log('===========================================================');
}

run().catch(console.error);
