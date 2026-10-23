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
}

// 2 MB chunk size for steady playback, with a 1 MB fast lead chunk for sub-second startup
const CHUNK_SIZE = 2 * 1024 * 1024;
const FIRST_CHUNK_SIZE = 1 * 1024 * 1024;

function getChunkBounds(reqStart: number): { chunkStart: number; chunkEnd: number; chunkIndex: number } {
  if (reqStart < FIRST_CHUNK_SIZE) {
    return { chunkStart: 0, chunkEnd: FIRST_CHUNK_SIZE - 1, chunkIndex: 0 };
  }
  const subOffset = reqStart - FIRST_CHUNK_SIZE;
  const subIndex = Math.floor(subOffset / CHUNK_SIZE);
  const chunkStart = FIRST_CHUNK_SIZE + subIndex * CHUNK_SIZE;
  const chunkEnd = chunkStart + CHUNK_SIZE - 1;
  return { chunkStart, chunkEnd, chunkIndex: subIndex + 1 };
}

// Global cached OAuth token
let cachedToken: { token: string; expiresAt: number } | null = null;

// In-memory total size cache for rapid metadata resolution
const fileSizeCache = new Map<string, number>();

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

  if (cachedToken && cachedToken.expiresAt > now + 300) {
    return cachedToken.token;
  }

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

  cachedToken = {
    token: json.access_token,
    expiresAt: now + (json.expires_in || 3600)
  };

  return cachedToken.token;
}

interface FetchDriveResult {
  status: number;
  data?: ArrayBuffer;
  totalSize?: number;
  contentType?: string;
  error?: string;
}

async function fetchChunkFromDrive(
  fileId: string,
  start: number,
  end: number,
  clientEmail?: string,
  privateKey?: string
): Promise<FetchDriveResult> {
  const rangeHeader = `bytes=${start}-${end}`;

  // 1. Primary High-Speed Path: Authenticated Google Drive API v3 (Direct binary stream, zero HTML virus-warning redirects)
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
          contentType: apiRes.headers.get('Content-Type') || 'video/mp4'
        };
      }
    } catch (authErr: any) {
      console.warn('[Service Account API Error, falling back to direct]', authErr.message);
    }
  }

  // 2. Fallback: Direct Google Drive usercontent endpoint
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
        contentType: existingType || 'video/mp4'
      };
    }
  } catch (err: any) {
    console.warn('[Direct usercontent fetch failed]', err.message);
  }

  return {
    status: 403,
    error: 'QUOTA_EXCEEDED'
  };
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
          'Access-Control-Allow-Headers': 'Range, Content-Type, Authorization, Accept-Encoding, Origin, User-Agent',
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
        chunkSizeMB: (CHUNK_SIZE / (1024 * 1024)).toFixed(1),
        timestamp: new Date().toISOString()
      }), {
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    // 3. Extract File ID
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

    // Parse requested byte range (defaults to 0 if none provided)
    let reqStart = 0;
    let reqEnd: number | undefined;

    if (rangeHeader) {
      const match = rangeHeader.match(/bytes=(\d+)-(\d*)/);
      if (match) {
        reqStart = parseInt(match[1], 10);
        if (match[2]) {
          reqEnd = parseInt(match[2], 10);
        }
      }
    }

    // Calculate aligned chunk bounds with 1 MB fast lead chunk for sub-second startup
    const { chunkStart, chunkEnd, chunkIndex } = getChunkBounds(reqStart);

    // Unique edge cache key for this exact chunk
    const cacheKeyUrl = `https://cinestream-cache.internal/chunk/${fileId}/${chunkStart}-${chunkEnd}`;
    const cacheKey = new Request(cacheKeyUrl, { method: 'GET' });

    let chunkData: ArrayBuffer | null = null;
    let totalSize = fileSizeCache.get(fileId) || 0;
    let isCacheHit = false;

    // Step A: Check Cloudflare Edge Cache
    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        chunkData = await cached.arrayBuffer();
        const headerSize = cached.headers.get('X-Total-Size');
        if (headerSize) {
          totalSize = parseInt(headerSize, 10);
          fileSizeCache.set(fileId, totalSize);
        }
        isCacheHit = true;
      }
    } catch (e) {
      console.warn('[Cache match error]', e);
    }

    // Step B: Cache MISS -> Fetch chunk from Google Drive
    if (!chunkData) {
      const driveResult = await fetchChunkFromDrive(
        fileId,
        chunkStart,
        chunkEnd,
        clientEmail,
        env.GOOGLE_PRIVATE_KEY
      );

      if (!driveResult.data || driveResult.status >= 400) {
        return new Response(JSON.stringify({
          error: driveResult.error || 'Failed to fetch video chunk from storage',
          fileId
        }), {
          status: driveResult.status || 502,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        });
      }

      chunkData = driveResult.data;
      if (driveResult.totalSize) {
        totalSize = driveResult.totalSize;
        fileSizeCache.set(fileId, totalSize);
      }

      // Store in Cloudflare Edge Cache for 7 days (as a status 200 response for Cache API compatibility)
      try {
        const toCache = new Response(chunkData, {
          status: 200,
          headers: {
            'Content-Type': 'application/octet-stream',
            'Cache-Control': 'public, max-age=604800, s-maxage=604800',
            'X-Total-Size': totalSize.toString(),
            'X-Chunk-Start': chunkStart.toString(),
            'X-Chunk-End': (chunkStart + chunkData.byteLength - 1).toString()
          }
        });
        ctx.waitUntil(cache.put(cacheKey, toCache));
      } catch (cacheErr) {
        console.warn('[Cache put error]', cacheErr);
      }
    }

    // If totalSize wasn't known, estimate from chunk
    if (!totalSize) {
      totalSize = chunkStart + chunkData.byteLength;
    }

    // Step C: Slice requested bytes from chunk
    const maxPossibleEnd = totalSize ? (totalSize - 1) : (chunkStart + chunkData.byteLength - 1);
    const chunkActualEnd = Math.min(chunkStart + chunkData.byteLength - 1, maxPossibleEnd);

    // Bounded range to return
    const actualStart = Math.max(chunkStart, reqStart);
    const actualEnd = Math.min(
      chunkActualEnd,
      reqEnd !== undefined ? reqEnd : chunkActualEnd
    );

    const sliceOffsetStart = Math.max(0, actualStart - chunkStart);
    const sliceOffsetEnd = Math.min(chunkData.byteLength, (actualEnd - chunkStart) + 1);

    const responseBytes = chunkData.slice(sliceOffsetStart, sliceOffsetEnd);

    // Step D: Return HTTP 206 Partial Content with Edge Cache headers
    const responseHeaders = new Headers();
    const origin = requestOrigin || '*';
    responseHeaders.set('Access-Control-Allow-Origin', origin);
    responseHeaders.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    responseHeaders.set('Access-Control-Allow-Headers', 'Range, Content-Type, Accept-Encoding, Origin, User-Agent');
    responseHeaders.set('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges, Content-Type, Content-Disposition, X-Cache-Status');
    responseHeaders.set('Cross-Origin-Resource-Policy', 'cross-origin');
    responseHeaders.set('Accept-Ranges', 'bytes');
    responseHeaders.set('Content-Type', 'video/mp4');
    responseHeaders.set('Content-Disposition', 'inline');
    responseHeaders.set('Content-Range', `bytes ${actualStart}-${actualEnd}/${totalSize}`);
    responseHeaders.set('Content-Length', responseBytes.byteLength.toString());
    responseHeaders.set('Cache-Control', 'public, max-age=86400, s-maxage=86400');
    responseHeaders.set('X-Cache-Status', isCacheHit ? 'HIT' : 'MISS');

    return new Response(responseBytes, {
      status: 206,
      headers: responseHeaders
    });
  }
};
