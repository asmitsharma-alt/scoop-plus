const https = require('https');
const fs = require('fs');

const API_KEY = 'febd351cb18c057ef65bd6cd832966b6';
const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));
const cb = catalog.franchises.find(f => f.id === 'chhotabheem');
const episodes = cb.seasons[0].episodes;

function searchTmdb(query) {
  return new Promise((resolve) => {
    const url = `https://api.themoviedb.org/3/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(query)}`;
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data).results || []);
        } catch {
          resolve([]);
        }
      });
    }).on('error', () => resolve([]));
  });
}

function verifyImage(path) {
  return new Promise((resolve) => {
    if (!path) return resolve(false);
    https.get(`https://image.tmdb.org/t/p/w300${path}`, (res) => {
      resolve(res.statusCode === 200);
    }).on('error', () => resolve(false));
  });
}

(async () => {
  console.log(`Checking ${episodes.length} Chhota Bheem movies...`);
  for (let i = 0; i < episodes.length; i++) {
    const ep = episodes[i];
    console.log(`\n[${i+1}] ${ep.title}`);
    console.log(`    Current poster: ${ep.posterPath}`);
    const valid = await verifyImage(ep.posterPath);
    console.log(`    Current valid: ${valid}`);

    // Try a few search queries
    const clean = ep.title
      .replace(/Chhota Bheem/gi, '')
      .replace(/&/g, 'and')
      .replace(/\(.*\)/g, '')
      .replace(/[^a-zA-Z0-9 ]/g, ' ')
      .trim();
    
    const results = await searchTmdb(`Chhota Bheem ${clean}`);
    const top = results.slice(0, 3).map(r => ({
      title: r.title,
      year: (r.release_date || '').slice(0, 4),
      poster: r.poster_path
    }));
    console.log(`    Top TMDB:`, top);
  }
})();
