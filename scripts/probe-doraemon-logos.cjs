const https = require('https');
const fs = require('fs');

const API_KEY = 'febd351cb18c057ef65bd6cd832966b6';

function queryTmdb(endpoint) {
  return new Promise((resolve) => {
    const url = `https://api.themoviedb.org/3${endpoint}${endpoint.includes('?') ? '&' : '?'}api_key=${API_KEY}`;
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          resolve(null);
        }
      });
    }).on('error', () => resolve(null));
  });
}

const cat = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));
const dmMovies = cat.franchises.find(f => f.id === 'doraemon_movies');

async function searchMovie(title) {
  // Extract movie name and year
  // e.g. "Movie 04 Nobita and the Castle of the Undersea Devil (1983)"
  let clean = title.replace(/^Movie\s+\d+\s+/, '').replace(/^\d+\.\s+Doraemon\s+-\s+/, '').replace(/^Doraemon\s+/, '').replace(/\s*\[.*\]\s*/, '').replace(/\s*\(.*\)\s*/, '').trim();
  const yearMatch = title.match(/\((\d{4})\)/);
  const year = yearMatch ? yearMatch[1] : null;

  let query = `Doraemon ${clean}`;
  let res = await queryTmdb(`/search/movie?query=${encodeURIComponent(query)}${year ? `&year=${year}` : ''}`);
  if (!res?.results?.length) {
    res = await queryTmdb(`/search/movie?query=${encodeURIComponent(clean)}${year ? `&year=${year}` : ''}`);
  }
  if (!res?.results?.length) {
    res = await queryTmdb(`/search/movie?query=${encodeURIComponent(query)}`);
  }
  if (!res?.results?.length) {
    res = await queryTmdb(`/search/movie?query=${encodeURIComponent(clean)}`);
  }
  return res?.results?.[0] || null;
}

async function probe() {
  console.log('Probing TMDB for all Doraemon movies...');
  const results = [];

  for (let i = 0; i < dmMovies.seasons[0].episodes.length; i++) {
    const ep = dmMovies.seasons[0].episodes[i];
    const match = await searchMovie(ep.title);
    if (!match) {
      console.log(`❌ [${i+1}] No TMDB match for: ${ep.title}`);
      results.push({ index: i + 1, id: ep.id, title: ep.title, found: false });
      continue;
    }

    const images = await queryTmdb(`/movie/${match.id}/images?include_image_language=en,ja,null,hi,zh`);
    const logos = images?.logos || [];
    // Prioritize en, then ja, then any
    const logo = logos.find(l => l.iso_639_1 === 'en') ||
                 logos.find(l => l.iso_639_1 === 'ja') ||
                 logos[0] || null;

    console.log(`[${i+1}] ${ep.title} -> TMDB ${match.id} ("${match.title}", ${match.release_date?.slice(0,4)}) | Logos: ${logos.length} | Picked: ${logo?.file_path || 'NONE'}`);
    results.push({
      index: i + 1,
      id: ep.id,
      title: ep.title,
      found: true,
      tmdbId: match.id,
      tmdbTitle: match.title,
      tmdbYear: match.release_date?.slice(0,4),
      logosCount: logos.length,
      logoPath: logo?.file_path || null
    });
  }

  fs.writeFileSync('scripts/doraemon_tmdb_probe.json', JSON.stringify(results, null, 2), 'utf8');
  console.log('\nSaved probe results to scripts/doraemon_tmdb_probe.json');
}

probe();
