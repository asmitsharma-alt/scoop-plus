const { execSync } = require('child_process');
const fs = require('fs');

const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));
const dMovies = catalog.franchises.find(f => f.id === 'doraemon_movies');
const eps = dMovies.seasons[0].episodes;
const cfProxy = 'https://cinestream-proxy.asmit-sharma.workers.dev';

console.log(`Checking audio codecs for ${eps.length} Doraemon movies...`);

const report = [];

for (let i = 0; i < eps.length; i++) {
  const ep = eps[i];
  const url = `${cfProxy}/stream?id=${ep.fileId}`;
  try {
    const cmd = `ffprobe -v error -select_streams a -show_entries stream=index,codec_name,channels -of json "${url}"`;
    const out = execSync(cmd, { timeout: 15000, encoding: 'utf8' });
    const info = JSON.parse(out);
    const audioStreams = info.streams || [];
    const codecs = audioStreams.map(s => `${s.codec_name}(${s.channels}ch)`).join(', ');
    const track0 = audioStreams[0] ? audioStreams[0].codec_name : 'none';
    const hasEac3At0 = track0 === 'eac3';
    report.push({
      index: i + 1,
      title: ep.title,
      codecs,
      track0,
      playableInBrowser: !hasEac3At0 && track0 !== 'none'
    });
    console.log(`[${i+1}/${eps.length}] ${ep.title.slice(0, 35)} => Track0: ${track0} | All: [${codecs}] ${hasEac3At0 ? '⚠️ BROKEN IN BROWSER (eac3)' : '✅ OK'}`);
  } catch (err) {
    report.push({
      index: i + 1,
      title: ep.title,
      error: err.message.slice(0, 40)
    });
    console.log(`[${i+1}/${eps.length}] ${ep.title.slice(0, 35)} => Error: ${err.message.slice(0, 40)}`);
  }
}

fs.writeFileSync('scripts/audio_probe_summary.json', JSON.stringify(report, null, 2));
console.log('Saved to scripts/audio_probe_summary.json');
