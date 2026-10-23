import { SERVER_PROXY_URL } from './catalogService';

// Set of already pre-warmed file IDs or URLs to prevent duplicate requests
const prewarmedSet = new Set<string>();

/**
 * Pre-warms Chunk 0 (0-1MB lead chunk) of a video stream at Cloudflare Edge SSDs.
 * Calling this on hover, touch-start, or modal open ensures that when the user
 * clicks Play, the stream hits Cloudflare edge cache in <300ms!
 */
export function prewarmStreamByFileId(fileId?: string | null): void {
  if (!fileId || prewarmedSet.has(fileId)) return;
  prewarmedSet.add(fileId);

  const streamUrl = `${SERVER_PROXY_URL}/stream?id=${fileId}`;
  prewarmStreamUrl(streamUrl);
}

export function prewarmStreamUrl(url?: string | null): void {
  if (!url || !url.startsWith('http')) return;
  if (prewarmedSet.has(url)) return;
  prewarmedSet.add(url);

  try {
    // Request only the 1MB lead chunk (bytes 0-1048575) using low network priority
    fetch(url, {
      method: 'GET',
      headers: {
        'Range': 'bytes=0-1048575'
      },
      ...({ priority: 'low' } as Record<string, unknown>)
    }).catch(() => {
      // Background prewarm failure is silent and non-blocking
    });
  } catch {}
}
