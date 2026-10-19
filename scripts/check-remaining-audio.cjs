const { execSync } = require('child_process');
const fs = require('fs');

const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));
const dMovies = catalog.franchises.find(f => f.id === 'doraemon_movies');
const eps = dMovies.seasons[0].episodes;

const cfProxy = 'https://cinestream-proxy.asmit-sharma.workers.dev';

const targets = [
  eps[0], // 00. 2112 Birth of Doraemon
  eps[35], // 41 Little Star Wars 2021
  eps[36], // 42 Sky Utopia
  eps[37], // 43 Earth Symphony
  eps[38], // Stand By Me 1
  eps[39], // Stand By Me 2
];

targets.forEach((ep) => {
  const url = `${cfProxy}/stream?id=${ep.fileId}`;
  try {
    const cmd = `ffprobe -v error -select_streams a -show_entries stream=index,codec_name,channels,channel_layout,sample_rate -of json "${url}"`;
    const output = execSync(cmd, { timeout: 15000, encoding: 'utf8' });
    const info = JSON.parse(output);
    const audioStreams = info.streams || [];
    const summary = audioStreams.map(s => `${s.codec_name} (${s.channels}ch)`).join(', ');
    console.log(`${ep.title.slice(0, 40)} => Audio: [${summary || 'NO AUDIO'}]`);
  } catch (err) {
    console.log(`${ep.title.slice(0, 40)} => Probe Error: ${err.message.split('\n')[0]}`);
  }
});
