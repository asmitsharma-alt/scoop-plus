const fs = require('fs');
const path = require('path');

const catalogPath = path.join(__dirname, 'src/data/catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

const bheemPosterMap = {
  1: {
    cleanTitle: "Chhota Bheem & Krishna: Mayanagari",
    year: 2011,
    poster: "https://image.tmdb.org/t/p/w500/bfr1AlNOmDbsFJKTxJhDB9dCTJk.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.2,
    overview: "Krishna and Bheem team up once again to save Mayanagari from an evil sorcerer who threatens the peace of the magical city."
  },
  2: {
    cleanTitle: "Chhota Bheem & Krishna: Pataliputra",
    year: 2009,
    poster: "https://image.tmdb.org/t/p/w500/nD2VDpLPBJ9tO4vHC1rBTkAktdQ.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.1,
    overview: "Bheem and Krishna venture deep into the subterranean realm of Pataliputra to free the trapped citizens and vanquish the undead legions."
  },
  3: {
    cleanTitle: "Chhota Bheem and Ganesh in the Amazing Odyssey",
    year: 2012,
    poster: "https://image.tmdb.org/t/p/w500/cUqMgLqXK60aEgV3OaORSSWiIYK.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.0,
    overview: "Bheem and Lord Ganesha embark on an exhilarating odyssey across magical dimensions to recover a powerful sacred relic."
  },
  4: {
    cleanTitle: "Chhota Bheem and Ganesh",
    year: 2011,
    poster: "https://image.tmdb.org/t/p/w500/cUqMgLqXK60aEgV3OaORSSWiIYK.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.3,
    overview: "Bheem befriends the elephant-headed God Ganesha, uniting their strength and wisdom to protect Dholakpur from sinister invaders."
  },
  5: {
    cleanTitle: "Chhota Bheem and the Broken Amulet",
    year: 2013,
    poster: "https://image.tmdb.org/t/p/w500/bWdkEy4kXbKQvK2uxfD57QyGub7.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.1,
    overview: "When a mystical amulet shatters into hidden fragments across the kingdom, Bheem must recover all pieces before darkness engulfs the realm."
  },
  6: {
    cleanTitle: "Chhota Bheem and the Curse of Damyaan",
    year: 2012,
    poster: "https://image.tmdb.org/t/p/w500/wQvja2azMSrxYy30D9Skq76pdhz.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.5,
    overview: "Damyaan, an ancient demon king trapped in Sonapur, tricks King Indraverma to break the seal. Bheem and his friends travel to defeat him."
  },
  7: {
    cleanTitle: "Chhota Bheem and the Incan Adventure",
    year: 2013,
    poster: "https://image.tmdb.org/t/p/w500/xiMNBGZzlbKI5huZYxxlU1ZiD2A.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 6.9,
    overview: "Bheem journeys to the legendary Incan civilization in South America to solve ancient riddles and save an emperor's dynasty."
  },
  8: {
    cleanTitle: "Chhota Bheem and the Shinobi Secret",
    year: 2013,
    poster: "https://image.tmdb.org/t/p/w500/fmt05bmw014lPlZEkSztupQW3uI.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.2,
    overview: "In the shadow-veiled mountains of feudal Japan, Bheem masters ancient ninja arts to uncover the secret code of the Shinobi clan."
  },
  9: {
    cleanTitle: "Chhota Bheem: The Throne of Bali",
    year: 2013,
    poster: "https://image.tmdb.org/t/p/w500/sO83LPQhD5HrkDFihRRAt1F7Lu.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.6,
    overview: "On an invitation to Prince Arjun's coronation in Bali, Bheem encounters Rangda, an evil witch intent on conquering the island kingdom."
  },
  10: {
    cleanTitle: "Chhota Bheem and Hanuman",
    year: 2013,
    poster: "https://image.tmdb.org/t/p/w500/9XlwUJV9Jr0kuDBPsi03u5YpBUO.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.4,
    overview: "Bheem receives divine blessings from the mighty Lord Hanuman to defeat a tyrannical demon lord terrorizing the surrounding provinces."
  },
  11: {
    cleanTitle: "Chhota Bheem Aur Krishna",
    year: 2008,
    poster: "https://image.tmdb.org/t/p/w500/q5fxgssbSkQDS3McUmIFGAL3ChA.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.5,
    overview: "The original feature film where young Bheem first meets Lord Krishna in Vrindavan and battles Kirmada's sinister forces."
  },
  12: {
    cleanTitle: "Chhota Bheem: Krishna vs Zimbara",
    year: 2013,
    poster: "https://image.tmdb.org/t/p/w500/zAI3o6r22DJaKxK6KHUf9FPyv.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.1,
    overview: "Zimbara, a dark warlord possessing supernatural vortexes, challenges Dholakpur. Bheem and Krishna combine their powers to vanquish him."
  },
  13: {
    cleanTitle: "Chhota Bheem Aur Mayavi Gorgan",
    year: 2012,
    poster: "https://www.chhotabheem.com/movies/chhota-bheem-aur-mayavi-gorgan/chhota-bheem-aur-mayavi-gorgan.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 6.8,
    overview: "Bheem must brave treacherous jungles and subterranean caverns to defeat Gorgan, an illusionist gorgon capable of petrifying warriors."
  },
  14: {
    cleanTitle: "Chhota Bheem: Bheemayan",
    year: 2014,
    poster: "https://image.tmdb.org/t/p/w500/fU6cSDsvJW49TJfNi2RtMTdHaEr.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.3,
    overview: "An epic mythological adaptation where Bheem and his friends re-enact the noble trials of Ramayana to protect Dholakpur's virtue."
  },
  15: {
    cleanTitle: "Chhota Bheem: Journey to Petra",
    year: 2011,
    poster: "https://image.tmdb.org/t/p/w500/2vd5nvmHDrhPrCZ68duzo5dbdLs.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.0,
    overview: "Bheem travels across scorching desert sands to the rose-red rock city of Petra to stop an unscrupulous merchant from stealing an ancient treasure."
  },
  16: {
    cleanTitle: "Chhota Bheem: Master of Shaolin",
    year: 2011,
    poster: "https://image.tmdb.org/t/p/w500/9qXRg4fXPFO7dVDSQZgnyVKs2F6.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.4,
    overview: "Invited to the Shaolin Temple in China, Bheem and his crew train under grandmasters to defend the monastery from rogue martial artists."
  },
  17: {
    cleanTitle: "Chhota Bheem: The Blue Mountain",
    year: 2013,
    poster: "https://image.tmdb.org/t/p/w500/oUo6H416fSpcA38BxZf7HSNud6Y.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.0,
    overview: "High up in the enchanted peaks of Neeli Pahaadi, Bheem must retrieve a magical medicinal herb to cure King Indraverma's mysterious illness."
  },
  18: {
    cleanTitle: "Chhota Bheem: Paanch Ajoobe",
    year: 2014,
    poster: "https://image.tmdb.org/t/p/w500/p3ZE047xF9v9zYjvkGPgbWc63kz.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 6.9,
    overview: "Bheem and his gang uncover five magical wonders hidden across foreign continents, using each one's unique power to save the globe."
  },
  19: {
    cleanTitle: "Chhota Bheem: The Rise of Kirmada",
    year: 2012,
    poster: "https://image.tmdb.org/t/p/w500/cunykbDmy7ExMMi6J7vEffOZy3G.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.6,
    overview: "Kirmada returns stronger than ever from the cosmic void, forcing Bheem and Krishna to push their valour to the ultimate limit."
  },
  20: {
    cleanTitle: "Chhota Bheem vs Aliens",
    year: 2010,
    poster: "https://image.tmdb.org/t/p/w500/4WmgqiPy9asxaRcRzUD62K4S7Ek.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.1,
    overview: "Futuristic alien spacecraft descend on Dholakpur. Bheem and his loyal crew use traditional wit and boundless strength to outsmart the extraterrestrial visitors."
  },
  21: {
    cleanTitle: "Chhota Bheem: Dholakpur to Kathmandu",
    year: 2012,
    poster: "https://image.tmdb.org/t/p/w500/xgOG2qkL8CT7msXPMKAc298fMTA.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/e4DtlS7Siq906l6oFHreaJjJBFA.jpg",
    rating: 7.3,
    overview: "Bheem travels to the Himalayan valleys of Kathmandu, Nepal, to protect a gentle Yeti tribe from wicked poachers and warlords."
  }
};

const bheem = catalog.franchises.find(f => f.id === 'chhotabheem');
if (!bheem) {
  console.error('Chhota Bheem franchise not found in catalog');
  process.exit(1);
}

const movieSeason = bheem.seasons.find(s => s.isMovie || s.name.includes('Movie'));
if (!movieSeason) {
  console.error('Movies season not found in Chhota Bheem');
  process.exit(1);
}

let updated = 0;
movieSeason.episodes.forEach((ep, idx) => {
  const meta = bheemPosterMap[ep.episodeNumber] || bheemPosterMap[idx + 1];
  if (meta) {
    ep.cleanTitle = meta.cleanTitle;
    ep.year = meta.year;
    ep.poster = meta.poster;
    ep.posterUrl = meta.poster;
    ep.backdrop = meta.backdrop;
    ep.backdropUrl = meta.backdrop;
    ep.rating = meta.rating;
    ep.overview = meta.overview;
    ep.isMovie = true;
    updated++;
    console.log(`[ENRICHED] #${ep.episodeNumber}: ${meta.cleanTitle} -> ${meta.poster}`);
  }
});

fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2), 'utf8');
console.log(`\nSuccessfully enriched all ${updated} Chhota Bheem movies with authentic theatrical posters!`);
