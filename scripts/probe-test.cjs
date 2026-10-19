const fs = require('fs');
const path = require('path');

const catalogPath = path.resolve(__dirname, '..', 'src', 'data', 'catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

const CF_PROXY = 'https://cinestream-proxy.asmit-sharma.workers.dev';

async function probeUrl(url, range = 'bytes=0-1024', timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      headers: {
        'Range': range,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) OTT-Playback-Auditor/1.0'
      },
      signal: controller.signal
    });
    clearTimeout(timer);
    return {
      ok: res.ok,
      status: res.status,
      contentType: res.headers.get('content-type') || '',
      contentRange: res.headers.get('content-range') || '',
      contentLength: res.headers.get('content-length') || ''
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

async function verifyVideo(video, franchiseId) {
  const fileId = video.fileId;
  const cfUrl = `${CF_PROXY}/stream?id=${fileId}`;
  const gdriveUrl = `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;
  const previewUrl = `https://drive.google.com/file/d/${fileId}/preview`;

  // 1. Probe CF Proxy
  let cfResult = await probeUrl(cfUrl);
  if (!cfResult.ok && cfResult.error === 'TIMEOUT') {
    // Retry once
    await new Promise(r => setTimeout(r, 500));
    cfResult = await probeUrl(cfUrl, 'bytes=0-1024', 10000);
  }

  const isCfVideo = (cfResult.status === 200 || cfResult.status === 206) && 
                    cfResult.contentType.toLowerCase().includes('video');

  if (isCfVideo) {
    return {
      id: video.id,
      title: video.title || video.cleanTitle,
      fileId,
      franchiseId,
      seasonNumber: video.seasonNumber,
      episodeNumber: video.episodeNumber,
      status: 'PASSED',
      sourceType: 'CF_PROXY_STREAM',
      httpStatus: cfResult.status,
      contentType: cfResult.contentType,
      contentRange: cfResult.contentRange,
      contentLength: cfResult.contentLength,
      sizeMb: video.sizeMb || Math.round((video.sizeGb || 0) * 1024)
    };
  }

  // 2. Probe Direct Google Drive URL
  const gdResult = await probeUrl(gdriveUrl);
  const isGdVideo = (gdResult.status === 200 || gdResult.status === 206) && 
                    gdResult.contentType.toLowerCase().includes('video');

  if (isGdVideo) {
    return {
      id: video.id,
      title: video.title || video.cleanTitle,
      fileId,
      franchiseId,
      seasonNumber: video.seasonNumber,
      episodeNumber: video.episodeNumber,
      status: 'PASSED',
      sourceType: 'DIRECT_GDRIVE_STREAM',
      httpStatus: gdResult.status,
      contentType: gdResult.contentType,
      contentRange: gdResult.contentRange,
      contentLength: gdResult.contentLength,
      sizeMb: video.sizeMb || Math.round((video.sizeGb || 0) * 1024)
    };
  }

  // 3. Probe Google Drive Preview Player (Fallback embed)
  const prevResult = await probeUrl(previewUrl);
  if (prevResult.status === 200) {
    return {
      id: video.id,
      title: video.title || video.cleanTitle,
      fileId,
      franchiseId,
      seasonNumber: video.seasonNumber,
      episodeNumber: video.episodeNumber,
      status: 'FALLBACK_PREVIEW',
      sourceType: 'GDRIVE_PREVIEW_PLAYER',
      httpStatus: prevResult.status,
      contentType: prevResult.contentType,
      errorDetail: `CF: ${cfResult.status} ${cfResult.contentType || cfResult.error || ''} | GD: ${gdResult.status} ${gdResult.contentType || gdResult.error || ''}`,
      sizeMb: video.sizeMb || Math.round((video.sizeGb || 0) * 1024)
    };
  }

  // 4. Failed
  return {
    id: video.id,
    title: video.title || video.cleanTitle,
    fileId,
    franchiseId,
    seasonNumber: video.seasonNumber,
    episodeNumber: video.episodeNumber,
    status: 'FAILED',
    sourceType: 'NONE',
    httpStatus: cfResult.status || gdResult.status || prevResult.status,
    errorDetail: `CF: ${cfResult.status} (${cfResult.error || cfResult.contentType}) | GD: ${gdResult.status} (${gdResult.error || gdResult.contentType}) | Preview: ${prevResult.status} (${prevResult.error || ''})`,
    sizeMb: video.sizeMb || Math.round((video.sizeGb || 0) * 1024)
  };
}

async function runTestBatch() {
  console.log('Testing batch of 10 items across franchises...');
  const items = [];
  catalog.franchises.forEach(f => {
    f.seasons.forEach(s => {
      s.episodes.slice(0, 2).forEach(e => {
        if (items.length < 10) items.push({ ep: e, fId: f.id });
      });
    });
  });

  for (const item of items) {
    const res = await verifyVideo(item.ep, item.fId);
    console.log(`[${res.status}] ${res.franchiseId} - ${res.title} (${res.sourceType}) status=${res.httpStatus} type=${res.contentType}`);
  }
}

runTestBatch().catch(console.error);
