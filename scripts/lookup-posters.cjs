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
        } catch (e) {
          resolve([]);
        }
      });
    }).on('error', () => resolve([]));
  });
}

(async () => {
  console.log('Testing TMDB queries for Doraemon:');
  const dRes = await searchTmdb("Nobita's Dinosaur", 1980);
  console.log('Nobita Dinosaur 1980:', dRes[0]?.title, dRes[0]?.poster_path, dRes[0]?.backdrop_path);

  const dRes2 = await searchTmdb("Stand By Me Doraemon", 2014);
  console.log('Stand By Me Doraemon 2014:', dRes2[0]?.title, dRes2[0]?.poster_path, dRes2[0]?.backdrop_path);

  console.log('\nTesting TMDB queries for Chhota Bheem:');
  const bRes = await searchTmdb("Chhota Bheem Dholakpur to Kathmandu");
  console.log('Chhota Bheem Kathmandu:', bRes[0]?.title, bRes[0]?.poster_path, bRes[0]?.backdrop_path);

  const bRes2 = await searchTmdb("Chhota Bheem and the Curse of Damyaan");
  console.log('Chhota Bheem Damyaan:', bRes2[0]?.title, bRes2[0]?.poster_path, bRes2[0]?.backdrop_path);
})();
