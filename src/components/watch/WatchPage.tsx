import React, { useState, useMemo, useEffect } from 'react';
import { 
  ArrowLeft, Play, Bookmark, BookmarkCheck, Share2, 
  Sparkles, Star, Check, SkipForward, Layers, Tv
} from 'lucide-react';
import { 
  PlayableAsset, 
  CatalogFranchise, 
  CatalogEpisode, 
  CatalogSeason 
} from '../../types/media';
import { CatalogService } from '../../services/catalogService';
import { getTmdbImageUrl } from '../../services/tmdb';
import { CustomVideoPlayer } from '../player/CustomVideoPlayer';
import { openInExternalPlayer } from '../../services/externalPlayerService';
import { Badge } from '../ui/Badge';
import { prewarmStreamByFileId, prewarmStreamUrl } from '../../services/streamPrewarm';

interface WatchPageProps {
  asset: PlayableAsset;
  franchise: CatalogFranchise | null;
  allFranchises: CatalogFranchise[];
  onBack: () => void;
  onPlayEpisode: (franchise: CatalogFranchise, episode: CatalogEpisode) => void;
  onSelectFranchise: (franchise: CatalogFranchise) => void;
  isInWatchlist: boolean;
  onToggleWatchlist: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

export const WatchPage: React.FC<WatchPageProps> = ({
  asset,
  franchise,
  allFranchises,
  onBack,
  onPlayEpisode,
  onSelectFranchise,
  isInWatchlist,
  onToggleWatchlist,
  onShowToast
}) => {
  const isMovie = Boolean(
    asset.mediaType === 'movie' || 
    franchise?.mediaType === 'movie' || 
    franchise?.id === 'doraemon_movies' ||
    franchise?.id === 'shinchan_movies'
  );

  // Current active season in the playlist tab
  const [selectedSeasonNumber, setSelectedSeasonNumber] = useState<number>(
    asset.seasonNumber ?? franchise?.seasons[0]?.seasonNumber ?? 1
  );

  // Synchronize season when asset changes
  useEffect(() => {
    if (asset.seasonNumber !== undefined) {
      setSelectedSeasonNumber(asset.seasonNumber);
    }
  }, [asset.id, asset.seasonNumber]);

  // Autoplay next episode toggle
  const [autoPlayNext, setAutoPlayNext] = useState<boolean>(true);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  // Get current season episodes
  const currentSeason: CatalogSeason | undefined = useMemo(() => {
    if (!franchise) return undefined;
    return franchise.seasons.find(s => s.seasonNumber === selectedSeasonNumber) || franchise.seasons[0];
  }, [franchise, selectedSeasonNumber]);

  // Resolve Next Episode
  const nextEpisodeData = useMemo(() => {
    if (!franchise) return null;
    return CatalogService.getNextEpisode(
      franchise.id,
      asset.seasonNumber ?? 1,
      asset.episodeNumber ?? 1,
      asset.id
    );
  }, [franchise, asset.id, asset.seasonNumber, asset.episodeNumber]);

  // Predictive pre-warming of next episode lead chunk
  useEffect(() => {
    if (!nextEpisodeData?.episode) return;
    const ep = nextEpisodeData.episode;
    const timer = setTimeout(() => {
      if (ep.fileId) {
        prewarmStreamByFileId(ep.fileId);
      } else if (ep.streamUrl) {
        prewarmStreamUrl(ep.streamUrl);
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [nextEpisodeData?.episode?.fileId, nextEpisodeData?.episode?.streamUrl]);

  // Resolve Previous Episode
  const prevEpisodeData = useMemo(() => {
    if (!franchise) return null;
    return CatalogService.getPreviousEpisode(
      franchise.id,
      asset.seasonNumber ?? 1,
      asset.episodeNumber ?? 1,
      asset.id
    );
  }, [franchise, asset.id, asset.seasonNumber, asset.episodeNumber]);

  const handleNext = () => {
    if (nextEpisodeData) {
      onPlayEpisode(nextEpisodeData.franchise, nextEpisodeData.episode);
      onShowToast('info', 'Next Episode', nextEpisodeData.episode.cleanTitle || nextEpisodeData.episode.title);
    }
  };

  const handlePrev = () => {
    if (prevEpisodeData) {
      onPlayEpisode(prevEpisodeData.franchise, prevEpisodeData.episode);
      onShowToast('info', 'Previous Episode', prevEpisodeData.episode.cleanTitle || prevEpisodeData.episode.title);
    }
  };

  const handleShare = () => {
    const shareUrl = window.location.href;
    const copyToClipboard = (text: string): Promise<void> => {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text);
      } else {
        try {
          const textArea = document.createElement('textarea');
          textArea.value = text;
          textArea.style.position = 'fixed';
          textArea.style.opacity = '0';
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          document.execCommand('copy');
          document.body.removeChild(textArea);
          return Promise.resolve();
        } catch (err) {
          return Promise.reject(err);
        }
      }
    };

    copyToClipboard(shareUrl)
      .then(() => {
        setCopiedShare(true);
        onShowToast('success', 'Link Copied', 'Share link copied to clipboard!');
        setTimeout(() => setCopiedShare(false), 2000);
      })
      .catch(() => {
        onShowToast('info', 'Share', 'Playing: ' + asset.title);
      });
  };

  // Recommended franchises (suggestions excluding current one)
  const suggestions = useMemo(() => {
    return allFranchises.filter(f => f.id !== franchise?.id);
  }, [allFranchises, franchise?.id]);

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col">
      {/* ─── 1. TOP SUB-NAV BAR (Desktop/Tablet Breadcrumbs) ───────── */}
      <header className="hidden sm:block sticky top-0 z-40 bg-[#0d111a]/95 backdrop-blur-md border-b-3 border-black px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#141824] hover:bg-[#CCFF00] hover:text-black text-white border-2 border-black shadow-[2px_2px_0px_#000] font-bold text-xs transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Browse</span>
            </button>

            {/* Breadcrumb Info */}
            <div className="hidden sm:flex items-center gap-2 text-xs font-mono">
              <span className="text-[#CCFF00] font-black">SCOOP+</span>
              <span className="text-slate-600">/</span>
              {franchise && (
                <>
                  <span className="text-white font-bold">{franchise.name}</span>
                  <span className="text-slate-600">/</span>
                </>
              )}
              {isMovie ? (
                <span className="text-[#CCFF00] font-bold">
                  THEATRICAL FILM
                </span>
              ) : (
                asset.seasonNumber !== undefined && (
                  <span className="text-[#CCFF00] font-bold">
                    S{asset.seasonNumber} : E{asset.episodeNumber}
                  </span>
                )
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Franchise Tag */}
            {franchise && (
              <Badge variant="lime" size="sm" className="hidden md:inline-flex">
                {franchise.badge || franchise.name}
              </Badge>
            )}
          </div>
        </div>
      </header>

      {/* ─── 2. MAIN THEATER CONTAINER ─────────────────────────────────── */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-0 sm:p-6 lg:p-8 overflow-x-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8">
          
          {/* ── LEFT COLUMN: EMBEDDED PLAYER & DETAILS (Cols 1-8) ──────── */}
          <div className="lg:col-span-8 flex flex-col gap-3 sm:gap-5">
            {/* Theater Video Player */}
            <div className="w-full">
              <CustomVideoPlayer
                key={asset.id}
                asset={asset}
                onBack={onBack}
                onNextEpisode={handleNext}
                hasNextEpisode={Boolean(nextEpisodeData)}
                onPreviousEpisode={handlePrev}
                hasPreviousEpisode={Boolean(prevEpisodeData)}
                embedded={true}
                autoPlayNext={autoPlayNext}
              />
            </div>

            {/* Episode Title & Metadata Card */}
            <div className="p-4 sm:p-6 rounded-none sm:rounded-3xl bg-[#0f131f] border-y-3 sm:border-3 border-black shadow-none sm:shadow-[6px_6px_0px_#000] flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-white font-display tracking-tight leading-snug">
                    {asset.cleanTitle || asset.title}
                  </h1>
                  
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {franchise && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#CCFF00] text-black font-black text-xs border-2 border-black shadow-[1.5px_1.5px_0px_#000]">
                        {franchise.name}
                      </span>
                    )}

                    {isMovie ? (
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#FF5353] text-black font-black text-xs border-2 border-black shadow-[1.5px_1.5px_0px_#000]">
                        MOVIE
                      </span>
                    ) : (
                      asset.seasonNumber !== undefined && asset.episodeNumber !== undefined && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#C4B5FD] text-black font-black text-xs border-2 border-black shadow-[1.5px_1.5px_0px_#000]">
                          Season {asset.seasonNumber} • Episode {asset.episodeNumber}
                        </span>
                      )
                    )}

                    {franchise?.rating && (
                      <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#FFD600] text-black font-black text-xs border-2 border-black shadow-[1.5px_1.5px_0px_#000]">
                        <Star className="w-3 h-3 fill-black text-black" />
                        <span>{franchise.rating}</span>
                      </span>
                    )}

                    <span className="px-2 py-0.5 rounded-lg bg-[#1a202e] text-[#00F5A0] font-mono font-bold text-[11px] border border-black">
                      HD 1080p
                    </span>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={onToggleWatchlist}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black border-2 border-black shadow-[2px_2px_0px_#000] transition-transform active:translate-x-0.5 active:translate-y-0.5 cursor-pointer ${
                      isInWatchlist
                        ? 'bg-[#00F5A0] text-black'
                        : 'bg-[#141824] hover:bg-[#1a202e] text-white'
                    }`}
                    title={isInWatchlist ? 'Remove from My List' : 'Save to My List'}
                  >
                    {isInWatchlist ? (
                      <>
                        <BookmarkCheck className="w-4 h-4" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-4 h-4" />
                        <span>Save</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={handleShare}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#141824] hover:bg-[#1a202e] text-white text-xs font-black border-2 border-black shadow-[2px_2px_0px_#000] transition-transform active:translate-x-0.5 active:translate-y-0.5 cursor-pointer"
                    title="Share Episode Link"
                  >
                    {copiedShare ? <Check className="w-4 h-4 text-[#00F5A0]" /> : <Share2 className="w-4 h-4" />}
                    <span>{copiedShare ? 'Copied' : 'Share'}</span>
                  </button>

                  <button
                    onClick={() => {
                      const streamUrl = asset.sources[0]?.url || '';
                      if (!streamUrl) {
                        onShowToast('error', 'External Player', 'No direct stream available.');
                        return;
                      }
                      openInExternalPlayer(streamUrl, asset.cleanTitle || asset.title);
                      onShowToast('success', 'External Player', 'Opening in VLC or default media player...');
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#141824] hover:bg-[#1a202e] text-[#CCFF00] hover:text-white text-xs font-black border-2 border-black shadow-[2px_2px_0px_#000] transition-transform active:translate-x-0.5 active:translate-y-0.5 cursor-pointer"
                    title="Open directly in VLC / Default Player"
                  >
                    <Tv className="w-4 h-4 text-[#CCFF00]" />
                    <span className="hidden sm:inline">External Player</span>
                    <span className="sm:hidden">External</span>
                  </button>

                  <button
                    onClick={() => setAutoPlayNext(prev => !prev)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black border-2 border-black shadow-[2px_2px_0px_#000] transition-transform active:translate-x-0.5 active:translate-y-0.5 cursor-pointer ${
                      autoPlayNext
                        ? 'bg-[#CCFF00] text-black'
                        : 'bg-[#141824] text-slate-400'
                    }`}
                    title="Autoplay consecutive episodes"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>Autoplay: {autoPlayNext ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
              </div>

              {/* Franchise Synopsis */}
              {franchise?.overview && (
                <div className="pt-3 border-t-2 border-black/40">
                  <h4 className="text-xs font-black font-mono uppercase text-slate-400 mb-1">
                    About this series
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
                    {franchise.overview}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* ── RIGHT COLUMN: NEXT EPISODE & EPISODE QUEUE (Cols 9-12) ─── */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            
            {/* Up Next Hero Card */}
            {nextEpisodeData && (
              <div 
                onClick={handleNext}
                className="group p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-[#1a202e] to-[#0f131f] border-3 border-black shadow-[5px_5px_0px_#FFD600] hover:shadow-[7px_7px_0px_#CCFF00] hover:-translate-y-0.5 transition-all flex flex-col gap-3 cursor-pointer select-none"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-black uppercase text-[#FFD600]">
                      {isMovie || nextEpisodeData.episode.isMovie ? 'Next Movie' : 'Up Next'}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-slate-400">
                    {isMovie || nextEpisodeData.episode.isMovie 
                      ? (nextEpisodeData.episode.year ? `${nextEpisodeData.episode.year} Film` : 'Movie')
                      : `S${nextEpisodeData.episode.seasonNumber} : E${nextEpisodeData.episode.episodeNumber}`
                    }
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className={`rounded-xl overflow-hidden shrink-0 border-2 border-black bg-slate-900 shadow-[2px_2px_0px_#000] relative ${
                    isMovie || nextEpisodeData.episode.isMovie ? 'w-14 aspect-[2/3]' : 'w-24 aspect-video'
                  }`}>
                    <img
                      src={getTmdbImageUrl(
                        isMovie || nextEpisodeData.episode.isMovie
                          ? (nextEpisodeData.episode.posterUrl || nextEpisodeData.episode.poster || franchise?.posterPath)
                          : (nextEpisodeData.episode.backdropUrl || franchise?.backdropPath || nextEpisodeData.episode.posterUrl || franchise?.posterPath),
                        'w300'
                      )}
                      alt={nextEpisodeData.episode.cleanTitle || nextEpisodeData.episode.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 flex items-center justify-center transition-colors">
                      <Play className="w-4 h-4 fill-white text-white drop-shadow" />
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-black text-white group-hover:text-[#CCFF00] font-display line-clamp-2 leading-snug transition-colors">
                      {nextEpisodeData.episode.cleanTitle || nextEpisodeData.episode.title}
                    </h4>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400 font-mono">
                      <span>Hindi Dub</span>
                      <span>•</span>
                      <span className="text-[#00F5A0] font-bold">HD</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNext();
                  }}
                  className="w-full py-3 px-4 rounded-2xl bg-[#CCFF00] hover:bg-[#d8ff26] active:bg-[#b8e600] text-black font-black text-sm border-2 border-black shadow-[3px_3px_0px_#000] hover:shadow-[4.5px_4.5px_0px_#000] hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0px_#000] transition-all flex items-center justify-center gap-2.5 cursor-pointer font-display"
                >
                  <div className="w-6 h-6 rounded-lg bg-black text-[#CCFF00] flex items-center justify-center shrink-0">
                    <Play className="w-3.5 h-3.5 fill-[#CCFF00] ml-0.5" />
                  </div>
                  <span>{isMovie || nextEpisodeData.episode.isMovie ? 'Play Next Movie' : 'Play Next Episode'}</span>
                  <SkipForward className="w-4 h-4 fill-black ml-auto" />
                </button>
              </div>
            )}

            {/* Episode List & Season Selector Container */}
            <div className="p-4 sm:p-5 rounded-3xl bg-[#0f131f] border-3 border-black shadow-[6px_6px_0px_#000] flex flex-col flex-1">
              
              {/* Season Selector Header */}
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b-2 border-black/40">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#CCFF00]" />
                  <h3 className="text-sm font-black text-white font-display uppercase tracking-wider">
                    {isMovie ? 'Theatrical Movies' : 'Episodes'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-black/60 text-[10px] font-mono font-bold text-[#CCFF00] border border-black">
                    {currentSeason?.episodes.length || 0} {isMovie ? 'Films' : 'Eps'}
                  </span>
                </div>

                {/* Season switcher dropdown */}
                {franchise && franchise.seasons.length > 1 && (
                  <select
                    value={selectedSeasonNumber}
                    onChange={(e) => setSelectedSeasonNumber(Number(e.target.value))}
                    className="px-2.5 py-1 rounded-xl bg-[#141824] text-white font-bold text-xs border-2 border-black shadow-[2px_2px_0px_#000] cursor-pointer outline-none focus:border-[#CCFF00]"
                  >
                    {franchise.seasons.map((s) => (
                      <option key={s.id} value={s.seasonNumber} className="bg-[#141824] text-white">
                        {s.name} ({s.episodes.length})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Scrollable Episode List */}
              <div className="flex-1 max-h-[520px] overflow-y-auto pr-1 flex flex-col gap-2 custom-scrollbar">
                {currentSeason && currentSeason.episodes.length > 0 ? (
                  currentSeason.episodes.map((ep) => {
                    const isCurrent = asset.id 
                      ? ep.id === asset.id 
                      : (asset.seasonNumber === ep.seasonNumber && asset.episodeNumber === ep.episodeNumber);

                    const itemTitle = ep.cleanTitle || ep.title;

                    return (
                      <button
                        key={ep.id}
                        onClick={() => franchise && onPlayEpisode(franchise, ep)}
                        onMouseEnter={() => {
                          if (ep.fileId) prewarmStreamByFileId(ep.fileId);
                          else if (ep.streamUrl) prewarmStreamUrl(ep.streamUrl);
                        }}
                        onTouchStart={() => {
                          if (ep.fileId) prewarmStreamByFileId(ep.fileId);
                          else if (ep.streamUrl) prewarmStreamUrl(ep.streamUrl);
                        }}
                        className={`w-full text-left p-2.5 sm:p-3 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 cursor-pointer ${
                          isCurrent
                            ? 'bg-[#182030] border-[#CCFF00] shadow-[3px_3px_0px_#CCFF00]'
                            : 'bg-[#141824] hover:bg-[#1a202e] border-black shadow-[2px_2px_0px_#000] hover:translate-x-0.5'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {/* Poster Thumbnail for Movies or Number Chip for Episodes */}
                          {isMovie ? (
                            <div className="w-11 sm:w-12 aspect-[2/3] rounded-xl overflow-hidden shrink-0 border-2 border-black bg-slate-900 shadow-[1.5px_1.5px_0px_#000] relative">
                              <img
                                src={getTmdbImageUrl(ep.posterUrl || ep.poster || franchise?.posterPath, 'w300')}
                                alt={itemTitle}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                              {isCurrent && (
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                  <Play className="w-3.5 h-3.5 fill-[#CCFF00] text-[#CCFF00]" />
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className={`w-8 h-8 rounded-xl border-2 border-black flex items-center justify-center shrink-0 font-mono text-xs font-black shadow-[1.5px_1.5px_0px_#000] ${
                              isCurrent
                                ? 'bg-[#CCFF00] text-black'
                                : 'bg-black/60 text-slate-300'
                            }`}>
                              {isCurrent ? (
                                <Play className="w-3.5 h-3.5 fill-black text-black" />
                              ) : (
                                `#${ep.episodeNumber}`
                              )}
                            </div>
                          )}

                          {/* Episode Title */}
                          <div className="min-w-0 flex-1">
                            <h5 className={`text-xs font-bold line-clamp-1 ${
                              isCurrent ? 'text-[#CCFF00]' : 'text-slate-200'
                            }`} title={itemTitle}>
                              {itemTitle}
                            </h5>
                            <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono text-slate-400">
                              <span>
                                {isMovie 
                                  ? (ep.year ? `${ep.year} Film` : 'Movie')
                                  : 'Hindi Dub • HD'
                                }
                              </span>
                              {isCurrent && (
                                <span className="font-bold text-[#CCFF00]">
                                  • NOW PLAYING
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Play Arrow Icon */}
                        <div className={`p-1.5 rounded-lg shrink-0 ${
                          isCurrent ? 'text-[#CCFF00]' : 'text-slate-500 hover:text-white'
                        }`}>
                          <Play className="w-3.5 h-3.5" />
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No episodes available for this season.
                  </div>
                )}
              </div>

            </div>
          </div>

        </div>

        {/* ─── 3. BOTTOM SECTION: "MORE LIKE THIS / SUGGESTIONS" ───────── */}
        <section className="mt-12 sm:mt-16 pt-8 border-t-3 border-black">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#CCFF00] border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center text-black">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-black text-white font-display uppercase tracking-wider">
                  More Like This
                </h2>
                <p className="text-xs text-slate-400">
                  Recommended animated series & movies you can stream right now
                </p>
              </div>
            </div>

            <Badge variant="yellow" size="sm">
              Instant Stream
            </Badge>
          </div>

          {/* Suggestions Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
            {suggestions.map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  const firstSeason = item.seasons[0];
                  if (firstSeason && firstSeason.episodes.length > 0) {
                    onPlayEpisode(item, firstSeason.episodes[0]);
                  } else {
                    onSelectFranchise(item);
                  }
                }}
                className="group relative rounded-3xl bg-[#141824] border-3 border-black shadow-[5px_5px_0px_#000] hover:shadow-[7px_7px_0px_#CCFF00] hover:-translate-y-1 transition-all duration-200 overflow-hidden cursor-pointer flex flex-col"
              >
                {/* Poster / Backdrop Image */}
                <div className="relative aspect-[3/4] w-full bg-[#1a202e] overflow-hidden">
                  <img
                    src={item.posterPath || item.backdropPath || '/placeholder.png'}
                    alt={item.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80" />

                  {/* Rating Tag */}
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/80 text-[#FFD600] text-[10px] font-mono font-black border border-black shadow-[1px_1px_0px_#000]">
                    <Star className="w-2.5 h-2.5 fill-[#FFD600]" />
                    <span>{item.rating}</span>
                  </div>

                  {/* Episode Count */}
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-lg bg-[#CCFF00] text-black font-black text-[10px] border border-black">
                      {item.totalEpisodes} Episodes
                    </span>
                    <span className="w-7 h-7 rounded-full bg-black/80 border-2 border-black flex items-center justify-center text-[#CCFF00] group-hover:bg-[#CCFF00] group-hover:text-black transition-colors">
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </span>
                  </div>
                </div>

                {/* Details Footer */}
                <div className="p-3.5 flex flex-col flex-1 justify-between bg-[#0f131f]">
                  <div>
                    <h4 className="text-xs sm:text-sm font-black text-white font-display line-clamp-1 group-hover:text-[#CCFF00] transition-colors">
                      {item.name}
                    </h4>
                    <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                      {item.tagline || `${item.year} • Animated Series`}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

      </main>
    </div>
  );
};
