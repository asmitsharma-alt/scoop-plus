/**
 * CineStream / SCOOP+ OTT - Cloudflare Worker Edge Streaming Proxy
 * 
 * Proxies Google Drive video files with:
 * 1. Dual-Path Streaming: Direct edge proxy + Google Service Account v3 fallback
 * 2. Automatic Quota Bypass: Seamlessly switches to authenticated Drive API v3 on quota limits
 * 3. Full HTTP Range Request (206 Partial Content) support for scrubbing & seeking
 * 4. Permissive CORS headers (Access-Control-Allow-Origin: *)
 * 5. In-memory access token caching with zero cold-start overhead
 */

export interface Env {
  GOOGLE_CLIENT_EMAIL?: string;
  GOOGLE_SERVICE_ACCOUNT_EMAIL?: string;
  GOOGLE_PRIVATE_KEY?: string;
}

// Global cached OAuth token
let cachedToken: { token: string; expiresAt: number } | null = null;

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

  // Return cached token if valid for at least 5 more minutes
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

function buildStreamHeaders(originalHeaders: Headers, existingType: string | null, requestOrigin?: string | null): Headers {
  const headers = new Headers(originalHeaders);

  // Strip restrictive headers
  headers.delete('content-security-policy');
  headers.delete('x-content-security-policy');
  headers.delete('cross-origin-embedder-policy');
  headers.delete('cross-origin-opener-policy');
  headers.delete('cross-origin-resource-policy');
  headers.delete('x-frame-options');
  headers.delete('access-control-allow-credentials');

  // Permissive CORS and streaming headers
  const origin = requestOrigin || '*';
  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Range, Content-Type, Accept-Encoding, Origin, User-Agent');
  headers.set('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges, Content-Type, Content-Disposition');
  headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Disposition', 'inline');

  if (!existingType || (!existingType.includes('video/') && !existingType.includes('octet-stream'))) {
    headers.set('Content-Type', 'video/mp4');
  }

  return headers;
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
        service: 'SCOOP+ Cloudflare Edge Proxy',
        authConfigured: !!((env.GOOGLE_CLIENT_EMAIL || env.GOOGLE_SERVICE_ACCOUNT_EMAIL) && env.GOOGLE_PRIVATE_KEY),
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
    const hasServiceAccount = !!(clientEmail && env.GOOGLE_PRIVATE_KEY);

    // 4. Try Direct usercontent endpoint first
    const gdriveUrl = `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;
    const reqHeaders = new Headers();
    if (rangeHeader) {
      reqHeaders.set('Range', rangeHeader);
    }
    reqHeaders.set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36');

    try {
      const driveResponse = await fetch(gdriveUrl, {
        method: request.method,
        headers: reqHeaders,
        redirect: 'follow',
      });

      const existingType = driveResponse.headers.get('Content-Type') || '';
      const isHtmlAuthPage = driveResponse.url.includes('accounts.google.com') || existingType.includes('text/html');

      // If anonymous direct stream succeeded and is actual video bytes
      if (!isHtmlAuthPage && driveResponse.status >= 200 && driveResponse.status < 300) {
        return new Response(driveResponse.body, {
          status: driveResponse.status,
          statusText: driveResponse.statusText,
          headers: buildStreamHeaders(driveResponse.headers, existingType, requestOrigin),
        });
      }

      // If blocked (Quota Exceeded or Auth required), failover to Google Drive API v3
      if (hasServiceAccount) {
        try {
          const accessToken = await getGoogleAccessToken(
            clientEmail!,
            env.GOOGLE_PRIVATE_KEY!
          );

          const apiHeaders = new Headers();
          apiHeaders.set('Authorization', `Bearer ${accessToken}`);
          if (rangeHeader) {
            apiHeaders.set('Range', rangeHeader);
          }

          const apiResponse = await fetch(
            `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true`,
            {
              method: 'GET',
              headers: apiHeaders
            }
          );

          if (apiResponse.ok) {
            return new Response(apiResponse.body, {
              status: apiResponse.status,
              statusText: apiResponse.statusText,
              headers: buildStreamHeaders(apiResponse.headers, apiResponse.headers.get('Content-Type'), requestOrigin),
            });
          }
        } catch (authErr: any) {
          console.error('Service Account Failover Error:', authErr);
        }
      }

      // If no service account or failover also failed, return quota message
      return new Response(JSON.stringify({
        error: 'QUOTA_EXCEEDED',
        message: "Google Drive download quota exceeded for this file.",
        fileId
      }), {
        status: 403,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      });

    } catch (err: any) {
      return new Response(JSON.stringify({
        error: 'Failed to proxy Google Drive stream',
        details: err.message
      }), {
        status: 502,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }
  }
};
