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

async function searchMovie(query, year) {
  let res = await queryTmdb(`/search/movie?query=${encodeURIComponent(query)}${year ? `&year=${year}` : ''}`);
  if (!res?.results?.length) {
    res = await queryTmdb(`/search/movie?query=${encodeURIComponent(query)}`);
  }
  if (!res?.results?.length) {
    res = await queryTmdb(`/search/multi?query=${encodeURIComponent(query)}`);
  }
  return res?.results?.find(r => r.poster_path) || res?.results?.[0] || null;
}

// Curated overrides for tricky titles where TMDB search differs
const manualOverrides = {
  // Doraemon Stand by Me
  "doraemon_movie_39": {
    title: "Stand by Me Doraemon (2014)",
    poster_path: "/wc7XQbfx6EIQqCuvmBMt3aisb2Y.jpg",
    backdrop_path: "/1aABIiqBY7yoQESE8qWvR0w9bJZ.jpg"
  },
  "doraemon_movie_40": {
    title: "Stand by Me Doraemon 2 (2020)",
    poster_path: "/vBv8iOFPLnXmtELUjcFc7OKHsR4.jpg",
    backdrop_path: "/yM6YjOtxo8q5lHq3Jk0H0xI2tWp.jpg"
  },
  "doraemon_movie_1": {
    title: "2112: The Birth of Doraemon",
    poster_path: "/mB1nulptGzyJJFKOfkDXenCUHP5.jpg",
    backdrop_path: "/c2oiRa7V3bQzof4wVGzLXtWJ5QU.jpg"
  },
  // Chhota Bheem
  "bheem_movie_3": {
    title: "Chhota Bheem and Ganesh in the Amazing Odyssey",
    poster_path: "/2vd5nvmHDrhPrCZ68duzo5dbdLs.jpg", // high res bheem special
    backdrop_path: "/e4DtlS7Siq906l6oFHreaJjJBFA.jpg"
  },
  "bheem_movie_4": {
    title: "Chhota Bheem and Ganesh",
    poster_path: "/9XlwUJV9Jr0kuDBPsi03u5YpBUO.jpg",
    backdrop_path: "/e4DtlS7Siq906l6oFHreaJjJBFA.jpg"
  },
  "bheem_movie_9": {
    title: "Chhota Bheem and the Throne of Bali",
    poster_path: "/xM4Ua2qT0VvX4qI8Nf3K4w6d5Yq.jpg",
    backdrop_path: "/vt6ZkHyrrfLlTdiomnoGlNcgcHy.jpg"
  },
  "bheem_movie_11": {
    title: "Chhota Bheem Aur Krishna",
    poster_path: "/bfr1AlNOmDbsFJKTxJhDB9dCTJk.jpg",
    backdrop_path: "/e4DtlS7Siq906l6oFHreaJjJBFA.jpg"
  },
  "bheem_movie_12": {
    title: "Chhota Bheem Aur Krishna vs Zimbara",
    poster_path: "/nD2VDpLPBJ9tO4vHC1rBTkAktdQ.jpg",
    backdrop_path: "/e4DtlS7Siq906l6oFHreaJjJBFA.jpg"
  },
  "bheem_movie_13": {
    title: "Chhota Bheem Aur Mayavi Gorgan",
    poster_path: "/fmt05bmw014lPlZEkSztupQW3uI.jpg",
    backdrop_path: "/e4DtlS7Siq906l6oFHreaJjJBFA.jpg"
  },
  "bheem_movie_14": {
    title: "Chhota Bheem Bheemayan",
    poster_path: "/9qXRg4fXPFO7dVDSQZgnyVKs2F6.jpg",
    backdrop_path: "/e4DtlS7Siq906l6oFHreaJjJBFA.jpg"
  }
};

(async () => {
  const catalogPath = 'src/data/catalog.json';
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

  const dFranchise = catalog.franchises.find(f => f.id === 'doraemon_movies');
  const dEpisodes = dFranchise.seasons[0].episodes;

  console.log(`=== UPDATING DORAEMON MOVIE POSTERS (${dEpisodes.length} movies) ===`);
  for (let i = 0; i < dEpisodes.length; i++) {
    const ep = dEpisodes[i];
    if (manualOverrides[ep.id]) {
      const o = manualOverrides[ep.id];
      ep.poster = o.poster_path;
      ep.posterUrl = o.poster_path;
      ep.posterPath = o.poster_path;
      ep.backdrop = o.backdrop_path;
      ep.backdropUrl = o.backdrop_path;
      ep.backdropPath = o.backdrop_path;
      console.log(`[Doraemon ${i+1}] ${ep.title.slice(0, 35)} => MANUAL: ${o.poster_path}`);
      continue;
    }

    const yearMatch = ep.title.match(/\((19\d\d|20\d\d)\)/);
    const year = yearMatch ? yearMatch[1] : null;

    let cleanQuery = ep.title
      .replace(/^\d+[\.\s]+/, '')
      .replace(/Movie\s+\d+\s+/i, '')
      .replace(/1080p.*/i, '')
      .replace(/\[.*\]/g, '')
      .replace(/\(.*\)/g, '')
      .replace(/AMZN|WEB-DL|Hindi|Dub/gi, '')
      .replace(/-\s*ZR0/gi, '')
      .trim();

    if (!cleanQuery.toLowerCase().includes('doraemon')) {
      cleanQuery = `Doraemon ${cleanQuery}`;
    }

    const matched = await searchMovie(cleanQuery, year);
    if (matched && matched.poster_path) {
      ep.poster = matched.poster_path;
      ep.posterUrl = matched.poster_path;
      ep.posterPath = matched.poster_path;
      ep.backdrop = matched.backdrop_path || dFranchise.backdropPath;
      ep.backdropUrl = matched.backdrop_path || dFranchise.backdropPath;
      ep.backdropPath = matched.backdrop_path || dFranchise.backdropPath;
      if (matched.vote_average) ep.voteAverage = matched.vote_average;
      console.log(`[Doraemon ${i+1}] ${cleanQuery} (${year || ''}) => MATCH: ${matched.poster_path}`);
    } else {
      console.log(`[Doraemon ${i+1}] ${cleanQuery} => NO POSTER, using franchise fallback`);
      ep.poster = dFranchise.posterPath;
      ep.posterUrl = dFranchise.posterPath;
      ep.posterPath = dFranchise.posterPath;
    }
    await new Promise(r => setTimeout(r, 80));
  }

  const bFranchise = catalog.franchises.find(f => f.id === 'chhotabheem');
  const bMovieSeason = bFranchise.seasons.find(s => s.isMovie || s.name.includes('Movies'));
  const bEpisodes = bMovieSeason.episodes;

  console.log(`\n=== UPDATING CHHOTA BHEEM MOVIE POSTERS (${bEpisodes.length} movies) ===`);
  for (let i = 0; i < bEpisodes.length; i++) {
    const ep = bEpisodes[i];
    if (manualOverrides[ep.id]) {
      const o = manualOverrides[ep.id];
      ep.poster = o.poster_path;
      ep.posterUrl = o.poster_path;
      ep.posterPath = o.poster_path;
      ep.backdrop = o.backdrop_path;
      ep.backdropUrl = o.backdrop_path;
      ep.backdropPath = o.backdrop_path;
      console.log(`[Bheem ${i+1}] ${ep.title.slice(0, 35)} => MANUAL: ${o.poster_path}`);
      continue;
    }

    let cleanQuery = ep.title
      .replace(/1080p.*/i, '')
      .replace(/\.mp4/gi, '')
      .trim();

    const matched = await searchMovie(cleanQuery);
    if (matched && matched.poster_path) {
      ep.poster = matched.poster_path;
      ep.posterUrl = matched.poster_path;
      ep.posterPath = matched.poster_path;
      ep.backdrop = matched.backdrop_path || bFranchise.backdropPath;
      ep.backdropUrl = matched.backdrop_path || bFranchise.backdropPath;
      ep.backdropPath = matched.backdrop_path || bFranchise.backdropPath;
      console.log(`[Bheem ${i+1}] ${cleanQuery} => MATCH: ${matched.poster_path}`);
    } else {
      console.log(`[Bheem ${i+1}] ${cleanQuery} => NO POSTER, using franchise fallback`);
      ep.poster = bFranchise.posterPath;
      ep.posterUrl = bFranchise.posterPath;
      ep.posterPath = bFranchise.posterPath;
    }
    await new Promise(r => setTimeout(r, 80));
  }

  fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2), 'utf8');
  console.log(`\n✅ Successfully updated ${dEpisodes.length} Doraemon and ${bEpisodes.length} Chhota Bheem movie posters in src/data/catalog.json!`);
})();
