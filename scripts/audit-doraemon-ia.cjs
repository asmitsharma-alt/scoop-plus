const { execSync } = require('child_process');
const fs = require('fs');

const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));
const dMovies = catalog.franchises.find(f => f.id === 'doraemon_movies');
const eps = dMovies.seasons[0].episodes;

console.log('Auditing all 40 Doraemon movie streams and finding their working AAC streams...');

// Let's inspect Archive.org filenames in doraemon-movie-01-40-1980-2020-1080p-amzn-web-dl-japanese-ddp-hindi-zr0
const https = require('https');

function getArchiveFiles(ident) {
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
  const archiveFiles = await getArchiveFiles("doraemon-movie-01-40-1980-2020-1080p-amzn-web-dl-japanese-ddp-hindi-zr0");
  console.log(`Found ${archiveFiles.length} files in main Doraemon archive.`);
  
  const iaMp4s = archiveFiles.filter(f => f.name.endsWith('.ia.mp4') && f.name.includes('Hindi'));
  console.log(`Found ${iaMp4s.length} .ia.mp4 Hindi files.`);
  iaMp4s.forEach(f => console.log(' - ' + f.name));
})();
