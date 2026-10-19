import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CatalogEpisode, CatalogFranchise } from '../../types/media';
import { EpisodeCard } from '../media/EpisodeCard';

interface EpisodeRailProps {
  title: string;
  badgeText?: string;
  badgeColor?: string;
  icon?: React.ReactNode;
  episodes: CatalogEpisode[];
  franchise: CatalogFranchise;
  onPlayEpisode: (franchise: CatalogFranchise, episode: CatalogEpisode) => void;
  onViewAll?: () => void;
}

export const EpisodeRail: React.FC<EpisodeRailProps> = ({
  title,
  badgeText,
  badgeColor = '#CCFF00',
  icon,
  episodes,
  franchise,
  onPlayEpisode,
  onViewAll
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const offset = direction === 'left' ? -500 : 500;
      scrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

  if (!episodes || episodes.length === 0) return null;

  return (
    <section className="w-full max-w-7xl mx-auto px-4 lg:px-8 py-5">
      
      {/* Rail Header */}
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2.5">
          {icon && (
            <div
              className="w-8 h-8 rounded-xl border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center text-black"
              style={{ backgroundColor: badgeColor }}
            >
              {icon}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg sm:text-xl font-black text-white font-display tracking-tight">
                {title}
              </h3>
              {badgeText && (
                <span
                  className="hidden sm:inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-lg border-2 border-black shadow-[1.5px_1.5px_0px_#000]"
                  style={{ backgroundColor: badgeColor, color: '#000000' }}
                >
                  {badgeText}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          {onViewAll && (
            <button
              onClick={onViewAll}
              className="text-xs font-mono font-bold text-slate-300 hover:text-[#CCFF00] hover:underline mr-2 cursor-pointer"
            >
              See All ({episodes.length}) →
            </button>
          )}

          <button
            onClick={() => scroll('left')}
            className="w-8 h-8 rounded-xl bg-[#141824] hover:bg-[#CCFF00] text-slate-300 hover:text-black border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#CCFF00]"
            aria-label="Scroll left"
            title="Scroll left"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            onClick={() => scroll('right')}
            className="w-8 h-8 rounded-xl bg-[#141824] hover:bg-[#CCFF00] text-slate-300 hover:text-black border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#CCFF00]"
            aria-label="Scroll right"
            title="Scroll right"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Carousel */}
      <div
        ref={scrollRef}
        className="flex items-stretch gap-4 overflow-x-auto pb-4 pt-1 hide-scrollbar scroll-smooth"
      >
        {episodes.map((ep) => (
          <EpisodeCard
            key={ep.id}
            episode={ep}
            franchise={franchise}
            onPlay={onPlayEpisode}
          />
        ))}
      </div>

    </section>
  );
};
