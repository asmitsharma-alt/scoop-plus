const fs = require('fs');
const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));

const dMovies = catalog.franchises.find(f => f.id === 'doraemon_movies');
console.log('Sample Doraemon movie episode:');
console.log(JSON.stringify(dMovies.seasons[0].episodes[0], null, 2));

const bheem = catalog.franchises.find(f => f.id === 'chhotabheem');
console.log('\nSample Chhota Bheem movie episode:');
console.log(JSON.stringify(bheem.seasons[0].episodes[0], null, 2));
