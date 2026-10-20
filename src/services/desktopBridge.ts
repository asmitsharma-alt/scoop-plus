/**
 * Native Multi-Audio IPC Bridge for Scoop+ (Windows LibVLC / Android LibVLC / WebView2)
 * Enables lossless native multi-audio playback (EAC3, AC3, AAC, MP3, DTS) with zero browser codec limits.
 */

export interface DesktopAudioTrack {
  id: number;
  label: string;
}

export interface DesktopSubtitleTrack {
  id: number;
  label: string;
}

export interface DesktopBridgeEvent {
  type: 'TIME_UPDATE' | 'AUDIO_TRACKS' | 'BUFFERING' | 'PLAYING' | 'PAUSED' | 'STOPPED' | 'ENDED' | 'FULLSCREEN_CHANGED' | 'ERROR';
  currentTime?: number;
  duration?: number;
  percent?: number;
  isBuffering?: boolean;
  tracks?: DesktopAudioTrack[];
  currentTrack?: number;
  subtitles?: DesktopSubtitleTrack[];
  currentSubtitle?: number;
  isFullscreen?: boolean;
  message?: string;
}

/** Check if running inside either Windows Desktop LibVLC runtime or Android Native LibVLC runtime */
export const isDesktopApp = (): boolean => {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as any).chrome?.webview?.postMessage ||
    ((window as any).AndroidBridge && typeof (window as any).AndroidBridge.play === 'function')
  );
};

export const isNativeVlcHost = isDesktopApp;

/** Send a message to the native C# LibVLC host on Windows */
export const sendDesktopMessage = (message: Record<string, any>): void => {
  if (typeof window === 'undefined') return;
  if ((window as any).chrome?.webview?.postMessage) {
    try {
      (window as any).chrome.webview.postMessage(message);
    } catch (err) {
      console.warn('[DesktopBridge] Failed to post message to host:', err);
    }
  }
};

/** Listen for events emitted by either native Windows LibVLC or Android LibVLC */
export const subscribeToDesktopEvents = (callback: (event: DesktopBridgeEvent) => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};

  // Android LibVLC event listener
  const androidHandler = (e: any) => {
    if (e.detail && e.detail.type) {
      callback(e.detail);
    }
  };
  window.addEventListener('native-player-event', androidHandler);

  // Windows Desktop WebView2 event listener
  const desktopHandler = (msgEvent: any) => {
    try {
      const data: DesktopBridgeEvent = msgEvent.data;
      if (data && data.type) {
        callback(data);
      }
    } catch (err) {
      console.error('[DesktopBridge] Error parsing event from host:', err);
    }
  };
  (window as any).chrome?.webview?.addEventListener('message', desktopHandler);

  return () => {
    window.removeEventListener('native-player-event', androidHandler);
    try {
      (window as any).chrome?.webview?.removeEventListener('message', desktopHandler);
    } catch {}
  };
};

// Unified Native Player IPC Commands (Windows Desktop & Android App)
export const desktopPlayer = {
  play: (url: string, title?: string, time?: number) => {
    const bridge = (window as any).AndroidBridge;
    if (bridge && typeof bridge.play === 'function') {
      bridge.play(url, title || '', time || 0);
    } else {
      sendDesktopMessage({ type: 'PLAY', url, title, time });
    }
  },
  pause: () => {
    const bridge = (window as any).AndroidBridge;
    if (bridge && typeof bridge.pause === 'function') {
      bridge.pause();
    } else {
      sendDesktopMessage({ type: 'PAUSE' });
    }
  },
  resume: () => {
    const bridge = (window as any).AndroidBridge;
    if (bridge && typeof bridge.resume === 'function') {
      bridge.resume();
    } else {
      sendDesktopMessage({ type: 'RESUME' });
    }
  },
  seek: (time: number) => {
    const bridge = (window as any).AndroidBridge;
    if (bridge && typeof bridge.seek === 'function') {
      bridge.seek(time);
    } else {
      sendDesktopMessage({ type: 'SEEK', time });
    }
  },
  setAudioTrack: (trackId: number) => {
    const bridge = (window as any).AndroidBridge;
    if (bridge && typeof bridge.setAudioTrack === 'function') {
      bridge.setAudioTrack(trackId);
    } else {
      sendDesktopMessage({ type: 'SET_AUDIO_TRACK', trackId });
    }
  },
  queryTracks: () => {
    const bridge = (window as any).AndroidBridge;
    if (bridge && typeof bridge.queryTracks === 'function') {
      bridge.queryTracks();
    } else {
      sendDesktopMessage({ type: 'QUERY_TRACKS' });
    }
  },
  setSubtitleTrack: (trackId: number) => {
    sendDesktopMessage({ type: 'SET_SUBTITLE_TRACK', trackId });
  },
  setVolume: (volume: number) => {
    const bridge = (window as any).AndroidBridge;
    if (bridge && typeof bridge.setVolume === 'function') {
      bridge.setVolume(Math.round(volume * 100));
    } else {
      sendDesktopMessage({ type: 'SET_VOLUME', volume: Math.round(volume * 100) });
    }
  },
  setRate: (rate: number) => {
    const bridge = (window as any).AndroidBridge;
    if (bridge && typeof bridge.setRate === 'function') {
      bridge.setRate(rate);
    } else {
      sendDesktopMessage({ type: 'SET_RATE', rate });
    }
  },
  stop: () => {
    const bridge = (window as any).AndroidBridge;
    if (bridge && typeof bridge.stop === 'function') {
      bridge.stop();
    } else {
      sendDesktopMessage({ type: 'STOP' });
    }
  },
  setBounds: (left: number, top: number, width: number, height: number) => {
    const bridge = (window as any).AndroidBridge;
    if (bridge && typeof bridge.setBounds === 'function') {
      bridge.setBounds(Math.round(left), Math.round(top), Math.round(width), Math.round(height));
    }
  },
  setScaleType: (scaleType: string) => {
    const bridge = (window as any).AndroidBridge;
    if (bridge && typeof bridge.setScaleType === 'function') {
      bridge.setScaleType(scaleType);
    }
  },
  triggerHaptic: (type: string = 'light') => {
    const bridge = (window as any).AndroidBridge;
    if (bridge && typeof bridge.triggerHaptic === 'function') {
      bridge.triggerHaptic(type);
    } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(type === 'medium' ? 25 : 15); } catch {}
    }
  },
  toggleFullscreen: (fullscreen?: boolean) => {
    const bridge = (window as any).AndroidBridge;
    if (bridge) {
      if (typeof bridge.setOrientation === 'function') {
        bridge.setOrientation(fullscreen ? 'landscape' : 'portrait');
      }
      if (typeof bridge.setImmersive === 'function') {
        bridge.setImmersive(Boolean(fullscreen));
      }
    } else {
      sendDesktopMessage({ type: 'TOGGLE_FULLSCREEN', fullscreen });
    }
  }
};
