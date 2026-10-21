import React from 'react';
import { Film, Search, Bookmark, Play, Tv, RefreshCw } from 'lucide-react';
import { Badge } from '../ui/Badge';

export type NavRoute = 'home' | 'movies' | 'tv' | 'search' | 'watchlist';

interface NavbarProps {
  currentRoute: NavRoute;
  onRouteChange: (route: NavRoute) => void;
  watchlistCount: number;
  onOpenSearch: () => void;
  isSyncing?: boolean;
  onSyncCatalog?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentRoute,
  onRouteChange,
  watchlistCount,
  onOpenSearch,
  isSyncing = false,
  onSyncCatalog
}) => {
  return (
    <header className="sticky top-0 z-40 bg-[#0a0b0f]/95 backdrop-blur-md border-b-2 border-black/80 px-4 lg:px-8 py-3.5 transition-colors">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        
        {/* Brand Logo - Neo-Brutalist Badge */}
        <div 
          role="button"
          tabIndex={0}
          onClick={() => onRouteChange('home')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onRouteChange('home');
            }
          }}
          aria-label="SCOOP+ Home"
          className="flex items-center gap-3 cursor-pointer select-none group focus:outline-none focus:ring-2 focus:ring-[#CCFF00] rounded-xl"
        >
          <div className="w-10 h-10 rounded-xl bg-[#CCFF00] border-2 border-black shadow-[3px_3px_0px_#000] flex items-center justify-center text-black font-black transform group-hover:translate-x-[-1px] group-hover:translate-y-[-1px] group-hover:shadow-[4.5px_4.5px_0px_#000] transition-all">
            <Play className="w-5 h-5 fill-black ml-0.5" />
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-xl font-black tracking-tight text-white font-display">
                SCOOP<span className="text-[#CCFF00] font-black">+</span>
              </span>
              <Badge variant="lime" size="sm">
                OTT
              </Badge>
            </div>
            <span className="text-[10px] text-slate-400 font-mono tracking-wider uppercase hidden sm:inline">
              Animation Streaming
            </span>
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-2">
          <button
            onClick={() => onRouteChange('home')}
            className={`px-4 py-1.5 rounded-xl text-sm font-bold border-2 transition-all cursor-pointer ${
              currentRoute === 'home'
                ? 'bg-[#CCFF00] text-black border-black shadow-[3px_3px_0px_#000]'
                : 'bg-[#131722] text-slate-300 border-black/60 hover:border-white/40 hover:text-white shadow-[2px_2px_0px_#000]'
            }`}
          >
            Home
          </button>

          <button
            onClick={() => onRouteChange('movies')}
            className={`px-4 py-1.5 rounded-xl text-sm font-bold border-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              currentRoute === 'movies'
                ? 'bg-[#C4B5FD] text-black border-black shadow-[3px_3px_0px_#000]'
                : 'bg-[#131722] text-slate-300 border-black/60 hover:border-white/40 hover:text-white shadow-[2px_2px_0px_#000]'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>Movies</span>
          </button>

          <button
            onClick={() => onRouteChange('tv')}
            className={`px-4 py-1.5 rounded-xl text-sm font-bold border-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              currentRoute === 'tv'
                ? 'bg-[#FFD600] text-black border-black shadow-[3px_3px_0px_#000]'
                : 'bg-[#131722] text-slate-300 border-black/60 hover:border-white/40 hover:text-white shadow-[2px_2px_0px_#000]'
            }`}
          >
            <Tv className="w-3.5 h-3.5" />
            <span>TV Series</span>
          </button>

          <button
            onClick={() => onRouteChange('watchlist')}
            className={`px-4 py-1.5 rounded-xl text-sm font-bold border-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              currentRoute === 'watchlist'
                ? 'bg-[#FF5353] text-black border-black shadow-[3px_3px_0px_#000]'
                : 'bg-[#131722] text-slate-300 border-black/60 hover:border-white/40 hover:text-white shadow-[2px_2px_0px_#000]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>My List</span>
            {watchlistCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-black text-[#FF5353] text-[10px] font-mono flex items-center justify-center font-extrabold ml-0.5">
                {watchlistCount}
              </span>
            )}
          </button>
        </nav>

        {/* Search & Catalog Sync Triggers */}
        <div className="flex items-center gap-2.5">
          {onSyncCatalog && (
            <button
              onClick={onSyncCatalog}
              disabled={isSyncing}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold border-2 border-black transition-all cursor-pointer select-none ${
                isSyncing 
                  ? 'bg-[#FFD600] text-black shadow-[2px_2px_0px_#000] opacity-80' 
                  : 'bg-[#131722] hover:bg-[#1a2030] text-slate-300 hover:text-white hover:border-white/40 shadow-[3px_3px_0px_#000]'
              }`}
              title="Sync catalog with Stratus Cloud (SWR)"
              aria-label="Sync catalog with Stratus Cloud"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#CCFF00] ${isSyncing ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline font-mono">{isSyncing ? 'Syncing...' : 'Sync'}</span>
            </button>
          )}

          <button
            onClick={onOpenSearch}
            className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#131722] hover:bg-[#1a2030] text-slate-300 border-2 border-black shadow-[3px_3px_0px_#000] cursor-pointer hover:border-white/40 transition-all text-xs font-bold"
            title="Search Movies & TV Series (Ctrl + K)"
            aria-label="Search Movies & TV Series (Ctrl + K)"
          >
            <Search className="w-4 h-4 text-[#CCFF00]" />
            <span className="hidden sm:inline">Search...</span>
            <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-mono font-bold bg-black text-slate-400 rounded border border-white/20">
              Ctrl K
            </kbd>
          </button>
        </div>

      </div>
    </header>
  );
};
