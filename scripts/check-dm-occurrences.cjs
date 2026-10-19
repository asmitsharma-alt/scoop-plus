const cat = require('../src/data/catalog.json');
cat.franchises.forEach(f => {
  f.seasons.forEach(s => {
    const dmEps = s.episodes.filter(e => e.id.startsWith('doraemon_movie_'));
    if (dmEps.length > 0) {
      console.log('Found ' + dmEps.length + ' movie episodes in franchise: ' + f.id + ', season: ' + s.id);
    }
  });
});
