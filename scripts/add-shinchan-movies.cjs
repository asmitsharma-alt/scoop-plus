const fs = require('fs');
const path = require('path');

const catalogPath = path.resolve(__dirname, '../src/data/catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

const rawList = [
  {
    filename: 'Shinchan_Movie_04_Adventures_in_Henderland_Hindi.mp4',
    size_mb: 549.41,
    file_id: '187RSwUAIidMFysE4KL283VsZjMiMKFGM',
    tmdbId: 128871,
    cleanTitle: 'Movie 04: Adventures in Henderland',
    displayTitle: 'Shinchan: Adventures in Henderland (Movie 04)',
    poster: '/eD4OjlukN78DNNZ70fL2ItRQoNQ.jpg',
    backdrop: '/n65ypE18pRsYjrYbCwEtiSgNEpx.jpg',
    year: 1996,
    rating: 7.2,
    overview: 'The Futaba Kindergarten kids are so excited for their trip to the Henderland amusement park, but Shin-chan soon learns there are evil forces at play!'
  },
  {
    filename: 'Shinchan_Movie_05_Dark_Tama_Tama_Thrilling_Chase_Hindi.mp4',
    size_mb: 553.23,
    file_id: '1XSQbtulArShDhEmhgcMmYi270_WKEo4Y',
    tmdbId: 89458,
    cleanTitle: 'Movie 05: Dark Tama Tama Thrilling Chase',
    displayTitle: 'Shinchan: Dark Tama Tama Thrilling Chase (Movie 05)',
    poster: '/dFV1UkIxxD98iGp7eqyQGjMw3wX.jpg',
    backdrop: '/ubpleh5Oj6ymlZsGUGo77hOKXXR.jpg',
    year: 1997,
    rating: 7.3,
    overview: 'A struggle ensues between the Okama and the Hexson over mystical orbs which are keys to evil powers. Things get even worse when Himawari accidentally swallows one of the glowing orbs!'
  },
  {
    filename: 'Shinchan_Movie_07_The_Hot_Springs_Final_Battle_Hindi.mp4',
    size_mb: 561.19,
    file_id: '1cXXraBKNaAwJ0KNhcQlP3gM6GrKkrmnA',
    tmdbId: 128878,
    cleanTitle: 'Movie 07: The Hot Springs Final Battle',
    displayTitle: 'Shinchan: The Hot Springs Final Battle (Movie 07)',
    poster: '/buQjzchKfrbKioiptk22y2TQNSj.jpg',
    backdrop: '/qHJe3nWhDaRk4LguKuYtQk4aA8y.jpg',
    year: 1999,
    rating: 6.4,
    overview: "A giant robot terrorizes Kasukabe as an evil underground group tries to destroy the world's hot springs. The Nohara family teams up with the Hot Springs Guards to protect the springs of legend."
  },
  {
    filename: 'Shinchan_Movie_08_Villain_Aur_Dulhan_1080p_FHD_Hindi.mp4',
    size_mb: 1016.28,
    file_id: '170jrAqKBcixgiRfuNbqGnBcMo4BsEAfZ',
    tmdbId: 117352,
    cleanTitle: 'Movie 08: Villain Aur Dulhan (Super-Dimension!)',
    displayTitle: 'Shinchan: Villain Aur Dulhan (Movie 08 • My Bride)',
    poster: '/zUoLr4wvk45t19HdrNWFGp0RtbG.jpg',
    backdrop: '/snDGwQ3fbfNiGwUfT7dVPQ4MTSV.jpg',
    year: 2010,
    rating: 7.6,
    overview: "Tamiko, a woman claiming to be Shin-chan's future bride, arrives from the desolate Neo Tokyo of the future. Shin-chan journeys forward in time to save his adult self and prevent world domination!"
  },
  {
    filename: 'Shinchan_Movie_09_The_Adult_Empire_Strikes_Back_Hindi.mp4',
    size_mb: 512.24,
    file_id: '1bjKmxw9FC8N1AZAIW2tk5W69hV5hyNBE',
    tmdbId: 37280,
    cleanTitle: 'Movie 09: The Adult Empire Strikes Back',
    displayTitle: 'Shinchan: The Adult Empire Strikes Back (Movie 09)',
    poster: '/heJkgOCx4pHqdooYA1h7B65ghvf.jpg',
    backdrop: '/xGGqwdWOrCfOpwK6RGqswbihwxY.jpg',
    year: 2001,
    rating: 8.2,
    overview: 'When a nostalgic 20th Century Expo enchants adults across Japan with scents of their youth, they abandon their responsibilities. Shin-chan and the Kasukabe Defense Force must venture forward to reclaim their parents and the future.'
  },
  {
    filename: 'Shinchan_Movie_12_The_Adventures_of_Kasukabe_Boys_Hindi.mp4',
    size_mb: 368.55,
    file_id: '1voc0l-aXMat7F7lF1FakeTRfR0MZth8p',
    tmdbId: 160446,
    cleanTitle: 'Movie 12: The Adventures of Kasukabe Boys',
    displayTitle: 'Shinchan: The Adventures of Kasukabe Boys (Movie 12)',
    poster: '/1o0VFMuFrcczh3vNPWOGzEPjMjK.jpg',
    backdrop: '/lvoACuXwhmOCr0I29QflIhYGPjd.jpg',
    year: 2004,
    rating: 7.0,
    overview: 'Playing hide-and-seek in an old cinema, Shin-chan and his friends get magically sucked into a dusty Western flick, losing their memories one by one as they strive to defeat the governor and return home.'
  },
  {
    filename: 'Shinchan_Movie_13_Kaanta_Lagaa_1080p_FHD_Hindi.mp4',
    size_mb: 954.9,
    file_id: '1ROPD2c8ENNac6m3dXnA-iL0fdz6NClCR',
    tmdbId: 371236,
    cleanTitle: 'Movie 13: Kaanta Lagaa (Cactus Large Attack)',
    displayTitle: 'Shinchan: Kaanta Lagaa - Cactus Attack (Movie 13)',
    poster: '/rdIhlmuqFZ8gQtBbGQcCkLJ7jmB.jpg',
    backdrop: '/mBASjOb6DecQGZGPvnPlhOgnAUj.jpg',
    year: 2015,
    rating: 7.0,
    overview: "The Noharas relocate to Madakueruyobaka, Mexico after Hiroshi's promotion. But when mutant carnivorous cacti begin devouring the town, Shin-chan leads a courageous town defense!"
  },
  {
    filename: 'Shinchan_Movie_19_The_Spy_Hindi.mp4',
    size_mb: 554.76,
    file_id: '1zYhBBKXE65jThv2LQhSOSrwye0yyPI39',
    tmdbId: 163754,
    cleanTitle: 'Movie 19: The Spy (Operation Golden Spy)',
    displayTitle: 'Shinchan: Operation Golden Spy (Movie 19)',
    poster: '/bXorDERG6ARfayQwKNCC4d37OWd.jpg',
    backdrop: '/obqeCTbgmCjqvj9LWjjrAucTszH.jpg',
    year: 2011,
    rating: 6.7,
    overview: 'Shin-chan is recruited by Lemon, a mysterious girl who claims to be an Action Mask secret agent. Shin-chan trains to become a top spy on a mission to infiltrate the Dr. Hekideru Research Institute.'
  },
  {
    filename: 'Shinchan_Movie_29_The_Mystery_of_Tenkasu_Academy_Hindi.mp4',
    size_mb: 598.69,
    file_id: '1PXgqNsRidXceBTUIuC77l-1q1Wqu4NOt',
    tmdbId: 795564,
    cleanTitle: 'Movie 29: The Mystery of Tenkasu Academy',
    displayTitle: 'Shinchan: The Mystery of Tenkasu Academy (Movie 29)',
    poster: '/onjXddYzreFnVHUGiAoCFNJtequ.jpg',
    backdrop: '/s7LkZrweSohEsAtUJYgVgOHNGS8.jpg',
    year: 2021,
    rating: 7.6,
    overview: 'Shin-chan and the Kasukabe Defense Force attend a one-week stay at Tenkatouitsu Kasukabe Private Academy. But when Kazama is attacked and turned completely foolish, the gang forms a detective agency to solve the mystery.'
  },
  {
    filename: 'Shinchan_Movie_30_The_Legend_of_Ninja_Mononoke_Hindi.mp4',
    size_mb: 565.33,
    file_id: '13IlX16JrWb1UY4aWDp6XBlCzogZrsdz8',
    tmdbId: 955666,
    cleanTitle: 'Movie 30: The Legend of Ninja Mononoke',
    displayTitle: 'Shinchan: The Legend of Ninja Mononoke (Movie 30)',
    poster: '/wyYfIWUtetlfxor8ibugKXthdKE.jpg',
    backdrop: '/omh9QGm5Sdk8OfKx76ukF7tZ1Ey.jpg',
    year: 2022,
    rating: 7.2,
    overview: "A woman named Chiyo Hesogakure arrives claiming she is Shin-chan's real mother and takes him to an ancestral ninja village. Shin-chan must master secret ninja arts to stop the Earth's navel stopper from blowing!"
  },
  {
    filename: 'Shinchan_Movie_31_Battle_of_Supernatural_Powers_3D_Hindi.mp4',
    size_mb: 1110.06,
    file_id: '1no7onwYXnXeTYiXBxwjHYf0KIXBq6KNr',
    tmdbId: 1059572,
    cleanTitle: 'Movie 31: Battle of Supernatural Powers 3D',
    displayTitle: 'Shinchan: Battle of Supernatural Powers ~3D~ (Movie 31)',
    poster: '/a56Fm2YWrlnqlC3TIgDvCJdzlKI.jpg',
    backdrop: '/gjEiHrj8dSsgL25XbIxT9o5qO3u.jpg',
    year: 2023,
    rating: 7.2,
    overview: 'A glowing white light from the cosmos strikes Shin-chan, granting him telekinetic superpowers! When a disgruntled man is hit by dark cosmic rays and starts wrecking havoc, Shin-chan steps up to save the world in stunning 3D CG.'
  },
  {
    filename: 'Shinchan_Movie_32_Our_Dinosaur_Diary_2024_Hindi.mp4',
    size_mb: 964.34,
    file_id: '1g1THTli0Avwsd1ai1T0dY3jS78Ta23Dw',
    tmdbId: 1221404,
    cleanTitle: 'Movie 32: Our Dinosaur Diary (2024)',
    displayTitle: 'Shinchan: Our Dinosaur Diary (Movie 32 • 2024)',
    poster: '/n7YcOeqPOmvQ2PUatn4UqV5YStj.jpg',
    backdrop: '/o7mV4RKh1ZwuUdsCHTgzmssENHQ.jpg',
    year: 2024,
    rating: 6.0,
    overview: "Shiro discovers a small baby dinosaur named Nana by the riverbed. As Shin-chan and friends form an unbreakable bond with Nana, dinosaurs escape from the ultra-modern 'Dino's Island' theme park and run rampant in Tokyo and Kasukabe!"
  },
  {
    filename: 'Shinchan_Movie_33_The_Spicy_Kasukabe_Dancers_1080p_FHD_Hindi.mp4',
    size_mb: 1010.41,
    file_id: 'local-2122',
    tmdbId: 1404404,
    cleanTitle: 'Movie 33: The Spicy Kasukabe Dancers',
    displayTitle: 'Shinchan: The Spicy Kasukabe Dancers (Movie 33 • 2025)',
    poster: '/6IAvfDmAqsFTFi66Qpf0GwpLiZP.jpg',
    backdrop: '/uHwUVYtQUHm1nYVQOuz2xPQZzFH.jpg',
    year: 2025,
    rating: 6.8,
    overview: 'Shin-chan and the Kasukabe Defense Force light up the dance floor in an electrifying, spicy salsa musical adventure full of high-stakes comedy and sizzling dance battles!'
  },
  {
    filename: 'Shinchan_Special_Go_Go_Hokaido_Hindi.mp4',
    size_mb: 170.14,
    file_id: 'local-2126',
    tmdbId: 30623,
    cleanTitle: 'Special: Go Go Hokkaido Holiday Trip',
    displayTitle: 'Shinchan: Go Go Hokkaido Family Vacation (Special)',
    poster: '/xnXWtkrvi9Pj53Ne243XuiBvNv5.jpg',
    backdrop: '/70xTjXpb0kfOhTRJqKwDYSG8Kle.jpg',
    year: 2018,
    rating: 7.5,
    overview: 'Shin-chan and the Nohara family embark on an unforgettable, comedy-packed holiday trip across the snowy wonderland of Hokkaido.'
  },
  {
    filename: 'Shinchan_Special_Mitsy_Aur_Muft_Ka_Discount_Hindi.mp4',
    size_mb: 242.59,
    file_id: 'local-2124',
    tmdbId: 30623,
    cleanTitle: 'Special: Mitsy Aur Muft Ka Discount',
    displayTitle: 'Shinchan: Mitsy Aur Muft Ka Discount (Special)',
    poster: '/iqyfhfJOLBV9VLM4z6Z3rrh8lxC.jpg',
    backdrop: '/pzJltbaBthuE8y1e3CxhrspyIOE.jpg',
    year: 2019,
    rating: 7.4,
    overview: 'Mitsy goes all-out on a wild shopping spree for free discounts and grocery bargains, only for Shin-chan to turn everything into hilarious chaos.'
  }
];

function buildEpisode(item, index, seasonNumber) {
  const streamUrl = item.file_id.startsWith('local-')
    ? `https://drive.google.com/uc?export=download&id=${item.file_id}`
    : `https://drive.usercontent.google.com/download?id=${item.file_id}&export=download&confirm=t`;

  return {
    id: `shinchan_movie_${index + 1}`,
    title: item.displayTitle,
    cleanTitle: item.cleanTitle,
    seasonNumber: seasonNumber,
    episodeNumber: index + 1,
    filename: item.filename,
    sizeMb: item.size_mb,
    sizeGb: Number((item.size_mb / 1024).toFixed(2)),
    fileId: item.file_id,
    streamUrl: streamUrl,
    isMovie: true,
    tmdbId: item.tmdbId,
    poster: item.poster,
    posterUrl: item.poster,
    posterPath: item.poster,
    backdrop: item.backdrop,
    backdropUrl: item.backdrop,
    backdropPath: item.backdrop,
    year: item.year,
    rating: item.rating,
    overview: item.overview
  };
}

// 1. Build episodes for dedicated shinchan_movies franchise (season 1)
const franchiseEpisodes = rawList.map((item, idx) => buildEpisode(item, idx, 1));

// 2. Build dedicated shinchan_movies franchise
const shinchanMoviesFranchise = {
  id: 'shinchan_movies',
  name: 'Shin-chan: The Movies',
  mediaType: 'movie',
  tmdbId: 30623,
  rating: 7.8,
  year: '1996–2025',
  tagline: 'Theatrical Anime Masterpieces: Kasukabe Defense Force Assemble!',
  overview: 'Join Shin-chan, Shiro, and the Kasukabe Defense Force across action-packed, side-splitting blockbuster films—from Henderland and Adult Empire to Supernatural Powers 3D and Our Dinosaur Diary.',
  badge: '15 MOVIES & SPECIALS',
  accentColor: '#FFD700',
  posterPath: '/heJkgOCx4pHqdooYA1h7B65ghvf.jpg',
  backdropPath: '/xGGqwdWOrCfOpwK6RGqswbihwxY.jpg',
  totalEpisodes: 15,
  seasons: [
    {
      id: 'shinchan_movies_vol1',
      name: 'Theatrical Movies & TV Specials',
      seasonNumber: 1,
      isMovie: true,
      episodes: franchiseEpisodes
    }
  ]
};

// 3. Remove existing shinchan_movies if previously added
catalog.franchises = catalog.franchises.filter(f => f.id !== 'shinchan_movies');
catalog.franchises.push(shinchanMoviesFranchise);

// 4. Also add / update Season 0 in the main shinchan TV franchise for seamless switching
const mainShinchan = catalog.franchises.find(f => f.id === 'shinchan');
if (mainShinchan) {
  const tvEpisodes = rawList.map((item, idx) => buildEpisode(item, idx, 0));
  // Filter out any existing season 0
  mainShinchan.seasons = mainShinchan.seasons.filter(s => s.seasonNumber !== 0);
  // Prepend Season 0 as Theatrical Movies & Specials
  mainShinchan.seasons.unshift({
    id: 'shinchan_movies_season',
    name: 'Theatrical Movies & Specials',
    seasonNumber: 0,
    isMovie: true,
    episodes: tvEpisodes
  });
  mainShinchan.badge = `${mainShinchan.seasons.length - 1} SEASONS • MOVIES`;
}

// 5. Update catalog metadata
catalog.totalFranchises = catalog.franchises.length;
catalog.totalEpisodes = catalog.franchises.reduce(
  (sum, f) => sum + f.seasons.reduce((sSum, s) => sSum + s.episodes.length, 0),
  0
);
catalog.generatedAt = new Date().toISOString();

fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2), 'utf8');
console.log('Successfully updated catalog.json!');
console.log('Total franchises:', catalog.totalFranchises);
console.log('Total episodes:', catalog.totalEpisodes);
console.log('Shinchan Movies count:', shinchanMoviesFranchise.seasons[0].episodes.length);
