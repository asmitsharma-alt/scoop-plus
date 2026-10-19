const fs = require('fs');
const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));

const dMovies = catalog.franchises.find(f => f.id === 'doraemon_movies');
const eps = dMovies.seasons[0].episodes;
console.log('Total Doraemon movies:', eps.length);
eps.forEach((ep, i) => {
  console.log(`[${i+1}] ${ep.title}`);
  console.log(`     streamUrl: ${ep.streamUrl}`);
  console.log(`     sources: ${JSON.stringify(ep.sources)}`);
});
