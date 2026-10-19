const https = require('https');
const fs = require('fs');

const API_KEY = 'febd351cb18c057ef65bd6cd832966b6';

function queryTmdb(endpoint) {
  return new Promise((resolve) => {
    const url = `https://api.themoviedb.org/3${endpoint}${endpoint.includes('?') ? '&' : '?'}api_key=${API_KEY}`;
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          resolve(null);
        }
      });
    }).on('error', () => resolve(null));
  });
}

const probeList = require('./doraemon_tmdb_probe.json');

// Fill in the manually resolved ones
const manualFixes = {
  1: { tmdbId: 280507, title: "2112: The Birth of Doraemon" },
  37: { tmdbId: 1030587, title: "Doraemon: Nobita's Sky Utopia" },
  38: { tmdbId: 1148677, title: "Doraemon: Nobita's Earth Symphony" },
  39: { tmdbId: 265712, title: "Stand by Me Doraemon" },
  40: { tmdbId: 728754, title: "Stand by Me Doraemon 2" }
};

async function evaluateAllLogos() {
  const finalMapping = [];

  for (let i = 0; i < probeList.length; i++) {
    const item = probeList[i];
    const idx = item.index;
    const tmdbId = manualFixes[idx]?.tmdbId || item.tmdbId;

    if (!tmdbId) {
      console.log(`Missing TMDB ID for movie index ${idx}`);
      continue;
    }

    const images = await queryTmdb(`/movie/${tmdbId}/images?include_image_language=en,hi,ja,null,zh`);
    const logos = images?.logos || [];

    // Ranking:
    // 1. 'en' logo
    // 2. 'hi' logo
    // 3. 'null'
    // 4. 'ja'
    // 5. any
    const enLogo = logos.find(l => l.iso_639_1 === 'en');
    const hiLogo = logos.find(l => l.iso_639_1 === 'hi');
    const nullLogo = logos.find(l => l.iso_639_1 === null);
    const jaLogo = logos.find(l => l.iso_639_1 === 'ja');
    const chosen = enLogo || hiLogo || nullLogo || jaLogo || logos[0];

    const langPicked = chosen?.iso_639_1 || 'none';
    console.log(`Movie ${idx.toString().padStart(2, '0')}: TMDB ${tmdbId} | Available: [${logos.map(l => l.iso_639_1).join(', ')}] -> Chosen: ${chosen?.file_path} (${langPicked})`);

    finalMapping.push({
      index: idx,
      id: item.id,
      title: item.title,
      tmdbId: tmdbId,
      logoPath: chosen?.file_path || null,
      logoLang: langPicked,
      totalLogos: logos.length
    });
  }

  fs.writeFileSync('scripts/doraemon_final_logos.json', JSON.stringify(finalMapping, null, 2), 'utf8');
  console.log('\nSaved all 40 movie logo selections to scripts/doraemon_final_logos.json');
}

evaluateAllLogos();
