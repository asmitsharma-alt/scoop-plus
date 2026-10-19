import { Star, Play, Plus, Check } from 'lucide-react';
import { TmdbMediaItem, MediaType } from '../../types/tmdb';
import { getTmdbImageUrl } from '../../services/tmdb';

interface MediaCardProps {
  item: TmdbMediaItem;
  mediaType?: MediaType;
  onSelect: (item: TmdbMediaItem) => void;
  onPlayDirect?: (item: TmdbMediaItem) => void;
  isInWatchlist?: boolean;
  onToggleWatchlist?: (item: TmdbMediaItem) => void;
}

export const MediaCard: React.FC<MediaCardProps> = ({
  item,
  mediaType,
  onSelect,
  onPlayDirect,
  isInWatchlist = false,
  onToggleWatchlist
}) => {
  const title = item.title || item.name || 'Untitled';
  const releaseDate = item.release_date || item.first_air_date || '';
  const year = releaseDate ? releaseDate.split('-')[0] : '';
  const type: MediaType = item.media_type || mediaType || (item.title ? 'movie' : 'tv');
  const rating = item.vote_average ? item.vote_average.toFixed(1) : null;
  const posterUrl = getTmdbImageUrl(item.poster_path, 'w500');

  const handleWatchlistClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleWatchlist) {
      onToggleWatchlist(item);
    }
  };

  const handlePlayClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onPlayDirect) {
      onPlayDirect(item);
    } else {
      onSelect(item);
    }
  };

  return (
    <div
      onClick={() => onSelect(item)}
      className="group relative flex flex-col bg-[#121622] rounded-2xl border-2 border-black/80 shadow-[3px_3px_0px_#000] hover:shadow-[5px_5px_0px_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:border-white/30 transition-all duration-150 cursor-pointer overflow-hidden select-none"
    >
      {/* 2:3 Poster Image Container */}
      <div className="relative aspect-[2/3] w-full bg-[#181d2a] overflow-hidden">
        <img
          src={posterUrl}
          alt={title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = getTmdbImageUrl(null);
          }}
        />

        {/* Gradient Scrim for Contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />

        {/* Rating Badge (Top Left) */}
        {rating && (
          <div className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-lg border-2 border-black text-[11px] font-mono font-black flex items-center gap-1 shadow-[2px_2px_0px_#000] ${
            parseFloat(rating) >= 7.5
              ? 'bg-[#CCFF00] text-black'
              : parseFloat(rating) >= 6.0
              ? 'bg-[#FFD600] text-black'
              : 'bg-slate-700 text-white'
          }`}>
            <Star className="w-3 h-3 fill-current" />
            <span>{rating}</span>
          </div>
        )}

        {/* Watchlist Quick Button (Top Right) */}
        {onToggleWatchlist && (
          <button
            onClick={handleWatchlistClick}
            className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-xl border-2 border-black flex items-center justify-center transition-all cursor-pointer shadow-[2px_2px_0px_#000] ${
              isInWatchlist
                ? 'bg-[#FF5353] text-black hover:bg-[#ff6e6e]'
                : 'bg-black/60 text-white backdrop-blur-sm hover:bg-[#CCFF00] hover:text-black'
            }`}
            title={isInWatchlist ? 'Remove from My List' : 'Add to My List'}
            aria-label={isInWatchlist ? 'Remove from My List' : 'Add to My List'}
          >
            {isInWatchlist ? <Check className="w-4 h-4 stroke-[3]" /> : <Plus className="w-4 h-4 stroke-[3]" />}
          </button>
        )}

        {/* Hover Action Overlay with Play Button */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/40 backdrop-blur-[1px] transition-opacity duration-200">
          <button
            onClick={handlePlayClick}
            className="w-12 h-12 rounded-2xl bg-[#CCFF00] text-black border-2 border-black shadow-[3px_3px_0px_#000] flex items-center justify-center hover:scale-110 active:scale-95 transition-all cursor-pointer"
            title="Watch Title"
            aria-label="Watch Title"
          >
            <Play className="w-6 h-6 fill-black ml-0.5" />
          </button>
        </div>

        {/* Media Type & Year Pill (Bottom inside poster) */}
        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] font-mono font-bold text-slate-300 pointer-events-none">
          <span className="px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm border border-white/10 uppercase">
            {type}
          </span>
          {year && (
            <span className="px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm border border-white/10">
              {year}
            </span>
          )}
        </div>
      </div>

      {/* Card Info Section */}
      <div className="p-3 flex flex-col gap-1 bg-[#121622]">
        <h4 className="text-sm font-extrabold text-white line-clamp-1 group-hover:text-[#CCFF00] transition-colors">
          {title}
        </h4>
        <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
          {item.overview || 'No synopsis provided.'}
        </p>
      </div>
    </div>
  );
};
