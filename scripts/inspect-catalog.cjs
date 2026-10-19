const fs = require('fs');

const raw = fs.readFileSync('src/data/catalog.json', 'utf8');
const catalog = JSON.parse(raw);

const franchises = catalog.franchises || [];
console.log('Total franchises:', franchises.length);
franchises.forEach(f => {
  console.log(`- ${f.id}: name="${f.name}", mediaType=${f.mediaType}, posterPath=${f.posterPath}, backdropPath=${f.backdropPath}, seasons=${f.seasons?.length}`);
});

const dMovies = franchises.find(f => f.id === 'doraemon_movies');
if (dMovies) {
  console.log('\n=== DORAEMON MOVIES ===');
  console.log('Franchise posterPath:', dMovies.posterPath);
  console.log('Franchise backdropPath:', dMovies.backdropPath);
  const eps = dMovies.seasons?.[0]?.episodes || [];
  console.log('Total episodes/movies:', eps.length);
  eps.slice(0, 10).forEach((ep, i) => {
    console.log(`[${i+1}] title="${ep.title}", posterPath=${ep.posterPath}, backdropPath=${ep.backdropPath}`);
    console.log(`     url="${ep.sources?.[0]?.url}"`);
  });
}

const bheem = franchises.find(f => f.id === 'chhotabheem');
if (bheem) {
  console.log('\n=== CHHOTA BHEEM ===');
  console.log('Franchise posterPath:', bheem.posterPath);
  console.log('Franchise backdropPath:', bheem.backdropPath);
  bheem.seasons?.forEach((s, sIdx) => {
    console.log(`Season ${s.seasonNumber} (${s.name}, isMovie=${s.isMovie}): ${s.episodes?.length} eps`);
    s.episodes?.slice(0, 5).forEach((ep, i) => {
      console.log(`  [${i+1}] title="${ep.title}", posterPath=${ep.posterPath}, backdropPath=${ep.backdropPath}`);
      console.log(`       url="${ep.sources?.[0]?.url}"`);
    });
  });
}
