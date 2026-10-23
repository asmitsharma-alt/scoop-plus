import fs from 'fs';
import path from 'path';

const atFilePath = 'C:/Users/admin/Downloads/Adventure_Time_Google_Drive_Links.json';
const hmbFilePath = 'C:/Users/admin/Downloads/Haddi_Mera_Buddy_Drive_Links.json';
const catalogFilePath = path.resolve('src/data/catalog.json');

const atRaw = JSON.parse(fs.readFileSync(atFilePath, 'utf8'));
const hmbRaw = JSON.parse(fs.readFileSync(hmbFilePath, 'utf8'));
const catalog = JSON.parse(fs.readFileSync(catalogFilePath, 'utf8'));

console.log('Current catalog stats:');
console.log('  Total Franchises:', catalog.totalFranchises);
console.log('  Total Episodes:', catalog.totalEpisodes);

// 1. Process Adventure Time
const atRegex = /^Adventure Time\s+S\d+(?:E|X)\d+(?:\+E\d+)?\s*(.*?)\.(?:mp4|mkv)$/i;
const atSeasonsMap = new Map();

for (let s = 1; s <= 10; s++) {
  atSeasonsMap.set(s, {
    id: `adventure_time_s${s}`,
    name: `Season ${s}`,
    seasonNumber: s,
    isMovie: false,
    episodes: []
  });
}

atRaw.forEach(item => {
  const sNum = parseInt(item.season.replace(/\D/g, ''), 10);
  const seasonObj = atSeasonsMap.get(sNum);
  if (!seasonObj) throw new Error(`Unknown AT season: ${item.season}`);

  const m = item.filename.match(atRegex);
  const cleanTitle = m ? m[1].trim() : item.filename.replace(/\.(mp4|mkv)$/i, '');
  const epIndex = seasonObj.episodes.length + 1;

  seasonObj.episodes.push({
    id: `adventure_time_s${sNum}_e${epIndex}`,
    title: `Episode ${epIndex}: ${cleanTitle}`,
    cleanTitle: cleanTitle,
    seasonNumber: sNum,
    episodeNumber: epIndex,
    filename: item.filename,
    sizeMb: typeof item.size_mb === 'number' ? item.size_mb : parseFloat(item.size_mb),
    fileId: item.file_id,
    streamUrl: `https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=${item.file_id}`,
    directStreamUrl: `https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=${item.file_id}`,
    isMovie: false
  });
});

const atFranchise = {
  id: 'adventure_time',
  name: 'Adventure Time',
  mediaType: 'tv',
  tmdbId: 15260,
  rating: 8.5,
  year: '2010',
  tagline: 'They’re not righteous, they’re wrongteous!',
  overview: 'Young Finn and his shape-shifting dog buddy, Jake, go on a series of surreal adventures as they journey through the postapocalyptic Land of Ooo.',
  badge: 'Multi-Season',
  accentColor: '#F59E0B',
  posterPath: '/qk3eQ8jW4opJ48gFWYUXWaMT4l.jpg',
  backdropPath: '/d8rse1RgMzXwmZvBpDvcG1VUO2Y.jpg',
  totalEpisodes: atRaw.length,
  logoUrl: 'https://image.tmdb.org/t/p/w500/qk3eQ8jW4opJ48gFWYUXWaMT4l.jpg',
  seasons: Array.from(atSeasonsMap.values())
};

// 2. Process Haddi Mera Buddy
const hmbRegex = /^\[Toonworld4all\]\s*Haddi Mera Buddy\s*-\s*Season\s*\d+\s*-\s*Episode\s*[0-9.]+\s+(.*?)\s+576p/i;
const hmbSeasonsMap = new Map();

for (let s = 1; s <= 6; s++) {
  hmbSeasonsMap.set(s, {
    id: `haddi_mera_buddy_s${s}`,
    name: `Season ${s}`,
    seasonNumber: s,
    isMovie: false,
    episodes: []
  });
}

hmbRaw.forEach(item => {
  const sNum = typeof item.season === 'number' ? item.season : parseInt(item.season, 10);
  const seasonObj = hmbSeasonsMap.get(sNum);
  if (!seasonObj) throw new Error(`Unknown HMB season: ${item.season}`);

  const m = item.filename.match(hmbRegex);
  const cleanTitle = m ? m[1].trim() : item.filename.replace(/\.(mkv|mp4)$/i, '');
  const epIndex = seasonObj.episodes.length + 1;

  seasonObj.episodes.push({
    id: `haddi_mera_buddy_s${sNum}_e${epIndex}`,
    title: `Episode ${epIndex}: ${cleanTitle}`,
    cleanTitle: cleanTitle,
    seasonNumber: sNum,
    episodeNumber: epIndex,
    filename: item.filename,
    sizeMb: Math.round((typeof item.size_mb === 'number' ? item.size_mb : parseFloat(item.size_mb)) * 10) / 10,
    fileId: item.file_id,
    streamUrl: `https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=${item.file_id}`,
    directStreamUrl: `https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=${item.file_id}`,
    isMovie: false
  });
});

const hmbFranchise = {
  id: 'haddi_mera_buddy',
  name: 'Haddi Mera Buddy',
  mediaType: 'tv',
  tmdbId: 897,
  rating: 8.1,
  year: '2001',
  tagline: "It's Good Grim Fun! (The Grim Adventures of Billy & Mandy)",
  overview: 'The hilarious adventures of Grim, the Grim Reaper himself, who loses a limbo match and is forced to be best friends forever with two suburban kids: dimwitted Billy and cynical, sinister Mandy.',
  badge: 'Multi-Season',
  accentColor: '#10B981',
  posterPath: '/kbFIKt6NGppNr7OOn288A8gBObs.jpg',
  backdropPath: '/7aWytAE9Gcf6UZXcS6ejJEdEhEb.jpg',
  totalEpisodes: hmbRaw.length,
  logoUrl: 'https://image.tmdb.org/t/p/w500/kbFIKt6NGppNr7OOn288A8gBObs.jpg',
  seasons: Array.from(hmbSeasonsMap.values())
};

// Check if already in catalog
const existingAtIdx = catalog.franchises.findIndex(f => f.id === 'adventure_time');
if (existingAtIdx >= 0) {
  catalog.franchises[existingAtIdx] = atFranchise;
} else {
  catalog.franchises.push(atFranchise);
}

const existingHmbIdx = catalog.franchises.findIndex(f => f.id === 'haddi_mera_buddy');
if (existingHmbIdx >= 0) {
  catalog.franchises[existingHmbIdx] = hmbFranchise;
} else {
  catalog.franchises.push(hmbFranchise);
}

catalog.totalFranchises = catalog.franchises.length;
catalog.totalEpisodes = catalog.franchises.reduce((total, f) => {
  return total + f.seasons.reduce((sTot, s) => sTot + s.episodes.length, 0);
}, 0);
catalog.generatedAt = new Date().toISOString();

fs.writeFileSync(catalogFilePath, JSON.stringify(catalog, null, 2), 'utf8');

console.log('\nUpdated catalog stats:');
console.log('  Total Franchises:', catalog.totalFranchises);
console.log('  Total Episodes:', catalog.totalEpisodes);
console.log('  Franchise list:', catalog.franchises.map(f => `${f.name} (${f.id}): ${f.seasons.reduce((acc, s) => acc + s.episodes.length, 0)} eps`));
