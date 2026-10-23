import fs from 'fs';
import path from 'path';

const catalogPath = path.resolve('src/data/catalog.json');
const dmPath = 'C:/Users/admin/Downloads/doraemon_movies_links.json';
const atPath = 'C:/Users/admin/Downloads/Documents/Adventure_Time_All_Episodes_Links.txt';

const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const dmRaw = JSON.parse(fs.readFileSync(dmPath, 'utf8'));
const atTxt = fs.readFileSync(atPath, 'utf8').split('\n').map(l => l.trim()).filter(Boolean);

console.log('Current Catalog:');
console.log('  Total franchises:', catalog.totalFranchises);
console.log('  Total episodes:', catalog.totalEpisodes);

// ==========================================
// 1. UPDATE DORAEMON MOVIES
// ==========================================
const dmFranchise = catalog.franchises.find(f => f.id === 'doraemon_movies');
if (!dmFranchise) throw new Error('doraemon_movies franchise not found in catalog');

const currentDmMovies = dmFranchise.seasons[0].episodes;

function findMatch(nm) {
  const titleLower = nm.title.toLowerCase();
  for (const cm of currentDmMovies) {
    const cmLower = cm.cleanTitle.toLowerCase();
    if (titleLower.includes('stand by me')) {
      if (titleLower.includes('2') && (cmLower.includes('stand by me 2') || cmLower.includes('stand by me doraemon 2'))) return cm;
      if (!titleLower.includes('2') && (cmLower.includes('stand by me 1') || cmLower.includes('stand by me (2014)'))) return cm;
    }
    if (titleLower.includes('2112') && cmLower.includes('2112')) return cm;
    if (titleLower.includes('remake') || titleLower.includes('2021')) {
      if (cmLower.includes('2021')) return cm;
    }
    if (titleLower.includes('sky utopia') && cmLower.includes('sky utopia')) return cm;
    if (titleLower.includes('earth symphony') && cmLower.includes('earth symphony')) return cm;

    if (nm.movie_id && typeof nm.movie_id === 'number') {
      const numStr = (nm.movie_id < 10 ? '0' : '') + nm.movie_id;
      if (cm.title.includes('Movie ' + numStr) || cm.cleanTitle.includes('Movie ' + numStr)) {
        return cm;
      }
    }
  }
  return null;
}

const newDmMovies = dmRaw.movies.map((nm, idx) => {
  const epIndex = idx + 1;
  const match = findMatch(nm);

  return {
    id: `doraemon_movie_${epIndex}`,
    title: nm.full_title || `Movie ${nm.movie_id || epIndex}: ${nm.title} (${nm.release_year})`,
    cleanTitle: nm.title,
    seasonNumber: 1,
    episodeNumber: epIndex,
    filename: nm.filename,
    sizeGb: nm.file_size_gb,
    sizeMb: Math.round(nm.file_size_gb * 1024),
    fileId: "",
    streamUrl: nm.direct_download_url,
    directStreamUrl: nm.direct_download_url,
    isMovie: true,
    poster: match?.poster || match?.posterPath || "/9ZN1P32SHviL3SV51qLivxycvcx.jpg",
    posterUrl: match?.posterUrl || match?.posterPath || "/9ZN1P32SHviL3SV51qLivxycvcx.jpg",
    posterPath: match?.posterPath || "/9ZN1P32SHviL3SV51qLivxycvcx.jpg",
    backdrop: match?.backdrop || match?.backdropPath || "/c2oiRa7V3bQzof4wVGzLXtWJ5QU.jpg",
    backdropUrl: match?.backdropUrl || match?.backdropPath || "/c2oiRa7V3bQzof4wVGzLXtWJ5QU.jpg",
    backdropPath: match?.backdropPath || "/c2oiRa7V3bQzof4wVGzLXtWJ5QU.jpg",
    logoUrl: match?.logoUrl || null,
    logoPath: match?.logoPath || null,
    tmdbId: match?.tmdbId || 65733,
    overview: match?.overview || nm.full_title,
    rating: match?.rating || match?.voteAverage || 7.5,
    year: nm.release_year
  };
});

dmFranchise.seasons = [
  {
    id: 'doraemon_movies_vol1',
    name: 'Theatrical Features & Specials',
    seasonNumber: 1,
    isMovie: true,
    episodes: newDmMovies
  }
];
dmFranchise.totalEpisodes = newDmMovies.length;
dmFranchise.badge = `${newDmMovies.length} MOVIES • 1080P`;

console.log(`Doraemon Movies replaced with ${newDmMovies.length} movies from JSON.`);

// ==========================================
// 2. UPDATE ADVENTURE TIME WITH ARCHIVE.ORG LINKS
// ==========================================
const atFranchise = catalog.franchises.find(f => f.id === 'adventure_time');
if (!atFranchise) throw new Error('adventure_time franchise not found in catalog');

// Flatten all existing AT episodes
const allAtEps = [];
atFranchise.seasons.forEach(s => s.episodes.forEach(e => allAtEps.push(e)));

if (allAtEps.length !== atTxt.length) {
  throw new Error(`Episode count mismatch: Catalog has ${allAtEps.length}, txt has ${atTxt.length}`);
}

for (let i = 0; i < atTxt.length; i++) {
  const line = atTxt[i];
  const parts = line.split('->');
  const url = parts[1].trim();
  
  const ep = allAtEps[i];
  ep.fileId = "";
  ep.streamUrl = url;
  ep.directStreamUrl = url;
}

console.log(`Adventure Time replaced all ${allAtEps.length} episode stream links with Archive.org CDN URLs.`);

// ==========================================
// 3. RECOMPUTE TOTALS & SAVE
// ==========================================
catalog.totalFranchises = catalog.franchises.length;
catalog.totalEpisodes = catalog.franchises.reduce((tot, f) => {
  return tot + f.seasons.reduce((sTot, s) => sTot + s.episodes.length, 0);
}, 0);
catalog.generatedAt = new Date().toISOString();

fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2), 'utf8');

console.log('\nCatalog successfully updated:');
console.log('  Total franchises:', catalog.totalFranchises);
console.log('  Total episodes:', catalog.totalEpisodes);
console.log('  Sample Doraemon movie 0 stream:', dmFranchise.seasons[0].episodes[0].streamUrl);
console.log('  Sample Adventure Time ep 0 stream:', atFranchise.seasons[0].episodes[0].streamUrl);
