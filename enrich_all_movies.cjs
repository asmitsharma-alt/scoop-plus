const fs = require('fs');
const https = require('https');

const API_KEY = 'febd351cb18c057ef65bd6cd832966b6';

// 40 Doraemon movies metadata definition
const moviesMeta = [
  { fileId: "1Xh3ivVSmdsOrb5g8MLncwjzQg8NVwop7", cleanTitle: "2112: The Birth of Doraemon", year: 1995, tmdbQuery: "2112: The Birth of Doraemon" },
  { fileId: "1vT-ZaTWBFqzpcxxQHsbkHfbHtcC-vMnA", cleanTitle: "Nobita's Dinosaur", year: 1980, tmdbQuery: "Doraemon: Nobita's Dinosaur" },
  { fileId: "1Krs8IwPZXK1fHueYP2QA9-UCL_qWOclJ", cleanTitle: "Nobita and the Castle of the Undersea Devil", year: 1983, tmdbQuery: "Nobita and the Castle of the Undersea Devil" },
  { fileId: "1ISA2ybED3_SF9lbq0iKcuM7weitLgYWH", cleanTitle: "Nobita's Little Star Wars", year: 1985, tmdbQuery: "Nobita's Little Star Wars" },
  { fileId: "18xi0Rn0Ftd0kOdyEfu9v34SKqhhxQlE6", cleanTitle: "Nobita and the Knights on Dinosaurs", year: 1987, tmdbQuery: "Nobita and the Knights on Dinosaurs" },
  { fileId: "1v91-vVkCOQMMf2N8a7neupFAPxohG4kg", cleanTitle: "Nobita's Parallel Journey to the West", year: 1988, tmdbQuery: "Nobita's Parallel Journey to the West" },
  { fileId: "1NdWTOZx_Ko-pjuUBMGVMnvQahsiCgKzZ", cleanTitle: "Nobita and the Birth of Japan", year: 1989, tmdbQuery: "Nobita and the Birth of Japan" },
  { fileId: "1-N9InT6R0lP5R6dAPL15ia0IE6_Cj1ZW", cleanTitle: "Nobita and the Animal Planet", year: 1990, tmdbQuery: "Nobita and the Animal Planet" },
  { fileId: "1BgLXacDbL0tXzPj26-KnYNQrMTEz6AS7", cleanTitle: "Nobita's Dorabian Nights", year: 1991, tmdbQuery: "Nobita's Dorabian Nights" },
  { fileId: "1bvV40EQ7mK5oqqHQCG56MRpwFFIK1qP2", cleanTitle: "Nobita and the Kingdom of Clouds", year: 1992, tmdbQuery: "Nobita and the Kingdom of Clouds" },
  { fileId: "1lLMNJXGVY0JHOL9Fcy6PbBcucDJYcAGd", cleanTitle: "Nobita and the Tin Labyrinth", year: 1993, tmdbQuery: "Nobita and the Tin Labyrinth" },
  { fileId: "1QB4o2ZqeJJV4cMET6aiEBFTZmaAhh7iF", cleanTitle: "Nobita's Three Visionary Swordsmen", year: 1994, tmdbQuery: "Nobita's Three Visionary Swordsmen" },
  { fileId: "1qWTAAXJqxNh8YKGbkUmKMFYKhh0xnGyj", cleanTitle: "Nobita's Diary on the Creation of the World", year: 1995, tmdbQuery: "Nobita's Diary on the Creation of the World" },
  { fileId: "1J1clEA3LuxxGp6craz-IlHkgkS3wPVBD", cleanTitle: "Nobita and the Galaxy Super-Express", year: 1996, tmdbQuery: "Nobita and the Galaxy Super-Express" },
  { fileId: "1lmJS8vv8n3TVfJ8mXtRRkzi8d5G8nMLN", cleanTitle: "Nobita and the Spiral City", year: 1997, tmdbQuery: "Nobita and the Spiral City" },
  { fileId: "1_QPFjPec_Mkiza1QLeUWzUXOC2IFNJqF", cleanTitle: "Nobita's Great Adventure in the South Seas", year: 1998, tmdbQuery: "Nobita's Great Adventure in the South Seas" },
  { fileId: "1_2qcJlYcK1DeROsFHbV6SFjrlwQ8y70t", cleanTitle: "Nobita Drifts in the Universe", year: 1999, tmdbQuery: "Nobita Drifts in the Universe" },
  { fileId: "1zTNvVV5h6Jk6rVXUBPklTzGAW2-D3Dt5", cleanTitle: "Nobita and the Legend of the Sun King", year: 2000, tmdbQuery: "Nobita and the Legend of the Sun King" },
  { fileId: "182_hRvcpziM2olJ0HYVLftlrg17Np8eF", cleanTitle: "Nobita and the Winged Braves", year: 2001, tmdbQuery: "Nobita and the Winged Braves" },
  { fileId: "1FMjbs8BB6D46AtibIjVnSzvbxp53xyBB", cleanTitle: "Nobita in the Robot Kingdom", year: 2002, tmdbQuery: "Nobita in the Robot Kingdom" },
  { fileId: "1uJwAppynWAZwumG8Osr2_a1JVfcWbFy8", cleanTitle: "Nobita and the Windmasters", year: 2003, tmdbQuery: "Nobita and the Windmasters" },
  { fileId: "1Emp3eae1OsBTlvRwyq_Sa56PcL8yo3MX", cleanTitle: "Nobita in the Wan-Nyan Spacetime Odyssey", year: 2004, tmdbQuery: "Nobita in the Wan-Nyan Spacetime Odyssey" },
  { fileId: "1Qm1pLTX1F_fGiYmrmNxQe0K8FBDdUkK1", cleanTitle: "Nobita's New Great Adventure into the Underworld", year: 2007, tmdbQuery: "Nobita's New Great Adventure into the Underworld" },
  { fileId: "1KGOmau6Ldq5rO8ZRf7-lwkRnj3WNMBny", cleanTitle: "Nobita and the Green Giant Legend", year: 2008, tmdbQuery: "Nobita and the Green Giant Legend" },
  { fileId: "1UVhfmt7NZja4FdjvExigNTN2L9gSoL39", cleanTitle: "Nobita's Spaceblazer", year: 2009, tmdbQuery: "Nobita's Spaceblazer" },
  { fileId: "1FlvhhK4mIBEElYYhwmEM2Q3dhVjmKWjH", cleanTitle: "The Great Battle of the Mermaid King", year: 2010, tmdbQuery: "The Great Battle of the Mermaid King" },
  { fileId: "1v_C8SPANaXCmDUNz7F7fG-tsKF8MxIKJ", cleanTitle: "Nobita and the New Steel Troops ~Winged Angels~", year: 2011, tmdbQuery: "Nobita and the New Steel Troops" },
  { fileId: "1JJJzcaP101Brdph4vixU1Vf-obLbDrvp", cleanTitle: "Nobita and the Island of Miracles ~Animal Adventure~", year: 2012, tmdbQuery: "Nobita and the Island of Miracles" },
  { fileId: "1p7RkNYvEPTTNNyh7NkzgAaiFq_Xlp5nj", cleanTitle: "Nobita's Secret Gadget Museum", year: 2013, tmdbQuery: "Nobita's Secret Gadget Museum" },
  { fileId: "1a1DrUhBPiHWCDAnilz9oWkZFGnA8zHln", cleanTitle: "New Nobita's Great Demon—Peko and the Exploration Party of Five", year: 2014, tmdbQuery: "New Nobita's Great Demon Peko" },
  { fileId: "1z5uUTZuCjMDiMCVEQnHtNhoDjc4yWE13", cleanTitle: "Nobita's Space Heroes", year: 2015, tmdbQuery: "Nobita's Space Heroes" },
  { fileId: "1uG9RtNsDg94BinqxW2vE6EZAATHG0mqo", cleanTitle: "Nobita's Great Adventure in Antarctica Kachi Kochi", year: 2017, tmdbQuery: "Nobita's Great Adventure in Antarctica Kachi Kochi" },
  { fileId: "1JeA5URvpQ_xY5SpNxFmhKO00XWPgqtTB", cleanTitle: "Nobita's Treasure Island", year: 2018, tmdbQuery: "Nobita's Treasure Island" },
  { fileId: "16wUwfXIW6O8m5NBdw9NzJn5dwuErAw0M", cleanTitle: "Nobita's Chronicle of the Moon Exploration", year: 2019, tmdbQuery: "Nobita's Chronicle of the Moon Exploration" },
  { fileId: "1yq-Zy0pSEVTFdFB_maTW5HD4PYdbQIrH", cleanTitle: "Nobita's New Dinosaur", year: 2020, tmdbQuery: "Nobita's New Dinosaur" },
  { fileId: "1Io4RZ0onIU0D-bRn0XosfybQAMk_ioz5", cleanTitle: "Nobita's Little Star Wars 2021", year: 2022, tmdbQuery: "Nobita's Little Star Wars 2021" },
  { fileId: "13Dc2nWdJ7rjT0IjTDb5GfDOhP_JzIdtV", cleanTitle: "Nobita's Sky Utopia", year: 2023, tmdbQuery: "Nobita's Sky Utopia" },
  { fileId: "1jlweQvopnQHkudpg6dli50NG6-rprrsh", cleanTitle: "Nobita's Earth Symphony", year: 2024, tmdbQuery: "Nobita's Earth Symphony" },
  { fileId: "1PHq_elcIOdOpHvrGyJt96ePweNgy7DNK", cleanTitle: "Stand by Me Doraemon", year: 2014, tmdbQuery: "Stand by Me Doraemon" },
  { fileId: "12B8jKap-wlVVcIbQvwFFN5HaqcO2w5-z", cleanTitle: "Stand by Me Doraemon 2", year: 2020, tmdbQuery: "Stand by Me Doraemon 2" }
];

async function searchTmdb(query, year) {
  const url = `https://api.themoviedb.org/3/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(query)}${year ? `&year=${year}` : ''}&language=en-US`;
  return new Promise((resolve) => {
    https.get(url, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => {
        try {
          const json = JSON.parse(d);
          if (json.results && json.results.length > 0) {
            resolve(json.results[0]);
          } else {
            // fallback without year
            https.get(`https://api.themoviedb.org/3/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(query)}&language=en-US`, r2 => {
              let d2 = '';
              r2.on('data', c => d2 += c);
              r2.on('end', () => {
                try {
                  const j2 = JSON.parse(d2);
                  resolve(j2.results && j2.results.length > 0 ? j2.results[0] : null);
                } catch { resolve(null); }
              });
            }).on('error', () => resolve(null));
          }
        } catch {
          resolve(null);
        }
      });
    }).on('error', () => resolve(null));
  });
}

async function run() {
  const catalogPath = './src/data/catalog.json';
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

  const franchise = catalog.franchises.find(f => f.id === 'doraemon_movies' || f.name.includes('Movie'));
  if (!franchise) {
    console.error('Movies franchise not found');
    return;
  }

  franchise.name = "Doraemon Movies";
  franchise.badge = "Theatrical Collection";
  franchise.overview = "Complete 40-Film Theatrical Cinema Collection of Doraemon in full 1080p High Definition.";

  const episodes = franchise.seasons[0].episodes;
  console.log(`Enriching ${episodes.length} movies with official theatrical titles and TMDB posters...`);

  for (let i = 0; i < episodes.length; i++) {
    const ep = episodes[i];
    const meta = moviesMeta.find(m => m.fileId === ep.fileId) || moviesMeta[i];
    if (!meta) continue;

    console.log(`[${i + 1}/40] Fetching TMDB for: ${meta.cleanTitle} (${meta.year})...`);
    const tmdbData = await searchTmdb(meta.tmdbQuery, meta.year);

    ep.title = meta.cleanTitle;
    ep.cleanTitle = meta.cleanTitle;
    ep.year = meta.year;
    ep.isMovie = true;

    if (tmdbData) {
      if (tmdbData.poster_path) {
        ep.poster = `https://image.tmdb.org/t/p/w500${tmdbData.poster_path}`;
        ep.posterUrl = `https://image.tmdb.org/t/p/w500${tmdbData.poster_path}`;
      }
      if (tmdbData.backdrop_path) {
        ep.backdrop = `https://image.tmdb.org/t/p/w1280${tmdbData.backdrop_path}`;
        ep.backdropUrl = `https://image.tmdb.org/t/p/w1280${tmdbData.backdrop_path}`;
      }
      if (tmdbData.overview) {
        ep.overview = tmdbData.overview;
      }
      if (tmdbData.vote_average) {
        ep.rating = tmdbData.vote_average;
      }
      ep.tmdbId = tmdbData.id;
    }

    // Set fallback high-res poster if TMDB had no poster
    if (!ep.posterUrl) {
      ep.posterUrl = `https://image.tmdb.org/t/p/w500/oBWtnb9kmROgziBXOh4P3IMXHKz.jpg`;
      ep.poster = ep.posterUrl;
    }

    console.log(`  -> Title: "${ep.title}" | Poster: ${ep.posterUrl?.slice(0, 50)}...`);
  }

  // Update total
  catalog.generatedAt = new Date().toISOString();
  fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2), 'utf8');
  console.log('Successfully updated catalog.json with professional titles and 9:16 posters!');
}

run().catch(console.error);
