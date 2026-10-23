/**
 * Web Platform Bridge & Tactile Feedback Service
 * Provides browser tactile feedback and compatibility stubs for the web player.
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

/** In web-only deployment, always returns false */
export const isDesktopApp = (): boolean => false;

export const isNativeVlcHost = isDesktopApp;

export const sendDesktopMessage = (_message: Record<string, any>): void => {};

export const subscribeToDesktopEvents = (_callback: (event: DesktopBridgeEvent) => void): (() => void) => {
  return () => {};
};

// Web Player Bridge Controls
export const desktopPlayer = {
  play: (_url: string, _title?: string, _time?: number) => {},
  pause: () => {},
  resume: () => {},
  seek: (_time: number) => {},
  setAudioTrack: (_trackId: number) => {},
  queryTracks: () => {},
  setSubtitleTrack: (_trackId: number) => {},
  setVolume: (_volume: number) => {},
  setRate: (_rate: number) => {},
  stop: () => {},
  setBounds: (_left: number, _top: number, _width: number, _height: number) => {},
  setScaleType: (_scaleType: string) => {},
  triggerHaptic: (type: string = 'light') => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        if (type === 'heavy') navigator.vibrate([20, 40, 20]);
        else if (type === 'medium') navigator.vibrate(25);
        else navigator.vibrate(15);
      } catch {}
    }
  },
  toggleFullscreen: (_fullscreen?: boolean) => {}
};
