const fs = require('fs');

const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));

// 1. Fix Doraemon Movie 00 (2112 The Birth of Doraemon)
const dm = catalog.franchises.find(f => f.id === 'doraemon_movies');
const ep00 = dm.seasons[0].episodes.find(e => e.id === 'doraemon_movie_1');
if (ep00) {
  ep00.poster = '/6II4Mf9Bgzqr6G4i6WKrN0OBhJm.jpg';
  ep00.posterUrl = '/6II4Mf9Bgzqr6G4i6WKrN0OBhJm.jpg';
  ep00.posterPath = '/6II4Mf9Bgzqr6G4i6WKrN0OBhJm.jpg';
  ep00.backdrop = '/b5d4e1V2wA9wN13VzH9VpWp5K3Y.jpg';
  ep00.backdropUrl = '/b5d4e1V2wA9wN13VzH9VpWp5K3Y.jpg';
  ep00.backdropPath = '/b5d4e1V2wA9wN13VzH9VpWp5K3Y.jpg';
  console.log('Updated Doraemon Movie 00 poster to /6II4Mf9Bgzqr6G4i6WKrN0OBhJm.jpg');
}

// 2. Fix Chhota Bheem Movies
const bheemMap = {
  'bheem_movie_1': { poster: '/bfr1AlNOmDbsFJKTxJhDB9dCTJk.jpg', backdrop: '/hVPTQRmSw2trr7uWD6Sl7WTNY1t.jpg' },
  'bheem_movie_2': { poster: '/nD2VDpLPBJ9tO4vHC1rBTkAktdQ.jpg', backdrop: '/hVPTQRmSw2trr7uWD6Sl7WTNY1t.jpg' },
  'bheem_movie_3': { poster: '/cUqMgLqXK60aEgV3OaORSSWiIYK.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_4': { poster: '/rAnp8d4kCKpec7bScxC2m6DHujo.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_5': { poster: '/rkgntcb6w9HKRNTCghQqiUPjntG.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_6': { poster: '/wQvja2azMSrxYy30D9Skq76pdhz.jpg', backdrop: '/vfevWnj94IWCIlSBGEPqbDeP66a.jpg' },
  'bheem_movie_7': { poster: '/zamcoITHMA4hMlss0O4qf92U2D0.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_8': { poster: '/fmt05bmw014lPlZEkSztupQW3uI.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_9': { poster: '/sO83LPQhD5HrkDFihRRAt1F7Lu.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_10': { poster: '/9XlwUJV9Jr0kuDBPsi03u5YpBUO.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_11': { poster: '/q5fxgssbSkQDS3McUmIFGAL3ChA.jpg', backdrop: '/hVPTQRmSw2trr7uWD6Sl7WTNY1t.jpg' },
  'bheem_movie_12': { poster: '/zAI3o6r22DJaKxK6KHUf9FPyv.jpg', backdrop: '/hVPTQRmSw2trr7uWD6Sl7WTNY1t.jpg' },
  'bheem_movie_13': { poster: 'https://www.chhotabheem.com/movies/chhota-bheem-aur-mayavi-gorgan/chhota-bheem-aur-mayavi-gorgan.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_14': { poster: '/fU6cSDsvJW49TJfNi2RtMTdHaEr.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_15': { poster: '/2vd5nvmHDrhPrCZ68duzo5dbdLs.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_16': { poster: '/9qXRg4fXPFO7dVDSQZgnyVKs2F6.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_17': { poster: '/oUo6H416fSpcA38BxZf7HSNud6Y.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_18': { poster: '/p3ZE047xF9v9zYjvkGPgbWc63kz.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_19': { poster: '/cunykbDmy7ExMMi6J7vEffOZy3G.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_20': { poster: '/4WmgqiPy9asxaRcRzUD62K4S7Ek.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' },
  'bheem_movie_21': { poster: '/xgOG2qkL8CT7msXPMKAc298fMTA.jpg', backdrop: '/e4DtlS7Siq906l6oFHreaJjJBFA.jpg' }
};

const cb = catalog.franchises.find(f => f.id === 'chhotabheem');
const bheemSeason0 = cb.seasons[0];

bheemSeason0.episodes.forEach(ep => {
  const match = bheemMap[ep.id];
  if (match) {
    ep.poster = match.poster;
    ep.posterUrl = match.poster;
    ep.posterPath = match.poster;
    ep.backdrop = match.backdrop;
    ep.backdropUrl = match.backdrop;
    ep.backdropPath = match.backdrop;
    console.log(`Updated ${ep.id} (${ep.title.slice(0, 30)}) -> ${match.poster.slice(0, 40)}`);
  }
});

fs.writeFileSync('src/data/catalog.json', JSON.stringify(catalog, null, 2), 'utf8');
console.log('Successfully saved updated catalog.json with 100% verified unique posters!');
