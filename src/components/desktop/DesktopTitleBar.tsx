import React, { useEffect, useState } from 'react';
import { Minus, Square, Copy, X, Film } from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';

export const DesktopTitleBar: React.FC = () => {
  const [isTauri, setIsTauri] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    // Detect if running inside the native Tauri desktop container
    if (typeof window !== 'undefined' && (window as any).__TAURI_INTERNALS__) {
      setIsTauri(true);

      try {
        const appWindow = getCurrentWindow();

        // Check initial window state
        appWindow.isMaximized().then(setIsMaximized).catch(() => {});

        // Listen for window resize / maximize changes
        let unlisten: (() => void) | null = null;
        appWindow.onResized(() => {
          appWindow.isMaximized().then(setIsMaximized).catch(() => {});
        }).then(u => {
          unlisten = u;
        }).catch(() => {});

        return () => {
          if (unlisten) unlisten();
        };
      } catch (err) {
        console.warn('[DesktopTitleBar] Error initializing Tauri window listener:', err);
      }
    }
  }, []);

  if (!isTauri) {
    return null;
  }

  const handleMinimize = async () => {
    try {
      const appWindow = getCurrentWindow();
      await appWindow.minimize();
    } catch (err) {
      console.error('[DesktopTitleBar] Minimize error:', err);
    }
  };

  const handleToggleMaximize = async () => {
    try {
      const appWindow = getCurrentWindow();
      await appWindow.toggleMaximize();
      const max = await appWindow.isMaximized();
      setIsMaximized(max);
    } catch (err) {
      console.error('[DesktopTitleBar] Maximize error:', err);
    }
  };

  const handleClose = async () => {
    try {
      const appWindow = getCurrentWindow();
      await appWindow.close();
    } catch (err) {
      console.error('[DesktopTitleBar] Close error:', err);
    }
  };

  return (
    <div
      data-tauri-drag-region
      className="h-10 w-full bg-[#0A0D14]/95 backdrop-blur-md border-b border-[#1A202E] flex items-center justify-between px-3 select-none z-50 sticky top-0"
    >
      {/* Left: Brand Icon, Title, and Badges */}
      <div data-tauri-drag-region className="flex items-center gap-2.5">
        {/* Play Icon Logo */}
        <div className="w-5 h-5 rounded-md bg-[#CCFF00] flex items-center justify-center border border-black shadow-[1px_1px_0px_#000]">
          <Film className="w-3 h-3 text-black fill-black" />
        </div>

        {/* Title */}
        <div className="flex items-center">
          <span className="text-white font-black text-xs tracking-tight">SCOOP</span>
          <span className="text-[#CCFF00] font-black text-xs tracking-tight">+</span>
        </div>

        {/* Desktop Tag */}
        <span className="px-1.5 py-0.5 rounded bg-[#131A10] border border-[#CCFF00]/40 text-[#CCFF00] text-[9.5px] font-black tracking-wider uppercase">
          Desktop
        </span>

        {/* Engine Badge */}
        <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#131722] border border-[#232B3E] text-slate-400 text-[9.5px] font-mono font-medium">
          Tauri v2 · 60fps Native
        </span>
      </div>

      {/* Center: Draggable Spacer */}
      <div data-tauri-drag-region className="flex-1 h-full mx-2" />

      {/* Right: Custom Neo-Brutalist Window Controls */}
      <div className="flex items-center -mr-3">
        {/* Minimize Button */}
        <button
          onClick={handleMinimize}
          type="button"
          title="Minimize"
          className="w-11 h-10 flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#1C2333] transition-colors duration-100 cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5 stroke-[2]" />
        </button>

        {/* Maximize / Restore Button */}
        <button
          onClick={handleToggleMaximize}
          type="button"
          title={isMaximized ? 'Restore Down' : 'Maximize'}
          className="w-11 h-10 flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#1C2333] transition-colors duration-100 cursor-pointer"
        >
          {isMaximized ? (
            <Copy className="w-3 h-3 stroke-[2] rotate-90" />
          ) : (
            <Square className="w-3 h-3 stroke-[2]" />
          )}
        </button>

        {/* Close Button with Crimson Highlight */}
        <button
          onClick={handleClose}
          type="button"
          title="Close"
          className="w-12 h-10 flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#E81123] active:bg-[#C4101F] transition-colors duration-100 cursor-pointer"
        >
          <X className="w-4 h-4 stroke-[2]" />
        </button>
      </div>
    </div>
  );
};
