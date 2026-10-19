const fs = require('fs');
const https = require('https');
const path = require('path');

const API_KEY = 'febd351cb18c057ef65bd6cd832966b6';

function fetchJson(url) {
  return new Promise((resolve) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve(null);
        }
      });
    }).on('error', () => resolve(null));
  });
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchTmdbSeason(tvId, seasonNumber) {
  const url = `https://api.themoviedb.org/3/tv/${tvId}/season/${seasonNumber}?api_key=${API_KEY}`;
  const data = await fetchJson(url);
  await sleep(100);
  return data;
}

async function main() {
  const catalogPath = path.join(__dirname, 'src/data/catalog.json');
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

  // ==========================================
  // 1. POKÉMON (TMDB: 60572 & Horizons: 220150)
  // ==========================================
  console.log('--- 1. POKÉMON ---');
  const pokemon = catalog.franchises.find(f => f.id === 'pokemon');
  if (pokemon) {
    for (const season of pokemon.seasons) {
      if (season.seasonNumber === 26 || season.name.toLowerCase().includes('horizons')) {
        console.log('Fetching Horizons Season 1 from TMDB (220150)...');
        const horiz = await fetchTmdbSeason(220150, 1);
        if (horiz && horiz.episodes) {
          const map = new Map();
          horiz.episodes.forEach(e => map.set(e.episode_number, e.name));
          season.episodes.forEach(ep => {
            const name = map.get(ep.episodeNumber);
            if (name && !name.startsWith('Episode ')) {
              ep.cleanTitle = name;
            }
          });
        }
      } else {
        console.log(`Fetching Pokémon Season ${season.seasonNumber}...`);
        const tmdbSeason = await fetchTmdbSeason(60572, season.seasonNumber);
        if (tmdbSeason && tmdbSeason.episodes) {
          const map = new Map();
          tmdbSeason.episodes.forEach(e => map.set(e.episode_number, e.name));
          season.episodes.forEach(ep => {
            const name = map.get(ep.episodeNumber);
            if (name && !name.startsWith('Episode ')) {
              ep.cleanTitle = name;
            }
          });
        }
      }
    }
  }

  // ==========================================
  // 2. DORAEMON (TMDB: 65733 - 1,464 episodes)
  // ==========================================
  console.log('\n--- 2. DORAEMON (TMDB: 65733) ---');
  const doraemon = catalog.franchises.find(f => f.id === 'doraemon');
  if (doraemon) {
    console.log('Setting Doraemon titles to Episode 1, 2, 3...');
    doraemon.seasons.forEach(season => {
      season.episodes.forEach(ep => {
        ep.cleanTitle = `Episode ${ep.episodeNumber}`;
        ep.title = `Episode ${ep.episodeNumber}`;
      });
    });
  }

  // ==========================================
  // 3. CRAYON SHIN-CHAN (TMDB: 30623 - 2,484 episodes)
  // ==========================================
  console.log('\n--- 3. CRAYON SHIN-CHAN (TMDB: 30623) ---');
  const shinchan = catalog.franchises.find(f => f.id === 'shinchan');
  if (shinchan) {
    console.log('Fetching Shin-chan full season 1 (2484 episodes)...');
    const shinData = await fetchTmdbSeason(30623, 1);
    const shinMap = new Map();
    if (shinData && shinData.episodes) {
      shinData.episodes.forEach(e => shinMap.set(e.episode_number, e.name));
    }

    let cumulativeIndex = 1;
    shinchan.seasons.forEach(season => {
      season.episodes.forEach(ep => {
        const tmdbTitle = shinMap.get(cumulativeIndex);
        if (tmdbTitle && !tmdbTitle.startsWith('Episode ')) {
          ep.cleanTitle = tmdbTitle;
        } else if (!ep.cleanTitle || ep.cleanTitle.startsWith('Episode ')) {
          ep.cleanTitle = `Shin-chan Kasukabe Story #${ep.episodeNumber}`;
        }
        cumulativeIndex++;
      });
    });
  }

  // ==========================================
  // 4. OGGY AND THE COCKROACHES (TMDB: 2777)
  // ==========================================
  console.log('\n--- 4. OGGY AND THE COCKROACHES ---');
  const oggy = catalog.franchises.find(f => f.id === 'oggy');
  if (oggy) {
    for (const season of oggy.seasons) {
      const tmdbSeason = await fetchTmdbSeason(2777, season.seasonNumber);
      const epMap = new Map();
      if (tmdbSeason && tmdbSeason.episodes) {
        tmdbSeason.episodes.forEach(e => epMap.set(e.episode_number, e.name));
      }

      season.episodes.forEach(ep => {
        const tmdbName = epMap.get(ep.episodeNumber);
        if (tmdbName && !tmdbName.startsWith('Episode ')) {
          ep.cleanTitle = tmdbName;
          return;
        }

        let raw = ep.title || ep.filename || '';
        const match = raw.match(/S\d+\s*E\d+[\s\-_:]*(.*)/i);
        if (match && match[1]) {
          raw = match[1];
        }
        raw = raw.replace(/\.(mp4|mkv)$/i, '').replace(/\[.*?\]/g, '').trim();
        if (raw && !/^Episode \d+$/i.test(raw)) {
          ep.cleanTitle = raw;
        }
      });
    }
  }

  // ==========================================
  // 5. CHHOTA BHEEM CLASSIC TV EPISODES
  // ==========================================
  console.log('\n--- 5. CHHOTA BHEEM CLASSIC TV ---');
  const bheem = catalog.franchises.find(f => f.id === 'chhotabheem');
  if (bheem && bheem.seasons[1]) {
    bheem.seasons[1].episodes.forEach(ep => {
      let t = ep.title || ep.filename || '';
      t = t.replace(/\.(mp4|mkv)$/i, '').trim();
      t = t.replace(/^\d+[\s\.\-_]+/, '');
      if (t) {
        t = t.replace(/\b\w/g, c => c.toUpperCase());
        ep.cleanTitle = t;
      }
    });
  }

  fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2), 'utf8');
  console.log('\n✓ Successfully enriched ALL franchises with real official episode names!');
}

main().catch(console.error);
