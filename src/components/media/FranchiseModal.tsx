import React, { useState, useMemo, useEffect } from 'react';
import { 
  X, Play, Plus, Check, 
  Layers, Search
} from 'lucide-react';
import { CatalogFranchise, CatalogEpisode } from '../../types/media';
import { getTmdbImageUrl } from '../../services/tmdb';
import { prewarmStreamByFileId } from '../../services/streamPrewarm';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface FranchiseModalProps {
  franchise: CatalogFranchise | null;
  onClose: () => void;
  onPlayEpisode: (franchise: CatalogFranchise, episode: CatalogEpisode) => void;
  isInWatchlist: boolean;
  onToggleWatchlist: (franchise: CatalogFranchise) => void;
}

export const FranchiseModal: React.FC<FranchiseModalProps> = ({
  franchise,
  onClose,
  onPlayEpisode,
  isInWatchlist,
  onToggleWatchlist
}) => {
  const [selectedSeasonNumber, setSelectedSeasonNumber] = useState(
    franchise?.seasons[0]?.seasonNumber ?? 1
  );
  const [episodeSearch, setEpisodeSearch] = useState('');

  useEffect(() => {
    if (franchise?.seasons && franchise.seasons.length > 0) {
      setSelectedSeasonNumber(franchise.seasons[0].seasonNumber);
      setEpisodeSearch('');
    }
  }, [franchise?.id]);

  // Selected season
  const currentSeason = useMemo(() => {
    if (!franchise) return null;
    return franchise.seasons.find(s => s.seasonNumber === selectedSeasonNumber) || franchise.seasons[0];
  }, [franchise, selectedSeasonNumber]);

  // Pre-warm lead chunk for episode 1 as soon as modal opens
  useEffect(() => {
    if (currentSeason?.episodes[0]?.fileId) {
      prewarmStreamByFileId(currentSeason.episodes[0].fileId);
    }
  }, [currentSeason]);

  // Filter episodes by search
  const filteredEpisodes = useMemo(() => {
    if (!currentSeason) return [];
    if (!episodeSearch.trim()) return currentSeason.episodes;

    const q = episodeSearch.toLowerCase().trim();
    return currentSeason.episodes.filter(ep => 
      ep.title.toLowerCase().includes(q) ||
      ep.cleanTitle.toLowerCase().includes(q) ||
      ep.filename.toLowerCase().includes(q) ||
      ep.episodeNumber.toString() === q ||
      `ep ${ep.episodeNumber}`.includes(q)
    );
  }, [currentSeason, episodeSearch]);

  // Keyboard Escape listener & body scroll lock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [onClose]);

  if (!franchise) return null;

  const backdropUrl = getTmdbImageUrl(franchise.backdropPath, 'w1280');
  const posterUrl = getTmdbImageUrl(franchise.posterPath, 'w500');

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl bg-[#11141e] border-2 border-black rounded-3xl shadow-[8px_8px_0px_#000] overflow-hidden my-auto max-h-[94vh] flex flex-col"
      >
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-30 w-10 h-10 rounded-xl bg-black/80 hover:bg-[#FF5353] text-white hover:text-black border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center transition-all cursor-pointer"
          title="Close (Esc)"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Scroll Container */}
        <div className="overflow-y-auto flex-1 hide-scrollbar">
          
          {/* Backdrop Header */}
          <div className="relative aspect-[21/9] sm:aspect-[24/9] w-full bg-[#181d2a] overflow-hidden">
            <img
              src={backdropUrl}
              alt={franchise.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#11141e] via-[#11141e]/60 to-transparent" />
            
            {/* Header Content */}
            <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className="text-xs font-black uppercase px-2.5 py-1 rounded-xl border-2 border-black shadow-[2px_2px_0px_#000]"
                    style={{ backgroundColor: franchise.accentColor, color: '#000000' }}
                  >
                    {franchise.badge}
                  </span>
                  <span className="text-xs font-mono font-bold text-black bg-[#FFD600] border-2 border-black px-2 py-0.5 rounded-lg">
                    ★ {franchise.rating}
                  </span>
                </div>
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white font-display drop-shadow-md">
                  {franchise.name}
                </h1>
                {franchise.tagline && (
                  <p className="text-xs sm:text-sm text-[#CCFF00] font-mono italic mt-1 drop-shadow">
                    "{franchise.tagline}"
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Details Body */}
          <div className="p-6 md:p-8 flex flex-col gap-6">
            
            {/* Franchise Info & Actions */}
            <div className="flex flex-col sm:flex-row gap-6">
              
              {/* Poster */}
              <div className="w-36 sm:w-44 shrink-0 mx-auto sm:mx-0">
                <div className="aspect-[2/3] w-full rounded-2xl border-2 border-black shadow-[4px_4px_0px_#000] overflow-hidden bg-[#181d2a]">
                  <img src={posterUrl} alt={franchise.name} className="w-full h-full object-cover" />
                </div>
              </div>

              {/* Text & Primary Actions */}
              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <Badge variant="lime" size="sm">
                      {franchise.mediaType === 'movie' ? 'MOVIES' : 'SERIES'}
                    </Badge>
                    <span className="text-xs font-mono font-bold text-slate-300 px-2 py-0.5 rounded bg-black/60 border border-white/20">
                      {franchise.year}
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-300 px-2 py-0.5 rounded bg-black/60 border border-white/20">
                      {franchise.totalEpisodes} {franchise.mediaType === 'movie' ? 'Movies' : 'Episodes'}
                    </span>
                  </div>

                  <p className="text-sm text-slate-300 leading-relaxed font-sans mb-5">
                    {franchise.overview}
                  </p>
                </div>

                {/* Primary Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/10">
                  <Button
                    variant="lime"
                    size="md"
                    leftIcon={<Play className="w-4 h-4 fill-black" />}
                    onMouseEnter={() => prewarmStreamByFileId(currentSeason?.episodes[0]?.fileId)}
                    onTouchStart={() => prewarmStreamByFileId(currentSeason?.episodes[0]?.fileId)}
                    onClick={() => {
                      if (currentSeason?.episodes[0]) {
                        onPlayEpisode(franchise, currentSeason.episodes[0]);
                      }
                    }}
                  >
                    {franchise.mediaType === 'movie' ? 'Play Movie' : 'Play Episode 1'}
                  </Button>

                  <Button
                    variant="dark"
                    size="md"
                    leftIcon={isInWatchlist ? <Check className="w-4 h-4 text-[#FF5353]" /> : <Plus className="w-4 h-4" />}
                    onClick={() => onToggleWatchlist(franchise)}
                  >
                    {isInWatchlist ? 'In My Watchlist' : 'Add to Watchlist'}
                  </Button>
                </div>

              </div>
            </div>

            {/* Season & Episode Browser */}
            <div className="mt-2 pt-6 border-t-2 border-black">
              
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#CCFF00]" />
                  <h3 className="text-lg font-black text-white font-display">
                    {franchise.mediaType === 'movie' ? 'Movies & Specials' : 'Select Season & Episode'}
                  </h3>
                  <span className="text-xs font-mono text-slate-400">
                    ({franchise.seasons.length} {franchise.mediaType === 'movie' ? 'Category' : 'Seasons'})
                  </span>
                </div>

                {/* Season Dropdown Selector */}
                <select
                  value={selectedSeasonNumber}
                  onChange={(e) => {
                    setSelectedSeasonNumber(parseInt(e.target.value, 10));
                    setEpisodeSearch('');
                  }}
                  className="w-full sm:w-auto bg-[#1a202e] text-xs font-bold text-white border-2 border-black rounded-xl px-3 py-2 shadow-[2px_2px_0px_#000] outline-none cursor-pointer focus:border-[#CCFF00]"
                >
                  {franchise.seasons.map((s) => (
                    <option key={s.id} value={s.seasonNumber}>
                      {s.name} ({s.episodes.length} {s.isMovie ? 'movies' : 'eps'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Season Pill Selector for Quick Switching */}
              {franchise.seasons.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-4 hide-scrollbar">
                  {franchise.seasons.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setSelectedSeasonNumber(s.seasonNumber);
                        setEpisodeSearch('');
                      }}
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition-all cursor-pointer ${
                        selectedSeasonNumber === s.seasonNumber
                          ? 'bg-[#CCFF00] text-black border-black shadow-[2px_2px_0px_#000]'
                          : 'bg-[#141824] text-slate-400 hover:text-white border-black'
                      }`}
                    >
                      {s.name.split('-')[0].trim()} ({s.episodes.length})
                    </button>
                  ))}
                </div>
              )}

              {/* Episode Search Inside Season */}
              <div className="relative mb-4">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={episodeSearch}
                  onChange={(e) => setEpisodeSearch(e.target.value)}
                  placeholder={`Search among ${currentSeason?.episodes.length || 0} episodes in this season...`}
                  className="w-full bg-[#141824] border-2 border-black rounded-xl pl-9 pr-4 py-2 text-xs font-bold text-white placeholder:text-slate-500 shadow-[2px_2px_0px_#000] outline-none focus:border-[#CCFF00]"
                />
              </div>

              {/* Episodes List */}
              <div className="flex flex-col gap-2 max-h-96 overflow-y-auto pr-1">
                {filteredEpisodes.length > 0 ? (
                  filteredEpisodes.map((ep) => {
                    const isMovie = Boolean(ep.isMovie || franchise.mediaType === 'movie');
                    const movieTitle = ep.cleanTitle || ep.title;

                    return (
                      <div
                        key={ep.id}
                        onClick={() => onPlayEpisode(franchise, ep)}
                        onMouseEnter={() => prewarmStreamByFileId(ep.fileId)}
                        onTouchStart={() => prewarmStreamByFileId(ep.fileId)}
                        className="group flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#141824] hover:bg-[#1d2334] border-2 border-black shadow-[2px_2px_0px_#000] hover:shadow-[3px_3px_0px_#000] transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-3 truncate min-w-0 flex-1">
                          {/* Play Badge or 2:3 Uncropped Poster */}
                          {isMovie ? (
                            <div className="w-14 aspect-[2/3] rounded-xl overflow-hidden shrink-0 border-2 border-black bg-slate-900 shadow-[1.5px_1.5px_0px_#000] relative">
                              <img
                                src={getTmdbImageUrl(ep.posterUrl || ep.posterPath || ep.poster || franchise.posterPath, 'w300')}
                                alt={movieTitle}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                              <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 flex items-center justify-center transition-colors">
                                <Play className="w-4 h-4 fill-white text-white drop-shadow" />
                              </div>
                            </div>
                          ) : (
                            <div
                              className="w-9 h-9 rounded-xl border-2 border-black shadow-[1.5px_1.5px_0px_#000] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"
                              style={{ backgroundColor: franchise.accentColor }}
                            >
                              <Play className="w-4 h-4 fill-black ml-0.5" />
                            </div>
                          )}

                          <div className="truncate min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              {isMovie ? (
                                <span className="text-xs font-mono font-bold text-[#CCFF00]">
                                  {ep.year ? `${ep.year} Film` : `Movie #${ep.episodeNumber}`}
                                </span>
                              ) : !movieTitle.toLowerCase().startsWith('episode') ? (
                                <span className="text-xs font-mono font-bold text-[#CCFF00]">
                                  EP {ep.episodeNumber}
                                </span>
                              ) : null}
                              <h4 className="text-xs sm:text-sm font-bold text-white group-hover:text-[#CCFF00] truncate" title={movieTitle}>
                                {movieTitle}
                              </h4>
                            </div>
                            <p className="text-[11px] font-mono text-slate-400 truncate max-w-lg mt-0.5">
                              {ep.overview || (isMovie ? 'Hindi Dub • Full HD' : 'Hindi Dub • HD')}
                            </p>
                          </div>
                        </div>

                        {/* Play Trigger */}
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-bold text-black bg-[#CCFF00] border-2 border-black px-2.5 py-1 rounded-xl shadow-[1.5px_1.5px_0px_#000] group-hover:scale-105 transition-transform">
                            ▶ Play
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-8 text-center text-xs font-mono text-slate-400 bg-[#141824] rounded-2xl border-2 border-black p-4">
                    No episodes found matching "{episodeSearch}" in this season.
                  </div>
                )}
              </div>

            </div>

          </div>

        </div>

      </div>
    </div>
  );
};
