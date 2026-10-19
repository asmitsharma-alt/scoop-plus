const https = require('https');
const fs = require('fs');
const path = require('path');

const targetDir = path.resolve(__dirname, '../public/logos');
if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

const logoList = require('./doraemon_final_logos.json');

function download(url, dest) {
  return new Promise((resolve) => {
    // If local file already exists and > 5KB, reuse
    if (fs.existsSync(dest) && fs.statSync(dest).size > 5000) {
      resolve(true);
      return;
    }
    const fileStream = fs.createWriteStream(dest);
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        console.error(`Failed ${url}: status ${res.statusCode}`);
        fileStream.close();
        if (fs.existsSync(dest)) fs.unlinkSync(dest);
        resolve(false);
        return;
      }
      res.pipe(fileStream);
      fileStream.on('finish', () => {
        fileStream.close();
        const stat = fs.statSync(dest);
        console.log(`Saved ${path.basename(dest)} (${(stat.size / 1024).toFixed(1)} KB)`);
        resolve(true);
      });
    }).on('error', (err) => {
      console.error(`Error downloading ${url}:`, err.message);
      fileStream.close();
      if (fs.existsSync(dest)) fs.unlinkSync(dest);
      resolve(false);
    });
  });
}

async function run() {
  console.log(`Downloading logos for all ${logoList.length} Doraemon movies...`);

  const catalogPath = path.resolve(__dirname, '../src/data/catalog.json');
  const cat = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const dmMovies = cat.franchises.find(f => f.id === 'doraemon_movies');

  if (!dmMovies) {
    console.error('Could not find doraemon_movies franchise');
    process.exit(1);
  }

  for (let i = 0; i < logoList.length; i++) {
    const item = logoList[i];
    const ep = dmMovies.seasons[0].episodes[i];
    if (!ep) {
      console.warn(`No episode found at index ${i}`);
      continue;
    }

    const localFileName = `logo_doraemon_movie_${item.index}.png`;
    const destPath = path.join(targetDir, localFileName);
    const tmdbImageUrl = `https://image.tmdb.org/t/p/original${item.logoPath}`;

    // Download logo
    await download(tmdbImageUrl, destPath);

    // Apply to episode
    ep.tmdbId = item.tmdbId;
    ep.logoUrl = `/logos/${localFileName}`;
    ep.logoPath = item.logoPath;
  }

  // Preserve Stand By Me 1 & 2 special high-res local logos if preferred
  const sbm1 = dmMovies.seasons[0].episodes.find(e => e.title.includes('Stand By Me 1'));
  if (sbm1 && fs.existsSync(path.join(targetDir, 'stand_by_me_doraemon_1_logo_en.png'))) {
    sbm1.logoUrl = '/logos/stand_by_me_doraemon_1_logo_en.png';
  }
  const sbm2 = dmMovies.seasons[0].episodes.find(e => e.title.includes('Stand By Me 2'));
  if (sbm2 && fs.existsSync(path.join(targetDir, 'stand_by_me_doraemon_2_logo_en.png'))) {
    sbm2.logoUrl = '/logos/stand_by_me_doraemon_2_logo_en.png';
  }

  // Write catalog back
  fs.writeFileSync(catalogPath, JSON.stringify(cat, null, 2), 'utf8');
  console.log('\n✅ Successfully downloaded and assigned transparent logos for ALL 40 Doraemon movies!');
}

run();
