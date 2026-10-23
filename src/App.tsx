import { useState, useEffect, useMemo } from 'react';
import { 
  Flame, Star, Tv, Sparkles, 
  Clapperboard, Rocket, BookmarkCheck, Film, Zap, Sword, Skull
} from 'lucide-react';
import { TmdbMediaItem } from './types/tmdb';
import { 
  PlayableAsset, 
  ContinueWatchingItem, 
  WatchlistItem, 
  CatalogFranchise, 
  CatalogEpisode 
} from './types/media';
import { TmdbService, getTmdbImageUrl } from './services/tmdb';
import { StorageService } from './services/storage';
import { CatalogService } from './services/catalogService';
import { useCatalog } from './hooks/useCatalog';
import { getPlayableAssetForTitle } from './data/mediaCatalog';

// UI & Layout Components
import { Navbar, NavRoute } from './components/layout/Navbar';
import { MobileNav } from './components/layout/MobileNav';
import { Footer } from './components/layout/Footer';
import { HeroSection } from './components/home/HeroSection';
import { ContinueWatchingRail } from './components/home/ContinueWatchingRail';
import { FranchiseGrid } from './components/home/FranchiseGrid';
import { EpisodeRail } from './components/home/EpisodeRail';
import { FranchiseModal } from './components/media/FranchiseModal';
import { TitleDetailsModal } from './components/media/TitleDetailsModal';
import { WatchPage } from './components/watch/WatchPage';
import { TrailerDialog } from './components/player/TrailerDialog';
import { SearchOverlay } from './components/search/SearchOverlay';
import { ToastContainer, ToastMessage } from './components/ui/Toast';
import { EmptyState } from './components/ui/EmptyState';

export default function App() {
  // Navigation Route
  const [currentRoute, setCurrentRoute] = useState<NavRoute>('home');

  // Auto-Updating Catalog Data (SWR with IndexedDB & AppSail Proxy)
  const { franchises, curatedRails, featuredHero, isSyncing, syncCatalog } = useCatalog();

  // Local Storage State (Watchlist & Continue Watching)
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() => StorageService.getWatchlist());
  const [continueWatching, setContinueWatching] = useState<ContinueWatchingItem[]>(() => StorageService.getContinueWatchingList());

  // Interactive Modals & Player State
  const [selectedFranchise, setSelectedFranchise] = useState<CatalogFranchise | null>(null);
  const [selectedTmdbTitle, setSelectedTmdbTitle] = useState<TmdbMediaItem | null>(null);
  const [activePlayerAsset, setActivePlayerAsset] = useState<PlayableAsset | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [trailerModal, setTrailerModal] = useState<{
    isOpen: boolean;
    key: string | null;
    item: TmdbMediaItem | null;
  }>({
    isOpen: false,
    key: null,
    item: null
  });

  // Toast Notification System
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = (type: 'success' | 'error' | 'info', title: string, description?: string) => {
    const id = `${Date.now()}_${Math.random()}`;
    setToasts(prev => [...prev, { id, type, title, description }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Watchlist quick lookup set
  const watchlistIds = useMemo(() => new Set(watchlist.map(i => i.tmdbId)), [watchlist]);

  // Resolve active franchise for watch page
  const currentWatchFranchise = useMemo(() => {
    if (!activePlayerAsset) return null;
    if (activePlayerAsset.franchiseId) {
      return CatalogService.getFranchiseById(activePlayerAsset.franchiseId) || null;
    }
    return CatalogService.getFranchiseByTmdbId(activePlayerAsset.tmdbId) || null;
  }, [activePlayerAsset]);

  // 1. Play Specific Catalog Episode
  const handlePlayEpisode = (franchise: CatalogFranchise, episode: CatalogEpisode) => {
    const asset = CatalogService.getPlayableAsset(franchise.id, episode.seasonNumber, episode.episodeNumber, episode.id);
    if (!asset) {
      showToast('error', 'Playback Error', 'Could not resolve playable stream for this title.');
      return;
    }

    setSelectedFranchise(null);
    setSelectedTmdbTitle(null);
    setActivePlayerAsset(asset);
  };

  // 1b. Support deep-linking via URL parameters (?franchise=...&s=...&e=... or ?ep=...)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const franchiseParam = params.get('franchise') || params.get('watch');
      const seasonParam = parseInt(params.get('season') || params.get('s') || '1', 10);
      const epParam = parseInt(params.get('episode') || params.get('ep') || params.get('e') || '1', 10);
      const epIdParam = params.get('id') || (params.get('ep')?.includes('_') ? params.get('ep') : null);

      if (franchiseParam) {
        const franchise = CatalogService.getFranchiseById(franchiseParam);
        if (franchise) {
          const asset = CatalogService.getPlayableAsset(franchise.id, seasonParam, epParam, epIdParam || undefined);
          if (asset) {
            setActivePlayerAsset(asset);
          }
        }
      } else if (epIdParam) {
        for (const franchise of franchises) {
          for (const season of franchise.seasons) {
            const found = season.episodes.find(e => e.id === epIdParam);
            if (found) {
              const asset = CatalogService.getPlayableAsset(franchise.id, found.seasonNumber, found.episodeNumber, found.id);
              if (asset) {
                setActivePlayerAsset(asset);
              }
              return;
            }
          }
        }
      }
    } catch (err) {
      console.warn('URL deep-linking parameter parse error:', err);
    }
  }, [franchises]);

  // 1b-2. Realtime listener for SWR auto-updating catalog notifications
  useEffect(() => {
    const handleCatalogUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{ version: string; totalEpisodes: number; showsCount: number }>;
      showToast(
        'success',
        'Catalog Auto-Updated',
        `Catalog synced to v${customEvent.detail?.version || 'latest'} with ${customEvent.detail?.totalEpisodes || '3,600+'} episodes!`
      );
    };

    window.addEventListener('catalog-updated', handleCatalogUpdated);
    return () => {
      window.removeEventListener('catalog-updated', handleCatalogUpdated);
    };
  }, []);

  // 1c. Synchronize active player asset with browser URL parameters (supports refresh, deep-linking, and sharing)
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (activePlayerAsset) {
        const franchiseId = activePlayerAsset.franchiseId;
        if (franchiseId) {
          url.searchParams.set('franchise', franchiseId);
          url.searchParams.set('s', String(activePlayerAsset.seasonNumber || 1));
          url.searchParams.set('e', String(activePlayerAsset.episodeNumber || 1));
          url.searchParams.set('id', activePlayerAsset.id);
          window.history.replaceState({}, '', url.toString());
        }
      } else {
        if (url.searchParams.has('franchise') || url.searchParams.has('id') || url.searchParams.has('watch')) {
          url.searchParams.delete('franchise');
          url.searchParams.delete('watch');
          url.searchParams.delete('s');
          url.searchParams.delete('season');
          url.searchParams.delete('e');
          url.searchParams.delete('episode');
          url.searchParams.delete('ep');
          url.searchParams.delete('id');
          const cleanUrl = url.pathname + (url.search ? url.search : '');
          window.history.replaceState({}, '', cleanUrl);
        }
      }
    } catch (err) {
      console.warn('URL sync error:', err);
    }
  }, [activePlayerAsset]);

  // 2. Play Franchise from Start
  const handlePlayFranchiseStart = (franchise: CatalogFranchise) => {
    const firstSeason = franchise.seasons[0];
    if (firstSeason && firstSeason.episodes.length > 0) {
      handlePlayEpisode(franchise, firstSeason.episodes[0]);
    } else {
      showToast('info', 'No Episodes', 'No playable episodes found in this franchise.');
    }
  };

  // 3. Watchlist Toggle Handler
  const handleToggleWatchlistFranchise = (franchise: CatalogFranchise) => {
    const watchlistItem: WatchlistItem = {
      tmdbId: franchise.tmdbId,
      mediaType: franchise.mediaType,
      title: franchise.name,
      posterPath: franchise.posterPath,
      backdropPath: franchise.backdropPath,
      voteAverage: franchise.rating,
      releaseDate: `${franchise.year}-01-01`,
      overview: franchise.overview,
      addedAt: Date.now(),
      franchiseId: franchise.id
    };

    const added = StorageService.toggleWatchlist(watchlistItem);
    setWatchlist(StorageService.getWatchlist());

    if (added) {
      showToast('success', 'Added to Watchlist', `${franchise.name} added to your library.`);
    } else {
      showToast('info', 'Removed from Watchlist', `${franchise.name} removed.`);
    }
  };

  // 5. Continue Watching Resume & Removal
  const handleResumeContinueWatching = (cwItem: ContinueWatchingItem) => {
    const asset = getPlayableAssetForTitle(
      cwItem.tmdbId,
      cwItem.mediaType,
      cwItem.title,
      null,
      cwItem.seasonNumber || 1,
      cwItem.episodeNumber || 1
    );

    if (!asset || !asset.hasFullStream || asset.sources.length === 0) {
      showToast('error', 'Title Unavailable', 'This title is not playable and has been removed from your list.');
      StorageService.removeProgress(cwItem.id);
      setContinueWatching(StorageService.getContinueWatchingList());
      return;
    }

    asset.posterPath = cwItem.posterPath || asset.posterPath;
    asset.backdropPath = cwItem.backdropPath || asset.backdropPath;

    setActivePlayerAsset(asset);
  };

  const handleRemoveContinueWatching = (id: string) => {
    StorageService.removeProgress(id);
    setContinueWatching(StorageService.getContinueWatchingList());
    showToast('info', 'Removed from History');
  };

  // 6. Watch Trailer Handler
  const handleWatchTrailer = (franchise: CatalogFranchise) => {
    TmdbService.getTitleDetails(franchise.tmdbId, franchise.mediaType).then((details) => {
      const trailer = details?.videos?.results?.find(
        v => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser')
      );
      if (trailer) {
        setTrailerModal({
          isOpen: true,
          key: trailer.key,
          item: CatalogService.franchiseToTmdbItem(franchise)
        });
      } else {
        showToast('error', 'Trailer Unavailable', 'No official trailer found for this title on TMDB.');
      }
    });
  };

  // Keyboard shortcut Ctrl + K for search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Franchise reference shortcuts for Rails
  const pokemonFranchise = franchises.find(f => f.id === 'pokemon') || franchises[0];
  const doraemonMoviesFranchise = franchises.find(f => f.id === 'doraemon_movies') || franchises[0];
  const shinchanMoviesFranchise = franchises.find(f => f.id === 'shinchan_movies') || franchises[0];
  const doraemonTvFranchise = franchises.find(f => f.id === 'doraemon') || franchises[0];
  const shinchanFranchise = franchises.find(f => f.id === 'shinchan') || franchises[0];
  const oggyFranchise = franchises.find(f => f.id === 'oggy') || franchises[0];
  const bheemFranchise = franchises.find(f => f.id === 'chhotabheem') || franchises[0];
  const ben10Franchise = franchises.find(f => f.id === 'ben10') || franchises[0];
  const luckymanFranchise = franchises.find(f => f.id === 'luckyman');
  const adventureTimeFranchise = franchises.find(f => f.id === 'adventure_time');
  const haddiMeraBuddyFranchise = franchises.find(f => f.id === 'haddi_mera_buddy');

  return (
    <div className="min-h-screen bg-[#0a0b0f] text-slate-100 flex flex-col font-sans selection:bg-[#CCFF00] selection:text-black">
      {activePlayerAsset ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#07090e] flex flex-col">
          <div className="flex-1">
            <WatchPage
              asset={activePlayerAsset}
              franchise={currentWatchFranchise}
              allFranchises={franchises}
              onBack={() => {
                setActivePlayerAsset(null);
                setContinueWatching(StorageService.getContinueWatchingList());
              }}
              onPlayEpisode={handlePlayEpisode}
              onSelectFranchise={(f) => {
                const firstSeason = f.seasons[0];
                if (firstSeason && firstSeason.episodes.length > 0) {
                  handlePlayEpisode(f, firstSeason.episodes[0]);
                } else {
                  setSelectedFranchise(f);
                  setActivePlayerAsset(null);
                }
              }}
              isInWatchlist={watchlistIds.has(activePlayerAsset.tmdbId)}
              onToggleWatchlist={() => {
                if (currentWatchFranchise) {
                  handleToggleWatchlistFranchise(currentWatchFranchise);
                }
              }}
              onShowToast={showToast}
            />
          </div>
        </div>
      ) : (
        <>
          {/* Primary Top Navigation Bar */}
          <Navbar
            currentRoute={currentRoute}
            onRouteChange={(route) => {
              setCurrentRoute(route);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            watchlistCount={watchlist.length}
            onOpenSearch={() => setIsSearchOpen(true)}
            isSyncing={isSyncing}
            onSyncCatalog={() => {
              showToast('info', 'Checking Catalog Updates', 'Connecting to Stratus Cloud server...');
              syncCatalog(true).then((hasUpdates) => {
                if (!hasUpdates) {
                  showToast('info', 'Catalog Up to Date', 'You have the latest episodes and movies.');
                }
              });
            }}
          />

          {/* Main Content Router */}
          <main className="flex-1 w-full pb-16">
        
        {/* ─── ROUTE 1: HOME PAGE (JSON CATALOG EXCLUSIVE) ───────────────────────── */}
        {currentRoute === 'home' && (
          <>
            {/* Cinematic Featured Nostalgia Hero */}
            <div className="w-full max-w-7xl mx-auto px-4 lg:px-8">
              <HeroSection
                item={CatalogService.franchiseToTmdbItem(featuredHero.franchise)}
                onPlay={() => handlePlayEpisode(featuredHero.franchise, featuredHero.episode)}
                onWatchTrailer={() => handleWatchTrailer(featuredHero.franchise)}
                isInWatchlist={watchlistIds.has(featuredHero.franchise.tmdbId)}
                onToggleWatchlist={() => handleToggleWatchlistFranchise(featuredHero.franchise)}
              />
            </div>

            {/* Continue Watching Rail (Local Progress) */}
            <ContinueWatchingRail
              items={continueWatching}
              onResume={handleResumeContinueWatching}
              onRemove={handleRemoveContinueWatching}
            />

            {/* Verified Franchises Bento Hub */}
            <FranchiseGrid
              franchises={franchises}
              onSelectFranchise={(f) => setSelectedFranchise(f)}
              onPlayFranchiseStart={handlePlayFranchiseStart}
            />

            {/* Rail 1: Doraemon Theatrical Feature Films (40 Movies in 1080p) */}
            <EpisodeRail
              title="Doraemon: Theatrical Movies Collection"
              badgeText={`${curatedRails.doraemonMovies.length} MOVIES • 1080P`}
              badgeColor="#FF5353"
              icon={<Film className="w-4 h-4" />}
              episodes={curatedRails.doraemonMovies}
              franchise={doraemonMoviesFranchise}
              onPlayEpisode={handlePlayEpisode}
              onViewAll={() => setSelectedFranchise(doraemonMoviesFranchise)}
            />

            {/* Rail 2: Shin-chan Theatrical Blockbusters & Specials */}
            <EpisodeRail
              title="Shin-chan: Theatrical Blockbusters & Specials"
              badgeText={`${curatedRails.shinchanMovies.length} MOVIES • HINDI DUB`}
              badgeColor="#FFD700"
              icon={<Film className="w-4 h-4 text-[#FFD700]" />}
              episodes={curatedRails.shinchanMovies}
              franchise={shinchanMoviesFranchise}
              onPlayEpisode={handlePlayEpisode}
              onViewAll={() => setSelectedFranchise(shinchanMoviesFranchise)}
            />

            {/* Rail 2: Pokémon Indigo League (Season 1 Kanto Arc) */}
            <EpisodeRail
              title="Pokémon: Indigo League Classics"
              badgeText="KANTO ARC • S01"
              badgeColor="#CCFF00"
              icon={<Flame className="w-4 h-4 fill-black" />}
              episodes={curatedRails.pokemonSeason1}
              franchise={pokemonFranchise}
              onPlayEpisode={handlePlayEpisode}
              onViewAll={() => setSelectedFranchise(pokemonFranchise)}
            />

            {/* Rail 3: Crayon Shin-chan Funniest Adventures */}
            <EpisodeRail
              title="Crayon Shin-chan: Mischief & Laughs"
              badgeText="SEASON 01 • CLASSIC"
              badgeColor="#FFD600"
              icon={<Sparkles className="w-4 h-4" />}
              episodes={curatedRails.shinchanSeason1}
              franchise={shinchanFranchise}
              onPlayEpisode={handlePlayEpisode}
              onViewAll={() => setSelectedFranchise(shinchanFranchise)}
            />

            {/* Rail 4: Oggy and the Cockroaches Slapstick Mayhem */}
            <EpisodeRail
              title="Oggy and the Cockroaches: Slapstick Mayhem"
              badgeText="HD NICK DUB"
              badgeColor="#00F5A0"
              icon={<Rocket className="w-4 h-4" />}
              episodes={curatedRails.oggySeason1}
              franchise={oggyFranchise}
              onPlayEpisode={handlePlayEpisode}
              onViewAll={() => setSelectedFranchise(oggyFranchise)}
            />

            {/* Rail 5: Chhota Bheem Blockbusters & Movies */}
            <EpisodeRail
              title="Chhota Bheem: Feature-Length Blockbusters"
              badgeText="DHOLAKPUR SAGAS"
              badgeColor="#FF9F1C"
              icon={<Clapperboard className="w-4 h-4" />}
              episodes={curatedRails.bheemMovies}
              franchise={bheemFranchise}
              onPlayEpisode={handlePlayEpisode}
              onViewAll={() => setSelectedFranchise(bheemFranchise)}
            />

            {/* Rail 6: Pokémon The Johto Journeys */}
            <EpisodeRail
              title="Pokémon: The Johto Journeys"
              badgeText="SEASON 03 • JOHTO"
              badgeColor="#CCFF00"
              icon={<Star className="w-4 h-4 fill-black" />}
              episodes={curatedRails.pokemonSeason3}
              franchise={pokemonFranchise}
              onPlayEpisode={handlePlayEpisode}
              onViewAll={() => setSelectedFranchise(pokemonFranchise)}
            />

            {/* Rail 7: Doraemon 22nd Century Magical Gadgets */}
            <EpisodeRail
              title="Doraemon: Magical 22nd Century Inventions"
              badgeText="SEASON 01"
              badgeColor="#C4B5FD"
              icon={<Tv className="w-4 h-4" />}
              episodes={curatedRails.doraemonSeason1}
              franchise={doraemonTvFranchise}
              onPlayEpisode={handlePlayEpisode}
              onViewAll={() => setSelectedFranchise(doraemonTvFranchise)}
            />

            {/* Rail 8: Ben 10 Omnitrix Alien Saga */}
            {curatedRails.ben10Season1 && curatedRails.ben10Season1.length > 0 && (
              <EpisodeRail
                title="Ben 10: Omnitrix Origins"
                badgeText="CLASSIC • SEASON 01"
                badgeColor="#00FF66"
                icon={<Zap className="w-4 h-4 text-[#00FF66]" />}
                episodes={curatedRails.ben10Season1}
                franchise={ben10Franchise}
                onPlayEpisode={handlePlayEpisode}
                onViewAll={() => setSelectedFranchise(ben10Franchise)}
              />
            )}

            {/* Rail 9: Lucky Man Official Hindi Dub */}
            {curatedRails.luckymanSeason1 && curatedRails.luckymanSeason1.length > 0 && luckymanFranchise && (
              <EpisodeRail
                title="Lucky Man: Super Luck Hero"
                badgeText="SEASON 01 • 50 EPISODES"
                badgeColor="#FFE600"
                icon={<Sparkles className="w-4 h-4 text-black" />}
                episodes={curatedRails.luckymanSeason1}
                franchise={luckymanFranchise}
                onPlayEpisode={handlePlayEpisode}
                onViewAll={() => setSelectedFranchise(luckymanFranchise)}
              />
            )}

            {/* Rail 10: Adventure Time */}
            {curatedRails.adventureTimeSeason1 && curatedRails.adventureTimeSeason1.length > 0 && adventureTimeFranchise && (
              <EpisodeRail
                title="Adventure Time with Finn & Jake"
                badgeText="SEASON 01 • 28 EPISODES"
                badgeColor="#F59E0B"
                icon={<Sword className="w-4 h-4 text-black" />}
                episodes={curatedRails.adventureTimeSeason1}
                franchise={adventureTimeFranchise}
                onPlayEpisode={handlePlayEpisode}
                onViewAll={() => setSelectedFranchise(adventureTimeFranchise)}
              />
            )}

            {/* Rail 11: Haddi Mera Buddy (Grim Adventures) */}
            {curatedRails.haddiMeraBuddySeason1 && curatedRails.haddiMeraBuddySeason1.length > 0 && haddiMeraBuddyFranchise && (
              <EpisodeRail
                title="Haddi Mera Buddy"
                badgeText="SEASON 01 • 36 EPISODES"
                badgeColor="#10B981"
                icon={<Skull className="w-4 h-4 text-black" />}
                episodes={curatedRails.haddiMeraBuddySeason1}
                franchise={haddiMeraBuddyFranchise}
                onPlayEpisode={handlePlayEpisode}
                onViewAll={() => setSelectedFranchise(haddiMeraBuddyFranchise)}
              />
            )}
          </>
        )}

        {/* ─── ROUTE 2: MOVIES BROWSE (Doraemon Movies + Chhota Bheem Movies) ── */}
        {currentRoute === 'movies' && (
          <div className="w-full max-w-7xl mx-auto px-4 lg:px-8 py-8">
            <div className="mb-6">
              <span className="text-xs font-mono font-bold text-[#FF5353] uppercase tracking-wider block mb-1">
                Theatrical & Feature-Length
              </span>
              <h1 className="text-3xl sm:text-4xl font-black text-white font-display uppercase tracking-tight">
                All Theatrical Movies
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Complete collection of Doraemon 1080p theatrical films, Shin-chan blockbuster movies, and Chhota Bheem sagas.
              </p>
            </div>

            {/* Doraemon Movies Rail */}
            <EpisodeRail
              title="Doraemon: Complete Theatrical Films (1980–2024)"
              badgeText={`${curatedRails.doraemonMovies.length} FILMS • 1080P`}
              badgeColor="#FF5353"
              icon={<Film className="w-4 h-4" />}
              episodes={curatedRails.doraemonMovies}
              franchise={doraemonMoviesFranchise}
              onPlayEpisode={handlePlayEpisode}
            />

            {/* Shin-chan Movies Rail */}
            <EpisodeRail
              title="Shin-chan: Theatrical Blockbusters & Specials"
              badgeText={`${curatedRails.shinchanMovies.length} FILMS • HINDI DUB`}
              badgeColor="#FFD700"
              icon={<Film className="w-4 h-4 text-[#FFD700]" />}
              episodes={curatedRails.shinchanMovies}
              franchise={shinchanMoviesFranchise}
              onPlayEpisode={handlePlayEpisode}
            />

            {/* Chhota Bheem Movies Rail */}
            <EpisodeRail
              title="Chhota Bheem: Epic Blockbuster Films"
              badgeText="FEATURE FILMS"
              badgeColor="#FF9F1C"
              icon={<Clapperboard className="w-4 h-4" />}
              episodes={curatedRails.bheemMovies}
              franchise={bheemFranchise}
              onPlayEpisode={handlePlayEpisode}
            />
          </div>
        )}

        {/* ─── ROUTE 3: TV SHOWS BROWSE (All Complete Anime & Cartoons) ────────── */}
        {currentRoute === 'tv' && (
          <div className="w-full max-w-7xl mx-auto px-4 lg:px-8 py-8">
            <div className="mb-6">
              <span className="text-xs font-mono font-bold text-[#CCFF00] uppercase tracking-wider block mb-1">
                All Series & Seasons
              </span>
              <h1 className="text-3xl sm:text-4xl font-black text-white font-display uppercase tracking-tight">
                Complete TV Series Catalog
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Over 3,800 episodes across Pokémon, Doraemon, Shin-chan, Ben 10, Oggy, and Chhota Bheem.
              </p>
            </div>

            {/* Franchises Bento Hub */}
            <FranchiseGrid
              franchises={franchises.filter(f => f.mediaType === 'tv')}
              onSelectFranchise={(f) => setSelectedFranchise(f)}
              onPlayFranchiseStart={handlePlayFranchiseStart}
            />
          </div>
        )}

        {/* ─── ROUTE 4: MY WATCHLIST (MY LIST) ─────────────────────────────────── */}
        {currentRoute === 'watchlist' && (
          <div className="w-full max-w-7xl mx-auto px-4 lg:px-8 py-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-[#FF5353] border-2 border-black shadow-[3px_3px_0px_#000] flex items-center justify-center text-black">
                <BookmarkCheck className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-black text-white font-display">
                  My Watchlist
                </h1>
                <p className="text-xs text-slate-400">
                  {watchlist.length} saved {watchlist.length === 1 ? 'title' : 'titles'} in your local library
                </p>
              </div>
            </div>

            {watchlist.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {watchlist.map((item) => {
                  const franchise = franchises.find(f => f.tmdbId === item.tmdbId || f.id === item.franchiseId);
                  return (
                    <div
                      key={item.tmdbId}
                      className="p-4 rounded-2xl bg-[#141824] border-2 border-black shadow-[4px_4px_0px_#000] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 truncate">
                        <div className="w-16 aspect-[2/3] rounded-lg overflow-hidden bg-slate-800 border border-black shrink-0">
                          <img
                            src={getTmdbImageUrl(item.posterPath, 'w300')}
                            alt={item.title}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = getTmdbImageUrl(null, 'w300');
                            }}
                          />
                        </div>
                        <div className="truncate">
                          <h4 className="text-sm font-black text-white truncate font-display">
                            {item.title}
                          </h4>
                          <p className="text-xs font-mono text-slate-400">
                            ★ {item.voteAverage} • {item.mediaType.toUpperCase()}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {franchise && (
                          <button
                            onClick={() => setSelectedFranchise(franchise)}
                            className="px-3 py-1.5 rounded-xl bg-[#CCFF00] text-black font-extrabold text-xs border-2 border-black shadow-[1.5px_1.5px_0px_#000] hover:bg-[#d8ff26] cursor-pointer"
                          >
                            Browse
                          </button>
                        )}
                        <button
                          onClick={() => {
                            if (franchise) {
                              handleToggleWatchlistFranchise(franchise);
                            } else {
                              StorageService.toggleWatchlist(item);
                              setWatchlist(StorageService.getWatchlist());
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-[#FF5353] hover:text-black text-slate-300 font-bold text-xs border-2 border-black cursor-pointer transition-colors"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                type="watchlist"
                actionText="Explore Verified Franchises"
                onAction={() => setCurrentRoute('home')}
              />
            )}
          </div>
        )}

        {/* ─── ROUTE 5: SEARCH OVERLAY TRIGGERED BY ROUTE ────────────────────── */}
        {currentRoute === 'search' && (
          <div className="w-full max-w-7xl mx-auto px-4 lg:px-8 py-8">
            <h1 className="text-2xl sm:text-3xl font-black text-white font-display mb-4">
              Search Titles & Episodes
            </h1>
            <p className="text-xs text-slate-400 mb-6">
              Press the button below or hit <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200">Ctrl + K</kbd> anytime.
            </p>
            <button
              onClick={() => setIsSearchOpen(true)}
              className="neo-btn-lime px-6 py-3 rounded-2xl text-sm font-extrabold cursor-pointer"
            >
              Open Instant Search (3,557 Titles)
            </button>
          </div>
        )}

      </main>

      {/* Android-First Bottom Navigation Bar */}
      <MobileNav
        currentRoute={currentRoute}
        onRouteChange={(route) => {
          setCurrentRoute(route);
          if (route === 'search') {
            setIsSearchOpen(true);
          }
        }}
        watchlistCount={watchlist.length}
      />

      {/* Global Cinematic Footer */}
      <Footer />

      {/* Instant Search Overlay (Ctrl + K) across 3,557 JSON assets */}
      <SearchOverlay
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onPlayEpisode={handlePlayEpisode}
        onSelectFranchise={(f) => setSelectedFranchise(f)}
      />

      {/* Complete Franchise & Episode Selector Modal */}
      {selectedFranchise && (
        <FranchiseModal
          franchise={selectedFranchise}
          onClose={() => setSelectedFranchise(null)}
          onPlayEpisode={handlePlayEpisode}
          isInWatchlist={watchlistIds.has(selectedFranchise.tmdbId)}
          onToggleWatchlist={handleToggleWatchlistFranchise}
        />
      )}

      {/* TMDB Title Details Modal (Fallback / Direct) */}
      {selectedTmdbTitle && (
        <TitleDetailsModal
          item={selectedTmdbTitle}
          onClose={() => setSelectedTmdbTitle(null)}
          onPlay={(item, seasonNum, epNum) => {
            const franchise = franchises.find(f => f.tmdbId === item.id);
            if (franchise) {
              const ep = CatalogService.getEpisode(franchise.id, seasonNum || 1, epNum || 1);
              if (ep) {
                handlePlayEpisode(franchise, ep);
                return;
              }
            }
            // Fallback play
            const asset = getPlayableAssetForTitle(item.id, item.media_type || 'tv', item.title || item.name || '', null, seasonNum, epNum);
            if (asset && asset.hasFullStream && asset.sources.length > 0) {
              setActivePlayerAsset(asset);
            } else {
              showToast('error', 'Title Unavailable', 'This title is not currently playable in our catalog.');
            }
          }}
          onWatchTrailer={(_, key) => {
            if (key) {
              setTrailerModal({ isOpen: true, key, item: selectedTmdbTitle });
            }
          }}
          isInWatchlist={watchlistIds.has(selectedTmdbTitle.id)}
          onToggleWatchlist={() => {
            const franchise = franchises.find(f => f.tmdbId === selectedTmdbTitle.id);
            if (franchise) {
              handleToggleWatchlistFranchise(franchise);
            }
          }}
        />
      )}

      {/* Official HD Trailer Dialog */}
      <TrailerDialog
        isOpen={trailerModal.isOpen}
        onClose={() => setTrailerModal({ isOpen: false, key: null, item: null })}
        trailerKey={trailerModal.key}
        item={trailerModal.item}
      />
        </>
      )}

      {/* Global Notification Toasts */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

    </div>
  );
}
