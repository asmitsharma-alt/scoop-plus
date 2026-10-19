import React from 'react';
import { Play, Film, Tv, Layers } from 'lucide-react';
import { CatalogFranchise } from '../../types/media';
import { getTmdbImageUrl } from '../../services/tmdb';

interface FranchiseGridProps {
  franchises: CatalogFranchise[];
  onSelectFranchise: (franchise: CatalogFranchise) => void;
  onPlayFranchiseStart: (franchise: CatalogFranchise) => void;
}

export const FranchiseGrid: React.FC<FranchiseGridProps> = ({
  franchises,
  onSelectFranchise,
  onPlayFranchiseStart
}) => {
  return (
    <section className="w-full max-w-7xl mx-auto px-4 lg:px-8 py-8">
      
      {/* Section Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#CCFF00] animate-pulse" />
            <span className="font-mono text-xs font-black tracking-widest text-[#CCFF00] uppercase">
              Explore Library
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white font-display tracking-tight uppercase">
            Legendary Anime & Cartoons
          </h2>
        </div>
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {franchises.map((franchise) => {
          const posterUrl = getTmdbImageUrl(franchise.posterPath, 'w500');
          const backdropUrl = getTmdbImageUrl(franchise.backdropPath, 'w780');

          return (
            <div
              key={franchise.id}
              className="group relative rounded-3xl bg-[#11141f] border-2 border-black shadow-[5px_5px_0px_#000] hover:shadow-[8px_8px_0px_#000] hover:-translate-y-1 transition-all duration-200 overflow-hidden flex flex-col justify-between"
            >
              {/* Card Banner Background */}
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900 border-b-2 border-black">
                <img
                  src={backdropUrl || posterUrl}
                  alt={franchise.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = getTmdbImageUrl(null, 'w780');
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#11141f] via-[#11141f]/50 to-transparent" />

                {/* Accent Badge */}
                <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
                  <span
                    className="text-[11px] font-black uppercase px-2.5 py-1 rounded-xl border-2 border-black shadow-[2px_2px_0px_#000]"
                    style={{
                      backgroundColor: franchise.accentColor,
                      color: '#000000'
                    }}
                  >
                    {franchise.badge}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-white bg-black/80 border border-white/20 px-2 py-0.5 rounded-lg">
                    {franchise.totalEpisodes} {franchise.mediaType === 'movie' ? 'Movies' : 'Episodes'}
                  </span>
                </div>

                {/* Rating Badge */}
                <div className="absolute top-3 right-3 z-10">
                  <span className="text-[11px] font-black text-black bg-[#FFD600] border-2 border-black rounded-xl px-2 py-0.5 shadow-[2px_2px_0px_#000]">
                    ★ {franchise.rating}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    {franchise.mediaType === 'movie' ? (
                      <Film className="w-4 h-4 text-slate-400" />
                    ) : (
                      <Tv className="w-4 h-4 text-slate-400" />
                    )}
                    <span className="text-xs font-mono font-bold text-slate-400">
                      {franchise.year} • {franchise.seasons.length} {franchise.mediaType === 'movie' ? 'Collection' : 'Seasons'}
                    </span>
                  </div>

                  <h3 className="text-xl font-black text-white font-display mb-1.5 group-hover:text-[#CCFF00] transition-colors">
                    {franchise.name}
                  </h3>

                  <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed mb-4">
                    {franchise.overview}
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2.5 pt-3 border-t border-white/10">
                  <button
                    onClick={() => onPlayFranchiseStart(franchise)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-black text-xs text-black border-2 border-black shadow-[2px_2px_0px_#000] hover:shadow-[3px_3px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                    style={{ backgroundColor: franchise.accentColor }}
                  >
                    <Play className="w-3.5 h-3.5 fill-black" />
                    <span>{franchise.mediaType === 'movie' ? 'Play Movie' : 'Play S1 : E1'}</span>
                  </button>

                  <button
                    onClick={() => onSelectFranchise(franchise)}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl font-bold text-xs text-white bg-[#1a202e] hover:bg-[#252c3e] border-2 border-black shadow-[2px_2px_0px_#000] transition-all cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#CCFF00]" />
                    <span>Browse All</span>
                  </button>
                </div>

              </div>

            </div>
          );
        })}
      </div>

    </section>
  );
};
