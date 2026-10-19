const https = require('https');
const fs = require('fs');

const API_KEY = 'febd351cb18c057ef65bd6cd832966b6';

function searchTmdb(query, year) {
  return new Promise((resolve) => {
    let url = `https://api.themoviedb.org/3/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(query)}`;
    if (year) url += `&year=${year}`;
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve(json.results || []);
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
  console.log('Searching accurate TMDB posters for Doraemon and Chhota Bheem movies...\n');

  // Test Movie 00 & Movie 11
  const m0 = await searchTmdb('2112 The Birth of Doraemon');
  console.log('2112 Birth of Doraemon matches:', m0.map(m => ({ title: m.title, year: m.release_date, poster: m.poster_path })));

  const m11 = await searchTmdb('Nobita and the Animal Planet');
  console.log('Nobita and the Animal Planet matches:', m11.map(m => ({ title: m.title, year: m.release_date, poster: m.poster_path })));

  const bali = await searchTmdb('Chhota Bheem and the Throne of Bali');
  console.log('Throne of Bali matches:', bali.map(m => ({ title: m.title, year: m.release_date, poster: m.poster_path })));
})();
