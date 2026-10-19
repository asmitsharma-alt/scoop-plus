const https = require('https');
const fs = require('fs');

const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));
const dMovies = catalog.franchises.find(f => f.id === 'doraemon_movies');
const eps = dMovies.seasons[0].episodes;

console.log('Testing Doraemon movie streams...');

async function checkStream(ep) {
  const url = ep.streamUrl;
  return new Promise((resolve) => {
    https.get(url, { headers: { 'Range': 'bytes=0-1000000' } }, (res) => {
      console.log(`[${ep.title.slice(0, 45)}] Status: ${res.statusCode}, Content-Type: ${res.headers['content-type']}, Content-Range: ${res.headers['content-range']}`);
      res.destroy();
      resolve();
    }).on('error', (err) => {
      console.log(`[${ep.title.slice(0, 45)}] Error: ${err.message}`);
      resolve();
    });
  });
}

(async () => {
  for (let i = 0; i < 5; i++) {
    await checkStream(eps[i]);
  }
})();
