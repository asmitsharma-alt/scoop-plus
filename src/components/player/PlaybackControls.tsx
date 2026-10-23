import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX, 
  Maximize, Minimize, PictureInPicture, Settings, 
  Subtitles, Check, SkipForward, SkipBack, Languages, ExternalLink, X, SlidersHorizontal, Crop
} from 'lucide-react';
import { desktopPlayer } from '../../services/desktopBridge';

export interface PlaybackControlsProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  currentTime: number;
  duration: number;
  onSeek: (time: number) => void;
  volume: number;
  isMuted: boolean;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  playbackSpeed: number;
  onSpeedChange: (speed: number) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onTogglePip: () => void;
  onSkipSeconds: (sec: number) => void;
  subtitles?: { label: string; lang: string }[];
  currentSubtitle?: string | null;
  onSubtitleChange?: (lang: string | null) => void;
  audioTracks?: { index: number; label: string; language: string }[];
  currentAudioTrack?: number;
  onAudioTrackChange?: (trackIndex: number) => void;
  onNextEpisode?: () => void;
  hasNextEpisode?: boolean;
  onPreviousEpisode?: () => void;
  hasPreviousEpisode?: boolean;
  onMenuOpenChange?: (isOpen: boolean) => void;
  onOpenExternalPlayer?: () => void;
  scaleType?: string;
  onScaleTypeChange?: (scale: string) => void;
}

export const PlaybackControls: React.FC<PlaybackControlsProps> = ({
  isPlaying,
  onTogglePlay,
  currentTime,
  duration,
  onSeek,
  volume,
  isMuted,
  onVolumeChange,
  onToggleMute,
  playbackSpeed,
  onSpeedChange,
  isFullscreen,
  onToggleFullscreen,
  onTogglePip,
  onSkipSeconds,
  subtitles = [],
  currentSubtitle = null,
  onSubtitleChange,
  audioTracks = [],
  currentAudioTrack = 1,
  onAudioTrackChange,
  onNextEpisode,
  hasNextEpisode = false,
  onPreviousEpisode,
  hasPreviousEpisode = false,
  onMenuOpenChange,
  onOpenExternalPlayer,
  scaleType = 'FIT',
  onScaleTypeChange
}) => {
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [showSubtitlesMenu, setShowSubtitlesMenu] = useState(false);
  const [showAudioMenu, setShowAudioMenu] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubPreviewTime, setScrubPreviewTime] = useState<number | null>(null);

  const isAnyMenuOpen = showSettingsMenu || showSubtitlesMenu || showAudioMenu;

  const settingsRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLDivElement>(null);
  const subtitlesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onMenuOpenChange?.(isAnyMenuOpen);
  }, [isAnyMenuOpen, onMenuOpenChange]);

  const closeAllMenus = () => {
    setShowSettingsMenu(false);
    setShowSubtitlesMenu(false);
    setShowAudioMenu(false);
  };

  // Close menus on outside click or Escape key (Desktop)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (showSettingsMenu && settingsRef.current && !settingsRef.current.contains(target)) {
        setShowSettingsMenu(false);
      }
      if (showAudioMenu && audioRef.current && !audioRef.current.contains(target)) {
        setShowAudioMenu(false);
      }
      if (showSubtitlesMenu && subtitlesRef.current && !subtitlesRef.current.contains(target)) {
        setShowSubtitlesMenu(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isAnyMenuOpen) {
        closeAllMenus();
      }
    };

    if (isAnyMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAnyMenuOpen, showSettingsMenu, showAudioMenu, showSubtitlesMenu]);

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds <= 0 || !isFinite(seconds)) return '00:00';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const activeTime = isScrubbing && scrubPreviewTime !== null ? scrubPreviewTime : currentTime;
  const progressPercent = (duration > 0 && isFinite(duration)) ? (activeTime / duration) * 100 : 0;

  const handleMobileSeekChange = (newVal: number) => {
    setScrubPreviewTime(newVal);
    onSeek(newVal);
    desktopPlayer.triggerHaptic('light');
  };

  return (
    <div 
      onTouchEnd={(e) => e.stopPropagation()}
      className="absolute bottom-0 inset-x-0 z-30 bg-gradient-to-t from-black/95 via-black/80 to-transparent p-3 sm:p-4 md:p-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] transition-opacity duration-300 select-none"
    >
      {/* ─────────────────────────────────────────────────────────────
          1. MOBILE BOTTOM SHEETS BACKDROP (< md)
      ───────────────────────────────────────────────────────────── */}
      {isAnyMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={closeAllMenus}
        />
      )}

      {/* ─────────────────────────────────────────────────────────────
          2A. ANDROID & MOBILE CONTROLS (< md)
          Netflix & Prime Video ergonomic touch-first layout:
          - Row 1: High-contrast Timecodes (Current & Duration)
          - Row 2: 44dp Touch-Area Scrubber with Scrub Time Bubble
          - Row 3: 48dp Touch Targets (Next/Prev, Mute, Audio, Sub, Settings, Fullscreen)
      ───────────────────────────────────────────────────────────── */}
      <div className="flex md:hidden flex-col gap-1.5 relative z-30">
        
        {/* Row 1: Precise Timecodes & Scrub Indicator */}
        <div className="flex items-center justify-between text-xs font-mono font-bold px-0.5 select-none">
          <div className="flex items-center gap-1.5">
            <span className="text-[#CCFF00] font-black tracking-wide text-xs">
              {formatTime(activeTime)}
            </span>
            {isScrubbing && (
              <span className="text-[10px] bg-[#CCFF00] text-black font-black px-1.5 py-0.5 rounded uppercase">
                SEEKING
              </span>
            )}
          </div>
          <span className="text-slate-400 font-medium">
            {formatTime(duration)}
          </span>
        </div>

        {/* Row 2: 44dp Generous Touch-Target Scrubber */}
        <div className="relative flex items-center h-11 cursor-pointer touch-none group/scrub">
          {/* Visual Track */}
          <div className="relative w-full h-2 bg-slate-800/90 rounded-full overflow-hidden border border-white/10 group-hover/scrub:h-2.5 transition-all">
            <div
              className="h-full bg-[#CCFF00] rounded-full transition-all duration-75"
              style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
            />
          </div>

          {/* Tactile Knob */}
          <div
            className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#CCFF00] border-2 border-black shadow-[1.5px_1.5px_0px_#000] pointer-events-none transition-transform opacity-100 scale-110"
            style={{ left: `calc(${Math.min(98.5, Math.max(1.5, progressPercent))}% - 8px)` }}
          />

          {/* Interactive Native Range Input spanning full 44dp touch height */}
          <input
            type="range"
            min="0"
            max={duration || 100}
            step="0.1"
            value={activeTime}
            onPointerDown={() => setIsScrubbing(true)}
            onPointerUp={() => setIsScrubbing(false)}
            onTouchStart={() => setIsScrubbing(true)}
            onTouchEnd={() => setIsScrubbing(false)}
            onChange={(e) => handleMobileSeekChange(parseFloat(e.target.value))}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
            aria-label="Seek Video Progress"
          />
        </div>

        {/* Row 3: Primary Touch Actions (48dp Minimum Android Targets) */}
        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          {/* Left Cluster: Episode Navigation */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {onPreviousEpisode && hasPreviousEpisode && (
              <button
                onClick={() => {
                  desktopPlayer.triggerHaptic();
                  onPreviousEpisode();
                }}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-2xl bg-[#141824] active:bg-[#CCFF00] text-slate-200 active:text-black border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                title="Previous Episode"
                aria-label="Previous Episode"
              >
                <SkipBack className="w-4 h-4" />
              </button>
            )}

            {onNextEpisode && hasNextEpisode && (
              <button
                onClick={() => {
                  desktopPlayer.triggerHaptic();
                  onNextEpisode();
                }}
                className="min-h-[44px] px-3.5 rounded-2xl bg-[#CCFF00] text-black border-2 border-black shadow-[2px_2px_0px_#000] flex items-center gap-1.5 cursor-pointer font-black text-xs active:translate-x-[1px] active:translate-y-[1px] active:scale-95 transition-transform"
                title="Next Episode"
                aria-label="Next Episode"
              >
                <SkipForward className="w-4 h-4 fill-black" />
                <span className="font-black text-xs tracking-wide">Next</span>
              </button>
            )}
          </div>

          {/* Right Cluster: Feature Toggles (48dp targets) */}
          <div className="flex items-center gap-1.5">
            {/* Toggle Mute */}
            <button
              onClick={() => {
                desktopPlayer.triggerHaptic();
                onToggleMute();
              }}
              className="min-w-[44px] min-h-[44px] rounded-2xl bg-black/70 active:bg-white/20 text-slate-200 border-2 border-black shadow-[1.5px_1.5px_0px_#000] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              title={isMuted ? 'Unmute' : 'Mute'}
              aria-label="Toggle Mute"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-[#FF5353]" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            {/* Audio Track Selector Button */}
            {audioTracks && audioTracks.length > 1 && (
              <button
                onClick={() => {
                  desktopPlayer.triggerHaptic();
                  setShowAudioMenu(!showAudioMenu);
                  setShowSettingsMenu(false);
                  setShowSubtitlesMenu(false);
                }}
                className={`min-w-[44px] min-h-[44px] rounded-2xl border-2 border-black shadow-[1.5px_1.5px_0px_#000] flex items-center justify-center cursor-pointer active:scale-95 transition-all ${
                  showAudioMenu
                    ? 'bg-[#CCFF00] text-black font-black'
                    : 'bg-black/70 text-slate-200 active:bg-white/20'
                }`}
                title="Audio Language"
                aria-label="Audio Language"
              >
                <Languages className="w-4 h-4" />
              </button>
            )}

            {/* Subtitles Button */}
            {subtitles.length > 0 && (
              <button
                onClick={() => {
                  desktopPlayer.triggerHaptic();
                  setShowSubtitlesMenu(!showSubtitlesMenu);
                  setShowSettingsMenu(false);
                  setShowAudioMenu(false);
                }}
                className={`min-w-[44px] min-h-[44px] rounded-2xl border-2 border-black shadow-[1.5px_1.5px_0px_#000] flex items-center justify-center cursor-pointer active:scale-95 transition-all ${
                  currentSubtitle
                    ? 'bg-[#C4B5FD] text-black font-black'
                    : 'bg-black/70 text-slate-200 active:bg-white/20'
                }`}
                title="Subtitles"
                aria-label="Subtitles"
              >
                <Subtitles className="w-4 h-4" />
              </button>
            )}

            {/* Playback Settings / Speed / Fit Mode */}
            <button
              onClick={() => {
                desktopPlayer.triggerHaptic();
                setShowSettingsMenu(!showSettingsMenu);
                setShowSubtitlesMenu(false);
                setShowAudioMenu(false);
              }}
              className={`min-w-[44px] min-h-[44px] rounded-2xl border-2 border-black shadow-[1.5px_1.5px_0px_#000] flex items-center justify-center cursor-pointer active:scale-95 transition-all ${
                showSettingsMenu
                  ? 'bg-[#CCFF00] text-black font-black'
                  : 'bg-black/70 text-slate-200 active:bg-white/20'
              }`}
              title="Playback Settings"
              aria-label="Playback Settings"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Fullscreen Toggle */}
            <button
              onClick={() => {
                desktopPlayer.triggerHaptic();
                onToggleFullscreen();
              }}
              className="min-w-[44px] min-h-[44px] rounded-2xl bg-black/80 active:bg-[#CCFF00] active:text-black text-white border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
          </div>
        </div>

      </div>

      {/* ─────────────────────────────────────────────────────────────
          2B. MOBILE BOTTOM SHEETS (< md)
          Slide-up sheets with rounded-t-3xl and safe bottom padding
      ───────────────────────────────────────────────────────────── */}
      {/* 1. Audio Language Bottom Sheet */}
      {showAudioMenu && audioTracks && audioTracks.length > 0 && (
        <div className="md:hidden fixed inset-x-0 bottom-0 z-50 bg-[#121622]/98 backdrop-blur-2xl border-t-3 border-black rounded-t-3xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgba(0,0,0,0.9)] flex flex-col gap-3 animate-in slide-in-from-bottom duration-200">
          <div className="w-12 h-1.5 bg-slate-700 rounded-full mx-auto" />
          <div className="flex items-center justify-between pb-1 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Languages className="w-4 h-4 text-[#CCFF00]" />
              <span className="font-mono text-xs uppercase font-black tracking-wider text-slate-200">
                Audio Track (Language)
              </span>
            </div>
            <button 
              onClick={() => setShowAudioMenu(false)}
              className="w-8 h-8 rounded-full bg-white/10 active:bg-white/20 flex items-center justify-center text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col gap-2 pt-1 max-h-[50vh] overflow-y-auto">
            {audioTracks.map((trk) => (
              <button
                key={trk.index}
                onClick={() => {
                  desktopPlayer.triggerHaptic('medium');
                  onAudioTrackChange?.(trk.index);
                  setShowAudioMenu(false);
                }}
                className={`min-h-[48px] px-4 py-3 rounded-2xl flex items-center justify-between font-bold text-sm cursor-pointer transition-all border-2 ${
                  currentAudioTrack === trk.index
                    ? 'bg-[#CCFF00] text-black border-black font-black shadow-[2px_2px_0px_#000]'
                    : 'bg-slate-800/80 text-slate-200 border-white/10 active:bg-slate-700'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Languages className={`w-4 h-4 ${currentAudioTrack === trk.index ? 'text-black' : 'text-slate-400'}`} />
                  <span>{trk.label}</span>
                </div>
                {currentAudioTrack === trk.index && <Check className="w-5 h-5 text-black stroke-[3]" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 2. Playback Settings Bottom Sheet */}
      {showSettingsMenu && (
        <div className="md:hidden fixed inset-x-0 bottom-0 z-50 bg-[#121622]/98 backdrop-blur-2xl border-t-3 border-black rounded-t-3xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgba(0,0,0,0.9)] flex flex-col gap-4 animate-in slide-in-from-bottom duration-200">
          <div className="w-12 h-1.5 bg-slate-700 rounded-full mx-auto" />
          <div className="flex items-center justify-between pb-1 border-b border-white/10">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#CCFF00]" />
              <span className="font-mono text-xs uppercase font-black tracking-wider text-slate-200">
                Playback Settings
              </span>
            </div>
            <button 
              onClick={() => setShowSettingsMenu(false)}
              className="w-8 h-8 rounded-full bg-white/10 active:bg-white/20 flex items-center justify-center text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Speed Selector */}
          <div>
            <span className="text-[11px] font-mono uppercase font-black text-slate-400 block mb-2">
              Playback Speed
            </span>
            <div className="grid grid-cols-5 gap-2">
              {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
                <button
                  key={spd}
                  onClick={() => {
                    desktopPlayer.triggerHaptic();
                    onSpeedChange(spd);
                    setShowSettingsMenu(false);
                  }}
                  className={`min-h-[44px] rounded-xl font-mono text-xs font-bold cursor-pointer flex items-center justify-center border-2 transition-all ${
                    playbackSpeed === spd
                      ? 'bg-[#CCFF00] text-black border-black font-black shadow-[2px_2px_0px_#000]'
                      : 'bg-slate-800 text-slate-300 border-white/10 active:bg-slate-700'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {/* Video Fit / Aspect Ratio Mode */}
          {onScaleTypeChange && (
            <div className="pt-2 border-t border-white/10">
              <span className="text-[11px] font-mono uppercase font-black text-slate-400 block mb-2">
                Video Display Mode
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'FIT', label: 'Fit (Original)' },
                  { id: 'FILL', label: 'Fill (Cover)' },
                  { id: '16:9', label: '16:9 Stretch' }
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      desktopPlayer.triggerHaptic();
                      onScaleTypeChange(m.id);
                    }}
                    className={`min-h-[44px] px-2 rounded-xl text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 border-2 transition-all ${
                      scaleType === m.id
                        ? 'bg-[#CCFF00] text-black border-black font-black shadow-[2px_2px_0px_#000]'
                        : 'bg-slate-800 text-slate-300 border-white/10 active:bg-slate-700'
                    }`}
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* External Player Option */}
          {onOpenExternalPlayer && (
            <div className="pt-2 border-t border-white/10">
              <button
                onClick={() => {
                  desktopPlayer.triggerHaptic();
                  onOpenExternalPlayer();
                  setShowSettingsMenu(false);
                }}
                className="w-full min-h-[46px] flex items-center justify-between px-4 py-2.5 rounded-2xl bg-slate-800/80 border border-white/15 active:bg-[#CCFF00] active:text-black text-slate-200 font-bold text-xs cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-[#CCFF00]" />
                  <span>Open in External Player (VLC / MX)</span>
                </div>
                <span className="font-mono text-[10px] text-slate-400 font-black">OPTIONAL</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. Subtitles Bottom Sheet */}
      {showSubtitlesMenu && (
        <div className="md:hidden fixed inset-x-0 bottom-0 z-50 bg-[#121622]/98 backdrop-blur-2xl border-t-3 border-black rounded-t-3xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgba(0,0,0,0.9)] flex flex-col gap-3 animate-in slide-in-from-bottom duration-200">
          <div className="w-12 h-1.5 bg-slate-700 rounded-full mx-auto" />
          <div className="flex items-center justify-between pb-1 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Subtitles className="w-4 h-4 text-[#C4B5FD]" />
              <span className="font-mono text-xs uppercase font-black tracking-wider text-slate-200">
                Subtitles & Captions
              </span>
            </div>
            <button 
              onClick={() => setShowSubtitlesMenu(false)}
              className="w-8 h-8 rounded-full bg-white/10 active:bg-white/20 flex items-center justify-center text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col gap-2 pt-1 max-h-[50vh] overflow-y-auto">
            <button
              onClick={() => {
                desktopPlayer.triggerHaptic();
                onSubtitleChange?.(null);
                setShowSubtitlesMenu(false);
              }}
              className={`min-h-[48px] px-4 py-3 rounded-2xl flex items-center justify-between font-bold text-sm cursor-pointer border-2 transition-all ${
                currentSubtitle === null
                  ? 'bg-[#CCFF00] text-black border-black font-black shadow-[2px_2px_0px_#000]'
                  : 'bg-slate-800/80 text-slate-200 border-white/10 active:bg-slate-700'
              }`}
            >
              <span>Off</span>
              {currentSubtitle === null && <Check className="w-5 h-5 text-black stroke-[3]" />}
            </button>
            {subtitles.map(sub => (
              <button
                key={sub.lang}
                onClick={() => {
                  desktopPlayer.triggerHaptic('medium');
                  onSubtitleChange?.(sub.lang);
                  setShowSubtitlesMenu(false);
                }}
                className={`min-h-[48px] px-4 py-3 rounded-2xl flex items-center justify-between font-bold text-sm cursor-pointer border-2 transition-all ${
                  currentSubtitle === sub.lang
                    ? 'bg-[#C4B5FD] text-black border-black font-black shadow-[2px_2px_0px_#000]'
                    : 'bg-slate-800/80 text-slate-200 border-white/10 active:bg-slate-700'
                }`}
              >
                <span>{sub.label}</span>
                {currentSubtitle === sub.lang && <Check className="w-5 h-5 text-black stroke-[3]" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          3. DESKTOP CONTROLS TOOLBAR (md:flex)
          100% UNTOUCHED BASELINE: Preserves exact desktop layout,
          spacing, typography, buttons, and popups for PC / Web.
      ───────────────────────────────────────────────────────────── */}
      {/* 1. Progress Scrubber Bar (Desktop only, positioned above desktop controls) */}
      <div className="hidden md:flex relative group/scrub items-center mb-2.5 md:mb-3 py-1.5 cursor-pointer">
        <div className="relative w-full h-2 md:h-2 bg-slate-800 rounded-lg overflow-hidden border border-white/10">
          <div
            className="h-full bg-[#CCFF00] rounded-lg transition-all"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div
          className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#CCFF00] border-2 border-black shadow-[1.5px_1.5px_0px_#000] pointer-events-none transition-transform opacity-90 group-hover/scrub:scale-125"
          style={{ left: `calc(${Math.min(99, Math.max(1, progressPercent))}% - 8px)` }}
        />
        <input
          type="range"
          min="0"
          max={duration || 100}
          step="0.1"
          value={currentTime}
          onChange={(e) => onSeek(parseFloat(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
          aria-label="Seek Video Progress"
        />
      </div>

      <div className="hidden md:flex items-center justify-between gap-3">
        {/* Left Side: Play/Pause, Next/Prev Episode, Skip, Time, Volume */}
        <div className="flex items-center gap-2 sm:gap-3">
          {onPreviousEpisode && (
            <button
              onClick={onPreviousEpisode}
              disabled={!hasPreviousEpisode}
              className={`w-9 h-9 rounded-xl border-2 flex items-center justify-center transition-all cursor-pointer ${
                hasPreviousEpisode 
                  ? 'bg-[#141824] hover:bg-[#CCFF00] text-slate-300 hover:text-black border-black shadow-[2px_2px_0px_#000] active:translate-x-[1px] active:translate-y-[1px]' 
                  : 'text-slate-600 border-transparent opacity-30 cursor-not-allowed'
              }`}
              title="Previous Episode (P)"
            >
              <SkipBack className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={onTogglePlay}
            className="w-10 h-10 rounded-xl bg-[#CCFF00] text-black border-2 border-black shadow-[2px_2px_0px_#000] active:translate-x-[1px] active:translate-y-[1px] flex items-center justify-center hover:bg-[#d8ff26] cursor-pointer"
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-black" />
            ) : (
              <Play className="w-5 h-5 fill-black ml-0.5" />
            )}
          </button>

          {onNextEpisode && hasNextEpisode && (
            <button
              onClick={onNextEpisode}
              className="h-10 px-3 rounded-xl bg-[#CCFF00] hover:bg-[#d8ff26] text-black border-2 border-black shadow-[2px_2px_0px_#000] active:translate-x-[1px] active:translate-y-[1px] flex items-center gap-1.5 transition-all cursor-pointer font-black text-xs shrink-0"
              title="Next Episode (N)"
            >
              <SkipForward className="w-4 h-4 fill-black" />
              <span className="hidden sm:inline">Next</span>
            </button>
          )}

          <button
            onClick={() => onSkipSeconds(-10)}
            className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            title="Rewind 10s (←)"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={() => onSkipSeconds(10)}
            className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            title="Forward 10s (→)"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <div className="text-xs font-mono font-bold text-slate-300 select-none ml-1">
            <span className="text-[#CCFF00]">{formatTime(currentTime)}</span>
            <span className="mx-1 text-slate-500">/</span>
            <span>{formatTime(duration)}</span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 ml-2 group/vol">
            <button
              onClick={onToggleMute}
              className="p-1.5 text-slate-300 hover:text-white rounded-lg cursor-pointer"
              title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-5 h-5 text-[#FF5353]" />
              ) : (
                <Volume2 className="w-5 h-5" />
              )}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={isMuted ? 0 : volume}
              onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
              className="w-16 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#CCFF00]"
              aria-label="Desktop Volume Slider"
            />
          </div>
        </div>

        {/* Right Side: Speed, Subtitles, Settings, PiP, Fullscreen */}
        <div className="flex items-center gap-1.5 sm:gap-2 relative">
          {subtitles.length > 0 && (
            <div className="relative" ref={subtitlesRef}>
              <button
                onClick={() => {
                  setShowSubtitlesMenu(!showSubtitlesMenu);
                  setShowSettingsMenu(false);
                  setShowAudioMenu(false);
                }}
                className={`p-2 rounded-lg border cursor-pointer transition-colors ${
                  showSubtitlesMenu || currentSubtitle
                    ? 'bg-[#C4B5FD] text-black border-black font-bold shadow-[2px_2px_0px_#000]'
                    : 'text-slate-300 hover:text-white border-transparent hover:bg-white/10'
                }`}
                title="Subtitles (C)"
                aria-label="Subtitles"
              >
                <Subtitles className="w-4 h-4" />
              </button>

              {/* Desktop Subtitles Menu */}
              {showSubtitlesMenu && (
                <div 
                  onClick={(e) => e.stopPropagation()}
                  className="hidden md:flex flex-col absolute bottom-full right-0 mb-3 w-64 bg-[#121622]/98 backdrop-blur-2xl border-2 border-black rounded-2xl p-3.5 shadow-[4px_4px_0px_#000] z-50 animate-in fade-in zoom-in-95 duration-150 gap-2.5 text-slate-200 select-none"
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
                    <div className="flex items-center gap-1.5">
                      <Subtitles className="w-3.5 h-3.5 text-[#C4B5FD]" />
                      <span className="font-mono text-xs uppercase font-black tracking-wider text-slate-200">
                        Subtitles
                      </span>
                    </div>
                    <button
                      onClick={() => setShowSubtitlesMenu(false)}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-slate-400 hover:text-white transition-all cursor-pointer"
                      title="Close"
                      aria-label="Close Subtitles Menu"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-0.5">
                    <button
                      onClick={() => {
                        desktopPlayer.triggerHaptic();
                        onSubtitleChange?.(null);
                        setShowSubtitlesMenu(false);
                      }}
                      className={`min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between font-bold text-xs cursor-pointer border-2 transition-all ${
                        currentSubtitle === null
                          ? 'bg-[#CCFF00] text-black border-black font-black shadow-[2px_2px_0px_#000]'
                          : 'bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-white/10'
                      }`}
                    >
                      <span>Off</span>
                      {currentSubtitle === null && <Check className="w-4 h-4 text-black stroke-[3]" />}
                    </button>
                    {subtitles.map((sub) => (
                      <button
                        key={sub.lang}
                        onClick={() => {
                          desktopPlayer.triggerHaptic('medium');
                          onSubtitleChange?.(sub.lang);
                          setShowSubtitlesMenu(false);
                        }}
                        className={`min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between font-bold text-xs cursor-pointer border-2 transition-all ${
                          currentSubtitle === sub.lang
                            ? 'bg-[#C4B5FD] text-black border-black font-black shadow-[2px_2px_0px_#000]'
                            : 'bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-white/10'
                        }`}
                      >
                        <span>{sub.label}</span>
                        {currentSubtitle === sub.lang && <Check className="w-4 h-4 text-black stroke-[3]" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {audioTracks && audioTracks.length > 1 && (
            <div className="relative" ref={audioRef}>
              <button
                onClick={() => {
                  setShowAudioMenu(!showAudioMenu);
                  setShowSettingsMenu(false);
                  setShowSubtitlesMenu(false);
                }}
                className={`p-2 rounded-lg border cursor-pointer transition-colors ${
                  showAudioMenu
                    ? 'bg-[#CCFF00] text-black border-black font-bold shadow-[2px_2px_0px_#000]'
                    : 'text-slate-300 hover:text-white border-transparent hover:bg-white/10'
                }`}
                title="Audio Track (Language)"
                aria-label="Audio Track"
              >
                <Languages className="w-4 h-4" />
              </button>

              {/* Desktop Audio Menu */}
              {showAudioMenu && (
                <div 
                  onClick={(e) => e.stopPropagation()}
                  className="hidden md:flex flex-col absolute bottom-full right-0 mb-3 w-64 bg-[#121622]/98 backdrop-blur-2xl border-2 border-black rounded-2xl p-3.5 shadow-[4px_4px_0px_#000] z-50 animate-in fade-in zoom-in-95 duration-150 gap-2.5 text-slate-200 select-none"
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
                    <div className="flex items-center gap-1.5">
                      <Languages className="w-3.5 h-3.5 text-[#CCFF00]" />
                      <span className="font-mono text-xs uppercase font-black tracking-wider text-slate-200">
                        Audio Track
                      </span>
                    </div>
                    <button
                      onClick={() => setShowAudioMenu(false)}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-slate-400 hover:text-white transition-all cursor-pointer"
                      title="Close"
                      aria-label="Close Audio Menu"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-0.5">
                    {audioTracks.map((trk) => (
                      <button
                        key={trk.index}
                        onClick={() => {
                          desktopPlayer.triggerHaptic('medium');
                          onAudioTrackChange?.(trk.index);
                          setShowAudioMenu(false);
                        }}
                        className={`min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between font-bold text-xs cursor-pointer border-2 transition-all ${
                          currentAudioTrack === trk.index
                            ? 'bg-[#CCFF00] text-black border-black font-black shadow-[2px_2px_0px_#000]'
                            : 'bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Languages className={`w-3.5 h-3.5 ${currentAudioTrack === trk.index ? 'text-black' : 'text-slate-400'}`} />
                          <span>{trk.label}</span>
                        </div>
                        {currentAudioTrack === trk.index && <Check className="w-4 h-4 text-black stroke-[3]" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="relative" ref={settingsRef}>
            <button
              onClick={() => {
                setShowSettingsMenu(!showSettingsMenu);
                setShowSubtitlesMenu(false);
                setShowAudioMenu(false);
              }}
              className={`p-2 rounded-lg border cursor-pointer transition-colors ${
                showSettingsMenu
                  ? 'bg-[#CCFF00] text-black border-black font-bold shadow-[2px_2px_0px_#000]'
                  : 'text-slate-300 hover:text-white border-transparent hover:bg-white/10'
              }`}
              title="Settings"
              aria-label="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Desktop Settings Popup */}
            {showSettingsMenu && (
              <div 
                onClick={(e) => e.stopPropagation()}
                className="hidden md:flex flex-col absolute bottom-full right-0 mb-3 w-80 bg-[#121622]/98 backdrop-blur-2xl border-2 border-black rounded-2xl p-4 shadow-[4px_4px_0px_#000] z-50 animate-in fade-in zoom-in-95 duration-150 gap-3.5 text-slate-200 select-none"
              >
                {/* Header */}
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-[#CCFF00]" />
                    <span className="font-mono text-xs uppercase font-black tracking-wider text-slate-200">
                      Playback Settings
                    </span>
                  </div>
                  <button 
                    onClick={() => setShowSettingsMenu(false)}
                    className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-slate-400 hover:text-white transition-all cursor-pointer"
                    title="Close"
                    aria-label="Close Settings Menu"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Speed Selector */}
                <div>
                  <span className="text-[11px] font-mono uppercase font-black text-slate-400 block mb-1.5">
                    Playback Speed
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
                      <button
                        key={spd}
                        onClick={() => {
                          desktopPlayer.triggerHaptic();
                          onSpeedChange(spd);
                          setShowSettingsMenu(false);
                        }}
                        className={`py-1.5 rounded-xl font-mono text-xs font-bold cursor-pointer flex items-center justify-center border-2 transition-all ${
                          playbackSpeed === spd
                            ? 'bg-[#CCFF00] text-black border-black font-black shadow-[2px_2px_0px_#000]'
                            : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border-white/10'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                {/* Video Fit / Aspect Ratio Mode */}
                {onScaleTypeChange && (
                  <div className="pt-2 border-t border-white/10">
                    <span className="text-[11px] font-mono uppercase font-black text-slate-400 block mb-1.5">
                      Video Display Mode
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'FIT', label: 'Fit' },
                        { id: 'FILL', label: 'Fill' },
                        { id: '16:9', label: '16:9' }
                      ].map((m) => (
                        <button
                          key={m.id}
                          onClick={() => {
                            desktopPlayer.triggerHaptic();
                            onScaleTypeChange(m.id);
                          }}
                          className={`py-1.5 px-2 rounded-xl text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 border-2 transition-all ${
                            scaleType === m.id
                              ? 'bg-[#CCFF00] text-black border-black font-black shadow-[2px_2px_0px_#000]'
                              : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border-white/10'
                          }`}
                        >
                          <Crop className="w-3.5 h-3.5" />
                          <span>{m.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Audio Tracks (if multiple) */}
                {audioTracks && audioTracks.length > 1 && (
                  <div className="pt-2 border-t border-white/10">
                    <span className="text-[11px] font-mono uppercase font-black text-slate-400 block mb-1.5">
                      Audio Track (Language)
                    </span>
                    <div className="flex flex-col gap-1 max-h-36 overflow-y-auto pr-0.5">
                      {audioTracks.map((trk) => (
                        <button
                          key={trk.index}
                          onClick={() => {
                            desktopPlayer.triggerHaptic('medium');
                            onAudioTrackChange?.(trk.index);
                          }}
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl flex items-center justify-between font-bold text-xs cursor-pointer border-2 transition-all ${
                            currentAudioTrack === trk.index
                              ? 'bg-[#CCFF00] text-black border-black font-black shadow-[2px_2px_0px_#000]'
                              : 'bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Languages className={`w-3.5 h-3.5 ${currentAudioTrack === trk.index ? 'text-black' : 'text-slate-400'}`} />
                            <span>{trk.label}</span>
                          </div>
                          {currentAudioTrack === trk.index && <Check className="w-4 h-4 text-black stroke-[3]" />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* External Player Option */}
                {onOpenExternalPlayer && (
                  <div className="pt-2 border-t border-white/10">
                    <button
                      onClick={() => {
                        desktopPlayer.triggerHaptic();
                        onOpenExternalPlayer();
                        setShowSettingsMenu(false);
                      }}
                      className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-[#CCFF00] hover:text-black hover:border-black border border-white/15 text-slate-200 font-bold text-xs cursor-pointer transition-all group/ext shadow-[2px_2px_0px_#000]"
                    >
                      <div className="flex items-center gap-2">
                        <ExternalLink className="w-4 h-4 text-[#CCFF00] group-hover/ext:text-black transition-colors" />
                        <span>Open in External Player (VLC)</span>
                      </div>
                      <span className="font-mono text-[9px] text-slate-400 group-hover/ext:text-black font-black transition-colors">VLC / MX</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            onClick={onTogglePip}
            className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            title="Picture in Picture"
          >
            <PictureInPicture className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleFullscreen}
            className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
