import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { TmdbMediaItem, MediaType } from '../../types/tmdb';
import { MediaCard } from '../media/MediaCard';

interface MediaRailProps {
  title: string;
  icon?: React.ReactNode;
  badgeText?: string;
  items: TmdbMediaItem[];
  mediaType?: MediaType;
  onSelect: (item: TmdbMediaItem) => void;
  onPlayDirect?: (item: TmdbMediaItem) => void;
  watchlistIds?: Set<number>;
  onToggleWatchlist?: (item: TmdbMediaItem) => void;
}

export const MediaRail: React.FC<MediaRailProps> = ({
  title,
  icon,
  badgeText,
  items,
  mediaType,
  onSelect,
  onPlayDirect,
  watchlistIds,
  onToggleWatchlist
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollContainerRef.current) {
      const scrollAmount = direction === 'left' ? -700 : 700;
      scrollContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  if (!items || items.length === 0) return null;

  return (
    <section className="w-full my-7 px-4 lg:px-8 max-w-7xl mx-auto">
      
      {/* Rail Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          {icon && <div className="text-[#CCFF00]">{icon}</div>}
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight font-display">
            {title}
          </h2>
          {badgeText && (
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-[#1d2332] text-slate-300 border border-white/10 text-[11px] font-mono font-bold">
              {badgeText}
            </span>
          )}
        </div>

        {/* Desktop Navigation Arrows */}
        <div className="hidden md:flex items-center gap-1.5">
          <button
            onClick={() => scroll('left')}
            className="w-9 h-9 rounded-xl bg-[#131722] hover:bg-[#1c2233] border-2 border-black shadow-[2px_2px_0px_#000] active:translate-x-[1px] active:translate-y-[1px] flex items-center justify-center text-slate-300 hover:text-white transition-all cursor-pointer"
            title="Scroll Left"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => scroll('right')}
            className="w-9 h-9 rounded-xl bg-[#131722] hover:bg-[#1c2233] border-2 border-black shadow-[2px_2px_0px_#000] active:translate-x-[1px] active:translate-y-[1px] flex items-center justify-center text-slate-300 hover:text-white transition-all cursor-pointer"
            title="Scroll Right"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Horizontal Scroll Track */}
      <div
        ref={scrollContainerRef}
        className="flex items-center gap-4 overflow-x-auto pb-4 pt-1 px-1 scroll-smooth hide-scrollbar touch-pan-x"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className="w-[160px] sm:w-[190px] md:w-[210px] shrink-0"
          >
            <MediaCard
              item={item}
              mediaType={mediaType}
              onSelect={onSelect}
              onPlayDirect={onPlayDirect}
              isInWatchlist={watchlistIds?.has(item.id) || false}
              onToggleWatchlist={onToggleWatchlist}
            />
          </div>
        ))}
      </div>

    </section>
  );
};
