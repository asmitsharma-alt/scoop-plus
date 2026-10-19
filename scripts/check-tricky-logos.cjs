const https = require('https');
const API_KEY = 'febd351cb18c057ef65bd6cd832966b6';

function checkLogos(id) {
  return new Promise(resolve => {
    const url = `https://api.themoviedb.org/3/movie/${id}/images?api_key=${API_KEY}&include_image_language=en,ja,null,hi,zh`;
    https.get(url, res => {
      let d = ''; res.on('data', c => d += c);
      res.on('end', () => {
        try {
          const j = JSON.parse(d);
          console.log(id, 'Logos:', j.logos?.map(l => ({ path: l.file_path, lang: l.iso_639_1 })));
          resolve(j.logos);
        } catch {
          resolve([]);
        }
      });
    });
  });
}

async function run() {
  await checkLogos(280507);
  await checkLogos(1030587);
  await checkLogos(1148677);
}
run();
