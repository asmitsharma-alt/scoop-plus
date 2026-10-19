const https = require('https');
const fs = require('fs');

const API_KEY = 'febd351cb18c057ef65bd6cd832966b6';

function searchTmdbMovie(query, year) {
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

function searchTmdbMulti(query) {
  return new Promise((resolve) => {
    const url = `https://api.themoviedb.org/3/search/multi?api_key=${API_KEY}&query=${encodeURIComponent(query)}`;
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

const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));
const dMovies = catalog.franchises.find(f => f.id === 'doraemon_movies').seasons[0].episodes;
const bheemMovies = catalog.franchises.find(f => f.id === 'chhotabheem').seasons.find(s => s.isMovie || s.name.includes('Movies')).episodes;

(async () => {
  console.log(`Searching TMDB for ${dMovies.length} Doraemon movies...`);
  const doraemonPosters = [];

  for (let i = 0; i < dMovies.length; i++) {
    const ep = dMovies[i];
    // Extract year
    const yearMatch = ep.title.match(/\((19\d\d|20\d\d)\)/);
    const year = yearMatch ? yearMatch[1] : null;

    // Clean query title
    let cleanQuery = ep.title
      .replace(/^\d+[\.\s]+/, '') // remove leading 01. or 00.
      .replace(/Movie\s+\d+\s+/i, '') // remove Movie 01
      .replace(/1080p.*/i, '') // remove 1080p ...
      .replace(/\[.*\]/g, '') // remove brackets
      .replace(/\(.*\)/g, '') // remove parens
      .replace(/AMZN|WEB-DL|Hindi|Dub/gi, '')
      .replace(/-\s*ZR0/gi, '')
      .trim();

    if (!cleanQuery.toLowerCase().includes('doraemon')) {
      cleanQuery = `Doraemon ${cleanQuery}`;
    }

    let results = await searchTmdbMovie(cleanQuery, year);
    if (results.length === 0) {
      results = await searchTmdbMovie(cleanQuery);
    }
    if (results.length === 0) {
      results = await searchTmdbMulti(cleanQuery);
    }

    const best = results.find(r => r.poster_path) || results[0];
    doraemonPosters.push({
      id: ep.id,
      originalTitle: ep.title,
      cleanQuery,
      year,
      matchedTitle: best?.title || best?.name || null,
      poster_path: best?.poster_path || null,
      backdrop_path: best?.backdrop_path || null,
      vote_average: best?.vote_average || null
    });
    console.log(`[Doraemon ${i+1}/${dMovies.length}] "${cleanQuery}" (${year || '?'}) => "${best?.title || 'NONE'}" (poster: ${best?.poster_path || 'NONE'})`);
    await new Promise(r => setTimeout(r, 100));
  }

  console.log(`\nSearching TMDB for ${bheemMovies.length} Chhota Bheem movies...`);
  const bheemPosters = [];

  for (let i = 0; i < bheemMovies.length; i++) {
    const ep = bheemMovies[i];
    let cleanQuery = ep.title
      .replace(/1080p.*/i, '')
      .replace(/\.mp4/gi, '')
      .trim();

    let results = await searchTmdbMovie(cleanQuery);
    if (results.length === 0) {
      // try without 'Chhota' or with 'Chhota Bheem'
      results = await searchTmdbMulti(cleanQuery);
    }
    if (results.length === 0 && cleanQuery.includes('&')) {
      results = await searchTmdbMovie(cleanQuery.replace('&', 'and'));
    }

    const best = results.find(r => r.poster_path) || results[0];
    bheemPosters.push({
      id: ep.id,
      originalTitle: ep.title,
      cleanQuery,
      matchedTitle: best?.title || best?.name || null,
      poster_path: best?.poster_path || null,
      backdrop_path: best?.backdrop_path || null
    });
    console.log(`[Bheem ${i+1}/${bheemMovies.length}] "${cleanQuery}" => "${best?.title || 'NONE'}" (poster: ${best?.poster_path || 'NONE'})`);
    await new Promise(r => setTimeout(r, 100));
  }

  fs.writeFileSync('scratch/doraemon_posters.json', JSON.stringify(doraemonPosters, null, 2));
  fs.writeFileSync('scratch/bheem_posters.json', JSON.stringify(bheemPosters, null, 2));
  console.log('\nFinished fetching posters. Saved to scratch/doraemon_posters.json and scratch/bheem_posters.json');
})();
