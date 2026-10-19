const fs = require('fs');
const path = require('path');

const catalogPath = path.resolve(__dirname, '..', 'src', 'data', 'catalog.json');
const resultsPath = path.resolve(__dirname, '..', 'catalog_audit_results.json');

const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const CF_PROXY = 'https://cinestream-proxy.asmit-sharma.workers.dev';

// Flatten all 3,586 playable assets
const allVideos = [];
catalog.franchises.forEach(franchise => {
  franchise.seasons.forEach(season => {
    season.episodes.forEach(episode => {
      allVideos.push({
        id: episode.id,
        title: episode.cleanTitle || episode.title,
        originalTitle: episode.title,
        franchiseId: franchise.id,
        franchiseName: franchise.name,
        seasonNumber: episode.seasonNumber,
        seasonName: season.name,
        episodeNumber: episode.episodeNumber,
        filename: episode.filename,
        fileId: episode.fileId,
        streamUrl: episode.streamUrl,
        sizeMb: episode.sizeMb || Math.round((episode.sizeGb || 0) * 1024),
        isMovie: Boolean(episode.isMovie || franchise.id === 'doraemon_movies' || season.isMovie)
      });
    });
  });
});

console.log(`=======================================================`);
console.log(`🎬 OTT CATALOG EXHAUSTIVE PLAYBACK AUDIT ENGINE`);
console.log(`   Total videos in catalog to test: ${allVideos.length}`);
console.log(`=======================================================\n`);

async function probeStreamWithBytes(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      headers: {
        'Range': 'bytes=0-1024',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) OTT-Playback-Auditor/1.0'
      },
      signal: controller.signal
    });

    if (!res.ok && res.status !== 206) {
      clearTimeout(timer);
      let errorBody = '';
      try {
        errorBody = await res.text();
      } catch (_) {}
      return {
        ok: false,
        status: res.status,
        contentType: res.headers.get('content-type') || '',
        error: errorBody.slice(0, 150)
      };
    }

    // Read first chunk to verify binary video container
    let chunkLength = 0;
    let isHtml = false;
    let isJson = false;
    let magicHex = '';

    if (res.body) {
      try {
        const reader = res.body.getReader();
        const { value } = await reader.read();
        if (value && value.length > 0) {
          chunkLength = value.length;
          const buf = Buffer.from(value);
          const textPreview = buf.toString('utf8', 0, Math.min(100, buf.length));
          isHtml = textPreview.includes('<html') || textPreview.includes('<!DOCTYPE');
          isJson = textPreview.includes('{"error"');
          magicHex = buf.subarray(0, 8).toString('hex');
        }
      } catch (readErr) {
        // Stream aborted after first chunk or error
      }
    }

    clearTimeout(timer);
    controller.abort(); // Do not download the rest of the multi-megabyte stream

    const contentRange = res.headers.get('content-range') || '';
    const contentLength = res.headers.get('content-length') || '';
    const contentType = res.headers.get('content-type') || '';

    // If server returned HTML or JSON error in a 200 response, it's not a real video stream
    if (isHtml || isJson) {
      return {
        ok: false,
        status: isJson ? 403 : 200,
        contentType,
        error: isJson ? 'QUOTA_EXCEEDED_JSON' : 'HTML_NOTICE_PAGE',
        isHtml,
        isJson
      };
    }

    return {
      ok: true,
      status: res.status,
      contentType,
      contentRange,
      contentLength,
      bytesReceived: chunkLength,
      magicHex
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false,
      status: 0,
      error: err.name === 'AbortError' ? 'TIMEOUT' : err.message
    };
  }
}

async function probeDrivePreview(fileId, timeoutMs = 6000) {
  const previewUrl = `https://drive.google.com/file/d/${fileId}/preview`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(previewUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) OTT-Playback-Auditor/1.0'
      }
    });
    clearTimeout(timer);
    const contentType = res.headers.get('content-type') || '';
    // Status 200 with HTML means Google Drive preview player is ready and accessible
    return {
      ok: res.status === 200,
      status: res.status,
      contentType
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false,
      status: 0,
      error: err.name === 'AbortError' ? 'TIMEOUT' : err.message
    };
  }
}

async function auditSingleVideo(item) {
  const fileId = item.fileId;
  const cfUrl = `${CF_PROXY}/stream?id=${fileId}`;
  const gdriveUrl = `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;

  // 1. Primary: Cloudflare Stream Proxy
  let cf = await probeStreamWithBytes(cfUrl);

  // If timeout on CF, retry once with slightly longer timeout
  if (!cf.ok && cf.error === 'TIMEOUT') {
    await new Promise(r => setTimeout(r, 400));
    cf = await probeStreamWithBytes(cfUrl, 10000);
  }

  if (cf.ok) {
    return {
      id: item.id,
      title: item.title,
      franchiseId: item.franchiseId,
      franchiseName: item.franchiseName,
      seasonNumber: item.seasonNumber,
      episodeNumber: item.episodeNumber,
      filename: item.filename,
      fileId: item.fileId,
      status: 'PASSED',
      streamTier: 'CF_PROXY_STREAM',
      httpStatus: cf.status,
      contentType: cf.contentType,
      contentRange: cf.contentRange,
      contentLength: cf.contentLength,
      magicHex: cf.magicHex,
      sizeMb: item.sizeMb
    };
  }

  // 2. Secondary: Direct Google Drive Stream
  let gd = await probeStreamWithBytes(gdriveUrl);
  if (gd.ok) {
    return {
      id: item.id,
      title: item.title,
      franchiseId: item.franchiseId,
      franchiseName: item.franchiseName,
      seasonNumber: item.seasonNumber,
      episodeNumber: item.episodeNumber,
      filename: item.filename,
      fileId: item.fileId,
      status: 'PASSED',
      streamTier: 'DIRECT_GDRIVE_STREAM',
      httpStatus: gd.status,
      contentType: gd.contentType,
      contentRange: gd.contentRange,
      contentLength: gd.contentLength,
      magicHex: gd.magicHex,
      sizeMb: item.sizeMb
    };
  }

  // 3. Fallback: Google Drive Preview Player Embed
  let prev = await probeDrivePreview(fileId);
  if (prev.ok) {
    return {
      id: item.id,
      title: item.title,
      franchiseId: item.franchiseId,
      franchiseName: item.franchiseName,
      seasonNumber: item.seasonNumber,
      episodeNumber: item.episodeNumber,
      filename: item.filename,
      fileId: item.fileId,
      status: 'FALLBACK_PREVIEW',
      streamTier: 'GDRIVE_PREVIEW_PLAYER',
      httpStatus: prev.status,
      contentType: prev.contentType,
      errorDetail: `CF: ${cf.status} (${cf.error || cf.contentType}) | GD: ${gd.status} (${gd.error || gd.contentType})`,
      sizeMb: item.sizeMb
    };
  }

  // 4. Failed: Unavailable across all endpoints
  return {
    id: item.id,
    title: item.title,
    franchiseId: item.franchiseId,
    franchiseName: item.franchiseName,
    seasonNumber: item.seasonNumber,
    episodeNumber: item.episodeNumber,
    filename: item.filename,
    fileId: item.fileId,
    status: 'FAILED',
    streamTier: 'NONE',
    httpStatus: cf.status || gd.status || prev.status,
    errorDetail: `CF: ${cf.status} (${cf.error || ''}) | GD: ${gd.status} (${gd.error || ''}) | Prev: ${prev.status} (${prev.error || ''})`,
    sizeMb: item.sizeMb
  };
}

// Concurrency pool runner
async function runFullAudit(concurrency = 16) {
  const startTime = Date.now();
  const results = [];
  let index = 0;
  let passedCount = 0;
  let fallbackCount = 0;
  let failedCount = 0;

  async function worker() {
    while (index < allVideos.length) {
      const currentIndex = index++;
      const item = allVideos[currentIndex];
      const res = await auditSingleVideo(item);
      results[currentIndex] = res;

      if (res.status === 'PASSED') passedCount++;
      else if (res.status === 'FALLBACK_PREVIEW') fallbackCount++;
      else failedCount++;

      const processed = currentIndex + 1;
      if (processed % 50 === 0 || processed === allVideos.length) {
        const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);
        const rate = (processed / elapsedSec).toFixed(1);
        console.log(`[${processed}/${allVideos.length}] (${((processed/allVideos.length)*100).toFixed(1)}%) ` +
                    `Passed: ${passedCount} | Fallback: ${fallbackCount} | Failed: ${failedCount} | ` +
                    `Speed: ${rate} vids/sec | Elapsed: ${elapsedSec}s`);
        
        // Save intermediate results
        fs.writeFileSync(resultsPath, JSON.stringify({
          total: allVideos.length,
          processed,
          passedCount,
          fallbackCount,
          failedCount,
          updatedAt: new Date().toISOString(),
          results: results.filter(Boolean)
        }, null, 2));
      }
    }
  }

  const workers = Array.from({ length: concurrency }, () => worker());
  await Promise.all(workers);

  const totalTimeSec = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n=======================================================`);
  console.log(`🏁 AUDIT COMPLETED in ${totalTimeSec}s`);
  console.log(`   Total Tested:    ${results.length}`);
  console.log(`   Passed (Direct): ${passedCount} (${((passedCount/results.length)*100).toFixed(2)}%)`);
  console.log(`   Fallback Player: ${fallbackCount} (${((fallbackCount/results.length)*100).toFixed(2)}%)`);
  console.log(`   Failed:          ${failedCount} (${((failedCount/results.length)*100).toFixed(2)}%)`);
  console.log(`=======================================================\n`);

  // Final write
  fs.writeFileSync(resultsPath, JSON.stringify({
    total: allVideos.length,
    processed: results.length,
    passedCount,
    fallbackCount,
    failedCount,
    durationSeconds: parseFloat(totalTimeSec),
    completedAt: new Date().toISOString(),
    results
  }, null, 2));
}

runFullAudit(16).catch(err => {
  console.error('Fatal audit failure:', err);
  process.exit(1);
});
