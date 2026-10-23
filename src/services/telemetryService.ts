/**
 * CineStream Playback Telemetry Service
 * 
 * Records Time-To-First-Frame (TTFF), stall count, stall duration, tier used,
 * and edge X-Cache-Status in a circular ring buffer persisted to localStorage.
 */

export interface PlaybackSessionTelemetry {
  fileId: string;
  title: string;
  tier: number;
  sourceUrl: string;
  ttffMs: number;
  stallCount: number;
  totalStallDurationMs: number;
  cacheStatus: 'HIT' | 'PREFETCH' | 'MISS' | 'UNKNOWN';
  timestamp: string;
}

const STORAGE_KEY = 'cinestream_playback_telemetry';
const MAX_RING_BUFFER_SIZE = 20;

export function getTelemetryHistory(): PlaybackSessionTelemetry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function recordTelemetrySession(session: PlaybackSessionTelemetry): void {
  try {
    const history = getTelemetryHistory();
    history.unshift(session);
    if (history.length > MAX_RING_BUFFER_SIZE) {
      history.length = MAX_RING_BUFFER_SIZE;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));

    console.info(
      `[Telemetry] TTFF: ${session.ttffMs}ms | Tier: ${session.tier} | Cache: ${session.cacheStatus} | Stalls: ${session.stallCount} (${session.totalStallDurationMs}ms) | Title: ${session.title}`
    );
  } catch (err) {
    console.warn('[Telemetry] Failed to persist session telemetry:', err);
  }
}
