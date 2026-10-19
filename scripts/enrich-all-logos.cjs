const https = require('https');
const fs = require('fs');
const path = require('path');

const targetDir = path.resolve(__dirname, '../public/logos');
if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

const downloads = [
  // Franchise Logos
  {
    name: 'logo_doraemon.png',
    url: 'https://image.tmdb.org/t/p/original/4PyFYwHjmD85jynyTwMKbKiZjZG.png'
  },
  {
    name: 'logo_chhota_bheem.png',
    url: 'https://image.tmdb.org/t/p/original/ep2UDEfIjZCaAZ7Y4II2C8IHCLo.png'
  },
  {
    name: 'logo_pokemon.png',
    url: 'https://image.tmdb.org/t/p/original/xvERvRImZQOj83WPj1y3nxPxMDv.png'
  },
  {
    name: 'logo_shinchan.png',
    url: 'https://image.tmdb.org/t/p/original/cPiVaZoqoIhaD2e8wgaOfdQIpsv.png'
  },
  {
    name: 'logo_oggy.png',
    url: 'https://image.tmdb.org/t/p/original/zl5DcUnfnufQy67Q90rOwKBdGn4.png'
  },
  // Specific Doraemon Dinosaur Movies
  {
    name: 'logo_nobitas_dinosaur_1980.png',
    url: 'https://image.tmdb.org/t/p/original/9z0ZtfoYVosbONqpyaPhCbr4qNb.png'
  },
  {
    name: 'logo_nobitas_new_dinosaur_2020.png',
    url: 'https://image.tmdb.org/t/p/original/zGDGyBljWj6ulWIM51ufmX1QWRX.png'
  },
  {
    name: 'logo_nobita_knights_dinosaurs_1987.png',
    url: 'https://image.tmdb.org/t/p/original/lGm7EExGxM03yB06Wlk3nJ2DEtz.png'
  }
];

function download(file) {
  return new Promise((resolve) => {
    const dest = path.join(targetDir, file.name);
    const fileStream = fs.createWriteStream(dest);
    https.get(file.url, (res) => {
      res.pipe(fileStream);
      fileStream.on('finish', () => {
        fileStream.close();
        const stat = fs.statSync(dest);
        console.log('Downloaded', file.name, '(' + (stat.size / 1024).toFixed(1) + ' KB)');
        resolve(true);
      });
    }).on('error', (err) => {
      console.error('Failed to download', file.name, err.message);
      resolve(false);
    });
  });
}

async function run() {
  console.log('Downloading logos...');
  await Promise.all(downloads.map(download));

  const catalogPath = path.resolve(__dirname, '../src/data/catalog.json');
  const cat = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

  // 1. Assign franchise logos
  const franchiseLogos = {
    doraemon: '/logos/logo_doraemon.png',
    doraemon_movies: '/logos/logo_doraemon.png',
    chhotabheem: '/logos/logo_chhota_bheem.png',
    pokemon: '/logos/logo_pokemon.png',
    shinchan: '/logos/logo_shinchan.png',
    shinchan_movies: '/logos/logo_shinchan.png',
    oggy: '/logos/logo_oggy.png'
  };

  for (const f of cat.franchises) {
    if (franchiseLogos[f.id]) {
      f.logoUrl = franchiseLogos[f.id];
    }
  }

  // 2. Doraemon movies specific updates
  const dmMovies = cat.franchises.find(f => f.id === 'doraemon_movies');
  if (dmMovies) {
    for (const ep of dmMovies.seasons[0].episodes) {
      const lower = ep.title.toLowerCase();
      if (lower.includes("nobita's dinosaur (1980)")) {
        ep.tmdbId = 64789;
        ep.logoUrl = '/logos/logo_nobitas_dinosaur_1980.png';
        ep.logoPath = '/9z0ZtfoYVosbONqpyaPhCbr4qNb.png';
      } else if (lower.includes("nobita's new dinosaur")) {
        ep.tmdbId = 682153;
        ep.logoUrl = '/logos/logo_nobitas_new_dinosaur_2020.png';
        ep.logoPath = '/zGDGyBljWj6ulWIM51ufmX1QWRX.png';
      } else if (lower.includes('knights on dinosaurs')) {
        ep.tmdbId = 72565;
        ep.logoUrl = '/logos/logo_nobita_knights_dinosaurs_1987.png';
        ep.logoPath = '/lGm7EExGxM03yB06Wlk3nJ2DEtz.png';
      } else if (lower.includes('stand by me 1')) {
        ep.tmdbId = 265712;
        ep.logoUrl = '/logos/stand_by_me_doraemon_1_logo_en.png';
      } else if (lower.includes('stand by me 2')) {
        ep.tmdbId = 728754;
        ep.logoUrl = '/logos/stand_by_me_doraemon_2_logo_en.png';
      } else if (!ep.logoUrl) {
        // Fallback to iconic Doraemon logo
        ep.logoUrl = '/logos/logo_doraemon.png';
      }
    }
  }

  // 3. Chhota Bheem movies & TV episodes
  const cb = cat.franchises.find(f => f.id === 'chhotabheem');
  if (cb) {
    for (const season of cb.seasons) {
      for (const ep of season.episodes) {
        if (!ep.logoUrl) {
          ep.logoUrl = '/logos/logo_chhota_bheem.png';
        }
      }
    }
  }

  fs.writeFileSync(catalogPath, JSON.stringify(cat, null, 2), 'utf8');
  console.log('Successfully enriched all Doraemon and Chhota Bheem titles with transparent logos!');
}

run();
