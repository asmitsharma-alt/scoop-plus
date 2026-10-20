/**
 * Native Desktop IPC Bridge for Scoop+ (Windows .NET 8 / LibVLC / WebView2)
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

/** Check if running inside the Scoop+ Windows Desktop WebView2 runtime */
export const isDesktopApp = (): boolean => {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).chrome?.webview?.postMessage);
};

/** Send a message to the native C# LibVLC host */
export const sendDesktopMessage = (message: Record<string, any>): void => {
  if (isDesktopApp()) {
    try {
      (window as any).chrome.webview.postMessage(message);
    } catch (err) {
      console.warn('[DesktopBridge] Failed to post message to host:', err);
    }
  }
};

/** Listen for events emitted by the native C# LibVLC host */
export const subscribeToDesktopEvents = (callback: (event: DesktopBridgeEvent) => void): (() => void) => {
  if (!isDesktopApp()) return () => {};

  const handler = (msgEvent: any) => {
    try {
      const data: DesktopBridgeEvent = msgEvent.data;
      if (data && data.type) {
        callback(data);
      }
    } catch (err) {
      console.error('[DesktopBridge] Error parsing event from host:', err);
    }
  };

  (window as any).chrome.webview.addEventListener('message', handler);
  return () => {
    try {
      (window as any).chrome.webview.removeEventListener('message', handler);
    } catch {}
  };
};

// Player Command Helpers
export const desktopPlayer = {
  play: (url: string, title?: string, time?: number) => {
    sendDesktopMessage({ type: 'PLAY', url, title, time });
  },
  pause: () => {
    sendDesktopMessage({ type: 'PAUSE' });
  },
  resume: () => {
    sendDesktopMessage({ type: 'RESUME' });
  },
  seek: (time: number) => {
    sendDesktopMessage({ type: 'SEEK', time });
  },
  setAudioTrack: (trackId: number) => {
    sendDesktopMessage({ type: 'SET_AUDIO_TRACK', trackId });
  },
  setSubtitleTrack: (trackId: number) => {
    sendDesktopMessage({ type: 'SET_SUBTITLE_TRACK', trackId });
  },
  setVolume: (volume: number) => {
    sendDesktopMessage({ type: 'SET_VOLUME', volume: Math.round(volume * 100) });
  },
  setRate: (rate: number) => {
    sendDesktopMessage({ type: 'SET_RATE', rate });
  },
  stop: () => {
    sendDesktopMessage({ type: 'STOP' });
  },
  toggleFullscreen: (fullscreen?: boolean) => {
    sendDesktopMessage({ type: 'TOGGLE_FULLSCREEN', fullscreen });
  }
};
