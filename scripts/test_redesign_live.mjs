import { evalInWebview } from './cdp_eval.mjs';

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runTest() {
  console.log('=== STARTING PRODUCTION PLAYER REDESIGN VERIFICATION ON PHYSICAL DEVICE ===\n');

  // Step 1: Open a title (Nobita and Castle of the Undersea / Undersea movie)
  console.log('[Step 1] Navigating to Doraemon Undersea Movie...');
  const navRes = await evalInWebview(`
    (() => {
      // Find Undersea card or first movie card
      const cards = Array.from(document.querySelectorAll('div, button')).filter(el => {
        const text = el.innerText || '';
        return text.includes('Undersea') || text.includes('Castle of the Undersea');
      });
      if (cards.length > 0) {
        cards[0].click();
        return { success: true, target: 'undersea' };
      }
      // Fallback: click any movie card
      const anyCard = document.querySelector('div[class*="cursor-pointer"], button[class*="cursor-pointer"]');
      if (anyCard) {
        anyCard.click();
        return { success: true, target: 'fallback_card' };
      }
      return { success: false };
    })()
  `);
  console.log('Nav result:', navRes.result.value);
  await sleep(1500);

  // If in details page, click Watch / Play button
  console.log('[Step 1b] Clicking Play/Watch button if in details modal...');
  const playClickRes = await evalInWebview(`
    (() => {
      const playBtn = Array.from(document.querySelectorAll('button')).find(b => {
        const t = (b.innerText || '').toLowerCase();
        return t.includes('watch') || t.includes('play') || t.includes('stream');
      });
      if (playBtn) {
        playBtn.click();
        return { clicked: true, text: playBtn.innerText };
      }
      return { clicked: false };
    })()
  `);
  console.log('Play button click:', playClickRes.result.value);
  await sleep(2500);

  // Step 2: Check Player loaded and video element / controls state
  console.log('[Step 2] Auditing Player Dimensions & Edge-to-Edge Top Placement...');
  const playerAudit = await evalInWebview(`
    (() => {
      const video = document.querySelector('video');
      const timeMatch = document.body.innerText.match(/(\\d+:\\d+)\\s*\\/\\s*\\d+:\\d+/);
      const isPlayVisible = !!document.querySelector('button[aria-label="Play"]');
      const isPauseVisible = !!document.querySelector('button[aria-label="Pause"]');
      const title = document.querySelector('h1, h2, h3')?.innerText;
      
      const rect = video ? video.getBoundingClientRect() : null;
      return {
        hasVideo: !!video,
        videoDimensions: rect ? { width: Math.round(rect.width), height: Math.round(rect.height), top: Math.round(rect.top) } : null,
        timeMatch: timeMatch ? timeMatch[0] : 'none',
        isPlayVisible,
        isPauseVisible,
        title
      };
    })()
  `);
  console.log('Player audit:', JSON.stringify(playerAudit.result.value, null, 2));

  // Step 3: Audit Cinema Center Cluster Buttons & Touch Targets
  console.log('\n[Step 3] Auditing Cinema Center Cluster (Rewind 10s, Play/Pause, Forward 10s)...');
  const centerClusterAudit = await evalInWebview(`
    (() => {
      const playPauseBtn = document.querySelector('button[aria-label="Play"], button[aria-label="Pause"]');
      const rewindBtn = document.querySelector('button[aria-label="Rewind 10s"]');
      const forwardBtn = document.querySelector('button[aria-label="Forward 10s"]');

      return {
        playPause: playPauseBtn ? {
          label: playPauseBtn.getAttribute('aria-label'),
          width: Math.round(playPauseBtn.getBoundingClientRect().width),
          height: Math.round(playPauseBtn.getBoundingClientRect().height)
        } : null,
        rewind: rewindBtn ? {
          width: Math.round(rewindBtn.getBoundingClientRect().width),
          height: Math.round(rewindBtn.getBoundingClientRect().height)
        } : null,
        forward: forwardBtn ? {
          width: Math.round(forwardBtn.getBoundingClientRect().width),
          height: Math.round(forwardBtn.getBoundingClientRect().height)
        } : null
      };
    })()
  `);
  console.log('Center Cluster Touch Targets:', JSON.stringify(centerClusterAudit.result.value, null, 2));

  // Step 4: Audit Bottom Toolbar Touch Targets (48dp Accessibility Standard)
  console.log('\n[Step 4] Auditing Bottom Toolbar Touch Targets...');
  const toolbarAudit = await evalInWebview(`
    (() => {
      const scrubber = document.querySelector('input[aria-label="Seek Video Progress"]');
      const scrubberContainer = scrubber ? scrubber.parentElement.getBoundingClientRect() : null;
      const audioBtn = document.querySelector('button[aria-label="Audio Language"]');
      const settingsBtn = document.querySelector('button[aria-label="Playback Settings"]');
      const fullscreenBtn = document.querySelector('button[aria-label="Fullscreen"], button[aria-label="Exit Fullscreen"]');
      const muteBtn = document.querySelector('button[aria-label="Toggle Mute"]');
      const lockBtn = document.querySelector('button[aria-label="Lock Screen"]');

      return {
        scrubberTouchHeight: scrubberContainer ? Math.round(scrubberContainer.height) : null,
        audioBtn: audioBtn ? { width: Math.round(audioBtn.getBoundingClientRect().width), height: Math.round(audioBtn.getBoundingClientRect().height) } : null,
        settingsBtn: settingsBtn ? { width: Math.round(settingsBtn.getBoundingClientRect().width), height: Math.round(settingsBtn.getBoundingClientRect().height) } : null,
        fullscreenBtn: fullscreenBtn ? { width: Math.round(fullscreenBtn.getBoundingClientRect().width), height: Math.round(fullscreenBtn.getBoundingClientRect().height) } : null,
        muteBtn: muteBtn ? { width: Math.round(muteBtn.getBoundingClientRect().width), height: Math.round(muteBtn.getBoundingClientRect().height) } : null,
        lockBtn: lockBtn ? { width: Math.round(lockBtn.getBoundingClientRect().width), height: Math.round(lockBtn.getBoundingClientRect().height) } : null
      };
    })()
  `);
  console.log('Toolbar Touch Targets:', JSON.stringify(toolbarAudit.result.value, null, 2));

  // Step 5: Test Play / Pause Toggle from Center Cluster
  console.log('\n[Step 5] Testing Center Cluster Play / Pause Toggle...');
  const pauseTest = await evalInWebview(`
    (() => {
      const playPauseBtn = document.querySelector('button[aria-label="Play"], button[aria-label="Pause"]');
      if (playPauseBtn) {
        playPauseBtn.click();
        return { clicked: true, labelBefore: playPauseBtn.getAttribute('aria-label') };
      }
      return { clicked: false };
    })()
  `);
  console.log('Toggled Play/Pause:', pauseTest.result.value);
  await sleep(1000);

  const afterPauseAudit = await evalInWebview(`
    (() => {
      const playPauseBtn = document.querySelector('button[aria-label="Play"], button[aria-label="Pause"]');
      return { currentLabel: playPauseBtn?.getAttribute('aria-label') };
    })()
  `);
  console.log('After toggle state:', afterPauseAudit.result.value);

  // Resume playback
  await evalInWebview(`
    (() => {
      const playPauseBtn = document.querySelector('button[aria-label="Play"], button[aria-label="Pause"]');
      if (playPauseBtn && playPauseBtn.getAttribute('aria-label') === 'Play') {
        playPauseBtn.click();
      }
    })()
  `);
  await sleep(1000);

  // Step 6: Test Mobile Audio Bottom Sheet
  console.log('\n[Step 6] Testing Mobile Audio Bottom Sheet...');
  const openAudioSheetRes = await evalInWebview(`
    (() => {
      const audioBtn = document.querySelector('button[aria-label="Audio Language"]');
      if (audioBtn) {
        audioBtn.click();
        return { clicked: true };
      }
      return { clicked: false };
    })()
  `);
  console.log('Opened Audio Sheet:', openAudioSheetRes.result.value);
  await sleep(500);

  const audioSheetAudit = await evalInWebview(`
    (() => {
      const sheet = document.querySelector('div[class*="rounded-t-3xl"]');
      const trackButtons = Array.from(document.querySelectorAll('button')).filter(b => {
        const text = b.innerText || '';
        return text.includes('Japanese') || text.includes('Hindi');
      }).map(b => ({
        text: b.innerText.trim(),
        height: Math.round(b.getBoundingClientRect().height)
      }));

      return {
        sheetVisible: !!sheet,
        tracks: trackButtons
      };
    })()
  `);
  console.log('Audio Sheet Content:', JSON.stringify(audioSheetAudit.result.value, null, 2));

  // Test selecting a track (e.g. Hindi Dub)
  const selectTrackRes = await evalInWebview(`
    (() => {
      const hindiBtn = Array.from(document.querySelectorAll('button')).find(b => (b.innerText || '').includes('Hindi'));
      if (hindiBtn) {
        hindiBtn.click();
        return { clicked: true, label: hindiBtn.innerText.trim() };
      }
      return { clicked: false };
    })()
  `);
  console.log('Switched Track:', selectTrackRes.result.value);
  await sleep(1000);

  // Step 7: Test Settings Bottom Sheet & Scale Mode
  console.log('\n[Step 7] Testing Settings Bottom Sheet & Video Display Mode...');
  await evalInWebview(`
    (() => {
      const settingsBtn = document.querySelector('button[aria-label="Playback Settings"]');
      if (settingsBtn) settingsBtn.click();
    })()
  `);
  await sleep(500);

  const settingsSheetAudit = await evalInWebview(`
    (() => {
      const speeds = Array.from(document.querySelectorAll('button')).filter(b => /\\d+(\\.\\d+)?x/.test(b.innerText)).map(b => b.innerText.trim());
      const displayModes = Array.from(document.querySelectorAll('button')).filter(b => {
        const t = b.innerText || '';
        return t.includes('Fit') || t.includes('Fill') || t.includes('16:9');
      }).map(b => b.innerText.trim());

      return {
        speeds,
        displayModes
      };
    })()
  `);
  console.log('Settings Options:', JSON.stringify(settingsSheetAudit.result.value, null, 2));

  // Step 8: Test Android Hardware Back Hierarchical Navigation
  console.log('\n[Step 8] Testing Android Hardware Back Hierarchical Navigation...');
  
  // Test A: Close Open Sheet with Back
  const backClosesSheetRes = await evalInWebview(`
    (() => {
      const res = window.handleAndroidBack ? window.handleAndroidBack() : false;
      const sheetAfter = !!document.querySelector('div[class*="rounded-t-3xl"]');
      return { handled: res, sheetStillOpen: sheetAfter };
    })()
  `);
  console.log('Hardware Back on Sheet:', backClosesSheetRes.result.value);
  await sleep(500);

  // Test B: Screen Lock & Unlock with Back
  console.log('\n[Step 9] Testing Screen Lock & Back Unlock...');
  const lockRes = await evalInWebview(`
    (() => {
      const lockBtn = document.querySelector('button[aria-label="Lock Screen"]');
      if (lockBtn) {
        lockBtn.click();
        return { locked: true };
      }
      return { locked: false };
    })()
  `);
  console.log('Locked screen:', lockRes.result.value);
  await sleep(500);

  const backUnlocksRes = await evalInWebview(`
    (() => {
      const handled = window.handleAndroidBack ? window.handleAndroidBack() : false;
      return { handled };
    })()
  `);
  console.log('Hardware Back unlocks screen:', backUnlocksRes.result.value);
  await sleep(500);

  // Step 10: Double Tap Seek Simulation
  console.log('\n[Step 10] Testing Double Tap Left / Right Seeking Wave Indicator...');
  const doubleTapRes = await evalInWebview(`
    (() => {
      // Simulate left double tap seek
      const container = document.querySelector('div[class*="overflow-hidden"], div[class*="overflow-visible"]');
      if (container) {
        // Dispatch touch events on left side
        const rect = container.getBoundingClientRect();
        const touch1 = new Touch({
          identifier: 1,
          target: container,
          clientX: rect.left + rect.width * 0.2,
          clientY: rect.top + rect.height * 0.5
        });
        const e1 = new TouchEvent('touchend', { changedTouches: [touch1], bubbles: true });
        container.dispatchEvent(e1);

        const touch2 = new Touch({
          identifier: 2,
          target: container,
          clientX: rect.left + rect.width * 0.2,
          clientY: rect.top + rect.height * 0.5
        });
        const e2 = new TouchEvent('touchend', { changedTouches: [touch2], bubbles: true });
        container.dispatchEvent(e2);
        return { simulated: true };
      }
      return { simulated: false };
    })()
  `);
  console.log('Double-tap simulation result:', doubleTapRes.result.value);
  await sleep(300);

  const waveCheck = await evalInWebview(`
    (() => {
      const text = document.body.innerText;
      return {
        hasRewindFeedback: text.includes('-10 SEC') || text.includes('10 SEC'),
      };
    })()
  `);
  console.log('Seek Wave Ripple Indicator Active:', waveCheck.result.value);

  console.log('\n=== PRODUCTION PLAYER REDESIGN LIVE VERIFICATION COMPLETE ===');
}

runTest().catch(console.error);
