import React, { useState } from 'react';
import { 
  Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX, 
  Maximize, Minimize, PictureInPicture, Settings, 
  Subtitles, Check, SkipForward, SkipBack, Languages, ExternalLink 
} from 'lucide-react';

interface PlaybackControlsProps {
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
  onOpenExternalPlayer
}) => {
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [showSubtitlesMenu, setShowSubtitlesMenu] = useState(false);
  const [showAudioMenu, setShowAudioMenu] = useState(false);

  const isAnyMenuOpen = showSettingsMenu || showSubtitlesMenu || showAudioMenu;

  React.useEffect(() => {
    onMenuOpenChange?.(isAnyMenuOpen);
  }, [isAnyMenuOpen, onMenuOpenChange]);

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

  const progressPercent = (duration > 0 && isFinite(duration)) ? (currentTime / duration) * 100 : 0;

  return (
    <div 
      onTouchEnd={(e) => e.stopPropagation()}
      className="absolute bottom-0 inset-x-0 z-30 bg-gradient-to-t from-black/95 via-black/85 to-transparent p-2.5 sm:p-3 md:p-6 pb-2 sm:pb-2.5 md:pb-6 transition-opacity duration-300"
    >
      {/* Transparent backdrop for outside tap dismissal of menus */}
      {isAnyMenuOpen && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => {
            setShowSettingsMenu(false);
            setShowSubtitlesMenu(false);
            setShowAudioMenu(false);
          }}
        />
      )}
      
      {/* 1. Progress Scrubber Bar (Desktop only, positioned above desktop controls) */}
      <div className="hidden md:flex relative group/scrub items-center mb-2.5 md:mb-3 py-1.5 cursor-pointer">
        <div className="relative w-full h-2 md:h-2 bg-slate-800 rounded-lg overflow-hidden border border-white/10">
          {/* Progress fill */}
          <div
            className="h-full bg-[#CCFF00] rounded-lg transition-all"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        {/* Scrubber Knob Indicator */}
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

      {/* ─────────────────────────────────────────────────────────────
          2A. ANDROID & MOBILE TOOLBAR (< md)
          Ergonomic thumb-reach layout:
          - Row 1: Time display & quick toggles (Mute, Subtitles, Settings)
          - Row 2: Lowered Scrubber Slider Bar
          - Row 3: Action Buttons (Prev, Rewind 10s, Play/Pause, Forward 10s, Next, Fullscreen)
          * PiP & Audio Language consolidated into Settings menu
      ───────────────────────────────────────────────────────────── */}
      <div className="flex md:hidden flex-col gap-1.5 relative z-40">
        
        {/* Mobile Row 1: Time Display & Feature Toggles (Mute, Subtitles, Settings) */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          {/* Time Display */}
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-slate-300 select-none">
            <span className="text-[#CCFF00] font-black">{formatTime(currentTime)}</span>
            <span className="text-slate-500">/</span>
            <span>{formatTime(duration)}</span>
          </div>

          {/* Quick Feature Cluster */}
          <div className="flex items-center gap-1.5">
            {/* Mute Toggle */}
            <button
              onClick={onToggleMute}
              className="w-8 h-8 rounded-xl bg-black/60 active:bg-white/20 text-slate-200 border border-white/10 flex items-center justify-center cursor-pointer"
              title={isMuted ? 'Unmute' : 'Mute'}
              aria-label="Toggle Mute"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-[#FF5353]" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            {/* Audio Track Selector Button (Mobile) */}
            {audioTracks && audioTracks.length > 1 && (
              <button
                onClick={() => {
                  setShowAudioMenu(!showAudioMenu);
                  setShowSettingsMenu(false);
                  setShowSubtitlesMenu(false);
                }}
                className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                  showAudioMenu
                    ? 'bg-[#CCFF00] text-black border-black shadow-[1.5px_1.5px_0px_#000]'
                    : 'bg-black/60 text-slate-300 border-white/10 active:bg-white/20'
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
                  setShowSubtitlesMenu(!showSubtitlesMenu);
                  setShowSettingsMenu(false);
                  setShowAudioMenu(false);
                }}
                className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                  currentSubtitle
                    ? 'bg-[#C4B5FD] text-black border-black shadow-[1.5px_1.5px_0px_#000]'
                    : 'bg-black/60 text-slate-300 border-white/10 active:bg-white/20'
                }`}
                title="Subtitles"
                aria-label="Subtitles"
              >
                <Subtitles className="w-4 h-4" />
              </button>
            )}

            {/* Playback Settings / Speed / Language / PiP */}
            <button
              onClick={() => {
                setShowSettingsMenu(!showSettingsMenu);
                setShowSubtitlesMenu(false);
                setShowAudioMenu(false);
              }}
              className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                showSettingsMenu
                  ? 'bg-[#CCFF00] text-black border-black shadow-[1.5px_1.5px_0px_#000]'
                  : 'bg-black/60 text-slate-300 border-white/10 active:bg-white/20'
              }`}
              title="Playback Settings"
              aria-label="Playback Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Row 2: Lowered Scrubber Slider Bar */}
        <div className="relative group/scrub flex items-center my-1 py-1 cursor-pointer">
          <div className="relative w-full h-1.5 bg-slate-800 rounded-lg overflow-hidden border border-white/10">
            {/* Progress fill */}
            <div
              className="h-full bg-[#CCFF00] rounded-lg transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          {/* Scrubber Knob Indicator */}
          <div
            className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#CCFF00] border-2 border-black shadow-[1px_1px_0px_#000] pointer-events-none transition-transform opacity-95 group-hover/scrub:scale-125"
            style={{ left: `calc(${Math.min(99, Math.max(1, progressPercent))}% - 7px)` }}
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

        {/* Mobile Row 3: Primary Touch Controls (Lowered into thumb comfort zone) */}
        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          {/* Main Playback Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Prev Episode (Mobile) */}
            {onPreviousEpisode && hasPreviousEpisode && (
              <button
                onClick={onPreviousEpisode}
                className="w-9 h-9 rounded-xl bg-[#141824] active:bg-[#CCFF00] text-slate-300 active:text-black border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center cursor-pointer"
                title="Previous Episode"
                aria-label="Previous Episode"
              >
                <SkipBack className="w-4 h-4" />
              </button>
            )}

            {/* 10s Rewind Button */}
            <button
              onClick={() => onSkipSeconds(-10)}
              className="w-10 sm:w-11 h-9 rounded-xl bg-black/70 active:bg-white/20 text-slate-200 border border-white/15 flex flex-col items-center justify-center cursor-pointer active:scale-95 transition-transform shrink-0"
              title="Rewind 10 Seconds"
              aria-label="Rewind 10 Seconds"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="text-[9px] font-mono font-black leading-none -mt-0.5">10s</span>
            </button>

            {/* Big Touch Play / Pause Button */}
            <button
              onClick={onTogglePlay}
              className="w-11 sm:w-12 h-9 rounded-xl bg-[#CCFF00] text-black border-2 border-black shadow-[2px_2px_0px_#000] active:translate-x-[1px] active:translate-y-[1px] flex items-center justify-center cursor-pointer active:bg-[#d8ff26] shrink-0"
              title={isPlaying ? 'Pause' : 'Play'}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-black" />
              ) : (
                <Play className="w-4 h-4 fill-black ml-0.5" />
              )}
            </button>

            {/* 10s Forward Button */}
            <button
              onClick={() => onSkipSeconds(10)}
              className="w-10 sm:w-11 h-9 rounded-xl bg-black/70 active:bg-white/20 text-slate-200 border border-white/15 flex flex-col items-center justify-center cursor-pointer active:scale-95 transition-transform shrink-0"
              title="Forward 10 Seconds"
              aria-label="Forward 10 Seconds"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span className="text-[9px] font-mono font-black leading-none -mt-0.5">10s</span>
            </button>

            {/* Next Episode (Mobile) */}
            {onNextEpisode && hasNextEpisode && (
              <button
                onClick={onNextEpisode}
                className="h-9 px-2.5 rounded-xl bg-[#CCFF00] text-black border-2 border-black shadow-[2px_2px_0px_#000] flex items-center gap-1 cursor-pointer shrink-0 font-black text-xs active:translate-x-[1px] active:translate-y-[1px]"
                title="Next Episode"
                aria-label="Next Episode"
              >
                <SkipForward className="w-3.5 h-3.5 fill-black" />
                <span className="text-[11px] font-black">Next</span>
              </button>
            )}
          </div>

          {/* Right Action: Fullscreen Only (PiP is moved inside Settings menu) */}
          <div className="flex items-center shrink-0">
            <button
              onClick={onToggleFullscreen}
              className="w-10 h-9 rounded-xl bg-black/80 active:bg-[#CCFF00] active:text-black text-white border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center cursor-pointer shrink-0"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
          </div>

        </div>

      </div>

      {/* Mobile Popups (anchored safely above mobile controls) */}
      {showAudioMenu && audioTracks && audioTracks.length > 0 && (
        <div className="md:hidden absolute bottom-16 right-2 max-w-[calc(100vw-24px)] w-52 bg-[#141824] border-2 border-black rounded-2xl shadow-[4px_4px_0px_#000] p-2 flex flex-col gap-1 z-50 text-xs animate-in zoom-in-95 duration-150">
          <span className="text-[10px] font-mono uppercase font-black text-slate-400 px-2 py-1">
            Audio Language
          </span>
          {audioTracks.map((trk) => (
            <button
              key={trk.index}
              onClick={() => {
                onAudioTrackChange?.(trk.index);
                setShowAudioMenu(false);
              }}
              className={`flex items-center justify-between px-3 py-2 rounded-xl text-left font-bold cursor-pointer transition-colors ${
                currentAudioTrack === trk.index
                  ? 'bg-[#CCFF00] text-black font-black'
                  : 'bg-slate-800/80 text-slate-300 active:bg-slate-700'
              }`}
            >
              <span className="flex items-center gap-2">
                <Languages className="w-3.5 h-3.5" />
                <span>{trk.label}</span>
              </span>
              {currentAudioTrack === trk.index && <Check className="w-4 h-4 text-black" />}
            </button>
          ))}
        </div>
      )}

      {showSubtitlesMenu && (
        <div className="md:hidden absolute bottom-16 right-2 max-w-[calc(100vw-24px)] max-h-[160px] overflow-y-auto w-52 bg-[#141824] border-2 border-black rounded-2xl shadow-[4px_4px_0px_#000] p-2 flex flex-col gap-1 z-50 text-xs">
          <span className="text-[10px] font-mono uppercase font-black text-slate-400 px-2 py-1">
            Subtitles
          </span>
          <button
            onClick={() => {
              onSubtitleChange?.(null);
              setShowSubtitlesMenu(false);
            }}
            className={`flex items-center justify-between px-3 py-2 rounded-xl text-left font-bold cursor-pointer ${
              currentSubtitle === null ? 'bg-[#CCFF00] text-black' : 'text-slate-300 active:bg-white/10'
            }`}
          >
            <span>Off</span>
            {currentSubtitle === null && <Check className="w-4 h-4" />}
          </button>
          {subtitles.map(sub => (
            <button
              key={sub.lang}
              onClick={() => {
                onSubtitleChange?.(sub.lang);
                setShowSubtitlesMenu(false);
              }}
              className={`flex items-center justify-between px-3 py-2 rounded-xl text-left font-bold cursor-pointer ${
                currentSubtitle === sub.lang ? 'bg-[#CCFF00] text-black' : 'text-slate-300 active:bg-white/10'
              }`}
            >
              <span>{sub.label}</span>
              {currentSubtitle === sub.lang && <Check className="w-4 h-4" />}
            </button>
          ))}
        </div>
      )}

      {showSettingsMenu && (
        <div className="md:hidden absolute bottom-16 right-2 max-w-[calc(100vw-24px)] max-h-[175px] overflow-y-auto w-60 bg-[#141824] border-2 border-black rounded-2xl shadow-[4px_4px_0px_#000] p-3 flex flex-col gap-2.5 z-50 text-xs animate-in zoom-in-95 duration-150">
          {/* Speed Section */}
          <div>
            <span className="text-[10px] font-mono uppercase font-black text-slate-400 block mb-2">
              Playback Speed
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
                <button
                  key={spd}
                  onClick={() => {
                    onSpeedChange(spd);
                    setShowSettingsMenu(false);
                  }}
                  className={`py-2 rounded-lg font-mono text-xs font-bold cursor-pointer flex items-center justify-center ${
                    playbackSpeed === spd ? 'bg-[#CCFF00] text-black font-black' : 'bg-slate-800 text-slate-300 active:bg-slate-700'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {/* Audio Language Section (Moved inside Settings menu) */}
          {audioTracks && audioTracks.length > 1 && (
            <div className="pt-2 border-t border-white/10">
              <span className="text-[10px] font-mono uppercase font-black text-slate-400 block mb-2">
                Audio Language
              </span>
              <div className="flex flex-col gap-1">
                {audioTracks.map((trk) => (
                  <button
                    key={trk.index}
                    onClick={() => {
                      onAudioTrackChange?.(trk.index);
                      setShowSettingsMenu(false);
                    }}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl text-left font-bold cursor-pointer transition-colors ${
                      currentAudioTrack === trk.index
                        ? 'bg-[#CCFF00] text-black'
                        : 'bg-slate-800/80 text-slate-300 active:bg-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Languages className="w-3.5 h-3.5" />
                      <span>{trk.label}</span>
                    </span>
                    {currentAudioTrack === trk.index && <Check className="w-4 h-4 text-black" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Picture-in-Picture (Moved inside Settings menu) */}
          <div className="pt-2 border-t border-white/10">
            <button
              onClick={() => {
                onTogglePip();
                setShowSettingsMenu(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-800/80 active:bg-slate-700 text-slate-200 font-bold cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2">
                <PictureInPicture className="w-4 h-4 text-[#CCFF00]" />
                <span>Picture-in-Picture</span>
              </span>
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Open</span>
            </button>
          </div>

          {/* External Player (VLC / Default Player) */}
          {onOpenExternalPlayer && (
            <div className="pt-2 border-t border-white/10">
              <button
                onClick={() => {
                  onOpenExternalPlayer();
                  setShowSettingsMenu(false);
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#CCFF00]/15 border border-[#CCFF00]/40 active:bg-[#CCFF00]/30 text-white font-bold cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-[#CCFF00]" />
                  <span className="text-white font-black">External Player</span>
                </span>
                <span className="text-[10px] font-mono font-black text-[#CCFF00] uppercase">VLC / Default</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          2B. DESKTOP CONTROLS TOOLBAR (md:flex)
          100% UNTOUCHED BASELINE: Preserves exact desktop layout,
          spacing, typography, buttons, and popups.
      ───────────────────────────────────────────────────────────── */}
      <div className="hidden md:flex items-center justify-between gap-3">
        
        {/* Left Side: Play/Pause, Next/Prev Episode, Skip, Time, Volume */}
        <div className="flex items-center gap-2 sm:gap-3">
          
          {/* Previous Episode */}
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

          {/* Play / Pause */}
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

          {/* Next Episode */}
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

          {/* 10s Rewind */}
          <button
            onClick={() => onSkipSeconds(-10)}
            className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            title="Rewind 10s (←)"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* 10s Forward */}
          <button
            onClick={() => onSkipSeconds(10)}
            className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            title="Forward 10s (→)"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          {/* Time Display */}
          <div className="text-xs font-mono font-bold text-slate-300 select-none ml-1">
            <span className="text-[#CCFF00]">{formatTime(currentTime)}</span>
            <span className="mx-1 text-slate-500">/</span>
            <span>{formatTime(duration)}</span>
          </div>

          {/* Volume Control */}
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
          
          {/* Subtitles Button */}
          {subtitles.length > 0 && (
            <div className="relative">
              <button
                onClick={() => {
                  setShowSubtitlesMenu(!showSubtitlesMenu);
                  setShowSettingsMenu(false);
                }}
                className={`p-2 rounded-lg border cursor-pointer transition-colors ${
                  currentSubtitle
                    ? 'bg-[#C4B5FD] text-black border-black shadow-[2px_2px_0px_#000]'
                    : 'text-slate-300 hover:text-white hover:bg-white/10 border-transparent'
                }`}
                title="Subtitles / Captions"
              >
                <Subtitles className="w-4 h-4" />
              </button>

              {/* Subtitles Popup Menu */}
              {showSubtitlesMenu && (
                <div className="absolute bottom-12 right-0 w-44 bg-[#141824] border-2 border-black rounded-2xl shadow-[4px_4px_0px_#000] p-2 flex flex-col gap-1 z-40 text-xs">
                  <span className="text-[10px] font-mono uppercase font-black text-slate-400 px-2 py-1">
                    Subtitles
                  </span>
                  <button
                    onClick={() => {
                      onSubtitleChange?.(null);
                      setShowSubtitlesMenu(false);
                    }}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left font-bold cursor-pointer ${
                      currentSubtitle === null ? 'bg-[#CCFF00] text-black' : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span>Off</span>
                    {currentSubtitle === null && <Check className="w-3.5 h-3.5" />}
                  </button>
                  {subtitles.map(sub => (
                    <button
                      key={sub.lang}
                      onClick={() => {
                        onSubtitleChange?.(sub.lang);
                        setShowSubtitlesMenu(false);
                      }}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left font-bold cursor-pointer ${
                        currentSubtitle === sub.lang ? 'bg-[#CCFF00] text-black' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span>{sub.label}</span>
                      {currentSubtitle === sub.lang && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Audio Language Selector Button */}
          {audioTracks && audioTracks.length > 1 && (
            <div className="relative">
              <button
                onClick={() => {
                  setShowAudioMenu(!showAudioMenu);
                  setShowSubtitlesMenu(false);
                  setShowSettingsMenu(false);
                }}
                className={`p-2 rounded-lg border cursor-pointer transition-colors ${
                  showAudioMenu
                    ? 'bg-[#CCFF00] text-black border-black shadow-[2px_2px_0px_#000]'
                    : 'text-slate-300 hover:text-white hover:bg-white/10 border-transparent'
                }`}
                title="Audio Track (Language)"
                aria-label="Audio Track"
              >
                <Languages className="w-4 h-4" />
              </button>

              {/* Audio Language Popup Menu */}
              {showAudioMenu && (
                <div className="absolute bottom-12 right-0 w-48 bg-[#141824] border-2 border-black rounded-2xl shadow-[4px_4px_0px_#000] p-2 flex flex-col gap-1 z-40 text-xs">
                  <span className="text-[10px] font-mono uppercase font-black text-slate-400 px-2 py-1">
                    Audio Language
                  </span>
                  {audioTracks.map(trk => (
                    <button
                      key={trk.index}
                      onClick={() => {
                        onAudioTrackChange?.(trk.index);
                        setShowAudioMenu(false);
                      }}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left font-bold cursor-pointer ${
                        currentAudioTrack === trk.index ? 'bg-[#CCFF00] text-black' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span>{trk.label}</span>
                      {currentAudioTrack === trk.index && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Settings / Speed / Quality Menu */}
          <div className="relative">
            <button
              onClick={() => {
                setShowSettingsMenu(!showSettingsMenu);
                setShowSubtitlesMenu(false);
                setShowAudioMenu(false);
              }}
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              title="Playback Settings"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Settings Popup Menu */}
            {showSettingsMenu && (
              <div className="absolute bottom-12 right-0 w-52 bg-[#141824] border-2 border-black rounded-2xl shadow-[4px_4px_0px_#000] p-3 flex flex-col gap-3 z-40 text-xs">
                {/* Speed Section */}
                <div>
                  <span className="text-[10px] font-mono uppercase font-black text-slate-400 block mb-1.5">
                    Playback Speed
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
                      <button
                        key={spd}
                        onClick={() => {
                          onSpeedChange(spd);
                          setShowSettingsMenu(false);
                        }}
                        className={`py-1 rounded-md font-mono text-[11px] font-bold cursor-pointer ${
                          playbackSpeed === spd ? 'bg-[#CCFF00] text-black' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                {/* External Player (VLC / Default Player) */}
                {onOpenExternalPlayer && (
                  <div className="pt-2 border-t border-white/10">
                    <button
                      onClick={() => {
                        onOpenExternalPlayer();
                        setShowSettingsMenu(false);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-[#CCFF00]/15 border border-[#CCFF00]/40 hover:bg-[#CCFF00]/25 text-white font-bold cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <ExternalLink className="w-3.5 h-3.5 text-[#CCFF00]" />
                        <span className="text-white font-black text-xs">External Player</span>
                      </span>
                      <span className="text-[9px] font-mono font-black text-[#CCFF00] uppercase">VLC / Default</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Picture-in-Picture */}
          <button
            onClick={onTogglePip}
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer hidden sm:block"
            title="Picture in Picture (P)"
          >
            <PictureInPicture className="w-4 h-4" />
          </button>

          {/* Fullscreen */}
          <button
            onClick={onToggleFullscreen}
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>

        </div>

      </div>

    </div>
  );
};
