/**
 * CineStream / SCOOP+ OTT - Cloudflare Worker Edge Streaming Proxy
 * 
 * Features:
 * 1. High-Performance Edge Chunk Caching (2MB slice caching in caches.default)
 * 2. Instant cache HITs (<5ms) from Cloudflare Edge SSDs (100+ Mbps)
 * 3. Eliminates Google Drive download throttling for large 6GB+ files
 * 4. Dual-Path Streaming: Direct edge proxy + Google Service Account v3 fallback
 * 5. Full HTTP Range Request (206 Partial Content) support for scrubbing & seeking
 * 6. Permissive CORS headers (Access-Control-Allow-Origin: *)
 * 7. In-memory access token caching with zero cold-start overhead
 */

export interface Env {
  GOOGLE_CLIENT_EMAIL?: string;
  GOOGLE_SERVICE_ACCOUNT_EMAIL?: string;
  GOOGLE_PRIVATE_KEY?: string;
  POPULAR_FILE_IDS?: string;
  R2_BUCKET?: R2Bucket;
}

// Chunk sizing constants:
// Chunk 0 is a 512 KB slice (0-524287) for ultra-fast time-to-first-frame metadata delivery.
// Subsequent chunks are 2 MB aligned slices for maximum continuous streaming throughput.
export const FIRST_CHUNK_SIZE = 512 * 1024; // 512 KB
export const STANDARD_CHUNK_SIZE = 2 * 1024 * 1024; // 2 MB

export function getChunkIndexForByte(byteOffset: number): number {
  if (byteOffset < FIRST_CHUNK_SIZE) {
    return 0;
  }
  return 1 + Math.floor((byteOffset - FIRST_CHUNK_SIZE) / STANDARD_CHUNK_SIZE);
}

export function getChunkBounds(index: number): { start: number; end: number } {
  if (index === 0) {
    return { start: 0, end: FIRST_CHUNK_SIZE - 1 };
  }
  const start = FIRST_CHUNK_SIZE + (index - 1) * STANDARD_CHUNK_SIZE;
  const end = start + STANDARD_CHUNK_SIZE - 1;
  return { start, end };
}

// Global cached OAuth token
let cachedToken: { token: string; expiresAt: number } | null = null;
let inFlightTokenRefresh: Promise<string> | null = null;

// In-memory total size cache for rapid metadata resolution
const fileSizeCache = new Map<string, number>();
const tailPrewarmDispatched = new Set<string>();
const inFlightR2Copies = new Set<string>();

async function copyFileToR2InBackground(
  fileId: string,
  r2: R2Bucket,
  clientEmail?: string,
  privateKey?: string
): Promise<void> {
  if (inFlightR2Copies.has(fileId)) return;
  inFlightR2Copies.add(fileId);

  try {
    const existing = await r2.head(fileId);
    if (existing) {
      return;
    }

    if (!clientEmail || !privateKey) return;
    const accessToken = await getGoogleAccessToken(clientEmail, privateKey);
    const driveRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` }
      }
    );

    if (driveRes.ok && driveRes.body) {
      await r2.put(fileId, driveRes.body, {
        httpMetadata: {
          contentType: driveRes.headers.get('Content-Type') || 'video/mp4'
        }
      });
      console.log(`[R2 Background Copy] Successfully copied ${fileId} to R2 bucket`);
    }
  } catch (err: any) {
    console.warn(`[R2 Background Copy failed for ${fileId}]`, err?.message);
  } finally {
    inFlightR2Copies.delete(fileId);
  }
}

async function getFileSize(fileId: string, cache: Cache): Promise<number | undefined> {
  const mem = fileSizeCache.get(fileId);
  if (mem) return mem;

  try {
    const sizeReq = new Request(`https://cinestream-cache.internal/filesize/${fileId}`, { method: 'GET' });
    const cached = await cache.match(sizeReq);
    if (cached) {
      const text = await cached.text();
      const parsed = parseInt(text, 10);
      if (!isNaN(parsed) && parsed > 0) {
        fileSizeCache.set(fileId, parsed);
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[getFileSize error]', err);
  }
  return undefined;
}

function setFileSize(fileId: string, size: number, cache: Cache, ctx?: ExecutionContext): void {
  if (!size || size <= 0) return;
  fileSizeCache.set(fileId, size);
  const cacheTask = (async () => {
    try {
      const sizeReq = new Request(`https://cinestream-cache.internal/filesize/${fileId}`, { method: 'GET' });
      const sizeRes = new Response(size.toString(), {
        status: 200,
        headers: {
          'Content-Type': 'text/plain',
          'Cache-Control': 'public, max-age=86400, s-maxage=86400'
        }
      });
      await cache.put(sizeReq, sizeRes);
    } catch (err) {
      console.warn('[setFileSize cache.put error]', err);
    }
  })();
  if (ctx) {
    ctx.waitUntil(cacheTask);
  }
}

async function triggerTailCache(
  fileId: string,
  totalSize: number,
  clientEmail?: string,
  privateKey?: string,
  cache?: Cache,
  r2?: R2Bucket,
  ctx?: ExecutionContext
): Promise<void> {
  if (totalSize <= FIRST_CHUNK_SIZE) return;
  const tailIndex = getChunkIndexForByte(totalSize - 1);
  if (tailIndex <= 0) return;
  const bounds = getChunkBounds(tailIndex);
  await fetchAndCacheChunk(fileId, bounds.start, bounds.end, clientEmail, privateKey, cache, true, r2, ctx);
}

export type CacheStatus = 'HIT' | 'PREFETCH' | 'MISS';

export interface ChunkResult {
  data: ArrayBuffer;
  totalSize?: number;
  contentType?: string;
  cacheStatus: CacheStatus;
}

// In-flight fetch deduplication map per isolate to prevent duplicate origin requests
const inFlightFetches = new Map<string, Promise<ChunkResult | null>>();

function base64UrlEncode(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function pemToBinary(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\\n/g, '')
    .replace(/\s+/g, '');
  const raw = atob(b64);
  const u8 = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    u8[i] = raw.charCodeAt(i);
  }
  return u8.buffer;
}

async function getGoogleAccessToken(clientEmail: string, privateKeyPem: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);

  // 1. Check in-memory token (with 5-minute pre-expiry buffer)
  if (cachedToken && cachedToken.expiresAt > now + 300) {
    return cachedToken.token;
  }

  // 2. Return active in-flight refresh promise if one is already running
  if (inFlightTokenRefresh) {
    return inFlightTokenRefresh;
  }

  inFlightTokenRefresh = (async () => {
    // 3. Check Cache API (so cold isolates in the same PoP skip expensive signing and exchange)
    const cache = caches.default;
    const tokenCacheKey = new Request('https://cinestream-cache.internal/oauth/google-token', { method: 'GET' });
    try {
      const cachedRes = await cache.match(tokenCacheKey);
      if (cachedRes) {
        const data = await cachedRes.json() as { token: string; expiresAt: number };
        if (data && data.token && data.expiresAt > now + 300) {
          cachedToken = data;
          return data.token;
        }
      }
    } catch (err) {
      console.warn('[Token Cache match error]', err);
    }

    // 4. Sign JWT and exchange with Google OAuth endpoint
    const pkcs8Der = pemToBinary(privateKeyPem);
    const cryptoKey = await crypto.subtle.importKey(
      'pkcs8',
      pkcs8Der,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign']
    );

    const header = base64UrlEncode(new TextEncoder().encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
    const claim = base64UrlEncode(new TextEncoder().encode(JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/drive.readonly',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now
    })));

    const signData = new TextEncoder().encode(`${header}.${claim}`);
    const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, signData);
    const jwt = `${header}.${claim}.${base64UrlEncode(signature)}`;

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`
    });

    const json: any = await res.json();
    if (!json.access_token) {
      throw new Error('Failed to get Google access token: ' + JSON.stringify(json));
    }

    const expiresAt = now + (json.expires_in || 3600);
    cachedToken = {
      token: json.access_token,
      expiresAt
    };

    // Store in Cache API for other isolates with 5-minute pre-expiry buffer
    try {
      const toCache = new Response(JSON.stringify(cachedToken), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${Math.max(60, (json.expires_in || 3600) - 300)}`
        }
      });
      await cache.put(tokenCacheKey, toCache);
    } catch (err) {
      console.warn('[Token Cache put error]', err);
    }

    return cachedToken.token;
  })();

  try {
    return await inFlightTokenRefresh;
  } finally {
    inFlightTokenRefresh = null;
  }
}

interface FetchDriveResult {
  status: number;
  data?: ArrayBuffer;
  totalSize?: number;
  contentType?: string;
  error?: string;
  fromR2?: boolean;
}

async function fetchChunkFromOrigin(
  fileId: string,
  start: number,
  end: number,
  clientEmail?: string,
  privateKey?: string,
  r2?: R2Bucket
): Promise<FetchDriveResult> {
  // 1. Try R2 bucket first if configured
  if (r2) {
    try {
      const r2Obj = await r2.get(fileId, {
        range: { offset: start, length: end - start + 1 }
      });
      if (r2Obj) {
        const data = await r2Obj.arrayBuffer();
        return {
          status: 206,
          data,
          totalSize: r2Obj.size,
          contentType: r2Obj.httpMetadata?.contentType || 'video/mp4',
          fromR2: true
        };
      }
    } catch (r2Err: any) {
      console.warn('[R2 fetch error]', r2Err?.message);
    }
  }

  const rangeHeader = `bytes=${start}-${end}`;

  // 2. Direct Google Drive usercontent endpoint
  const gdriveUrl = `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;
  const reqHeaders = new Headers();
  reqHeaders.set('Range', rangeHeader);
  reqHeaders.set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36');

  try {
    const driveRes = await fetch(gdriveUrl, {
      method: 'GET',
      headers: reqHeaders,
      redirect: 'follow',
    });

    const existingType = driveRes.headers.get('Content-Type') || '';
    const isHtmlAuthPage = driveRes.url.includes('accounts.google.com') || existingType.includes('text/html');

    if (!isHtmlAuthPage && (driveRes.status === 200 || driveRes.status === 206)) {
      const contentRange = driveRes.headers.get('Content-Range');
      let totalSize: number | undefined;
      if (contentRange) {
        const m = contentRange.match(/\/(\d+|\*)/);
        if (m && m[1] !== '*') totalSize = parseInt(m[1], 10);
      }
      const data = await driveRes.arrayBuffer();
      return {
        status: 206,
        data,
        totalSize: totalSize || (start + data.byteLength),
        contentType: existingType || 'video/mp4',
        fromR2: false
      };
    }
  } catch (err: any) {
    console.warn('[Direct usercontent fetch failed]', err.message);
  }

  // 3. Fallback to Google Drive API v3 (Service Account)
  if (clientEmail && privateKey) {
    try {
      const accessToken = await getGoogleAccessToken(clientEmail, privateKey);
      const apiHeaders = new Headers();
      apiHeaders.set('Authorization', `Bearer ${accessToken}`);
      apiHeaders.set('Range', rangeHeader);

      const apiRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true`,
        {
          method: 'GET',
          headers: apiHeaders
        }
      );

      if (apiRes.status === 200 || apiRes.status === 206) {
        const contentRange = apiRes.headers.get('Content-Range');
        let totalSize: number | undefined;
        if (contentRange) {
          const m = contentRange.match(/\/(\d+|\*)/);
          if (m && m[1] !== '*') totalSize = parseInt(m[1], 10);
        }
        const data = await apiRes.arrayBuffer();
        return {
          status: 206,
          data,
          totalSize: totalSize || (start + data.byteLength),
          contentType: apiRes.headers.get('Content-Type') || 'video/mp4',
          fromR2: false
        };
      } else if (apiRes.status === 429 || apiRes.status >= 500) {
        return {
          status: apiRes.status,
          error: `Google Drive API error: ${apiRes.status}`
        };
      }
    } catch (authErr: any) {
      console.error('[Service Account Failover Error]', authErr);
    }
  }

  return {
    status: 403,
    error: 'QUOTA_EXCEEDED'
  };
}

async function fetchChunkFromOriginWithRetry(
  fileId: string,
  start: number,
  end: number,
  clientEmail?: string,
  privateKey?: string,
  r2?: R2Bucket,
  attempt: number = 0
): Promise<FetchDriveResult> {
  const result = await fetchChunkFromOrigin(fileId, start, end, clientEmail, privateKey, r2);
  if ((result.status === 429 || result.status >= 500) && attempt < 1) {
    const backoffMs = 500 + Math.floor(Math.random() * 300);
    console.warn(`[Origin fetch retry] Status ${result.status} on ${fileId} (${start}-${end}). Retrying after ${backoffMs}ms...`);
    await new Promise(resolve => setTimeout(resolve, backoffMs));
    return fetchChunkFromOriginWithRetry(fileId, start, end, clientEmail, privateKey, r2, attempt + 1);
  }
  return result;
}

async function fetchAndCacheChunk(
  fileId: string,
  start: number,
  end: number,
  clientEmail?: string,
  privateKey?: string,
  cache?: Cache,
  isPrefetch: boolean = false,
  r2?: R2Bucket,
  ctx?: ExecutionContext
): Promise<ChunkResult | null> {
  const cacheKeyUrl = `https://cinestream-cache.internal/chunk/${fileId}/${start}-${end}`;
  const cacheKey = new Request(cacheKeyUrl, { method: 'GET' });
  const activeCache = cache || caches.default;

  // Check if cached first
  try {
    const cached = await activeCache.match(cacheKey);
    if (cached) {
      const data = await cached.arrayBuffer();
      const headerSize = cached.headers.get('X-Total-Size');
      const totalSize = headerSize ? parseInt(headerSize, 10) : undefined;
      const wasPrefetched = cached.headers.get('X-Prefetched') === 'true';
      return {
        data,
        totalSize,
        cacheStatus: wasPrefetched ? 'PREFETCH' : 'HIT'
      };
    }
  } catch (e) {
    console.warn('[Cache match error]', e);
  }

  // Check in-flight promise to dedupe simultaneous requests across the isolate
  const existingPromise = inFlightFetches.get(cacheKeyUrl);
  if (existingPromise) {
    return existingPromise;
  }

  const fetchPromise = (async (): Promise<ChunkResult | null> => {
    const originResult = await fetchChunkFromOriginWithRetry(fileId, start, end, clientEmail, privateKey, r2);
    if (!originResult.data || originResult.status >= 400) {
      return null;
    }

    const chunkData = originResult.data;
    const totalSize = originResult.totalSize;

    // Feature-flagged: if R2 is configured and chunk came from Drive origin, trigger background copy to R2
    if (r2 && !originResult.fromR2 && ctx) {
      ctx.waitUntil(copyFileToR2InBackground(fileId, r2, clientEmail, privateKey));
    }

    // Cache the chunk for 7 days immutable
    try {
      const toCache = new Response(chunkData, {
        status: 200,
        headers: {
          'Content-Type': 'application/octet-stream',
          'Cache-Control': 'public, max-age=604800, s-maxage=604800, immutable',
          'X-Total-Size': totalSize ? totalSize.toString() : '',
          'X-Chunk-Start': start.toString(),
          'X-Chunk-End': (start + chunkData.byteLength - 1).toString(),
          'X-Prefetched': isPrefetch ? 'true' : 'false'
        }
      });
      await activeCache.put(cacheKey, toCache);
    } catch (err) {
      console.warn('[Cache put error in fetchAndCacheChunk]', err);
    }

    return {
      data: chunkData,
      totalSize,
      contentType: originResult.contentType,
      cacheStatus: isPrefetch ? 'PREFETCH' : 'MISS'
    };
  })();

  inFlightFetches.set(cacheKeyUrl, fetchPromise);
  try {
    return await fetchPromise;
  } finally {
    inFlightFetches.delete(cacheKeyUrl);
  }
}

async function triggerReadAhead(
  fileId: string,
  currentChunkIndex: number,
  totalSize: number | undefined,
  clientEmail?: string,
  privateKey?: string,
  r2?: R2Bucket,
  ctx?: ExecutionContext
): Promise<void> {
  const cache = caches.default;
  const targetIndices = [currentChunkIndex + 1, currentChunkIndex + 2];

  const fetchTasks = targetIndices.map(async (idx) => {
    const bounds = getChunkBounds(idx);
    const start = bounds.start;
    const end = bounds.end;

    // Skip if beyond known file end
    if (totalSize && start >= totalSize) {
      return;
    }

    const cacheKeyUrl = `https://cinestream-cache.internal/chunk/${fileId}/${start}-${end}`;
    const cacheKey = new Request(cacheKeyUrl, { method: 'GET' });

    // Skip if already in-flight
    if (inFlightFetches.has(cacheKeyUrl)) {
      return;
    }

    // Skip if already cached
    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        return;
      }
    } catch {}

    // Fetch and cache in background with isPrefetch = true
    await fetchAndCacheChunk(fileId, start, end, clientEmail, privateKey, cache, true, r2, ctx);
  });

  await Promise.all(fetchTasks);
}

async function warmFile(
  fileId: string,
  env: Env,
  cache: Cache = caches.default,
  ctx?: ExecutionContext
): Promise<{ success: boolean; fileId: string; totalSize?: number }> {
  const clientEmail = env.GOOGLE_CLIENT_EMAIL || env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  try {
    // 1. Fetch & cache chunk 0 (512 KB)
    const chunk0 = await fetchAndCacheChunk(
      fileId,
      0,
      FIRST_CHUNK_SIZE - 1,
      clientEmail,
      env.GOOGLE_PRIVATE_KEY,
      cache,
      true,
      env.R2_BUCKET,
      ctx
    );

    let totalSize = chunk0?.totalSize || (await getFileSize(fileId, cache));
    if (totalSize && totalSize > 0) {
      setFileSize(fileId, totalSize, cache);
      // 2. Fetch & cache tail chunk where moov frequently sits
      await triggerTailCache(fileId, totalSize, clientEmail, env.GOOGLE_PRIVATE_KEY, cache, env.R2_BUCKET, ctx);
    }

    return { success: !!chunk0, fileId, totalSize };
  } catch (err) {
    console.warn(`[warmFile failed for ${fileId}]`, err);
    return { success: false, fileId };
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const requestOrigin = request.headers.get('Origin');

    // 1. CORS Preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': requestOrigin || '*',
          'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
          'Access-Control-Allow-Headers': 'Range, Content-Type, Authorization, Accept-Encoding, Origin, User-Agent, X-Cache-Status',
          'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges, Content-Type, Content-Disposition, X-Cache-Status',
          'Timing-Allow-Origin': '*',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    // 2. Health check
    if (url.pathname === '/health') {
      return new Response(JSON.stringify({
        status: 'ok',
        service: 'SCOOP+ Cloudflare Edge Chunk-Caching Proxy',
        authConfigured: !!((env.GOOGLE_CLIENT_EMAIL || env.GOOGLE_SERVICE_ACCOUNT_EMAIL) && env.GOOGLE_PRIVATE_KEY),
        firstChunkKB: FIRST_CHUNK_SIZE / 1024,
        standardChunkMB: (STANDARD_CHUNK_SIZE / (1024 * 1024)).toFixed(1),
        timestamp: new Date().toISOString()
      }), {
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    // 3. /warm endpoint for instant pre-warming (chunk 0 + tail)
    if (url.pathname === '/warm') {
      const targetId = url.searchParams.get('id') || url.searchParams.get('fileId');
      if (!targetId) {
        return new Response(JSON.stringify({ error: 'Missing file id. Use /warm?id=GOOGLE_DRIVE_FILE_ID' }), {
          status: 400,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': requestOrigin || '*'
          }
        });
      }

      const warmResult = await warmFile(targetId, env, cache, ctx);
      return new Response(JSON.stringify({
        status: warmResult.success ? 'warmed' : 'failed',
        fileId: targetId,
        totalSize: warmResult.totalSize,
        timestamp: new Date().toISOString()
      }), {
        status: warmResult.success ? 200 : 502,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': requestOrigin || '*',
          'Access-Control-Allow-Methods': 'GET, OPTIONS',
          'Cache-Control': 'no-cache'
        }
      });
    }

    // 4. Extract File ID
    let fileId = url.searchParams.get('id') || url.searchParams.get('fileId');
    if (!fileId) {
      const match = url.pathname.match(/\/(?:stream|file)\/([a-zA-Z0-9_-]+)/);
      if (match) {
        fileId = match[1];
      }
    }

    if (!fileId) {
      return new Response(JSON.stringify({
        error: 'Missing file id. Use /stream?id=GOOGLE_DRIVE_FILE_ID'
      }), {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    const rangeHeader = request.headers.get('Range');
    const clientEmail = env.GOOGLE_CLIENT_EMAIL || env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    const cache = caches.default;

    let totalSize = (await getFileSize(fileId, cache)) || 0;

    // On first request for a file, trigger tail/moov pre-caching if totalSize is already known
    if (totalSize > 0 && !tailPrewarmDispatched.has(fileId)) {
      tailPrewarmDispatched.add(fileId);
      ctx.waitUntil(triggerTailCache(fileId, totalSize, clientEmail, env.GOOGLE_PRIVATE_KEY, cache, env.R2_BUCKET, ctx));
    }

    // Parse requested byte range (supports open-ended, sub-slices, and suffix ranges)
    let reqStart = 0;
    let reqEnd: number | undefined;

    if (rangeHeader) {
      const suffixMatch = rangeHeader.match(/bytes=-(\d+)/);
      if (suffixMatch) {
        const suffixLength = parseInt(suffixMatch[1], 10);
        if (!totalSize) {
          // Discover totalSize by querying chunk 0
          const chunk0 = await fetchAndCacheChunk(fileId, 0, FIRST_CHUNK_SIZE - 1, clientEmail, env.GOOGLE_PRIVATE_KEY, cache, false, env.R2_BUCKET, ctx);
          totalSize = chunk0?.totalSize || (await getFileSize(fileId, cache)) || 0;
          if (totalSize > 0) {
            setFileSize(fileId, totalSize, cache, ctx);
            if (!tailPrewarmDispatched.has(fileId)) {
              tailPrewarmDispatched.add(fileId);
              ctx.waitUntil(triggerTailCache(fileId, totalSize, clientEmail, env.GOOGLE_PRIVATE_KEY, cache, env.R2_BUCKET, ctx));
            }
          }
        }
        if (totalSize > 0) {
          reqStart = Math.max(0, totalSize - suffixLength);
          reqEnd = totalSize - 1;
        } else {
          reqStart = 0;
        }
      } else {
        const match = rangeHeader.match(/bytes=(\d+)-(\d*)/);
        if (match) {
          reqStart = parseInt(match[1], 10);
          if (match[2]) {
            reqEnd = parseInt(match[2], 10);
          }
        }
      }
    }

    // Determine target range
    let actualStart = reqStart;
    let actualEnd: number;

    if (reqEnd === undefined) {
      // Open-ended range (e.g. bytes=0- or bytes=524288-)
      // Serve the current chunk's bounds
      const startChunkIdx = getChunkIndexForByte(actualStart);
      const startBounds = getChunkBounds(startChunkIdx);
      actualEnd = startBounds.end;
      if (totalSize > 0) {
        actualEnd = Math.min(actualEnd, totalSize - 1);
      }
    } else {
      actualEnd = reqEnd;
      if (totalSize > 0) {
        actualEnd = Math.min(actualEnd, totalSize - 1);
      }
    }

    // 416 Range Not Satisfiable check
    if (totalSize > 0 && actualStart >= totalSize) {
      return new Response(null, {
        status: 416,
        headers: {
          'Content-Range': `bytes */${totalSize}`,
          'Access-Control-Allow-Origin': requestOrigin || '*',
          'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges',
          'Accept-Ranges': 'bytes'
        }
      });
    }

    const startChunkIndex = getChunkIndexForByte(actualStart);
    const endChunkIndex = getChunkIndexForByte(actualEnd);

    let responseBytes: ArrayBuffer;
    let finalCacheStatus: CacheStatus = 'MISS';

    // Single chunk case (fast path - 95%+ of requests)
    if (startChunkIndex === endChunkIndex) {
      const bounds = getChunkBounds(startChunkIndex);
      const cacheKeyUrl = `https://cinestream-cache.internal/chunk/${fileId}/${bounds.start}-${bounds.end}`;
      const cacheKey = new Request(cacheKeyUrl, { method: 'GET' });

      let chunkData: ArrayBuffer | null = null;
      try {
        const cached = await cache.match(cacheKey);
        if (cached) {
          chunkData = await cached.arrayBuffer();
          const headerSize = cached.headers.get('X-Total-Size');
          if (headerSize) {
            totalSize = parseInt(headerSize, 10);
            setFileSize(fileId, totalSize, cache, ctx);
            if (!tailPrewarmDispatched.has(fileId)) {
              tailPrewarmDispatched.add(fileId);
              ctx.waitUntil(triggerTailCache(fileId, totalSize, clientEmail, env.GOOGLE_PRIVATE_KEY, cache, env.R2_BUCKET, ctx));
            }
          }
          finalCacheStatus = cached.headers.get('X-Prefetched') === 'true' ? 'PREFETCH' : 'HIT';
        }
      } catch (e) {
        console.warn('[Cache match error]', e);
      }

      if (!chunkData) {
        // Parallel origin fetch: chunk N and read-ahead chunks concurrently
        const readAheadPromise = triggerReadAhead(fileId, startChunkIndex, totalSize, clientEmail, env.GOOGLE_PRIVATE_KEY, env.R2_BUCKET, ctx);
        ctx.waitUntil(readAheadPromise);

        const fetchRes = await fetchAndCacheChunk(
          fileId,
          bounds.start,
          bounds.end,
          clientEmail,
          env.GOOGLE_PRIVATE_KEY,
          cache,
          false,
          env.R2_BUCKET,
          ctx
        );

        if (!fetchRes || !fetchRes.data) {
          return new Response(JSON.stringify({
            error: 'Failed to fetch video chunk from storage',
            fileId
          }), {
            status: 502,
            headers: {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': '*'
            }
          });
        }

        chunkData = fetchRes.data;
        finalCacheStatus = fetchRes.cacheStatus;
        if (fetchRes.totalSize) {
          totalSize = fetchRes.totalSize;
          setFileSize(fileId, totalSize, cache, ctx);
          if (!tailPrewarmDispatched.has(fileId)) {
            tailPrewarmDispatched.add(fileId);
            ctx.waitUntil(triggerTailCache(fileId, totalSize, clientEmail, env.GOOGLE_PRIVATE_KEY, cache, env.R2_BUCKET, ctx));
          }
        }
      } else {
        ctx.waitUntil(triggerReadAhead(fileId, startChunkIndex, totalSize, clientEmail, env.GOOGLE_PRIVATE_KEY, env.R2_BUCKET, ctx));
      }

      if (!totalSize) {
        totalSize = bounds.start + chunkData.byteLength;
      }

      const sliceOffsetStart = Math.max(0, actualStart - bounds.start);
      const sliceOffsetEnd = Math.min(chunkData.byteLength, (actualEnd - bounds.start) + 1);
      responseBytes = chunkData.slice(sliceOffsetStart, sliceOffsetEnd);
    } else {
      // Multi-chunk spanning case: stitch multiple chunks across boundaries
      const chunkPromises = [];
      for (let idx = startChunkIndex; idx <= endChunkIndex; idx++) {
        const b = getChunkBounds(idx);
        chunkPromises.push(fetchAndCacheChunk(fileId, b.start, b.end, clientEmail, env.GOOGLE_PRIVATE_KEY, cache, false, env.R2_BUCKET, ctx));
      }

      // Also trigger read-ahead beyond endChunkIndex
      ctx.waitUntil(triggerReadAhead(fileId, endChunkIndex, totalSize, clientEmail, env.GOOGLE_PRIVATE_KEY, env.R2_BUCKET, ctx));

      const chunkResults = await Promise.all(chunkPromises);
      const totalRequestedBytes = Math.max(0, actualEnd - actualStart + 1);
      const stitched = new Uint8Array(totalRequestedBytes);

      let anyMiss = false;
      let allPrefetch = true;

      for (let i = 0; i < chunkResults.length; i++) {
        const idx = startChunkIndex + i;
        const b = getChunkBounds(idx);
        const res = chunkResults[i];
        if (!res || !res.data) {
          return new Response(JSON.stringify({ error: 'Failed to fetch chunk span', fileId }), {
            status: 502,
            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
          });
        }

        if (res.cacheStatus === 'MISS') {
          anyMiss = true;
          allPrefetch = false;
        } else if (res.cacheStatus !== 'PREFETCH') {
          allPrefetch = false;
        }

        const u8 = new Uint8Array(res.data);
        const overlapStart = Math.max(actualStart, b.start);
        const overlapEnd = Math.min(actualEnd, b.start + u8.byteLength - 1);

        if (overlapStart <= overlapEnd) {
          const sliceFromChunk = u8.subarray(overlapStart - b.start, overlapEnd - b.start + 1);
          const targetOffset = overlapStart - actualStart;
          stitched.set(sliceFromChunk, targetOffset);
        }

        if (res.totalSize) {
          totalSize = res.totalSize;
          setFileSize(fileId, totalSize, cache, ctx);
          if (!tailPrewarmDispatched.has(fileId)) {
            tailPrewarmDispatched.add(fileId);
            ctx.waitUntil(triggerTailCache(fileId, totalSize, clientEmail, env.GOOGLE_PRIVATE_KEY, cache, env.R2_BUCKET, ctx));
          }
        }
      }

      finalCacheStatus = anyMiss ? 'MISS' : (allPrefetch ? 'PREFETCH' : 'HIT');
      responseBytes = stitched.buffer as ArrayBuffer;
    }

    if (!totalSize) {
      totalSize = actualEnd + 1;
    }

    // Step D: Return HTTP 206 Partial Content with correct headers
    const responseHeaders = new Headers();
    const origin = requestOrigin || '*';
    responseHeaders.set('Access-Control-Allow-Origin', origin);
    responseHeaders.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    responseHeaders.set('Access-Control-Allow-Headers', 'Range, Content-Type, Authorization, Accept-Encoding, Origin, User-Agent, X-Cache-Status');
    responseHeaders.set('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges, Content-Type, Content-Disposition, X-Cache-Status');
    responseHeaders.set('Timing-Allow-Origin', '*');
    responseHeaders.set('Cross-Origin-Resource-Policy', 'cross-origin');
    responseHeaders.set('Accept-Ranges', 'bytes');
    responseHeaders.set('Content-Type', 'video/mp4');
    responseHeaders.set('Content-Disposition', 'inline');
    responseHeaders.set('Content-Range', `bytes ${actualStart}-${actualEnd}/${totalSize}`);
    responseHeaders.set('Content-Length', responseBytes.byteLength.toString());
    responseHeaders.set('Cache-Control', 'public, max-age=604800, immutable');
    responseHeaders.set('X-Cache-Status', finalCacheStatus);

    return new Response(responseBytes, {
      status: 206,
      headers: responseHeaders
    });
  },

  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    const rawList = env.POPULAR_FILE_IDS || '';
    const fileIds = rawList
      .split(',')
      .map(id => id.trim())
      .filter(Boolean);

    if (fileIds.length === 0) {
      console.log('[Scheduled Warm] No popular file IDs configured in env.POPULAR_FILE_IDS');
      return;
    }

    console.log(`[Scheduled Warm] Warming ${fileIds.length} popular files...`);

    // Respect Drive API quotas with sequential rate-limited warming
    for (const fileId of fileIds) {
      await warmFile(fileId, env, caches.default, ctx);
      // Small pause between files to prevent bursts and stay well within Drive rate limits
      await new Promise(resolve => setTimeout(resolve, 300));
    }

    console.log('[Scheduled Warm] Completed warming popular file set');
  }
};
