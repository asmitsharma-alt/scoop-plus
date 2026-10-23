/**
 * CineStream / SCOOP+ Edge Video Warming & Prefetch Service
 * 
 * Provides debounced, cancelable pre-warming for episode cards (hover/focus),
 * modal open events, and seamless next-episode background warming during the last 60s
 * of video playback for instant <500ms startup.
 */

import { SERVER_PROXY_URL } from './catalogService';
import { CatalogEpisode } from '../types/media';

const warmedIds = new Set<string>();
const inFlightControllers = new Map<string, AbortController>();
const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Extracts the Google Drive fileId from an episode object or stream URL
 */
export function extractFileId(item: string | CatalogEpisode | { fileId?: string; streamUrl?: string }): string | null {
  if (typeof item === 'string') {
    if (item.length >= 15 && !item.includes('/') && !item.includes('?')) {
      return item;
    }
    const match = item.match(/[?&](?:id|fileId)=([a-zA-Z0-9_-]+)/) || item.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    return match ? match[1] : null;
  }

  if (item.fileId && !item.fileId.startsWith('local-') && item.fileId.length >= 15) {
    return item.fileId;
  }

  if (item.streamUrl) {
    const match = item.streamUrl.match(/[?&](?:id|fileId)=([a-zA-Z0-9_-]+)/) || item.streamUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match) return match[1];
  }

  return null;
}

/**
 * Warm a file directly via Cloudflare Worker /warm endpoint (chunk 0 + tail)
 */
export async function warmFileId(fileId: string, signal?: AbortSignal): Promise<boolean> {
  if (!fileId || warmedIds.has(fileId)) {
    return true;
  }

  try {
    const warmUrl = `${SERVER_PROXY_URL}/warm?id=${encodeURIComponent(fileId)}`;
    const res = await fetch(warmUrl, {
      method: 'GET',
      signal,
      headers: {
        'Accept': 'application/json'
      }
    });

    if (res.ok) {
      warmedIds.add(fileId);
      return true;
    }
  } catch (err: any) {
    if (err?.name !== 'AbortError') {
      console.warn(`[Edge Warming] Warm request failed for ${fileId}:`, err?.message);
    }
  }
  return false;
}

/**
 * Schedule a debounced, cancelable prefetch for an episode card or modal.
 * Returns a cleanup/cancel function.
 */
export function warmEpisodeDebounced(
  item: string | CatalogEpisode | { fileId?: string; streamUrl?: string },
  delayMs: number = 250
): () => void {
  const fileId = extractFileId(item);
  if (!fileId || warmedIds.has(fileId)) {
    return () => {};
  }

  // Clear existing timer if any
  const existingTimer = pendingTimers.get(fileId);
  if (existingTimer) {
    clearTimeout(existingTimer);
  }

  const controller = new AbortController();
  inFlightControllers.set(fileId, controller);

  const timer = setTimeout(async () => {
    pendingTimers.delete(fileId);
    await warmFileId(fileId, controller.signal);
    inFlightControllers.delete(fileId);
  }, delayMs);

  pendingTimers.set(fileId, timer);

  return () => {
    const t = pendingTimers.get(fileId);
    if (t) {
      clearTimeout(t);
      pendingTimers.delete(fileId);
    }
    const ctrl = inFlightControllers.get(fileId);
    if (ctrl) {
      ctrl.abort();
      inFlightControllers.delete(fileId);
    }
  };
}

/**
 * Immediately warms the next episode (chunk 0 + tail) for instantaneous autoplay
 */
export async function warmNextEpisode(
  item: string | CatalogEpisode | { fileId?: string; streamUrl?: string }
): Promise<void> {
  const fileId = extractFileId(item);
  if (!fileId || warmedIds.has(fileId)) {
    return;
  }
  await warmFileId(fileId);
}
