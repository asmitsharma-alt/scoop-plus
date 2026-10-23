import React from 'react';
import { History, Play, X, Clock } from 'lucide-react';
import { ContinueWatchingItem } from '../../types/media';
import { getTmdbImageUrl } from '../../services/tmdb';
import { prewarmStreamByFileId } from '../../services/streamPrewarm';

interface ContinueWatchingRailProps {
  items: ContinueWatchingItem[];
  onResume: (item: ContinueWatchingItem) => void;
  onRemove: (id: string) => void;
}

export const ContinueWatchingRail: React.FC<ContinueWatchingRailProps> = ({
  items,
  onResume,
  onRemove
}) => {
  if (!items || items.length === 0) return null;

  return (
    <section className="w-full my-7 px-4 lg:px-8 max-w-7xl mx-auto">
      
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <History className="w-5 h-5 text-[#CCFF00]" />
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight font-display">
            Continue Watching
          </h2>
          <span className="px-2 py-0.5 rounded-md bg-[#1d2332] text-slate-300 border border-white/10 text-[11px] font-mono font-bold">
            {items.length} titles
          </span>
        </div>
      </div>

      {/* Cards Scroll Track */}
      <div className="flex items-center gap-4 overflow-x-auto pb-4 pt-1 px-1 scroll-smooth hide-scrollbar touch-pan-x">
        {items.map((item) => {
          const backdrop = getTmdbImageUrl(item.backdropPath || item.posterPath, 'w500');
          const remainingMinutes = Math.max(Math.round((item.duration - item.currentTime) / 60), 1);

          return (
            <div
              key={item.id}
              onClick={() => onResume(item)}
              onMouseEnter={() => prewarmStreamByFileId(item.id)}
              onTouchStart={() => prewarmStreamByFileId(item.id)}
              className="group relative w-[240px] sm:w-[280px] shrink-0 bg-[#121622] rounded-2xl border-2 border-black shadow-[3px_3px_0px_#000] hover:shadow-[5px_5px_0px_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:border-white/40 transition-all cursor-pointer overflow-hidden select-none"
            >
              {/* 16:9 Thumbnail */}
              <div className="relative aspect-video w-full bg-[#181d2a] overflow-hidden">
                <img
                  src={backdrop}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = getTmdbImageUrl(null, 'w500');
                  }}
                />

                <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 transition-colors" />

                {/* Resume Play Icon */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-11 h-11 rounded-2xl bg-[#CCFF00] text-black border-2 border-black shadow-[3px_3px_0px_#000] flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Play className="w-5 h-5 fill-black ml-0.5" />
                  </div>
                </div>

                {/* Dismiss Button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(item.id);
                  }}
                  className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/70 hover:bg-[#FF5353] hover:text-black text-white border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
                  title="Remove from history"
                  aria-label="Remove from history"
                >
                  <X className="w-4 h-4" />
                </button>

                {/* Remaining Time Pill */}
                <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/80 backdrop-blur-sm text-[10px] font-mono font-bold text-slate-300 flex items-center gap-1 border border-white/10">
                  <Clock className="w-3 h-3 text-[#CCFF00]" />
                  <span>{remainingMinutes}m left</span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full h-1.5 bg-slate-800">
                <div
                  className="h-full bg-[#CCFF00] transition-all"
                  style={{ width: `${Math.min(item.progressPercent, 100)}%` }}
                />
              </div>

              {/* Title & Info */}
              <div className="p-3 bg-[#121622] flex flex-col gap-0.5">
                <h4 className="text-sm font-extrabold text-white truncate group-hover:text-[#CCFF00] transition-colors">
                  {item.title}
                </h4>
                {item.seasonNumber && item.episodeNumber && (
                  <p className="text-xs text-slate-400 font-mono">
                    Season {item.seasonNumber} • Episode {item.episodeNumber}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

    </section>
  );
};
