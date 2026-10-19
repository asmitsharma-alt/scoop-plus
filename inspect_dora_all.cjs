const cat = require('./src/data/catalog.json');
const dora = cat.franchises.find(f => f.id === 'doraemon');

console.log('DORAEMON CATALOG SUMMARY:\n');
dora.seasons.forEach(s => {
  console.log(`=== SEASON ${s.seasonNumber} (${s.episodes.length} episodes) ===`);
  const samples = [
    s.episodes[0],
    s.episodes[1],
    s.episodes[2],
    s.episodes[Math.floor(s.episodes.length / 2)],
    s.episodes[s.episodes.length - 1]
  ].filter(Boolean);

  samples.forEach(e => {
    console.log(`  Ep ${e.episodeNumber} | File: ${e.filename} | Title: ${e.title} | Clean: ${e.cleanTitle}`);
  });
  console.log('');
});
