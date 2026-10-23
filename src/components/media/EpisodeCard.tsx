import React, { useRef } from 'react';
import { warmEpisodeDebounced } from '../../services/edgeWarmingService';
import { Play } from 'lucide-react';
import { CatalogEpisode, CatalogFranchise } from '../../types/media';
import { getTmdbImageUrl } from '../../services/tmdb';

interface EpisodeCardProps {
  episode: CatalogEpisode;
  franchise: CatalogFranchise;
  onPlay: (franchise: CatalogFranchise, episode: CatalogEpisode) => void;
}

export const EpisodeCard: React.FC<EpisodeCardProps> = ({
  episode,
  franchise,
  onPlay
}) => {
  const isMovie = Boolean(
    episode.isMovie || 
    franchise.mediaType === 'movie' || 
    franchise.id === 'doraemon_movies' ||
    franchise.id === 'shinchan_movies'
  );

  const backdropUrl = getTmdbImageUrl(episode.backdropUrl || episode.backdropPath || episode.backdrop || franchise.backdropPath, 'w780');
  const posterUrl = getTmdbImageUrl(
    episode.posterUrl || episode.posterPath || episode.poster || franchise.posterPath || franchise.backdropPath, 
    'w500'
  );

  const displayImage = isMovie ? posterUrl : backdropUrl;
  const movieTitle = episode.cleanTitle || episode.title;
  const cancelWarmRef = useRef<(() => void) | null>(null);

  const handleWarmStart = () => {
    cancelWarmRef.current = warmEpisodeDebounced(episode, 250);
  };

  const handleWarmCancel = () => {
    if (cancelWarmRef.current) {
      cancelWarmRef.current();
      cancelWarmRef.current = null;
    }
  };

  if (isMovie) {
    return (
      <div
        onClick={() => onPlay(franchise, episode)}
        onMouseEnter={handleWarmStart}
        onMouseLeave={handleWarmCancel}
        onFocus={handleWarmStart}
        onBlur={handleWarmCancel}
        tabIndex={0}
        className="group shrink-0 w-48 sm:w-56 rounded-2xl bg-[#141824] border-2 border-black shadow-[4px_4px_0px_#000] hover:shadow-[6px_6px_0px_#CCFF00] hover:-translate-y-1 transition-all duration-200 overflow-hidden cursor-pointer flex flex-col justify-between"
      >
        {/* Uncropped Theatrical Movie Poster in True 2:3 Aspect Ratio */}
        <div className="relative aspect-[2/3] w-full bg-slate-900 overflow-hidden border-b-2 border-black">
          <img
            src={displayImage}
            alt={movieTitle}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = getTmdbImageUrl(null);
            }}
          />
          {/* Center Play Button on Hover */}
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/40 backdrop-blur-[1px] transition-opacity">
            <div
              className="w-12 h-12 rounded-full border-2 border-black shadow-[3px_3px_0px_#000] flex items-center justify-center transition-transform transform group-hover:scale-110"
              style={{ backgroundColor: franchise.accentColor || '#CCFF00' }}
            >
              <Play className="w-5 h-5 fill-black ml-0.5" />
            </div>
          </div>
        </div>

        {/* Theatrical Movie Details - Professional Title Only */}
        <div className="p-3 flex flex-col justify-between flex-1 bg-[#141824]">
          <div>
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
              {franchise.name}
            </span>
            <h4 className="text-xs sm:text-sm font-black text-white group-hover:text-[#CCFF00] line-clamp-2 font-display transition-colors leading-tight" title={movieTitle}>
              {movieTitle}
            </h4>
          </div>

          <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>{episode.year ? `${episode.year} Film` : 'Movie'}</span>
            <span className="text-slate-400 font-semibold">Hindi Dub</span>
          </div>
        </div>
      </div>
    );
  }

  // Regular TV Episode Card (Horizontal 16:9)
  return (
    <div
      onClick={() => onPlay(franchise, episode)}
      onMouseEnter={handleWarmStart}
      onMouseLeave={handleWarmCancel}
      onFocus={handleWarmStart}
      onBlur={handleWarmCancel}
      tabIndex={0}
      className="group shrink-0 w-60 sm:w-64 rounded-2xl bg-[#141824] border-2 border-black shadow-[4px_4px_0px_#000] hover:shadow-[6px_6px_0px_#000] hover:-translate-y-1 transition-all duration-200 overflow-hidden cursor-pointer flex flex-col justify-between"
    >
      {/* Thumbnail Aspect 16:9 */}
      <div className="relative aspect-video w-full bg-slate-900 overflow-hidden border-b-2 border-black">
        <img
          src={displayImage}
          alt={episode.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = getTmdbImageUrl(null);
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

        {/* Episode Number Pill (only if title doesn't already start with Episode) */}
        {(!episode.cleanTitle || !episode.cleanTitle.toLowerCase().startsWith('episode')) && (
          <div className="absolute top-2 left-2 z-10">
            <span
              className="text-[10px] font-black uppercase px-2 py-0.5 rounded-lg border-2 border-black shadow-[1.5px_1.5px_0px_#000]"
              style={{ backgroundColor: franchise.accentColor, color: '#000000' }}
            >
              EP {episode.episodeNumber}
            </span>
          </div>
        )}

        {/* Hover Center Play Button */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/40 transition-opacity">
          <div
            className="w-11 h-11 rounded-full border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center transition-transform transform group-hover:scale-110"
            style={{ backgroundColor: franchise.accentColor }}
          >
            <Play className="w-5 h-5 fill-black ml-0.5" />
          </div>
        </div>
      </div>

      {/* Episode Details */}
      <div className="p-3 flex flex-col justify-between flex-1">
        <div>
          <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
            {franchise.name}
          </span>
          <h4 
            className="text-xs sm:text-sm font-black text-white group-hover:text-[#CCFF00] line-clamp-2 font-display transition-colors leading-snug"
            title={episode.cleanTitle || episode.title}
          >
            {episode.cleanTitle || episode.title}
          </h4>
        </div>

        <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span>Season {episode.seasonNumber}</span>
          <span className="text-slate-400 font-semibold">Hindi Dub</span>
        </div>
      </div>
    </div>
  );
};
