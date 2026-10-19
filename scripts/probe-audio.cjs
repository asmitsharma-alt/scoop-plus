const { execSync } = require('child_process');
const fs = require('fs');

const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));
const dMovies = catalog.franchises.find(f => f.id === 'doraemon_movies');
const eps = dMovies.seasons[0].episodes;

const cfProxy = 'https://cinestream-proxy.asmit-sharma.workers.dev';

console.log(`Auditing audio streams for Doraemon movies...`);

for (let i = 0; i < eps.length; i++) {
  const ep = eps[i];
  const url = `${cfProxy}/stream?id=${ep.fileId}`;
  try {
    const cmd = `ffprobe -v error -select_streams a -show_entries stream=index,codec_name,channels,channel_layout,sample_rate -of json "${url}"`;
    const output = execSync(cmd, { timeout: 15000, encoding: 'utf8' });
    const info = JSON.parse(output);
    const audioStreams = info.streams || [];
    const summary = audioStreams.map(s => `${s.codec_name} (${s.channels}ch, ${s.channel_layout})`).join(', ');
    console.log(`[${i+1}] ${ep.title.slice(0, 50)} => Audio: [${summary || 'NO AUDIO'}]`);
  } catch (err) {
    console.log(`[${i+1}] ${ep.title.slice(0, 50)} => Probe Error: ${err.message.split('\n')[0]}`);
  }
}
