const { execSync } = require('child_process');
const fs = require('fs');

const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));
const dMovies = catalog.franchises.find(f => f.id === 'doraemon_movies');
const eps = dMovies.seasons[0].episodes;
const cfProxy = 'https://cinestream-proxy.asmit-sharma.workers.dev';

console.log('Probing audio tracks 0 and 1 for Doraemon movies...');

const results = [];

for (let i = 0; i < eps.length; i++) {
  const ep = eps[i];
  const url = `${cfProxy}/stream?id=${ep.fileId}`;
  try {
    const cmd = `ffprobe -v error -select_streams a -show_entries stream=index,codec_name,channels,tags -of json "${url}"`;
    const out = execSync(cmd, { timeout: 20000, encoding: 'utf8' });
    const info = JSON.parse(out);
    const streams = info.streams || [];
    const desc = streams.map((s, idx) => `T${idx}:${s.codec_name}(${s.tags?.language || 'unk'})`).join(' | ');
    results.push({ index: i + 1, title: ep.title, streams, desc });
    console.log(`[${i+1}] ${ep.title.slice(0, 40)} => ${desc}`);
  } catch (err) {
    results.push({ index: i + 1, title: ep.title, error: err.message.slice(0, 50) });
    console.log(`[${i+1}] ${ep.title.slice(0, 40)} => ERROR: ${err.message.slice(0, 50)}`);
  }
}

fs.writeFileSync('scratch/audio_probe_results.json', JSON.stringify(results, null, 2));
console.log('Saved to scratch/audio_probe_results.json');
