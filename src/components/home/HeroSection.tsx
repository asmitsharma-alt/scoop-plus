import { Play, Film, Plus, Check, Star } from 'lucide-react';
import { TmdbMediaItem } from '../../types/tmdb';
import { getTmdbImageUrl } from '../../services/tmdb';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface HeroSectionProps {
  item: TmdbMediaItem;
  onPlay: (item: TmdbMediaItem) => void;
  onWatchTrailer: (item: TmdbMediaItem) => void;
  isInWatchlist: boolean;
  onToggleWatchlist: (item: TmdbMediaItem) => void;
  onPrewarm?: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  item,
  onPlay,
  onWatchTrailer,
  isInWatchlist,
  onToggleWatchlist,
  onPrewarm
}) => {
  const title = item.title || item.name || 'Featured Title';
  const releaseDate = item.release_date || item.first_air_date || '';
  const year = releaseDate ? releaseDate.split('-')[0] : '';
  const rating = item.vote_average ? item.vote_average.toFixed(1) : null;
  const backdropUrl = getTmdbImageUrl(item.backdrop_path, 'original');
  const type = item.media_type || (item.title ? 'movie' : 'tv');

  return (
    <div className="relative w-full rounded-2xl md:rounded-3xl border-2 border-black/80 shadow-[4px_4px_0px_#000] md:shadow-[6px_6px_0px_#000] overflow-hidden bg-[#0e111a] my-3 md:my-4 mb-6 md:mb-8 min-h-[460px] sm:min-h-[500px] md:min-h-0">
      
      {/* Cinematic Backdrop Image */}
      <div className="absolute inset-0 md:relative md:aspect-[21/9] md:max-h-[640px] w-full h-full md:h-auto overflow-hidden">
        <img
          src={backdropUrl}
          alt={title}
          className="w-full h-full object-cover object-center"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = getTmdbImageUrl(null, 'original');
          }}
        />

        {/* Multi-layered Neo-Brutalist Dark Gradient Scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0e111a] via-[#0e111a]/85 sm:via-[#0e111a]/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0e111a]/95 via-[#0e111a]/60 to-transparent max-w-3xl" />
      </div>

      {/* Hero Content Overlay */}
      <div className="relative md:absolute bottom-0 inset-x-0 p-4 sm:p-6 md:p-12 flex flex-col justify-end min-h-[460px] sm:min-h-[500px] md:min-h-0 max-w-3xl z-10">
        
        {/* Badges Row */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-2.5 md:mb-3">
          <Badge variant="lime" size="sm">
            TRENDING #1
          </Badge>
          <Badge variant="lavender" size="sm">
            {type === 'movie' ? 'MOVIE' : 'TV SERIES'}
          </Badge>
          {rating && (
            <Badge variant="yellow" size="sm">
              <Star className="w-3 h-3 fill-black inline mr-0.5" />
              {rating}
            </Badge>
          )}
          <span className="text-[11px] sm:text-xs font-mono font-bold text-slate-300 px-2 py-0.5 rounded bg-black/60 border border-white/20">
            {year}
          </span>
          <span className="text-[11px] sm:text-xs font-mono font-bold text-emerald-400 px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40">
            HD 1080p
          </span>
        </div>

        {/* Editorial Oversized Title */}
        <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-white tracking-tight font-display mb-2 md:mb-3 drop-shadow-md line-clamp-2 md:line-clamp-none">
          {title}
        </h1>

        {/* Synopsis */}
        <p className="text-xs sm:text-sm md:text-base text-slate-300 font-sans line-clamp-2 md:line-clamp-3 mb-4 md:mb-6 max-w-2xl leading-relaxed drop-shadow">
          {item.overview || 'Experience this acclaimed cinematic release streaming now in ultra-high definition.'}
        </p>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <Button
            variant="lime"
            size="lg"
            className="w-full sm:w-auto py-3 md:py-3.5"
            leftIcon={<Play className="w-5 h-5 fill-black" />}
            onClick={() => onPlay(item)}
            onMouseEnter={onPrewarm}
            onTouchStart={onPrewarm}
          >
            Play Now
          </Button>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-3">
            <Button
              variant="lavender"
              size="lg"
              className="w-full sm:w-auto py-2.5 md:py-3.5 px-3 md:px-6 text-xs sm:text-sm md:text-base"
              leftIcon={<Film className="w-4 h-4 md:w-5 md:h-5 text-black shrink-0" />}
              onClick={() => onWatchTrailer(item)}
            >
              Watch Trailer
            </Button>

            <Button
              variant="dark"
              size="lg"
              className="w-full sm:w-auto py-2.5 md:py-3.5 px-3 md:px-6 text-xs sm:text-sm md:text-base"
              leftIcon={isInWatchlist ? <Check className="w-4 h-4 md:w-5 md:h-5 text-[#FF5353] shrink-0" /> : <Plus className="w-4 h-4 md:w-5 md:h-5 shrink-0" />}
              onClick={() => onToggleWatchlist(item)}
            >
              {isInWatchlist ? 'In My List' : 'Add to My List'}
            </Button>
          </div>
        </div>

      </div>

    </div>
  );
};
