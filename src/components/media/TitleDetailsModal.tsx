import { useState, useEffect } from 'react';
import { 
  X, Play, Film, Plus, Check, Star, Clock, 
  Layers, User, Loader2 
} from 'lucide-react';
import { TmdbMediaItem, TmdbTitleDetails, TmdbSeason, MediaType } from '../../types/tmdb';
import { TmdbService, getTmdbImageUrl } from '../../services/tmdb';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface TitleDetailsModalProps {
  item: TmdbMediaItem | null;
  onClose: () => void;
  onPlay: (item: TmdbMediaItem, seasonNumber?: number, episodeNumber?: number) => void;
  onWatchTrailer: (item: TmdbMediaItem, trailerKey?: string) => void;
  isInWatchlist: boolean;
  onToggleWatchlist: (item: TmdbMediaItem) => void;
}

export const TitleDetailsModal: React.FC<TitleDetailsModalProps> = ({
  item,
  onClose,
  onPlay,
  onWatchTrailer,
  isInWatchlist,
  onToggleWatchlist
}) => {
  const [details, setDetails] = useState<TmdbTitleDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedSeasonNumber, setSelectedSeasonNumber] = useState(1);
  const [seasonDetails, setSeasonDetails] = useState<TmdbSeason | null>(null);
  const [isLoadingSeason, setIsLoadingSeason] = useState(false);

  useEffect(() => {
    if (!item) return;

    let isMounted = true;
    setIsLoading(true);

    const type: MediaType = item.media_type || (item.title ? 'movie' : 'tv');

    TmdbService.getTitleDetails(item.id, type).then((data) => {
      if (!isMounted) return;
      setDetails(data);
      setIsLoading(false);

      // If TV show, fetch first season episodes
      if (type === 'tv' && data?.seasons && data.seasons.length > 0) {
        const firstSeason = data.seasons.find(s => s.season_number > 0) || data.seasons[0];
        setSelectedSeasonNumber(firstSeason.season_number);
        fetchSeason(item.id, firstSeason.season_number);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [item?.id]);

  const fetchSeason = (tvId: number, sNum: number) => {
    setIsLoadingSeason(true);
    TmdbService.getSeasonDetails(tvId, sNum).then((data) => {
      setSeasonDetails(data);
      setIsLoadingSeason(false);
    });
  };

  const handleSeasonChange = (sNum: number) => {
    setSelectedSeasonNumber(sNum);
    if (item) {
      fetchSeason(item.id, sNum);
    }
  };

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

  if (!item) return null;

  const title = item.title || item.name || 'Untitled';
  const type = item.media_type || (item.title ? 'movie' : 'tv');
  const releaseDate = item.release_date || item.first_air_date || '';
  const year = releaseDate ? releaseDate.split('-')[0] : '';
  const rating = item.vote_average ? item.vote_average.toFixed(1) : null;
  const backdropUrl = getTmdbImageUrl(item.backdrop_path, 'w1280');
  const posterUrl = getTmdbImageUrl(item.poster_path, 'w500');

  // Find official trailer if present
  const trailer = details?.videos?.results?.find(
    v => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser')
  );

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl bg-[#11141e] border-2 border-black rounded-3xl shadow-[8px_8px_0px_#000] overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-30 w-10 h-10 rounded-xl bg-black/80 hover:bg-[#FF5353] text-white hover:text-black border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center transition-all cursor-pointer"
          title="Close details (Esc)"
          aria-label="Close details"
        >
          <X className="w-5 h-5" />
        </button>

        {isLoading && (
          <div className="absolute top-4 left-6 z-30 flex items-center gap-2 px-3 py-1 rounded-xl bg-black/80 border border-white/20 text-xs font-mono text-[#CCFF00]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Loading details...</span>
          </div>
        )}

        {/* Modal Scrollable Container */}
        <div className="overflow-y-auto flex-1 hide-scrollbar">
          
          {/* Backdrop Header */}
          <div className="relative aspect-video sm:aspect-[21/9] w-full bg-[#181d2a] overflow-hidden">
            <img
              src={backdropUrl}
              alt={title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#11141e] via-[#11141e]/60 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#11141e] via-transparent to-transparent hidden sm:block" />

            {/* Quick Play Trigger in Banner */}
            <div className="absolute bottom-6 left-6 right-6 hidden sm:flex items-end justify-between">
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-white font-display drop-shadow-md">
                  {title}
                </h2>
                {details?.tagline && (
                  <p className="text-xs text-[#CCFF00] font-mono italic mt-1">
                    "{details.tagline}"
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Details Body */}
          <div className="p-6 md:p-8 flex flex-col gap-6">
            
            {/* Top Info Grid (Poster + Metadata) */}
            <div className="flex flex-col sm:flex-row gap-6">
              
              {/* Poster */}
              <div className="w-36 sm:w-44 shrink-0 mx-auto sm:mx-0">
                <div className="aspect-[2/3] w-full rounded-2xl border-2 border-black shadow-[4px_4px_0px_#000] overflow-hidden bg-[#181d2a]">
                  <img src={posterUrl} alt={title} className="w-full h-full object-cover" />
                </div>
              </div>

              {/* Text & Actions */}
              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <div className="sm:hidden mb-2">
                    <h2 className="text-xl font-black text-white font-display">{title}</h2>
                  </div>

                  {/* Badges Row */}
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <Badge variant="lime" size="sm">{type === 'movie' ? 'MOVIE' : 'TV SERIES'}</Badge>
                    {rating && (
                      <Badge variant="yellow" size="sm">
                        <Star className="w-3 h-3 fill-black inline mr-0.5" />
                        {rating}
                      </Badge>
                    )}
                    {year && (
                      <span className="text-xs font-mono font-bold text-slate-300 px-2 py-0.5 rounded bg-black/60 border border-white/20">
                        {year}
                      </span>
                    )}
                    {details?.runtime ? (
                      <span className="text-xs font-mono font-bold text-slate-300 px-2 py-0.5 rounded bg-black/60 border border-white/20 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#CCFF00]" />
                        {details.runtime} mins
                      </span>
                    ) : null}
                    {details?.number_of_seasons ? (
                      <span className="text-xs font-mono font-bold text-slate-300 px-2 py-0.5 rounded bg-black/60 border border-white/20">
                        {details.number_of_seasons} Seasons
                      </span>
                    ) : null}
                  </div>

                  {/* Genres */}
                  {details?.genres && (
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {details.genres.map(g => (
                        <span key={g.id} className="text-xs font-bold text-slate-400 bg-[#1a202e] border border-white/10 px-2.5 py-0.5 rounded-lg">
                          {g.name}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Synopsis */}
                  <p className="text-sm text-slate-300 leading-relaxed font-sans mb-5">
                    {details?.overview || item.overview || 'No description available for this title.'}
                  </p>
                </div>

                {/* Primary Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/10">
                  <Button
                    variant="lime"
                    size="md"
                    leftIcon={<Play className="w-4 h-4 fill-black" />}
                    onClick={() => onPlay(item)}
                  >
                    Play Title
                  </Button>

                  {trailer && (
                    <Button
                      variant="lavender"
                      size="md"
                      leftIcon={<Film className="w-4 h-4 text-black" />}
                      onClick={() => onWatchTrailer(item, trailer.key)}
                    >
                      Watch Trailer
                    </Button>
                  )}

                  <Button
                    variant="dark"
                    size="md"
                    leftIcon={isInWatchlist ? <Check className="w-4 h-4 text-[#FF5353]" /> : <Plus className="w-4 h-4" />}
                    onClick={() => onToggleWatchlist(item)}
                  >
                    {isInWatchlist ? 'In My List' : 'Add to My List'}
                  </Button>
                </div>

              </div>
            </div>

            {/* Cast Rail */}
            {details?.credits?.cast && details.credits.cast.length > 0 && (
              <div className="mt-4 pt-6 border-t border-white/10">
                <h3 className="text-base font-extrabold text-white mb-3 flex items-center gap-2">
                  <User className="w-4 h-4 text-[#CCFF00]" />
                  <span>Featured Cast</span>
                </h3>
                <div className="flex items-center gap-3 overflow-x-auto pb-2 hide-scrollbar">
                  {details.credits.cast.slice(0, 10).map(actor => (
                    <div key={actor.id} className="w-24 shrink-0 flex flex-col items-center text-center">
                      <div className="w-16 h-16 rounded-full border-2 border-black shadow-[2px_2px_0px_#000] overflow-hidden bg-slate-800 mb-1.5">
                        {actor.profile_path ? (
                          <img
                            src={getTmdbImageUrl(actor.profile_path, 'w300')}
                            alt={actor.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-500 font-bold text-xs">
                            {actor.name.charAt(0)}
                          </div>
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-200 line-clamp-1">{actor.name}</p>
                      <p className="text-[10px] text-slate-400 line-clamp-1">{actor.character}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TV Show Season & Episodes Selector */}
            {type === 'tv' && details?.seasons && details.seasons.length > 0 && (
              <div className="mt-4 pt-6 border-t border-white/10">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#CCFF00]" />
                    <span>Episodes</span>
                  </h3>

                  {/* Season Dropdown */}
                  <select
                    value={selectedSeasonNumber}
                    onChange={(e) => handleSeasonChange(parseInt(e.target.value, 10))}
                    className="bg-[#1a202e] text-xs font-bold text-white border-2 border-black rounded-xl px-3 py-1.5 shadow-[2px_2px_0px_#000] outline-none cursor-pointer"
                  >
                    {details.seasons.filter(s => s.season_number > 0).map(s => (
                      <option key={s.id} value={s.season_number}>
                        {s.name} ({s.episode_count} eps)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Episodes List */}
                {isLoadingSeason ? (
                  <div className="py-8 text-center text-xs font-mono text-slate-400">
                    Loading season episodes...
                  </div>
                ) : seasonDetails?.episodes && seasonDetails.episodes.length > 0 ? (
                  <div className="flex flex-col gap-2.5 max-h-80 overflow-y-auto pr-1">
                    {seasonDetails.episodes.map(ep => (
                      <div
                        key={ep.id}
                        onClick={() => onPlay(item, ep.season_number, ep.episode_number)}
                        className="group flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#151924] hover:bg-[#1d2332] border border-white/10 hover:border-white/30 transition-all cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-3 truncate">
                          {/* Thumbnail */}
                          <div className="w-20 aspect-video rounded-lg overflow-hidden bg-slate-800 shrink-0 relative">
                            {ep.still_path ? (
                              <img
                                src={getTmdbImageUrl(ep.still_path, 'w300')}
                                alt={ep.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center font-mono text-xs text-slate-600">
                                EP {ep.episode_number}
                              </div>
                            )}
                            <div className="absolute inset-0 bg-black/30 group-hover:bg-transparent flex items-center justify-center">
                              <Play className="w-4 h-4 text-[#CCFF00] fill-current" />
                            </div>
                          </div>

                          <div className="truncate">
                            <p className="text-xs font-bold text-white group-hover:text-[#CCFF00] truncate">
                              {ep.episode_number}. {ep.name}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate max-w-md">
                              {ep.overview || 'Episode preview available.'}
                            </p>
                          </div>
                        </div>

                        <span className="text-[11px] font-mono text-slate-400 shrink-0">
                          {ep.runtime ? `${ep.runtime}m` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No episode data available for this season.</p>
                )}
              </div>
            )}

          </div>

        </div>

      </div>
    </div>
  );
};
