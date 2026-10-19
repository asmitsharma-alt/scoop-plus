const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const SRC_DATA_DIR = path.join(ROOT_DIR, 'src', 'data');

if (!fs.existsSync(SRC_DATA_DIR)) {
  fs.mkdirSync(SRC_DATA_DIR, { recursive: true });
}

function parseSeasonAndEpisode(filename, defaultSeason = 1) {
  let season = defaultSeason;
  let episode = 1;

  const sMatch = filename.match(/S(\d{1,2})/i);
  if (sMatch) {
    season = parseInt(sMatch[1], 10);
  }

  const eMatch = filename.match(/E(\d{1,3})/i);
  if (eMatch) {
    episode = parseInt(eMatch[1], 10);
  } else {
    const numMatch = filename.match(/(?:Ep|Episode|#)\s*(\d{1,3})/i);
    if (numMatch) {
      episode = parseInt(numMatch[1], 10);
    }
  }

  return { season, episode };
}

// 1. Doraemon TV (1,266 episodes)
function processDoraemon() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'Doraemon_Google_Drive_Links.json'), 'utf8'));
  const seasonMap = new Map();

  raw.forEach((item, idx) => {
    const sName = item.season || 'Season 01';
    const sNum = parseInt(sName.replace(/\D/g, '') || '1', 10);
    const { episode } = parseSeasonAndEpisode(item.filename, sNum);

    if (!seasonMap.has(sName)) {
      seasonMap.set(sName, {
        id: `doraemon_s${sNum}`,
        name: sName,
        seasonNumber: sNum,
        episodes: []
      });
    }

    const cleanTitle = item.filename
      .replace(/\.mp4$/i, '')
      .replace(/_/g, ' ')
      .replace(/^Doraemon\s*S\d+\s*E\d+\s*/i, '');

    seasonMap.get(sName).episodes.push({
      id: `doraemon_s${sNum}_e${episode}_${idx}`,
      title: `Episode ${episode}`,
      cleanTitle: `Episode ${episode}`,
      seasonNumber: sNum,
      episodeNumber: episode,
      filename: item.filename,
      sizeMb: item.size_mb || 0,
      fileId: item.file_id,
      streamUrl: `https://drive.usercontent.google.com/download?id=${item.file_id}&export=download&confirm=t`,
      isMovie: false
    });
  });

  return Array.from(seasonMap.values()).sort((a, b) => a.seasonNumber - b.seasonNumber);
}

// 2. Doraemon Movies (11 films)
function processDoraemonMovies() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'Doraemon_Movies_Google_Drive_Links.json'), 'utf8'));
  const episodes = raw.map((item, idx) => {
    let title = (item.title || item.filename).replace(/\.mp4$/i, '').replace(/_/g, ' ');
    const clean = title.replace(/^\d+[\.\s]*/, '');
    return {
      id: `doraemon_movie_${idx + 1}`,
      title: title,
      cleanTitle: clean,
      seasonNumber: 1,
      episodeNumber: idx + 1,
      filename: item.filename,
      sizeGb: item.size_gb || 0,
      sizeMb: Math.round((item.size_gb || 0) * 1024),
      fileId: item.file_id,
      streamUrl: item.file_id ? `https://drive.usercontent.google.com/download?id=${item.file_id}&export=download&confirm=t` : '',
      isMovie: true
    };
  });

  return [{
    id: 'doraemon_movies_vol1',
    name: 'Theatrical Features & Specials',
    seasonNumber: 1,
    episodes
  }];
}

// 3. Pokemon TV (1,147 episodes)
function processPokemon() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'Pokemon_Google_Drive_Links.json'), 'utf8'));
  const seasonMap = new Map();

  raw.forEach((item, idx) => {
    const pathParts = (item.relative_path || '').split('/');
    const sFolder = pathParts[0] || 'Season 01 - Indigo League';
    const sNumMatch = sFolder.match(/Season\s*(\d+)/i);
    const sNum = sNumMatch ? parseInt(sNumMatch[1], 10) : 1;
    const { episode } = parseSeasonAndEpisode(item.filename, sNum);

    if (!seasonMap.has(sFolder)) {
      seasonMap.set(sFolder, {
        id: `pokemon_s${sNum}`,
        name: sFolder,
        seasonNumber: sNum,
        episodes: []
      });
    }

    const cleanName = (item.title || item.filename)
      .replace(/\.mp4$/i, '')
      .replace(/\.mkv$/i, '')
      .replace(/_/g, ' ');

    seasonMap.get(sFolder).episodes.push({
      id: `pokemon_s${sNum}_e${episode}_${idx}`,
      title: cleanName,
      cleanTitle: cleanName.replace(/^Pokemon\s*S\d+\s*E\d+\s*/i, '') || `Episode ${episode}`,
      seasonNumber: sNum,
      episodeNumber: episode,
      filename: item.filename,
      sizeMb: Math.round((item.size_bytes || 0) / (1024 * 1024) * 10) / 10,
      fileId: item.file_id,
      streamUrl: `https://drive.usercontent.google.com/download?id=${item.file_id}&export=download&confirm=t`,
      isMovie: false
    });
  });

  return Array.from(seasonMap.values()).sort((a, b) => a.seasonNumber - b.seasonNumber);
}

// 4. Shinchan TV (620 episodes)
function processShinchan() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'Shinchan_Google_Drive_Links.json'), 'utf8'));
  const seasonMap = new Map();

  raw.forEach((item, idx) => {
    const sName = item.season || 'Season 01';
    const sNum = parseInt(sName.replace(/\D/g, '') || '1', 10);
    const { episode } = parseSeasonAndEpisode(item.filename, sNum);

    if (!seasonMap.has(sName)) {
      seasonMap.set(sName, {
        id: `shinchan_s${sNum}`,
        name: sName,
        seasonNumber: sNum,
        episodes: []
      });
    }

    const cleanTitle = item.filename
      .replace(/\.mp4$/i, '')
      .replace(/_/g, ' ')
      .replace(/^Shinchan\s*S\d+\s*E\d+\s*/i, '');

    seasonMap.get(sName).episodes.push({
      id: `shinchan_s${sNum}_e${episode}_${idx}`,
      title: item.filename.replace(/\.mp4$/i, '').replace(/_/g, ' '),
      cleanTitle: cleanTitle ? `Episode ${episode}: ${cleanTitle}` : `Episode ${episode}`,
      seasonNumber: sNum,
      episodeNumber: episode,
      filename: item.filename,
      sizeMb: item.size_mb || 0,
      fileId: item.file_id,
      streamUrl: `https://drive.usercontent.google.com/download?id=${item.file_id}&export=download&confirm=t`,
      isMovie: false
    });
  });

  return Array.from(seasonMap.values()).sort((a, b) => a.seasonNumber - b.seasonNumber);
}

// 5. Oggy TV (206 episodes)
function processOggy() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'Oggy_Google_Drive_Links.json'), 'utf8'));
  const seasonMap = new Map();

  raw.forEach((item, idx) => {
    const pathParts = (item.relative_path || '').split('/');
    const sFolder = pathParts[0] || 'Season 01 - Nick Dub HD';
    const sNumMatch = sFolder.match(/Season\s*(\d+)/i);
    const sNum = sNumMatch ? parseInt(sNumMatch[1], 10) : 1;
    const { episode } = parseSeasonAndEpisode(item.filename, sNum);

    if (!seasonMap.has(sFolder)) {
      seasonMap.set(sFolder, {
        id: `oggy_s${sNum}`,
        name: sFolder,
        seasonNumber: sNum,
        episodes: []
      });
    }

    const cleanTitle = (item.title || item.filename).replace(/\.mp4$/i, '').replace(/_/g, ' ');

    seasonMap.get(sFolder).episodes.push({
      id: `oggy_s${sNum}_e${episode}_${idx}`,
      title: cleanTitle,
      cleanTitle: cleanTitle.replace(/^Oggy\s*\(S\d+\s*E\d+\)\s*/i, '') || `Episode ${episode}`,
      seasonNumber: sNum,
      episodeNumber: episode,
      filename: item.filename,
      sizeMb: Math.round((item.size_bytes || 0) / (1024 * 1024) * 10) / 10,
      fileId: item.file_id,
      streamUrl: `https://drive.usercontent.google.com/download?id=${item.file_id}&export=download&confirm=t`,
      isMovie: false
    });
  });

  return Array.from(seasonMap.values()).sort((a, b) => a.seasonNumber - b.seasonNumber);
}

// 6. Chhota Bheem (307 titles)
function processChhotaBheem() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'Chhota_Bheem_Google_Drive_Links.json'), 'utf8'));
  const categoryMap = new Map();

  raw.forEach((item, idx) => {
    const pathParts = (item.relative_path || '').split('/');
    const cat = pathParts[0] || '02. Classic TV Episodes';
    const isMovie = cat.includes('Movies');

    if (!categoryMap.has(cat)) {
      categoryMap.set(cat, {
        id: isMovie ? 'bheem_movies' : 'bheem_tv',
        name: cat.replace(/^\d+\.\s*/, ''),
        seasonNumber: isMovie ? 0 : 1,
        isMovie,
        episodes: []
      });
    }

    const cleanTitle = (item.title || item.filename).replace(/\.mp4$/i, '').replace(/_/g, ' ');

    categoryMap.get(cat).episodes.push({
      id: `bheem_${isMovie ? 'movie' : 'ep'}_${idx + 1}`,
      title: cleanTitle,
      cleanTitle: isMovie ? cleanTitle : cleanTitle.replace(/^Chhota\s*Bheem\s*[-–]\s*/i, ''),
      seasonNumber: isMovie ? 0 : 1,
      episodeNumber: idx + 1,
      filename: item.filename,
      sizeMb: Math.round((item.size_bytes || 0) / (1024 * 1024) * 10) / 10,
      fileId: item.file_id,
      streamUrl: `https://drive.usercontent.google.com/download?id=${item.file_id}&export=download&confirm=t`,
      isMovie
    });
  });

  return Array.from(categoryMap.values());
}

// Build final catalog with exact TMDB metadata
const franchises = [
  {
    id: 'pokemon',
    name: 'Pokémon',
    mediaType: 'tv',
    tmdbId: 60572,
    rating: 8.0,
    year: '1997',
    tagline: "Gotta catch 'em all! The complete 23-region anime adventure.",
    overview: "Join Ash Ketchum and his loyal partner Pikachu as they journey across the Pokémon world from Kanto to Galar, battling Gym Leaders, discovering legendary Pokémon, and striving to become the ultimate Pokémon Master.",
    badge: '23 SEASONS',
    accentColor: '#CCFF00', // Electric lime
    posterPath: '/lP4zwr0F7hWTbAFltfoFTc2AxRG.jpg',
    backdropPath: '/yYpQV25I7XB6S0POJOScPjxYWV5.jpg',
    totalEpisodes: 1147,
    seasons: processPokemon()
  },
  {
    id: 'doraemon',
    name: 'Doraemon',
    mediaType: 'tv',
    tmdbId: 65733,
    rating: 7.8,
    year: '2005',
    tagline: 'The robotic cat from the 22nd century with an infinite pocket of magical gadgets!',
    overview: "Sent back in time by Nobita's great-great-grandson, Doraemon uses incredible 22nd-century gadgets—from the Anywhere Door to the Bamboo Copter—to help the lazy, well-meaning Nobita Nobi navigate school and friendship.",
    badge: '21 SEASONS',
    accentColor: '#C4B5FD', // Lavender
    posterPath: '/9ZN1P32SHviL3SV51qLivxycvcx.jpg',
    backdropPath: '/c2oiRa7V3bQzof4wVGzLXtWJ5QU.jpg',
    totalEpisodes: 1266,
    seasons: processDoraemon()
  },
  {
    id: 'shinchan',
    name: 'Crayon Shin-chan',
    mediaType: 'tv',
    tmdbId: 30623,
    rating: 7.7,
    year: '1992',
    tagline: 'The hilarious, unfiltered mischief of 5-year-old Shinnosuke Nohara!',
    overview: "Follow the comical daily misadventures of five-year-old Shinnosuke 'Shin' Nohara, his parents Hiroshi and Misae, baby sister Himawari, and dog Shiro in Kasukabe, Japan.",
    badge: '13 SEASONS',
    accentColor: '#FFD600', // Cyber Yellow
    posterPath: '/zg19Paur3lVVSh8J4LJVO1wgBIg.jpg',
    backdropPath: '/2vEu810kBAgeyEvIYsCbNpPl4mf.jpg',
    totalEpisodes: 620,
    seasons: processShinchan()
  },
  {
    id: 'oggy',
    name: 'Oggy and the Cockroaches',
    mediaType: 'tv',
    tmdbId: 2777,
    rating: 7.6,
    year: '1999',
    tagline: 'One lazy cat, three devious cockroaches, and endless slapstick mayhem!',
    overview: "Oggy, an easygoing and peaceful blue cat, would love nothing more than to spend his days lounging and watching TV. Instead, his tranquil life is relentlessly upended by three unruly cockroaches: Dee Dee, Marky, and Joey.",
    badge: '4 SEASONS',
    accentColor: '#00F5A0', // Mint Green
    posterPath: '/aFAN9aKm0OblOr30ROejJCV8rGf.jpg',
    backdropPath: '/fVO7r9tAnauny8DAqbetlQ1tVtu.jpg',
    totalEpisodes: 206,
    seasons: processOggy()
  },
  {
    id: 'doraemon_movies',
    name: 'Doraemon: The Movies',
    mediaType: 'movie',
    tmdbId: 65733,
    rating: 8.2,
    year: '1980–2024',
    tagline: 'Theatrical Anime Masterpieces: From Nobita’s Dinosaur to Stand By Me!',
    overview: "Experience the grand cinematic adventures of Doraemon and Nobita. Epic quests across prehistoric dinosaur lands, undersea kingdoms, outer space, and the heart-touching 3D legacy of Stand By Me.",
    badge: '11 MOVIES',
    accentColor: '#FF5353', // Coral
    posterPath: '/9ZN1P32SHviL3SV51qLivxycvcx.jpg',
    backdropPath: '/c2oiRa7V3bQzof4wVGzLXtWJ5QU.jpg',
    totalEpisodes: 11,
    seasons: processDoraemonMovies()
  },
  {
    id: 'chhotabheem',
    name: 'Chhota Bheem & Blockbusters',
    mediaType: 'tv',
    tmdbId: 32035,
    rating: 7.5,
    year: '2008',
    tagline: 'The brave hero of Dholakpur and his legendary blockbuster adventures!',
    overview: "Armed with superhuman strength gained from ladoos, young hero Bheem and his friends Chutki, Raju, Jaggu, and Kalia protect the kingdom of Dholakpur and embark on epic feature-length quests.",
    badge: '307 TITLES',
    accentColor: '#FF9F1C', // Amber Gold
    posterPath: '/q04ngVeKmBGrHisQecrMilLAR1J.jpg',
    backdropPath: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg',
    totalEpisodes: 307,
    seasons: processChhotaBheem()
  }
];

const totalAll = franchises.reduce((sum, f) => sum + f.totalEpisodes, 0);

const catalogOutput = {
  version: '2.0.0',
  totalFranchises: franchises.length,
  totalEpisodes: totalAll,
  generatedAt: new Date().toISOString(),
  franchises
};

fs.writeFileSync(path.join(SRC_DATA_DIR, 'catalog.json'), JSON.stringify(catalogOutput, null, 2));
console.log(`✅ CineStream Catalog compiled successfully: ${totalAll} playable video assets across ${franchises.length} franchises!`);
