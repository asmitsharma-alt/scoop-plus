import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Hls from 'hls.js';
import mpegts from 'mpegts.js';
import { 
  ArrowLeft, RotateCcw, 
  RotateCw, Loader2, ShieldAlert, ExternalLink, Play, Pause,
  Maximize, Minimize, Lock, Unlock
} from 'lucide-react';
import { PlayableAsset, CatalogEpisode } from '../../types/media';
import { warmNextEpisode } from '../../services/edgeWarmingService';
import { getCachedCodecInfo } from '../../services/codecCacheService';
import { recordTelemetrySession } from '../../services/telemetryService';
import { PlaybackControls } from './PlaybackControls';
import { openInExternalPlayer } from '../../services/externalPlayerService';
import { StorageService } from '../../services/storage';
import { getTitleLogo, getTmdbImageUrl } from '../../services/tmdb';
import { isDesktopApp, desktopPlayer, subscribeToDesktopEvents } from '../../services/desktopBridge';
import type { WasmAudioBridge, WasmAudioTrack } from '../../services/wasmAudioBridge';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

// Known titles with MPEG-TS transport stream containers (start with 0x47 sync byte)
const KNOWN_MPEGTS_IDS = new Set([
  '170jrAqKBcixgiRfuNbqGnBcMo4BsEAfZ', // Shinchan Movie 08 (Villain Aur Dulhan)
  '1voc0l-aXMat7F7lF1FakeTRfR0MZth8p', // Shinchan Movie 12 (Kasukabe Boys)
  '1qF43-HlD93G_s2cM8J6cZ45X4C6a7rQ1', // Shinchan Movie 13 (Cactus Attack)
]);

export interface CustomVideoPlayerProps {
  asset: PlayableAsset;
  onBack: () => void;
  nextEpisode?: CatalogEpisode;
  onNextEpisode?: () => void;
  hasNextEpisode?: boolean;
  onPreviousEpisode?: () => void;
  hasPreviousEpisode?: boolean;
  embedded?: boolean;
  autoPlayNext?: boolean;
}

export const CustomVideoPlayer: React.FC<CustomVideoPlayerProps> = ({
  asset,
  onBack,
  nextEpisode,
  onNextEpisode,
  hasNextEpisode = false,
  onPreviousEpisode,
  hasPreviousEpisode = false,
  embedded = false,
  autoPlayNext = true
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasWarmedNextEpisodeRef = useRef<boolean>(false);
  const savedTimeRef = useRef<number>(0);
  const savedPlayStateRef = useRef<boolean>(true);
  const tierPassesRef = useRef<number>(0);
  const hlsRef = useRef<Hls | null>(null);
  const mpegtsRef = useRef<mpegts.Player | null>(null);
  const controlsTimerRef = useRef<number | null>(null);
  const progressSaveTimerRef = useRef<number | null>(null);
  const clickTimeoutRef = useRef<number | null>(null);
  const tapTimeoutRef = useRef<number | null>(null);
  const seekFeedbackTimerRef = useRef<number | null>(null);
  const lastTouchTimeRef = useRef<number>(0);
  const lastTogglePlayTimeRef = useRef<number>(0);
  const unlockTimerRef = useRef<number | null>(null);
  // Hidden audio element for Hindi audio track (used when video has eac3/unsupported Track 0)
  const audioRef = useRef<HTMLAudioElement>(null);
  const wasmBridgeRef = useRef<WasmAudioBridge | null>(null);
  const [wasmTracks, setWasmTracks] = useState<WasmAudioTrack[]>([]);
  const [isWasmAudioActive, setIsWasmAudioActive] = useState<boolean>(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isBuffering, setIsBuffering] = useState(true);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [showUnlockButton, setShowUnlockButton] = useState(false);
  const [scaleType, setScaleType] = useState<string>('FIT');
  const [hasFirstFrame, setHasFirstFrame] = useState<boolean>(false);
  const [showDebugOverlay, setShowDebugOverlay] = useState<boolean>(false);
  const [currentCacheStatus, setCurrentCacheStatus] = useState<'HIT' | 'PREFETCH' | 'MISS' | 'UNKNOWN'>('UNKNOWN');
  const [liveTtff, setLiveTtff] = useState<number | null>(null);
  const [liveStallCount, setLiveStallCount] = useState<number>(0);
  const [liveStallDuration, setLiveStallDuration] = useState<number>(0);

  const playStartTimeRef = useRef<number>(performance.now());
  const stallStartTimeRef = useRef<number>(0);
  const hasRecordedSessionTelemetryRef = useRef<boolean>(false);

  // Subtitles
  const [currentSubtitle, setCurrentSubtitle] = useState<string | null>(null);

  // Animated seek feedback for arrow keys and double-tap (Â±10s)
  const [seekFeedback, setSeekFeedback] = useState<{
    direction: 'rewind' | 'forward';
    seconds: number;
    key: number;
  } | null>(null);

  // Dynamic native video aspect ratio (adapts between 4:3, 16:9, and cinematic 21:9)
  const [aspectRatio, setAspectRatio] = useState<number | null>(null);

  // Fallback to Google Drive embedded stream when direct raw download hits quota
  const [useDrivePreview, setUseDrivePreview] = useState<boolean>(false);
  const [sourceIndex, setSourceIndex] = useState<number>(0);

  // Reset drive preview on asset change
  useEffect(() => {
    setUseDrivePreview(false);
    setSourceIndex(0);
    setPlaybackError(null);
    hasWarmedNextEpisodeRef.current = false;
    savedTimeRef.current = 0;
    savedPlayStateRef.current = true;
    tierPassesRef.current = 0;
    setHasFirstFrame(false);
  }, [asset.id]);

  // Transparent Movie Title Logo treatment
  const [logoUrl, setLogoUrl] = useState<string | null>(asset.logoUrl || null);

  useEffect(() => {
    let isMounted = true;
    if (asset.logoUrl) {
      setLogoUrl(
        asset.logoUrl.startsWith('http') || asset.logoUrl.startsWith('/')
          ? asset.logoUrl
          : getTmdbImageUrl(asset.logoUrl, 'original')
      );
      return;
    }
    if (asset.logoPath) {
      setLogoUrl(getTmdbImageUrl(asset.logoPath, 'original'));
      return;
    }
    if (asset.tmdbId) {
      getTitleLogo(asset.tmdbId, asset.mediaType).then((path) => {
        if (isMounted && path) {
          setLogoUrl(getTmdbImageUrl(path, 'original'));
        } else if (isMounted) {
          setLogoUrl(null);
        }
      }).catch(() => {
        if (isMounted) setLogoUrl(null);
      });
    } else {
      setLogoUrl(null);
    }
    return () => {
      isMounted = false;
    };
  }, [asset.id, asset.tmdbId, asset.mediaType, asset.logoUrl, asset.logoPath]);

  // Desktop Mode Detection (Windows .NET 8 / LibVLC Engine)
  const isDesktop = useMemo(() => isDesktopApp(), []);
  const [desktopTracks, setDesktopTracks] = useState<{ index: number; label: string; language: string }[]>([]);

  // Multiple Audio Tracks (Direct Edge CDN Hindi Audio Track, Native LibVLC Multi-Audio, or Browser WASM Dolby Engine)
  const [selectedAudioTrack, setSelectedAudioTrack] = useState<number>(asset.hindiAudioUrl ? 1 : 0);
  const availableAudioTracks = useMemo(() => {
    if (isDesktop && desktopTracks.length > 0) {
      return desktopTracks;
    }
    if (wasmTracks.length > 0) {
      return wasmTracks.map(t => ({
        index: t.index,
        label: t.label,
        language: t.language
      }));
    }
    if (asset.hindiAudioUrl) {
      return [
        { index: 1, label: 'Hindi (Dub)', language: 'hin' },
        { index: 0, label: 'Japanese (Original)', language: 'jpn' }
      ];
    }
    return [];
  }, [isDesktop, desktopTracks, wasmTracks, asset.hindiAudioUrl]);

  // Synchronize audio track selection when asset or wasm tracks change
  useEffect(() => {
    if (wasmTracks.length > 0) {
      setSelectedAudioTrack(0);
    } else {
      setSelectedAudioTrack(asset.hindiAudioUrl ? 1 : 0);
    }
  }, [asset.id, asset.hindiAudioUrl, wasmTracks]);

  // Current active audio stream URL (Hindi external track or null)
  const activeAudioUrl = asset.hindiAudioUrl || null;

  // External audio is active when Hindi audio is present and user selected track 1 (web mode only)
  const isExternalAudioActive = Boolean(!isDesktop && activeAudioUrl && selectedAudioTrack === 1);

  const handleAudioTrackChange = (newTrackIndex: number) => {
    if (newTrackIndex === selectedAudioTrack) return;
    setSelectedAudioTrack(newTrackIndex);

    if (isDesktop) {
      desktopPlayer.setAudioTrack(newTrackIndex);
      return;
    }

    if (wasmBridgeRef.current && isWasmAudioActive) {
      wasmBridgeRef.current.setTrack(newTrackIndex);
      return;
    }

    const audio = audioRef.current;
    const video = videoRef.current;
    if (!video) return;

    // Case 1: Switching to Track 0 (Original embedded audio in video) -> Instant 0ms switch!
    if (newTrackIndex === 0) {
      if (audio) {
        audio.pause();
        audio.muted = true;
      }
      video.muted = isMuted;
      video.volume = volume;
      return;
    }

    // Case 2: Switching to external Hindi audio track (Track 1)
    const targetUrl = asset.hindiAudioUrl;
    if (!audio || !targetUrl) return;

    // Mute video so embedded audio does not overlap
    video.muted = true;

    // If audio element is already configured with this target URL:
    if (audio.src === targetUrl || audio.currentSrc === targetUrl) {
      audio.muted = isMuted;
      audio.volume = volume;
      audio.playbackRate = playbackSpeed;
      if (Math.abs(audio.currentTime - video.currentTime) > 0.1) {
        audio.currentTime = video.currentTime;
      }
      if (!video.paused && audio.paused) {
        audio.play().catch(() => {});
      }
      return;
    }

    // Otherwise load new audio source with soft micro-ramp
    const prevVol = isMuted ? 0 : volume;
    audio.volume = 0;
    audio.src = targetUrl;
    audio.muted = isMuted;
    audio.playbackRate = playbackSpeed;

    const onCanPlay = () => {
      audio.removeEventListener('canplay', onCanPlay);
      if (videoRef.current) {
        audio.currentTime = videoRef.current.currentTime;
      }
      if (videoRef.current && !videoRef.current.paused) {
        audio.play().then(() => {
          let rampStep = 0;
          const rampTimer = setInterval(() => {
            rampStep++;
            if (audio) {
              audio.volume = Math.min(prevVol, (rampStep / 6) * prevVol);
            }
            if (rampStep >= 6) {
              clearInterval(rampTimer);
              if (audio) audio.volume = prevVol;
            }
          }, 10);
        }).catch(() => {
          if (audio) audio.volume = prevVol;
        });
      } else {
        audio.volume = prevVol;
      }
    };

    audio.addEventListener('canplay', onCanPlay);
    audio.load();
  };

  // Pick active source with fallback support
  const activeSource = asset.sources && asset.sources.length > 0 
    ? (asset.sources[sourceIndex] || asset.sources[0]) 
    : null;

  // Query Edge Worker X-Cache-Status for telemetry and diagnostics
  useEffect(() => {
    if (activeSource?.url && activeSource.url.includes('cinestream-proxy')) {
      fetch(activeSource.url, { method: 'HEAD' })
        .then(res => {
          const header = res.headers.get('x-cache-status') || res.headers.get('X-Cache-Status');
          if (header) {
            setCurrentCacheStatus(header.toUpperCase() as any);
          }
        })
        .catch(() => {});
    } else {
      setCurrentCacheStatus('UNKNOWN');
    }
  }, [activeSource?.url]);

  // 0. Desktop LibVLC Player Lifecycle (Windows .NET 8 / LibVLC Engine)
  useEffect(() => {
    if (!isDesktop || !activeSource || !asset.hasFullStream) return;

    setIsBuffering(true);
    setPlaybackError(null);

    const savedProgress = StorageService.getProgress(
      asset.tmdbId,
      asset.mediaType,
      asset.seasonNumber,
      asset.episodeNumber
    );

    // Initial play command to native host
    desktopPlayer.play(activeSource.url, asset.title, savedProgress?.currentTime);

    const unsubscribe = subscribeToDesktopEvents((evt) => {
      switch (evt.type) {
        case 'TIME_UPDATE':
          if (typeof evt.currentTime === 'number') {
            setCurrentTime(evt.currentTime);
            setIsBuffering(false);
          }
          if (typeof evt.duration === 'number' && evt.duration > 0) {
            setDuration(evt.duration);
          }
          break;

        case 'AUDIO_TRACKS':
          if (evt.tracks && evt.tracks.length > 0) {
            const mapped = evt.tracks.map((t) => {
              const labelLower = (t.label || '').toLowerCase();
              const isHindi = labelLower.includes('hin') || labelLower.includes('hindi') || t.id === 2;
              const isJapanese = labelLower.includes('jpn') || labelLower.includes('japan') || t.id === 1;
              return {
                index: t.id,
                label: isHindi 
                  ? 'Hindi (Dub)' 
                  : isJapanese 
                    ? 'Japanese (Original)' 
                    : t.label,
                language: isHindi ? 'hin' : isJapanese ? 'jpn' : 'und'
              };
            });
            setDesktopTracks(mapped);
            if (typeof evt.currentTrack === 'number') {
              setSelectedAudioTrack(evt.currentTrack);
            }
          }
          break;

        case 'BUFFERING':
          setIsBuffering(Boolean(evt.isBuffering));
          break;

        case 'PLAYING':
          setIsPlaying(true);
          setIsBuffering(false);
          desktopPlayer.queryTracks();
          break;

        case 'PAUSED':
          setIsPlaying(false);
          break;

        case 'STOPPED':
          setIsPlaying(false);
          break;

        case 'ENDED':
          setIsPlaying(false);
          if (autoPlayNext && hasNextEpisode && onNextEpisode) {
            onNextEpisode();
          }
          break;

        case 'FULLSCREEN_CHANGED':
          if (typeof evt.isFullscreen === 'boolean') {
            setIsFullscreen(evt.isFullscreen);
          }
          break;

        case 'ERROR':
          setIsBuffering(false);
          setPlaybackError(evt.message || 'Error occurred in native playback engine');
          break;
      }
    });

    document.documentElement.classList.add('has-native-player');
    document.body.classList.add('has-native-player');

    return () => {
      document.documentElement.classList.remove('has-native-player');
      document.body.classList.remove('has-native-player');
      unsubscribe();
      desktopPlayer.stop();
    };
  }, [isDesktop, activeSource?.url, asset.id, autoPlayNext, hasNextEpisode, onNextEpisode]);

  // Synchronize native player surface bounds with React DOM container
  useEffect(() => {
    if (!isDesktop || !containerRef.current) return;

    const updateNativeBounds = () => {
      if (!isDesktop || !containerRef.current) return;
      if (isFullscreen) {
        desktopPlayer.setBounds(0, 0, -1, -1);
      } else {
        const rect = containerRef.current.getBoundingClientRect();
        if (rect.bottom <= 0 || rect.top >= window.innerHeight) {
          desktopPlayer.setBounds(0, -9999, 1, 1);
          return;
        }
        const dpr = window.devicePixelRatio || 1;
        desktopPlayer.setBounds(
          rect.left * dpr,
          rect.top * dpr,
          rect.width * dpr,
          rect.height * dpr
        );
      }
    };

    updateNativeBounds();
    const rafId = requestAnimationFrame(updateNativeBounds);
    const tmrId = setTimeout(updateNativeBounds, 150);
    window.addEventListener('resize', updateNativeBounds);
    window.addEventListener('scroll', updateNativeBounds, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(tmrId);
      window.removeEventListener('resize', updateNativeBounds);
      window.removeEventListener('scroll', updateNativeBounds);
    };
  }, [isDesktop, isFullscreen]);

  // 1. Initialize Player & Stream (Web fallback for standard browsers)
  useEffect(() => {
    if (isDesktop) return; // Managed by native LibVLC engine on Windows desktop!
    const video = videoRef.current;
    if (!video || !activeSource || !asset.hasFullStream) return;

    setPlaybackError(null);
    setIsBuffering(true);

    playStartTimeRef.current = performance.now();
    stallStartTimeRef.current = 0;
    hasRecordedSessionTelemetryRef.current = false;
    setLiveTtff(null);
    setLiveStallCount(0);
    setLiveStallDuration(0);

    let isCurrentStream = true;

    // Clean up previous instances
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (mpegtsRef.current) {
      mpegtsRef.current.destroy();
      mpegtsRef.current = null;
    }
    if (wasmBridgeRef.current) {
      wasmBridgeRef.current.destroy();
      wasmBridgeRef.current = null;
    }
    setWasmTracks([]);
    setIsWasmAudioActive(false);

    const streamUrl = activeSource.url;
    const isHlsStream = activeSource.type === 'hls' || streamUrl.endsWith('.m3u8');
    const isMpegTsStream = (activeSource.type as string) === 'mpegts' || Boolean(
      asset.fileId && KNOWN_MPEGTS_IDS.has(asset.fileId)
    );

    // Restore saved progress if any
    const savedProgress = StorageService.getProgress(
      asset.tmdbId,
      asset.mediaType,
      asset.seasonNumber,
      asset.episodeNumber
    );

    let stallTimer: ReturnType<typeof setTimeout> | null = null;
    let initialLoadTimer: ReturnType<typeof setTimeout> | null = null;

    const clearStallTimer = () => {
      if (stallTimer) {
        clearTimeout(stallTimer);
        stallTimer = null;
      }
    };

    const triggerTierFailover = (reason: string) => {
      if (!isCurrentStream) return;
      clearStallTimer();
      if (initialLoadTimer) {
        clearTimeout(initialLoadTimer);
        initialLoadTimer = null;
      }

      if (videoRef.current) {
        savedTimeRef.current = videoRef.current.currentTime || savedTimeRef.current || 0;
        savedPlayStateRef.current = !videoRef.current.paused || isPlaying;
      }

      if (!asset.sources || asset.sources.length <= 1) {
        if (asset.fileId && !asset.fileId.startsWith('local-')) {
          setUseDrivePreview(true);
        }
        return;
      }

      const totalSources = asset.sources.length;
      if (sourceIndex < totalSources - 1) {
        console.warn(`[Tier Failover] ${reason} on Tier ${sourceIndex + 1}. Switching to Tier ${sourceIndex + 2}...`);
        setSourceIndex(prev => prev + 1);
      } else if (tierPassesRef.current === 0) {
        tierPassesRef.current = 1;
        console.warn(`[Tier Failover] ${reason} on last tier. Retrying Tier 1...`);
        setSourceIndex(0);
      } else {
        console.warn(`[Tier Failover] All tiers exhausted. Falling back to Google Drive stream.`);
        if (asset.fileId && !asset.fileId.startsWith('local-')) {
          setUseDrivePreview(true);
        } else {
          setPlaybackError('The video source could not be played directly in this browser session. Click below to retry or open the stream.');
        }
      }
    };

    const startStallTimer = () => {
      if (!stallTimer) {
        stallTimer = setTimeout(() => {
          clearStallTimer();
          triggerTierFailover('Playback stalled >3s without progress');
        }, 3000);
      }
    };

    // If no loadeddata within 1.5s, switch to next tier
    initialLoadTimer = setTimeout(() => {
      if (isCurrentStream && video.readyState < 2) {
        triggerTierFailover('No loadeddata within 1.5s');
      }
    }, 1500);

    const onLoadedMetadata = () => {
      const d = video.duration;
      if (d && isFinite(d) && d > 0) {
        setDuration(d);
      } else {
        const isMovie = asset.mediaType === 'movie' || Boolean(asset.franchiseId?.includes('movie'));
        setDuration(isMovie ? 6000 : 1320);
      }
      setIsBuffering(false);
      if (video.videoWidth && video.videoHeight) {
        setAspectRatio(video.videoWidth / video.videoHeight);
      }
      if (savedProgress && savedProgress.currentTime > 5 && savedProgress.currentTime < (video.duration - 15)) {
        video.currentTime = savedProgress.currentTime;
        if (audioRef.current && isExternalAudioActive) {
          audioRef.current.currentTime = savedProgress.currentTime;
        }
        if (wasmBridgeRef.current && isWasmAudioActive) {
          wasmBridgeRef.current.seek(savedProgress.currentTime);
        }
      }
    };

    const onLoadedData = () => {
      if (initialLoadTimer) {
        clearTimeout(initialLoadTimer);
        initialLoadTimer = null;
      }
      clearStallTimer();
      setIsBuffering(false);
      setHasFirstFrame(true);

      const ttff = Math.round(performance.now() - playStartTimeRef.current);
      setLiveTtff(ttff);

      if (video.videoWidth && video.videoHeight) {
        setAspectRatio(video.videoWidth / video.videoHeight);
      }

      // Restore currentTime & play state if restoring after tier failover
      if (savedTimeRef.current > 0 && Math.abs(video.currentTime - savedTimeRef.current) > 1) {
        video.currentTime = savedTimeRef.current;
        if (audioRef.current && isExternalAudioActive) {
          audioRef.current.currentTime = savedTimeRef.current;
        }
        if (wasmBridgeRef.current && isWasmAudioActive) {
          wasmBridgeRef.current.seek(savedTimeRef.current);
        }
      }
      if (savedPlayStateRef.current && video.paused) {
        video.play().catch(() => {});
      }
    };

    const onCanPlay = () => {
      clearStallTimer();
      setIsBuffering(false);
      if (video.videoWidth && video.videoHeight) {
        setAspectRatio(video.videoWidth / video.videoHeight);
      }
    };

    const onWaiting = () => {
      setIsBuffering(true);
      startStallTimer();
      if (stallStartTimeRef.current === 0) {
        stallStartTimeRef.current = performance.now();
      }
      if (audioRef.current && isExternalAudioActive && isPlaying && !audioRef.current.paused) {
        audioRef.current.pause();
      }
    };

    const onStalled = () => {
      startStallTimer();
      if (stallStartTimeRef.current === 0) {
        stallStartTimeRef.current = performance.now();
      }
    };

    const onPlaying = () => {
      clearStallTimer();
      setIsBuffering(false);
      setIsPlaying(true);
      if (stallStartTimeRef.current > 0) {
        const stallDur = Math.round(performance.now() - stallStartTimeRef.current);
        stallStartTimeRef.current = 0;
        if (stallDur > 150) {
          setLiveStallCount(c => c + 1);
          setLiveStallDuration(d => d + stallDur);
        }
      }
      if (audioRef.current && isExternalAudioActive && audioRef.current.paused) {
        audioRef.current.play().catch(() => {});
      }
    };

    const onProgress = () => {
      clearStallTimer();
      if (stallStartTimeRef.current > 0) {
        const stallDur = Math.round(performance.now() - stallStartTimeRef.current);
        stallStartTimeRef.current = 0;
        if (stallDur > 150) {
          setLiveStallCount(c => c + 1);
          setLiveStallDuration(d => d + stallDur);
        }
      }
    };

    const onError = () => {
      clearStallTimer();
      if (initialLoadTimer) {
        clearTimeout(initialLoadTimer);
        initialLoadTimer = null;
      }
      setIsBuffering(false);
      console.warn('Video element encountered error loading stream:', video.error);

      // If browser cannot decode this container format (code 4: MEDIA_ERR_SRC_NOT_SUPPORTED),
      // attempt client-side MPEG-TS MSE transmuxing via mpegts.js into custom player!
      if (video.error?.code === 4 && mpegts.isSupported() && !mpegtsRef.current) {
        console.info('Direct HTML5 decoding failed with code 4. Initializing mpegts.js transmuxer for custom player playback:', asset.title);
        try {
          const player = mpegts.createPlayer({
            type: 'mpegts',
            isLive: false,
            url: streamUrl
          }, {
            enableWorker: true,
            lazyLoad: false
          });

          mpegtsRef.current = player;
          player.attachMediaElement(video);
          player.load();
          const playPromise = player.play();
          if (playPromise && typeof playPromise.then === 'function') {
            playPromise.then(() => {
              setIsPlaying(true);
              setIsBuffering(false);
            }).catch((err: unknown) => {
              console.log('MPEGTS autoplay deferred by browser:', err);
              setIsPlaying(false);
              setIsBuffering(false);
            });
          } else {
            setIsPlaying(true);
            setIsBuffering(false);
          }

          player.on(mpegts.Events.ERROR, (type, detail, info) => {
            console.warn('MPEGTS transmuxer error:', type, detail, info);
            triggerTierFailover('MPEGTS transmuxer error');
          });

          return;
        } catch (e) {
          console.warn('Failed to start mpegts player on error:', e);
        }
      }

      triggerTierFailover('Video playback error: ' + (video.error?.message || video.error?.code));
    };

    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('loadeddata', onLoadedData);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('stalled', onStalled);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('timeupdate', onProgress);
    video.addEventListener('error', onError);

    if (isHlsStream) {
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
          backBufferLength: 90
        });
        hlsRef.current = hls;

        hls.loadSource(streamUrl);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setIsBuffering(false);
          video.play().then(() => {
            setIsPlaying(true);
            setIsBuffering(false);
          }).catch(() => {
            setIsPlaying(false);
            setIsBuffering(false);
          });
        });

        hls.on(Hls.Events.ERROR, (_, data) => {
          if (data.fatal) {
            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                console.warn('HLS Network error, attempting recovery...');
                hls.startLoad();
                break;
              case Hls.ErrorTypes.MEDIA_ERROR:
                console.warn('HLS Media error, attempting recovery...');
                hls.recoverMediaError();
                break;
              default:
                setPlaybackError('Fatal streaming error encountered while playing this stream.');
                hls.destroy();
                break;
            }
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        // Native Safari HLS
        video.src = streamUrl;
        video.play().then(() => {
          setIsPlaying(true);
          setIsBuffering(false);
        }).catch(() => {
          setIsPlaying(false);
          setIsBuffering(false);
        });
      }
    } else if (isMpegTsStream && mpegts.isSupported()) {
      // Direct MPEG-TS transmuxing inside Custom Player
      console.info('Initializing native mpegts.js transmuxer for custom player:', asset.title);
      try {
        const player = mpegts.createPlayer({
          type: 'mpegts',
          isLive: false,
          url: streamUrl
        }, {
          enableWorker: true,
          lazyLoad: false
        });

        mpegtsRef.current = player;
        player.attachMediaElement(video);
        player.load();

        if (isExternalAudioActive) {
          const playPromise = player.play();
          const aPromise = audioRef.current?.play();
          if (playPromise && typeof playPromise.then === 'function') {
            playPromise.then(() => {
              setIsPlaying(true);
              setIsBuffering(false);
            }).catch(() => {
              setIsPlaying(false);
              setIsBuffering(false);
            });
          }
          if (aPromise) {
            aPromise.catch(() => {});
          }
        } else {
          const playPromise = player.play();
          if (playPromise && typeof playPromise.then === 'function') {
            playPromise.then(() => {
              setIsPlaying(true);
              setIsBuffering(false);
            }).catch((err: unknown) => {
              console.log('MPEGTS autoplay deferred by browser (user gesture required):', err);
              setIsPlaying(false);
              setIsBuffering(false);
            });
          } else {
            setIsPlaying(true);
            setIsBuffering(false);
          }
        }

        player.on(mpegts.Events.ERROR, (type, detail, info) => {
          console.warn('MPEGTS transmuxer error:', type, detail, info);
          onError();
        });
      } catch (e) {
        console.error('Failed to create mpegts player:', e);
        onError();
      }
    } else {
      // Direct MP4 - Extract fileId for IndexedDB codec cache lookup
      const effectiveFileId = asset.fileId || (streamUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/)?.[1]) || asset.id;

      video.src = streamUrl;
      video.muted = isExternalAudioActive || isMuted;
      video.volume = volume;

      // Non-blocking audio probe in background; lazy-load WASM only if AC-3 is detected
      (async () => {
        try {
          // Check IndexedDB codec cache: skip probe entirely on repeat plays of standard AAC
          const cached = await getCachedCodecInfo(effectiveFileId);
          if (cached) {
            if (!cached.hasDolby && cached.tracks.length <= 1) {
              // Standard AAC single-track: skip probe completely, video plays unmuted natively
              return;
            }
            if (cached.hasDolby && videoRef.current) {
              // AC-3 detected: mute native video until bridge is ready
              videoRef.current.muted = true;
            }
          }

          const { WasmAudioBridge } = await import('../../services/wasmAudioBridge');
          if (!isCurrentStream || !videoRef.current) return;
          const bridge = await WasmAudioBridge.probeAndCreate(videoRef.current, streamUrl, effectiveFileId);
          if (!isCurrentStream || !bridge) return;

          wasmBridgeRef.current = bridge;
          setWasmTracks(bridge.trackInfos);
          setIsWasmAudioActive(true);
          setSelectedAudioTrack(0);

          if (videoRef.current) {
            videoRef.current.muted = true;
          }

          await bridge.start(0, volume, isMuted);
          console.info('[CustomVideoPlayer] Activated WASM Audio Bridge with tracks:', bridge.trackInfos);
        } catch (err) {
          console.warn('[CustomVideoPlayer] WASM Audio Bridge probe error:', err);
        }
      })();

      if (isExternalAudioActive) {
        // When external audio is required, avoid detached muted autoplay.
        // Show center play button so user click cleanly initiates synchronized audio & video.
        video.pause();
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.volume = volume;
          audioRef.current.muted = isMuted;
        }
        setIsPlaying(false);
        setIsBuffering(false);
      } else {
        video.play().then(() => {
          setIsPlaying(true);
          setIsBuffering(false);
          if (wasmBridgeRef.current) {
            wasmBridgeRef.current.resume();
          }
        }).catch((err) => {
          console.log('Autoplay was deferred by browser (user gesture required):', err?.message);
          setIsPlaying(false);
          setIsBuffering(false);
        });
      }
    }

    return () => {
      isCurrentStream = false;
      if (initialLoadTimer) clearTimeout(initialLoadTimer);
      clearStallTimer();

      if (!hasRecordedSessionTelemetryRef.current && videoRef.current) {
        hasRecordedSessionTelemetryRef.current = true;
        const measuredTtff = Math.round(performance.now() - playStartTimeRef.current);
        recordTelemetrySession({
          fileId: asset.fileId || asset.id,
          title: asset.title,
          tier: sourceIndex + 1,
          sourceUrl: streamUrl,
          ttffMs: measuredTtff,
          stallCount: liveStallCount,
          totalStallDurationMs: liveStallDuration,
          cacheStatus: currentCacheStatus,
          timestamp: new Date().toISOString()
        });
      }

      if (wasmBridgeRef.current) {
        wasmBridgeRef.current.destroy();
        wasmBridgeRef.current = null;
      }
      setWasmTracks([]);
      setIsWasmAudioActive(false);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('loadeddata', onLoadedData);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('stalled', onStalled);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('timeupdate', onProgress);
      video.removeEventListener('error', onError);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (mpegtsRef.current) {
        mpegtsRef.current.destroy();
        mpegtsRef.current = null;
      }
    };
  }, [activeSource?.url, asset.id, sourceIndex]);

  // 2. Periodic Progress Saving (Continue Watching)
  useEffect(() => {
    if (!asset.hasFullStream) return;

    progressSaveTimerRef.current = window.setInterval(() => {
      const video = videoRef.current;
      if (video && video.duration > 0 && !video.paused) {
        StorageService.saveProgress({
          id: asset.id,
          tmdbId: asset.tmdbId,
          mediaType: asset.mediaType,
          title: asset.title,
          posterPath: asset.posterPath || null,
          backdropPath: asset.backdropPath || null,
          currentTime: video.currentTime,
          duration: video.duration,
          progressPercent: (video.currentTime / video.duration) * 100,
          seasonNumber: asset.seasonNumber,
          episodeNumber: asset.episodeNumber
        });
      }
    }, 5000);

    return () => {
      if (progressSaveTimerRef.current) {
        clearInterval(progressSaveTimerRef.current);
      }
    };
  }, [asset]);

  // 2b. Sync separate external audio element with volume, muted state, and playback speed
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !isExternalAudioActive) return;

    audio.volume = volume;
    audio.muted = isMuted;
    audio.playbackRate = playbackSpeed;
  }, [volume, isMuted, playbackSpeed, isExternalAudioActive]);

  // 2c. Explicitly synchronize video element volume and muted state
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = isExternalAudioActive || isWasmAudioActive || isMuted;
    video.volume = volume;
  }, [volume, isMuted, isExternalAudioActive, isWasmAudioActive]);

  // 2d. Explicitly synchronize WASM audio bridge volume and muted state
  useEffect(() => {
    if (wasmBridgeRef.current && isWasmAudioActive) {
      wasmBridgeRef.current.setVolume(volume);
      wasmBridgeRef.current.setMuted(isMuted);
    }
  }, [volume, isMuted, isWasmAudioActive]);

  const isMenuOpenRef = useRef(isMenuOpen);
  isMenuOpenRef.current = isMenuOpen;

  // 3. User Inactivity Controls Auto-Hide (3.5s inactivity timer)
  const resetControlsTimeout = useCallback(() => {
    if (controlsTimerRef.current) {
      clearTimeout(controlsTimerRef.current);
    }
    setShowControls(true);
    controlsTimerRef.current = window.setTimeout(() => {
      if (isPlaying && !isMenuOpenRef.current) {
        setShowControls(false);
      }
    }, 3500);
  }, [isPlaying]);

  // Keep controls visible whenever a menu is open
  useEffect(() => {
    if (isMenuOpen) {
      if (controlsTimerRef.current) {
        clearTimeout(controlsTimerRef.current);
      }
      setShowControls(true);
    } else {
      resetControlsTimeout();
    }
  }, [isMenuOpen, resetControlsTimeout]);

  const handleActivity = () => {
    resetControlsTimeout();
  };

  // Playback Control Handlers
  const togglePlay = () => {
    lastTogglePlayTimeRef.current = Date.now();
    if (isDesktop) {
      if (isPlaying) {
        desktopPlayer.pause();
        setIsPlaying(false);
      } else {
        desktopPlayer.resume();
        setIsPlaying(true);
      }
      resetControlsTimeout();
      return;
    }
    const video = videoRef.current;
    const audio = audioRef.current;
    if (!video) return;

    if (wasmBridgeRef.current && isWasmAudioActive) {
      wasmBridgeRef.current.resume();
      video.muted = true;
      if (video.paused) {
        video.play().then(() => {
          setIsPlaying(true);
        }).catch((err) => {
          console.warn('Video play deferred/interrupted:', err);
          setIsPlaying(false);
        });
      } else {
        video.pause();
        setIsPlaying(false);
      }
      resetControlsTimeout();
      return;
    }

    if (video.paused) {
      if (isExternalAudioActive && audio) {
        video.muted = true;
        audio.muted = isMuted;
        audio.volume = volume;
        audio.playbackRate = playbackSpeed;
        if (Math.abs(audio.currentTime - video.currentTime) > 0.15) {
          audio.currentTime = video.currentTime;
        }

        const aPromise = audio.play();
        const vPromise = video.play();

        vPromise.then(() => {
          setIsPlaying(true);
        }).catch((err) => {
          console.warn('Video play deferred/interrupted:', err);
          setIsPlaying(false);
        });

        if (aPromise) {
          aPromise.catch((err) => {
            console.warn('External audio play blocked/error:', err);
            // If external audio is blocked or failed, unmute video immediately so sound plays
            video.muted = isMuted;
            video.volume = volume;
          });
        }
      } else {
        video.muted = isMuted;
        video.volume = volume;
        video.play().then(() => {
          setIsPlaying(true);
        }).catch((err) => {
          console.warn('Video play deferred/interrupted:', err);
          setIsPlaying(false);
        });
      }
    } else {
      video.pause();
      if (audio && isExternalAudioActive) {
        audio.pause();
      }
      setIsPlaying(false);
    }
    resetControlsTimeout();
  };

  const handleSeek = (newTime: number) => {
    if (isDesktop) {
      desktopPlayer.seek(newTime);
      setCurrentTime(newTime);
      resetControlsTimeout();
      return;
    }
    const video = videoRef.current;
    const audio = audioRef.current;
    if (!video) return;
    video.currentTime = newTime;
    if (audio && isExternalAudioActive && audio.readyState >= 1) {
      audio.currentTime = newTime;
    }
    if (wasmBridgeRef.current && isWasmAudioActive) {
      wasmBridgeRef.current.seek(newTime);
    }
    setCurrentTime(newTime);
    resetControlsTimeout();
  };

  const skipSeconds = (seconds: number) => {
    if (isDesktop) {
      const maxDur = (duration && isFinite(duration) && duration > 0) ? duration : 6000;
      const target = Math.max(0, Math.min(maxDur, currentTime + seconds));
      desktopPlayer.seek(target);
      setCurrentTime(target);
      resetControlsTimeout();
      return;
    }
    const video = videoRef.current;
    const audio = audioRef.current;
    if (!video) return;
    const maxDur = (video.duration && isFinite(video.duration) && video.duration > 0) ? video.duration : (duration || 6000);
    const target = Math.max(0, Math.min(maxDur, video.currentTime + seconds));
    video.currentTime = target;
    if (audio && isExternalAudioActive && audio.readyState >= 1) {
      audio.currentTime = target;
    }
    if (wasmBridgeRef.current && isWasmAudioActive) {
      wasmBridgeRef.current.seek(target);
    }
    setCurrentTime(target);
    resetControlsTimeout();
  };

  // Seek with on-screen animated Â±10s feedback (for Arrow Keys, double-tap, and skip buttons)
  const triggerSeekWithFeedback = (seconds: number) => {
    skipSeconds(seconds);
    const direction = seconds < 0 ? 'rewind' : 'forward';
    setSeekFeedback({
      direction,
      seconds: Math.abs(seconds),
      key: Date.now()
    });
    if (seekFeedbackTimerRef.current) {
      clearTimeout(seekFeedbackTimerRef.current);
    }
    seekFeedbackTimerRef.current = window.setTimeout(() => {
      setSeekFeedback(null);
    }, 700);
  };

  // Single-Click (Play/Pause on desktop) vs Double-Click (Toggle Fullscreen) separation
  const handleVideoClick = (e: React.MouseEvent) => {
    e.stopPropagation();

    // If any menu (settings, audio, subtitles) is open, clicking the video closes the menu instead of pausing playback
    if (isMenuOpenRef.current) {
      setIsMenuOpen(false);
      return;
    }

    // Ignore click immediately after toggling play (e.g. from overlay button dismissal)
    if (Date.now() - lastTogglePlayTimeRef.current < 400) {
      return;
    }

    // Ignore synthetic mouse click following a recent touch event
    if (Date.now() - lastTouchTimeRef.current < 600) {
      return;
    }

    // On mobile devices (< 768px), tapping on the player reveals/toggles controls and DOES NOT PAUSE the video.
    // Video should only pause when the user explicitly clicks the Pause button.
    const isMobileViewport = window.innerWidth < 768;
    if (isMobileViewport) {
      setShowControls(prev => !prev);
      resetControlsTimeout();
      return;
    }

    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
      return;
    }

    clickTimeoutRef.current = window.setTimeout(() => {
      togglePlay();
      clickTimeoutRef.current = null;
    }, 250);
  };

  const handleVideoDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
    }
    toggleFullscreen();
  };

  const handleVolumeChange = (vol: number) => {
    if (isDesktop) {
      setVolume(vol);
      setIsMuted(vol === 0);
      desktopPlayer.setVolume(vol);
      return;
    }
    const video = videoRef.current;
    const audio = audioRef.current;
    if (video) {
      video.volume = vol;
    }
    if (audio && isExternalAudioActive) {
      audio.volume = vol;
      if (vol > 0 && audio.paused && isPlaying) {
        audio.play().catch(() => {});
      }
    }
    if (wasmBridgeRef.current && isWasmAudioActive) {
      wasmBridgeRef.current.setVolume(vol);
      wasmBridgeRef.current.setMuted(vol === 0);
    }
    setVolume(vol);
    setIsMuted(vol === 0);
  };

  const toggleMute = () => {
    if (isDesktop) {
      const nextMuted = !isMuted;
      setIsMuted(nextMuted);
      desktopPlayer.setVolume(nextMuted ? 0 : (volume || 0.5));
      return;
    }
    const video = videoRef.current;
    const audio = audioRef.current;
    if (wasmBridgeRef.current && isWasmAudioActive) {
      const nextMuted = !isMuted;
      setIsMuted(nextMuted);
      wasmBridgeRef.current.setMuted(nextMuted);
      if (nextMuted) {
        if (video) video.muted = true;
      } else {
        if (volume === 0) {
          setVolume(0.5);
          wasmBridgeRef.current.setVolume(0.5);
        }
      }
      return;
    }
    if (isMuted) {
      if (video && !isExternalAudioActive) {
        video.muted = false;
      }
      if (audio && isExternalAudioActive) {
        audio.muted = false;
        if (audio.paused && isPlaying) {
          audio.play().catch(() => {});
        }
      }
      setIsMuted(false);
      if (volume === 0) {
        const defaultVol = 0.5;
        if (video) video.volume = defaultVol;
        if (audio && isExternalAudioActive) audio.volume = defaultVol;
        setVolume(defaultVol);
      }
    } else {
      if (video) {
        video.muted = true;
      }
      if (audio && isExternalAudioActive) {
        audio.muted = true;
      }
      setIsMuted(true);
    }
  };

  const handleSpeedChange = (speed: number) => {
    if (isDesktop) {
      setPlaybackSpeed(speed);
      desktopPlayer.setRate(speed);
      return;
    }
    const video = videoRef.current;
    if (video) {
      video.playbackRate = speed;
    }
    if (audioRef.current && isExternalAudioActive) {
      audioRef.current.playbackRate = speed;
    }
    setPlaybackSpeed(speed);
  };

  const toggleFullscreen = () => {
    desktopPlayer.triggerHaptic();
    const nextFs = !isFullscreen;
    setIsFullscreen(nextFs);
    if (isDesktop) {
      desktopPlayer.toggleFullscreen(nextFs);
      return;
    }
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {
        setIsFullscreen(true);
      });
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {
        setIsFullscreen(false);
      });
    }
  };

  const togglePip = () => {
    const video = videoRef.current;
    if (!video) return;
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(() => {});
    } else if (document.pictureInPictureEnabled) {
      video.requestPictureInPicture().catch(() => {});
    }
  };

  // 4. Touch Gestures (Double-tap left/right to skip 10s with visual ripple)
  const lastTapRef = useRef<{ time: number; x: number }>({ time: 0, x: 0 });

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isLocked) {
      setShowUnlockButton(true);
      if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
      unlockTimerRef.current = window.setTimeout(() => setShowUnlockButton(false), 3000);
      return;
    }

    lastTouchTimeRef.current = Date.now();
    const now = Date.now();
    const touch = e.changedTouches[0];
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const relativeX = (touch.clientX - rect.left) / rect.width;
    const timeSinceLast = now - lastTapRef.current.time;

    if (timeSinceLast < 300) {
      // Double Tap detected -> cancel pending single tap
      if (tapTimeoutRef.current) {
        clearTimeout(tapTimeoutRef.current);
        tapTimeoutRef.current = null;
      }

      desktopPlayer.triggerHaptic();

      if (relativeX < 0.40) {
        triggerSeekWithFeedback(-10);
      } else if (relativeX > 0.60) {
        triggerSeekWithFeedback(10);
      } else {
        toggleFullscreen();
      }
      lastTapRef.current = { time: 0, x: 0 };
    } else {
      lastTapRef.current = { time: now, x: touch.clientX };

      if (tapTimeoutRef.current) clearTimeout(tapTimeoutRef.current);
      tapTimeoutRef.current = window.setTimeout(() => {
        setShowControls(prev => !prev);
        resetControlsTimeout();
        tapTimeoutRef.current = null;
      }, 280);
    }
  };

  // 4b. Android Hardware & Gesture Back Navigation Integration
  useEffect(() => {
    const handleAndroidBack = (): boolean => {
      if (isMenuOpenRef.current) {
        setIsMenuOpen(false);
        return true;
      }
      if (isLocked) {
        setIsLocked(false);
        setShowControls(true);
        return true;
      }
      if (isFullscreen) {
        toggleFullscreen();
        return true;
      }
      onBack();
      return true;
    };

    (window as any).handleAndroidBack = handleAndroidBack;

    return () => {
      if ((window as any).handleAndroidBack === handleAndroidBack) {
        (window as any).handleAndroidBack = null;
      }
    };
  }, [isFullscreen, isLocked, onBack]);

  // 5. Global Keyboard Shortcuts (Arrow keys, space, F, M, etc.)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      // Shift+D toggles hidden Telemetry Diagnostics Overlay
      if (e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        setShowDebugOverlay(prev => !prev);
        return;
      }

      switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlay();
          break;
        case 'arrowleft':
        case 'j':
          e.preventDefault();
          triggerSeekWithFeedback(-10);
          break;
        case 'arrowright':
        case 'l':
          e.preventDefault();
          triggerSeekWithFeedback(10);
          break;
        case 'arrowup':
          e.preventDefault();
          handleVolumeChange(Math.min(1, volume + 0.1));
          break;
        case 'arrowdown':
          e.preventDefault();
          handleVolumeChange(Math.max(0, volume - 0.1));
          break;
        case 'f':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'm':
          e.preventDefault();
          toggleMute();
          break;
        case 'n':
          if (hasNextEpisode && onNextEpisode) {
            e.preventDefault();
            onNextEpisode();
          }
          break;
        case 'p':
          if (hasPreviousEpisode && onPreviousEpisode) {
            e.preventDefault();
            onPreviousEpisode();
          }
          break;
        case 'escape':
          if (isFullscreen) {
            if (document.fullscreenElement) {
              document.exitFullscreen().catch(() => {});
            }
            setIsFullscreen(false);
          } else {
            onBack();
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, volume, isMuted, isFullscreen, onBack, hasNextEpisode, onNextEpisode, hasPreviousEpisode, onPreviousEpisode]);

  // Fullscreen event listener
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // â”€â”€â”€ CASE A: STREAM NOT AVAILABLE FALLBACK â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (!asset.hasFullStream) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0a0c14] flex flex-col justify-between overflow-y-auto">
        <div className="p-4 sm:p-6 flex items-center justify-between border-b-2 border-black bg-black/60">
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#141824] hover:bg-[#CCFF00] hover:text-black text-white border-2 border-black shadow-[2px_2px_0px_#000] font-bold text-xs transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Catalog</span>
          </button>

          <Badge variant="coral" size="sm">
            STREAM NOT CONFIGURED
          </Badge>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center p-6 max-w-4xl mx-auto w-full text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#1a202e] border-2 border-black shadow-[4px_4px_0px_#FF5353] flex items-center justify-center text-[#FF5353] mb-4">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-white font-display mb-2">
            {asset.title}
          </h2>

          <p className="text-sm text-slate-300 max-w-lg mb-6 leading-relaxed">
            {asset.licenseNotice}
          </p>

          <Button variant="lime" size="md" onClick={onBack}>
            Explore Verified Catalog
          </Button>
        </div>
      </div>
    );
  }

  // â”€â”€â”€ CASE B: GOOGLE DRIVE EMBEDDED STREAM (QUOTA/FALLBACK) â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (useDrivePreview && asset.fileId) {
    return (
      <div
        ref={containerRef}
        style={
          embedded && !isFullscreen
            ? {
                aspectRatio: '16/9',
                maxHeight: '74vh'
              }
            : undefined
        }
        className={`relative w-full ${isMenuOpen ? 'overflow-visible' : 'overflow-hidden'} select-none transition-all duration-300 ${
          isFullscreen
            ? 'fixed inset-0 z-50 bg-black flex items-center justify-center'
            : embedded
            ? 'bg-black rounded-2xl sm:rounded-3xl border-3 border-black shadow-[6px_6px_0px_#000] flex items-center justify-center mx-auto'
            : 'fixed inset-0 z-50 bg-black flex items-center justify-center'
        }`}
      >
        <iframe
          src={`https://drive.google.com/file/d/${asset.fileId}/preview`}
          className="w-full h-full border-0"
          allow="autoplay; fullscreen"
          allowFullScreen
          title={asset.title}
        />

        {/* Floating Top Control Bar */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-30">
          <div className="flex items-center gap-2 pointer-events-auto">
            {embedded && (
              <button
                onClick={onBack}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/80 hover:bg-[#CCFF00] hover:text-black text-white border-2 border-black shadow-[2px_2px_0px_#000] text-xs font-bold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Catalog</span>
              </button>
            )}
            <span className="px-2.5 py-1 rounded-xl bg-[#CCFF00] text-black font-black text-[11px] border-2 border-black shadow-[2px_2px_0px_#000]">
              Google Drive Stream
            </span>
          </div>

          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              onClick={() => setUseDrivePreview(false)}
              className="px-2.5 py-1 rounded-xl bg-[#141824] hover:bg-[#CCFF00] hover:text-black text-white border-2 border-black shadow-[2px_2px_0px_#000] text-[11px] font-bold transition-colors cursor-pointer"
            >
              Retry Stream
            </button>
            <button
              onClick={toggleFullscreen}
              className="p-1.5 rounded-xl bg-black/80 hover:bg-[#CCFF00] hover:text-black text-white border-2 border-black shadow-[2px_2px_0px_#000] transition-colors cursor-pointer"
              title="Toggle Fullscreen"
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // â”€â”€â”€ CASE C: VERIFIED DIRECT PLAYBACK â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  return (
    <div
      ref={containerRef}
      onMouseMove={handleActivity}
      onMouseEnter={handleActivity}
      onTouchEnd={handleTouchEnd}
      style={
        embedded && !isFullscreen
          ? {
              aspectRatio: aspectRatio ? `${aspectRatio}` : '16/9',
              maxHeight: '74vh'
            }
          : undefined
      }
      className={`relative w-full ${isMenuOpen ? 'overflow-visible' : 'overflow-hidden'} select-none transition-all duration-300 ${
        isFullscreen
          ? `fixed inset-0 z-50 ${isDesktop ? 'bg-transparent' : 'bg-black'} flex items-center justify-center`
          : embedded
          ? `${isDesktop ? 'bg-transparent' : 'bg-black'} rounded-none sm:rounded-3xl border-0 sm:border-3 border-black shadow-none sm:shadow-[6px_6px_0px_#000] flex items-center justify-center mx-auto`
          : `fixed inset-0 z-50 ${isDesktop ? 'bg-transparent' : 'bg-black'} flex items-center justify-center`
      } ${!showControls && isPlaying ? 'cursor-none' : ''}`}
    >
      {/* Poster-First Backdrop Overlay: Displayed until loadeddata / first frame, then smooth fade-out */}
      <div
        className={`absolute inset-0 z-10 transition-opacity duration-500 pointer-events-none flex items-center justify-center overflow-hidden bg-black ${
          hasFirstFrame ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <img
          src={getTmdbImageUrl(asset.backdropPath || asset.posterPath, 'w1280')}
          alt={asset.title}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
      </div>

      {/* Native HTML5 Video Element (Web fallback; bypassed in desktop mode) */}
      <video
        ref={videoRef}
        playsInline
        preload="auto"
        muted={isExternalAudioActive || isWasmAudioActive || isMuted}
        className={`w-full h-full ${
          scaleType === 'FILL' ? 'object-cover' : scaleType === '16:9' ? 'object-fill' : 'object-contain'
        } cursor-pointer transition-opacity duration-300 ${
          isDesktop ? 'opacity-0 pointer-events-none' : hasFirstFrame ? 'opacity-100' : 'opacity-0'
        }`}
        onTimeUpdate={() => {
          if (videoRef.current) {
            const vTime = videoRef.current.currentTime;
            setCurrentTime(vTime);

            // Proactive Edge Prefetch: Warm next episode during the last 60 seconds of playback
            if (nextEpisode && duration > 60 && (duration - vTime) <= 60 && !hasWarmedNextEpisodeRef.current) {
              hasWarmedNextEpisodeRef.current = true;
              warmNextEpisode(nextEpisode);
            }

            // Re-sync external audio stream using Phase-Locked Loop (PLL) micro-tuning
            if (audioRef.current && isExternalAudioActive && !audioRef.current.paused && !videoRef.current.paused) {
              if (audioRef.current.readyState >= 1) {
                const diff = audioRef.current.currentTime - vTime;
                const absDrift = Math.abs(diff);

                if (absDrift > 0.35) {
                  // Large discrepancy (e.g. after major seek) -> Hard seek
                  audioRef.current.currentTime = vTime;
                  audioRef.current.playbackRate = playbackSpeed;
                } else if (absDrift > 0.035) {
                  // Phase-Locked Loop (PLL) micro-tuning:
                  // Smooth micro-pitch adjustments avoid audible clicks and buffer drops.
                  // If audio is ahead (diff > 0), slow down slightly (0.96x).
                  // If audio is lagging (diff < 0), speed up slightly (1.04x).
                  const rateAdjust = diff > 0 ? 0.96 : 1.04;
                  audioRef.current.playbackRate = playbackSpeed * rateAdjust;
                } else {
                  // In perfect phase lock (< 35ms drift, < 1 frame)
                  if (audioRef.current.playbackRate !== playbackSpeed) {
                    audioRef.current.playbackRate = playbackSpeed;
                  }
                }
              }
            }
          }
        }}
        onCanPlay={() => setIsBuffering(false)}
        onLoadedData={() => setIsBuffering(false)}
        onWaiting={() => {
          setIsBuffering(true);
          // Pause external audio while video buffers to maintain sync
          if (audioRef.current && isExternalAudioActive && isPlaying && !audioRef.current.paused) {
            audioRef.current.pause();
          }
        }}
        onPlaying={() => {
          setIsBuffering(false);
          setIsPlaying(true);
          if (audioRef.current && isExternalAudioActive) {
            const audio = audioRef.current;
            if (audio.readyState >= 1 && videoRef.current) {
              const drift = Math.abs(audio.currentTime - videoRef.current.currentTime);
              if (drift > 0.3) {
                audio.currentTime = videoRef.current.currentTime;
              }
            }
            if (audio.paused) {
              audio.play().catch(e => console.warn('Hybrid audio resume deferred:', e));
            }
          }
        }}
        onSeeking={() => {
          if (audioRef.current && isExternalAudioActive && videoRef.current && audioRef.current.readyState >= 1) {
            audioRef.current.currentTime = videoRef.current.currentTime;
          }
        }}
        onSeeked={() => {
          if (audioRef.current && isExternalAudioActive && videoRef.current) {
            if (audioRef.current.readyState >= 1) {
              audioRef.current.currentTime = videoRef.current.currentTime;
            }
            if (!videoRef.current.paused && audioRef.current.paused) {
              audioRef.current.play().catch(() => {});
            }
          }
        }}
        onPause={() => {
          setIsPlaying(false);
          if (audioRef.current && isExternalAudioActive) {
            audioRef.current.pause();
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          if (audioRef.current && isExternalAudioActive) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
          }
          if (autoPlayNext && hasNextEpisode && onNextEpisode) {
            onNextEpisode();
          }
        }}
        onClick={handleVideoClick}
        onDoubleClick={handleVideoDoubleClick}
      >
        {asset.tracks?.map((tr) => (
          <track
            key={tr.src}
            kind={tr.kind}
            label={tr.label}
            srcLang={tr.srclang}
            src={tr.src}
            default={tr.default}
          />
        ))}
      </video>

      {/* Hidden Separate Audio Stream for Hybrid Audio Engine (Web fallback only) */}
      {!isDesktop && activeAudioUrl && (
        <audio
          ref={audioRef}
          src={activeAudioUrl}
          preload="auto"
          playsInline
          className="hidden"
          onWaiting={() => {
            // If external audio stalls/buffers, temporarily pause video to prevent desync
            if (isExternalAudioActive && isPlaying && videoRef.current && !videoRef.current.paused) {
              videoRef.current.pause();
              setIsBuffering(true);
            }
          }}
          onCanPlay={() => {
            setIsBuffering(false);
            // If video was playing or waiting for audio, resume together in sync
            if (isExternalAudioActive && isPlaying && videoRef.current) {
              if (Math.abs((audioRef.current?.currentTime || 0) - videoRef.current.currentTime) > 0.1) {
                if (audioRef.current) audioRef.current.currentTime = videoRef.current.currentTime;
              }
              if (videoRef.current.paused) {
                videoRef.current.play().catch(() => {});
              }
              if (audioRef.current && audioRef.current.paused) {
                audioRef.current.play().catch(() => {});
              }
            }
          }}
          onPlaying={() => {
            setIsBuffering(false);
          }}
          onError={() => {
            // External audio stream unavailable, fallback to embedded video audio track
            console.warn('[Audio Engine] External audio stream error, falling back to embedded video audio track');
            setSelectedAudioTrack(0);
            const video = videoRef.current;
            if (video) {
              video.muted = isMuted;
              video.volume = volume;
            }
          }}
        />
      )}

      {/* Buffering Spinner */}
      {isBuffering && !playbackError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 pointer-events-none z-20">
          <div className="p-4 rounded-2xl bg-black/80 border-2 border-black shadow-[4px_4px_0px_#CCFF00] flex items-center gap-3 text-white">
            <Loader2 className="w-6 h-6 text-[#CCFF00] animate-spin" />
            <span className="font-mono text-xs font-bold uppercase">Loading Stream...</span>
          </div>
        </div>
      )}

      {/* Screen Lock Overlay & Floating Unlock Pill */}
      {isLocked && (
        <div 
          onClick={() => {
            setShowUnlockButton(true);
            if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
            unlockTimerRef.current = window.setTimeout(() => setShowUnlockButton(false), 3000);
          }}
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/25"
        >
          {showUnlockButton && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                desktopPlayer.triggerHaptic('medium');
                setIsLocked(false);
                setShowControls(true);
                setShowUnlockButton(false);
              }}
              className="flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-[#CCFF00] text-black font-black text-xs sm:text-sm border-3 border-black shadow-[4px_4px_0px_#000] cursor-pointer active:scale-95 transition-transform animate-in zoom-in-75 duration-150"
            >
              <Unlock className="w-5 h-5 stroke-[2.5]" />
              <span>SCREEN LOCKED â€¢ TAP TO UNLOCK</span>
            </button>
          )}
        </div>
      )}

      {/* Cinema Center Cluster (Rewind 10s, Play/Pause, Forward 10s) */}
      {!isLocked && !playbackError && (
        <div 
          className={`absolute inset-0 z-20 flex flex-col items-center justify-center transition-opacity duration-300 pointer-events-none ${
            showControls || !isPlaying ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="flex items-center gap-6 sm:gap-10 pointer-events-auto">
            {/* Rewind 10s */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                desktopPlayer.triggerHaptic();
                triggerSeekWithFeedback(-10);
              }}
              className="min-w-[48px] min-h-[48px] w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/75 hover:bg-black/90 active:bg-[#CCFF00] active:text-black text-white border-2 border-white/20 hover:border-[#CCFF00] shadow-[3px_3px_0px_rgba(0,0,0,0.6)] flex items-center justify-center cursor-pointer active:scale-90 transition-all"
              title="Rewind 10s"
              aria-label="Rewind 10s"
            >
              <RotateCcw className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            {/* Play / Pause Toggle Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                desktopPlayer.triggerHaptic('medium');
                togglePlay();
              }}
              className="min-w-[56px] min-h-[56px] w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#CCFF00] text-black border-3 border-black shadow-[4px_4px_0px_#000] flex items-center justify-center hover:bg-[#d8ff26] active:scale-95 transition-all cursor-pointer"
              title={isPlaying ? 'Pause' : 'Play'}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-7 h-7 sm:w-8 sm:h-8 fill-black" />
              ) : (
                <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-black ml-1" />
              )}
            </button>

            {/* Forward 10s */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                desktopPlayer.triggerHaptic();
                triggerSeekWithFeedback(10);
              }}
              className="min-w-[48px] min-h-[48px] w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/75 hover:bg-black/90 active:bg-[#CCFF00] active:text-black text-white border-2 border-white/20 hover:border-[#CCFF00] shadow-[3px_3px_0px_rgba(0,0,0,0.6)] flex items-center justify-center cursor-pointer active:scale-90 transition-all"
              title="Forward 10s"
              aria-label="Forward 10s"
            >
              <RotateCw className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          </div>

          {/* Audio Badge underneath cluster when paused or controls shown */}
          {(activeAudioUrl || (isDesktop && desktopTracks.length > 0)) && (
            <div className="mt-4 px-3.5 py-1 rounded-xl bg-black/85 border border-[#CCFF00]/40 text-[#CCFF00] font-mono text-[10px] sm:text-xs font-black tracking-wider uppercase shadow-[2px_2px_0px_#000] flex items-center gap-1.5 pointer-events-none">
              <span>
                â–¶ {desktopTracks.find(t => t.index === selectedAudioTrack)?.label || (selectedAudioTrack === 0 ? 'Japanese (Original)' : 'Hindi Dub')}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Animated Â±10s Seek Feedback Indicator (Left / Right Waves) */}
      {seekFeedback && (
        <div
          key={seekFeedback.key}
          className={`absolute inset-y-0 ${
            seekFeedback.direction === 'rewind' ? 'left-0 w-1/2 justify-start pl-8 sm:pl-16' : 'right-0 w-1/2 justify-end pr-8 sm:pr-16'
          } flex items-center z-30 pointer-events-none overflow-hidden`}
        >
          {/* Half-screen ripple wave */}
          <div 
            className={`absolute inset-0 bg-gradient-to-${
              seekFeedback.direction === 'rewind' ? 'r' : 'l'
            } from-[#CCFF00]/20 to-transparent animate-pulse`} 
          />
          <div className="relative flex flex-col items-center justify-center p-4 sm:p-5 rounded-3xl bg-black/90 border-3 border-black shadow-[5px_5px_0px_#CCFF00] animate-in zoom-in-75 duration-200">
            <div className="relative flex items-center justify-center">
              <span className="absolute w-12 h-12 rounded-full bg-[#CCFF00]/30 animate-ping" />
              {seekFeedback.direction === 'rewind' ? (
                <RotateCcw className="w-8 h-8 sm:w-10 sm:h-10 text-[#CCFF00] -rotate-12 transition-transform" />
              ) : (
                <RotateCw className="w-8 h-8 sm:w-10 sm:h-10 text-[#CCFF00] rotate-12 transition-transform" />
              )}
            </div>
            <span className="mt-2 font-mono text-xs sm:text-sm font-black text-[#CCFF00] tracking-wider">
              {seekFeedback.direction === 'rewind' ? '-10 SEC' : '+10 SEC'}
            </span>
          </div>
        </div>
      )}

      {/* Recoverable Error Display */}
      {playbackError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/85 z-40 p-4">
          <div className="max-w-md w-full p-6 sm:p-8 rounded-3xl bg-[#141824] border-2 border-black shadow-[6px_6px_0px_#FF5353] text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#1a202e] border-2 border-black shadow-[3px_3px_0px_#FF5353] flex items-center justify-center text-[#FF5353] mx-auto mb-3">
              <ShieldAlert className="w-8 h-8" />
            </div>

            {playbackError === 'QUOTA_EXCEEDED' ? (
              <>
                <h3 className="text-lg sm:text-xl font-black text-white mb-2 font-display">
                  Google Drive Bandwidth Quota Saturated
                </h3>
                <p className="text-xs text-slate-300 mb-5 leading-relaxed">
                  Google Drive's daily unauthenticated download limit for this movie is currently exhausted due to high traffic. It automatically resets every 24 hours. You can stream or watch it directly on Google Drive using your Google account.
                </p>

                <div className="flex flex-col gap-2.5">
                  {asset.fileId && (
                    <button
                      onClick={() => {
                        setPlaybackError(null);
                        setUseDrivePreview(true);
                      }}
                      className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#CCFF00] text-black font-black text-xs border-2 border-black shadow-[2px_2px_0px_#000] hover:bg-[#d8ff26] cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-black" />
                      <span>Stream Movie via Google Drive Player</span>
                    </button>
                  )}
                  {asset.fileId && (
                    <a
                      href={`https://drive.google.com/file/d/${asset.fileId}/view`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#141824] hover:bg-[#1a202e] text-white font-extrabold text-xs border-2 border-black shadow-[2px_2px_0px_#000]"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Open File in Google Drive</span>
                    </a>
                  )}
                  <Button variant="dark" size="sm" onClick={onBack}>
                    Return to Catalog
                  </Button>
                </div>
              </>
            ) : playbackError === 'ACCESS_RESTRICTED' ? (
              <>
                <h3 className="text-lg sm:text-xl font-black text-white mb-2 font-display">
                  Google Drive Access Restricted
                </h3>
                <p className="text-xs text-slate-300 mb-5 leading-relaxed">
                  This file's folder in Google Drive is currently set to <span className="text-[#FF5353] font-bold">Restricted</span>. To stream it directly inside this player without login blocks, set its folder sharing in Google Drive to <span className="text-[#CCFF00] font-bold">"Anyone with the link can view"</span>.
                </p>

                <div className="flex flex-col gap-2.5">
                  {asset.fileId && (
                    <a
                      href={`https://drive.google.com/file/d/${asset.fileId}/view`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#CCFF00] text-black font-black text-xs border-2 border-black shadow-[2px_2px_0px_#000] hover:bg-[#d8ff26]"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Open File in Google Drive to Share</span>
                    </a>
                  )}
                  <Button variant="dark" size="sm" onClick={onBack}>
                    Exit & Watch Doraemon (1,266 Public Episodes)
                  </Button>
                </div>
              </>
            ) : asset.fileId?.startsWith('local-') ? (
              <>
                <h3 className="text-lg font-black text-white mb-2 font-display">Uploading Soon</h3>
                <p className="text-xs text-slate-300 mb-5 leading-relaxed">
                  This title is currently scheduled for upload. Please check back shortly or enjoy our 12 other full Shinchan blockbusters!
                </p>
                <div className="flex justify-center">
                  <Button variant="lavender" size="sm" onClick={onBack}>
                    Return to Catalog
                  </Button>
                </div>
              </>
            ) : (
              <>
                <h3 className="text-lg font-black text-white mb-2 font-display">Playback Notice</h3>
                <p className="text-xs text-slate-300 mb-5 leading-relaxed">{playbackError}</p>
                
                <div className="flex flex-col gap-2.5">
                  {asset.fileId && (
                    <button
                      onClick={() => {
                        setPlaybackError(null);
                        setUseDrivePreview(true);
                      }}
                      className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#CCFF00] text-black font-black text-xs border-2 border-black shadow-[2px_2px_0px_#000] hover:bg-[#d8ff26] cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-black" />
                      <span>Stream Movie via Google Drive Player</span>
                    </button>
                  )}
                  {activeSource?.url && (
                    <a
                      href={activeSource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#141824] hover:bg-[#1a202e] text-white font-extrabold text-xs border-2 border-black shadow-[2px_2px_0px_#000]"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Open Direct Video in New Tab</span>
                    </a>
                  )}
                  <div className="flex justify-center gap-2">
                    <Button variant="lavender" size="sm" onClick={() => {
                      setPlaybackError(null);
                      if (videoRef.current && activeSource) {
                        videoRef.current.src = activeSource.url;
                        videoRef.current.play().catch(() => {});
                      }
                    }}>
                      Retry Stream
                    </Button>
                    <Button variant="dark" size="sm" onClick={onBack}>
                      Exit Player
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Top HUD: Back Button, Screen Lock, Title Info */}
      <div 
        onTouchEnd={(e) => e.stopPropagation()}
        className={`absolute top-0 inset-x-0 z-30 p-3 sm:p-6 bg-gradient-to-b from-black/90 to-transparent flex items-center justify-between transition-opacity duration-300 ${
          showControls && !isLocked ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-2">
          <button
            onClick={isFullscreen ? toggleFullscreen : onBack}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center gap-1.5 sm:gap-2 px-3 py-2 rounded-2xl bg-black/80 text-white hover:bg-[#CCFF00] hover:text-black active:bg-[#CCFF00] active:text-black border-2 border-black shadow-[2px_2px_0px_#000] font-bold text-xs transition-colors cursor-pointer shrink-0"
            title={isFullscreen ? 'Exit Fullscreen' : 'Back'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Back'}
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{isFullscreen ? 'Exit Fullscreen' : 'Back'}</span>
          </button>

          {/* Screen Lock Toggle Button */}
          <button
            onClick={() => {
              desktopPlayer.triggerHaptic();
              setIsLocked(true);
              setShowControls(false);
              setShowUnlockButton(false);
            }}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-2xl bg-black/80 text-slate-300 hover:text-white active:bg-[#CCFF00] active:text-black border-2 border-black shadow-[2px_2px_0px_#000] transition-colors cursor-pointer"
            title="Lock Screen"
            aria-label="Lock Screen"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>

        {/* Title Treatment: Transparent Logo or Typography */}
        <div className="flex flex-col items-end min-w-0 max-w-[65%] sm:max-w-[50%]">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={asset.title}
              className="h-8 sm:h-12 max-w-[170px] sm:max-w-xs object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)] filter select-none transition-all duration-300"
              onError={() => setLogoUrl(null)}
            />
          ) : (
            <h3 className="text-xs sm:text-base font-black text-white font-display drop-shadow truncate">
              {asset.title}
            </h3>
          )}
          {(activeAudioUrl || (isDesktop && desktopTracks.length > 0)) && (
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-[10px] font-mono bg-[#CCFF00] text-black px-1.5 py-0.5 rounded font-black border border-black shadow-[1px_1px_0px_#000]">
                {desktopTracks.find(t => t.index === selectedAudioTrack)?.label.toUpperCase() || (selectedAudioTrack === 0 ? 'JAPANESE' : 'HINDI')}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Custom Playback Controls */}
      <div 
        onTouchEnd={(e) => e.stopPropagation()}
        className={`transition-opacity duration-300 ${
          showControls && !isLocked ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <PlaybackControls
          isPlaying={isPlaying}
          onTogglePlay={togglePlay}
          currentTime={currentTime}
          duration={duration}
          onSeek={handleSeek}
          volume={volume}
          isMuted={isMuted}
          onVolumeChange={handleVolumeChange}
          onToggleMute={toggleMute}
          playbackSpeed={playbackSpeed}
          onSpeedChange={handleSpeedChange}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onTogglePip={togglePip}
          onSkipSeconds={triggerSeekWithFeedback}
          subtitles={asset.tracks?.map(t => ({ label: t.label, lang: t.srclang })) || []}
          currentSubtitle={currentSubtitle}
          onSubtitleChange={setCurrentSubtitle}
          audioTracks={availableAudioTracks}
          currentAudioTrack={selectedAudioTrack}
          onAudioTrackChange={handleAudioTrackChange}
          onOpenExternalPlayer={() => {
            const streamUrl = activeSource?.url || '';
            if (streamUrl) {
              openInExternalPlayer(streamUrl, asset.cleanTitle || asset.title);
            }
          }}
          onNextEpisode={onNextEpisode}
          hasNextEpisode={hasNextEpisode}
          onPreviousEpisode={onPreviousEpisode}
          hasPreviousEpisode={hasPreviousEpisode}
          onMenuOpenChange={setIsMenuOpen}
          scaleType={scaleType}
          onScaleTypeChange={(newMode) => {
            setScaleType(newMode);
            desktopPlayer.setScaleType(newMode);
          }}
        />
      </div>

      {/* Shift+D Debug Telemetry Diagnostics HUD Overlay */}
      {showDebugOverlay && (
        <div className="absolute top-4 left-4 z-50 p-4 rounded-2xl bg-black/90 border-2 border-[#CCFF00] shadow-[4px_4px_0px_#000] text-xs font-mono text-slate-200 max-w-sm sm:max-w-md backdrop-blur-md">
          <div className="flex items-center justify-between pb-2 border-b border-white/20 mb-3">
            <span className="font-bold text-[#CCFF00] uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#CCFF00] animate-pulse" />
              CineStream Edge Diagnostics
            </span>
            <button
              onClick={() => setShowDebugOverlay(false)}
              className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white font-bold cursor-pointer"
            >
              ×
            </button>
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-400">Stream Tier:</span>
              <span className="font-bold text-white">Tier {sourceIndex + 1} ({activeSource?.quality || 'Worker Proxy'})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Time-To-First-Frame:</span>
              <span className={`font-bold ${liveTtff !== null && liveTtff < 500 ? 'text-[#CCFF00]' : 'text-amber-400'}`}>
                {liveTtff !== null ? `${liveTtff} ms` : 'Measuring...'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Edge Cache Status:</span>
              <span className={`font-bold px-1.5 py-0.2 rounded text-[10px] ${
                currentCacheStatus === 'HIT' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                currentCacheStatus === 'PREFETCH' ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30' :
                'bg-amber-500/20 text-amber-400 border border-amber-500/30'
              }`}>
                {currentCacheStatus}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Buffer Stalls:</span>
              <span className="font-bold text-white">
                {liveStallCount} {liveStallCount === 1 ? 'stall' : 'stalls'} ({liveStallDuration} ms)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Audio Engine:</span>
              <span className="font-bold text-white truncate max-w-[180px]">
                {isWasmAudioActive ? 'WASM Audio (AC-3/E-AC-3)' : isExternalAudioActive ? 'External Sync Audio' : 'Native WebAudio (AAC)'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Resolution:</span>
              <span className="font-bold text-white">
                {videoRef.current?.videoWidth ? `${videoRef.current.videoWidth}x${videoRef.current.videoHeight}` : 'Loading...'}
              </span>
            </div>
          </div>

          <div className="mt-3 pt-2 border-t border-white/10 text-[10px] text-slate-400 flex justify-between items-center">
            <span>Toggle with <kbd className="px-1 py-0.5 rounded bg-white/20 text-white font-bold">Shift+D</kbd></span>
            <span className="text-[#CCFF00]">SCOOP+ Edge v2.0</span>
          </div>
        </div>
      )}

    </div>
  );
};
