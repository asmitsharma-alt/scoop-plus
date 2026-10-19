import React from 'react';
import { Film, Tv, SlidersHorizontal } from 'lucide-react';
import { MediaType, TmdbGenre } from '../../types/tmdb';

interface FilterBarProps {
  selectedMediaType: 'all' | MediaType;
  onSelectMediaType: (type: 'all' | MediaType) => void;
  genres: TmdbGenre[];
  selectedGenreId: number | null;
  onSelectGenre: (genreId: number | null) => void;
  sortBy: 'popularity.desc' | 'vote_average.desc' | 'primary_release_date.desc';
  onSortChange: (sort: 'popularity.desc' | 'vote_average.desc' | 'primary_release_date.desc') => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  selectedMediaType,
  onSelectMediaType,
  genres,
  selectedGenreId,
  onSelectGenre,
  sortBy,
  onSortChange
}) => {
  return (
    <div className="w-full max-w-7xl mx-auto px-4 lg:px-8 py-5 flex flex-col gap-4 border-b border-black/80">
      
      {/* Top Row: Media Type Toggle & Sort Dropdown */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        
        {/* Media Type Buttons */}
        <div className="flex items-center gap-1.5 p-1 bg-[#121622] rounded-xl border-2 border-black shadow-[2px_2px_0px_#000]">
          <button
            onClick={() => onSelectMediaType('all')}
            className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
              selectedMediaType === 'all'
                ? 'bg-[#CCFF00] text-black shadow-[1.5px_1.5px_0px_#000]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            All Titles
          </button>
          <button
            onClick={() => onSelectMediaType('movie')}
            className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1 ${
              selectedMediaType === 'movie'
                ? 'bg-[#C4B5FD] text-black shadow-[1.5px_1.5px_0px_#000]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Film className="w-3 h-3" />
            <span>Movies</span>
          </button>
          <button
            onClick={() => onSelectMediaType('tv')}
            className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1 ${
              selectedMediaType === 'tv'
                ? 'bg-[#FFD600] text-black shadow-[1.5px_1.5px_0px_#000]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Tv className="w-3 h-3" />
            <span>TV Shows</span>
          </button>
        </div>

        {/* Sort Controls */}
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-slate-400 hidden sm:block" />
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as any)}
            className="bg-[#121622] text-xs font-bold text-slate-200 border-2 border-black rounded-xl px-3 py-1.5 shadow-[2px_2px_0px_#000] outline-none cursor-pointer hover:border-white/40"
          >
            <option value="popularity.desc">Most Popular</option>
            <option value="vote_average.desc">Highest Rated</option>
            <option value="primary_release_date.desc">Release Date</option>
          </select>
        </div>

      </div>

      {/* Genres Horizontal Scroll Track */}
      {genres.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 hide-scrollbar">
          <button
            onClick={() => onSelectGenre(null)}
            className={`px-3 py-1 rounded-xl text-xs font-bold border-2 shrink-0 transition-all cursor-pointer ${
              selectedGenreId === null
                ? 'bg-white text-black border-black shadow-[2px_2px_0px_#000]'
                : 'bg-[#121622] text-slate-400 border-black/80 hover:text-white shadow-[1px_1px_0px_#000]'
            }`}
          >
            All Genres
          </button>
          {genres.map((g) => {
            const isSelected = selectedGenreId === g.id;
            return (
              <button
                key={g.id}
                onClick={() => onSelectGenre(isSelected ? null : g.id)}
                className={`px-3 py-1 rounded-xl text-xs font-bold border-2 shrink-0 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#CCFF00] text-black border-black shadow-[2px_2px_0px_#000]'
                    : 'bg-[#121622] text-slate-400 border-black/80 hover:text-white shadow-[1px_1px_0px_#000]'
                }`}
              >
                {g.name}
              </button>
            );
          })}
        </div>
      )}

    </div>
  );
};
