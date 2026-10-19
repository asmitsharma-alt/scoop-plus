const fs = require('fs');
const cat = JSON.parse(fs.readFileSync('./src/data/catalog.json', 'utf8'));
const dmMovies = cat.franchises.find(f => f.id === 'doraemon_movies');
console.log('Total Doraemon movies:', dmMovies?.seasons[0]?.episodes.length);
dmMovies?.seasons[0]?.episodes.forEach((e, idx) => {
  console.log(`${idx + 1}. [${e.id}] "${e.title}" | tmdbId: ${e.tmdbId} | logoUrl: ${e.logoUrl}`);
});
