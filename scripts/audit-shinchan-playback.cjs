const fs = require('fs');
const https = require('https');
const http = require('http');

const cat = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));
const sm = cat.franchises.find(f => f.id === 'shinchan_movies');

const episodes = sm?.seasons[0]?.episodes || [];
const cfProxy = 'https://cinestream-proxy.asmit-sharma.workers.dev';

function checkUrl(url) {
  return new Promise((resolve) => {
    if (!url || url.startsWith('blob:') || url.includes('local-')) {
      resolve({ status: 0, ok: false, error: 'Local or placeholder ID' });
      return;
    }
    const client = url.startsWith('https') ? https : http;
    const req = client.request(url, {
      method: 'GET',
      headers: {
        'Range': 'bytes=0-1024',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    }, (res) => {
      res.on('data', () => {});
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          contentType: res.headers['content-type'],
          contentRange: res.headers['content-range'],
          ok: res.statusCode === 200 || res.statusCode === 206
        });
      });
    });

    req.on('error', (err) => resolve({ status: 0, ok: false, error: err.message }));
    req.setTimeout(8000, () => {
      req.destroy();
      resolve({ status: 0, ok: false, error: 'Timeout' });
    });
    req.end();
  });
}

async function auditAll() {
  console.log(`=== AUDITING ALL ${episodes.length} SHINCHAN MOVIES IN CUSTOM PLAYER ===\n`);
  const report = [];

  for (let i = 0; i < episodes.length; i++) {
    const ep = episodes[i];
    const isPlaceholder = ep.fileId?.startsWith('local-');

    if (isPlaceholder) {
      console.log(`[${i+1}/${episodes.length}] ⚠️ ${ep.title}`);
      console.log(`       Status: PLACEHOLDER ("${ep.fileId}") - Awaiting GDrive Upload`);
      report.push({ index: i + 1, title: ep.title, fileId: ep.fileId, playable: false, reason: 'Placeholder local- ID' });
      continue;
    }

    const workerUrl = `${cfProxy}/stream?id=${ep.fileId}`;
    const directGdriveUrl = `https://drive.usercontent.google.com/download?id=${ep.fileId}&export=download&confirm=t`;

    const wRes = await checkUrl(workerUrl);
    let playable = wRes.ok && wRes.contentType?.includes('video');
    let sourceUsed = 'Cloudflare Worker Proxy (Primary)';

    if (!playable) {
      const gRes = await checkUrl(directGdriveUrl);
      if (gRes.ok && gRes.contentType?.includes('video')) {
        playable = true;
        sourceUsed = 'Direct Google Drive (Fallback)';
      }
    }

    console.log(`[${i+1}/${episodes.length}] ${playable ? '✅' : '❌'} ${ep.title}`);
    console.log(`       Playable: ${playable} | Source: ${sourceUsed} | HTTP: ${wRes.status} | Content-Type: ${wRes.contentType || 'none'} | Range: ${wRes.contentRange || 'none'}`);

    report.push({
      index: i + 1,
      title: ep.title,
      fileId: ep.fileId,
      playable,
      sourceUsed,
      httpStatus: wRes.status,
      contentType: wRes.contentType
    });
  }

  const playableCount = report.filter(r => r.playable).length;
  console.log(`\n======================================================`);
  console.log(`PLAYBACK AUDIT SUMMARY: ${playableCount} / ${episodes.length} SHINCHAN MOVIES PLAYABLE`);
  console.log(`======================================================`);

  fs.writeFileSync('scripts/shinchan_playback_report.json', JSON.stringify(report, null, 2), 'utf8');
}

auditAll();
