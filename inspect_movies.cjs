const catalog = require('./src/data/catalog.json');
const dMovies = catalog.franchises.find(f => f.id.includes('doraemon_movies') || f.name.includes('Movie'));
if (!dMovies) {
  console.log('Franchises found:', catalog.franchises.map(f => f.name));
  process.exit(0);
}

console.log('Franchise:', dMovies.name, 'Total Movies:', dMovies.seasons[0].episodes.length);
dMovies.seasons[0].episodes.forEach((e, idx) => {
  console.log(`[${idx + 1}] ID: ${e.id} | FILE_ID: ${e.fileId} | TITLE: ${e.title}`);
});
