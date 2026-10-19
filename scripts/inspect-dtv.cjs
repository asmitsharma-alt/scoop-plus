const fs = require('fs');
const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));

const dTv = catalog.franchises.find(f => f.id === 'doraemon');
console.log('Doraemon TV total seasons:', dTv.seasons.length);
const s1 = dTv.seasons[0];
console.log('Season 1 episodes:', s1.episodes.length);
console.log('Sample TV episode:', JSON.stringify(s1.episodes[0], null, 2));
