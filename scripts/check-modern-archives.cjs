const https = require('https');

async function getArchiveFiles(ident) {
  return new Promise((resolve) => {
    https.get(`https://archive.org/metadata/${ident}/files`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data).result || []);
        } catch {
          resolve([]);
        }
      });
    }).on('error', () => resolve([]));
  });
}

(async () => {
  console.log('Checking doraemon-nobita-and-the-new-steel-troops-angel-wings-2011-hindi-720p-brrip-exclu_202502:');
  const f1 = await getArchiveFiles('doraemon-nobita-and-the-new-steel-troops-angel-wings-2011-hindi-720p-brrip-exclu_202502');
  f1.filter(f => f.name.endsWith('.mp4')).forEach(f => console.log(' - ' + f.name));

  console.log('\nChecking doraemon-the-movie-nobitas-treasure-island-2018-blu-ray-1080p-x-265-10bit-hindi-:');
  const f2 = await getArchiveFiles('doraemon-the-movie-nobitas-treasure-island-2018-blu-ray-1080p-x-265-10bit-hindi-');
  f2.filter(f => f.name.endsWith('.mp4') || f.name.endsWith('.mkv')).forEach(f => console.log(' - ' + f.name));
})();
