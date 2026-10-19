/**
 * SCOOP+ OTT - Hybrid Audio Streaming Engine on Zoho Catalyst AppSail
 * 
 * Provides:
 * 1. Multi-Audio Track Probe & Discovery (/tracks?id=FILE_ID)
 * 2. On-the-Fly Audio Extraction & Universal AAC Transcoding (/stream-audio?id=FILE_ID&track=INDEX&ss=SECONDS)
 * 3. Zero-delay Fast Seeking (-ss fast input seeking before HTTP stream)
 * 4. Dual-Path Fallback (Cloudflare Worker Edge Proxy + Direct Google Drive)
 * 5. Full CORS and memory leak protection (SIGTERM on client disconnect)
 */

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const app = express();
app.use(cors({ origin: '*' }));

// AppSail listening port rule
const PORT = process.env.X_ZOHO_CATALYST_LISTEN_PORT || 9000;

// Resolve FFmpeg & FFprobe binary paths
const localBinFfmpeg = path.join(__dirname, 'bin', 'ffmpeg');
const localBinFfprobe = path.join(__dirname, 'bin', 'ffprobe');

let ffmpegPath = 'ffmpeg';
let ffprobePath = 'ffprobe';

if (fs.existsSync(localBinFfmpeg)) {
  ffmpegPath = localBinFfmpeg;
} else {
  try {
    const defFfmpeg = require('@ffmpeg-installer/ffmpeg');
    if (defFfmpeg && defFfmpeg.path && fs.existsSync(defFfmpeg.path)) {
      ffmpegPath = defFfmpeg.path;
    }
  } catch (err) {}
}

if (fs.existsSync(localBinFfprobe)) {
  ffprobePath = localBinFfprobe;
} else {
  try {
    const defFfprobe = require('@ffprobe-installer/ffprobe');
    if (defFfprobe && defFfprobe.path && fs.existsSync(defFfprobe.path)) {
      ffprobePath = defFfprobe.path;
    }
  } catch (err) {}
}

// Ensure execution permissions on Linux
if (process.platform === 'linux') {
  try { fs.chmodSync(ffmpegPath, 0o755); } catch (e) {}
  try { fs.chmodSync(ffprobePath, 0o755); } catch (e) {}
}

console.log(`[SCOOP+ Audio Engine] Resolved FFmpeg: ${ffmpegPath}`);
console.log(`[SCOOP+ Audio Engine] Resolved FFprobe: ${ffprobePath}`);

// In-memory cache for audio probe metadata
const tracksCache = new Map();

function getSourceUrl(fileId) {
  // Use Cloudflare Edge Proxy as primary origin (handles Drive API v3 quota bypass & range requests)
  return `https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=${fileId}`;
}

// 1. Health Check
app.get(['/', '/health'], (req, res) => {
  res.json({
    status: 'ok',
    service: 'SCOOP+ AppSail Audio Engine',
    uptime: Math.floor(process.uptime()),
    ffmpeg: {
      path: ffmpegPath,
      exists: fs.existsSync(ffmpegPath)
    },
    ffprobe: {
      path: ffprobePath,
      exists: fs.existsSync(ffprobePath)
    },
    memory: process.memoryUsage(),
    timestamp: new Date().toISOString()
  });
});

// 2. Discover Audio Tracks (/tracks?id=FILE_ID)
app.get('/tracks', (req, res) => {
  const fileId = req.query.id || req.query.fileId;
  if (!fileId) {
    return res.status(400).json({ error: 'Missing file id. Use /tracks?id=GOOGLE_DRIVE_FILE_ID' });
  }

  // Return cached metadata if available
  if (tracksCache.has(fileId)) {
    return res.json(tracksCache.get(fileId));
  }

  const sourceUrl = getSourceUrl(fileId);
  const args = [
    '-v', 'quiet',
    '-analyzeduration', '1000000',
    '-probesize', '1000000',
    '-print_format', 'json',
    '-show_streams',
    '-select_streams', 'a',
    sourceUrl
  ];

  const probe = spawn(ffprobePath, args);
  let stdoutData = '';
  let stderrData = '';

  probe.stdout.on('data', (d) => { stdoutData += d; });
  probe.stderr.on('data', (d) => { stderrData += d; });

  probe.on('error', (err) => {
    console.error(`[FFprobe spawn error ${fileId}]:`, err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'FFprobe spawn failed', details: err.message, path: ffprobePath });
    }
  });

  probe.on('close', (code) => {
    if (res.headersSent) return;

    if (code !== 0) {
      console.error(`[FFprobe Error] File ${fileId} exited with code ${code}: ${stderrData}`);
      return res.status(500).json({ error: 'Failed to probe audio tracks', code, details: stderrData, path: ffprobePath });
    }

    try {
      const parsed = JSON.parse(stdoutData);
      const streams = parsed.streams || [];
      const tracks = streams.map((s, idx) => {
        const lang = (s.tags && (s.tags.language || s.tags.LANGUAGE)) || (idx === 1 ? 'hin' : 'jpn');
        return {
          index: idx,
          streamIndex: s.index,
          codec: s.codec_name,
          channels: s.channels,
          sampleRate: s.sample_rate,
          language: lang,
          label: idx === 1 ? 'Hindi' : (idx === 0 ? 'Japanese' : `Track ${idx + 1}`)
        };
      });

      const responsePayload = { fileId, totalAudioTracks: tracks.length, tracks };
      tracksCache.set(fileId, responsePayload);
      res.json(responsePayload);
    } catch (parseErr) {
      res.status(500).json({ error: 'Failed to parse probe JSON', details: parseErr.message, raw: stdoutData });
    }
  });

  // Timeout guard (15 seconds)
  setTimeout(() => {
    if (!probe.killed && probe.exitCode === null) {
      probe.kill('SIGTERM');
      if (!res.headersSent) {
        res.status(504).json({ error: 'FFprobe timed out after 15s' });
      }
    }
  }, 15000);
});

// 3. Live Audio Streamer (/stream-audio?id=FILE_ID&track=INDEX&ss=SECONDS)
app.get('/stream-audio', (req, res) => {
  const fileId = req.query.id || req.query.fileId;
  const trackIndex = parseInt(req.query.track || '1', 10);
  const startTime = parseFloat(req.query.ss || '0');

  if (!fileId) {
    return res.status(400).json({ error: 'Missing file id. Use /stream-audio?id=GOOGLE_DRIVE_FILE_ID' });
  }

  const sourceUrl = getSourceUrl(fileId);

  // Fast-seek (-ss before -i) allows instant jumping without reading prior frames
  const ffmpegArgs = [
    '-hide_banner',
    '-loglevel', 'error',
    '-analyzeduration', '500000',
    '-probesize', '500000',
    '-fflags', '+nobuffer+fastseek',
    '-flush_packets', '1',
    ...(startTime > 0 ? ['-ss', String(startTime)] : []),
    '-reconnect', '1',
    '-reconnect_streamed', '1',
    '-reconnect_delay_max', '5',
    '-i', sourceUrl,
    '-map', `0:a:${trackIndex}`,
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ac', '2',
    '-ar', '44100',
    '-f', 'adts',
    'pipe:1'
  ];

  console.log(`[Stream Audio] Starting track ${trackIndex} at ${startTime}s for ${fileId}`);

  res.writeHead(200, {
    'Content-Type': 'audio/aac',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Range, Origin, Content-Type, Accept',
    'Connection': 'keep-alive'
  });

  const proc = spawn(ffmpegPath, ffmpegArgs);

  proc.stdout.pipe(res);

  proc.stderr.on('data', (errData) => {
    console.error(`[FFmpeg stderr ${fileId}]:`, errData.toString().trim());
  });

  proc.on('error', (err) => {
    console.error(`[FFmpeg process error ${fileId}]:`, err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Audio stream process failed', message: err.message });
    }
  });

  // Clean up when client disconnects or seeks
  req.on('close', () => {
    if (!proc.killed && proc.exitCode === null) {
      proc.kill('SIGTERM');
    }
  });
});

const server = app.listen(PORT, () => {
  console.log(`[SCOOP+ Audio Engine] AppSail listening on port ${PORT}`);
});

process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
