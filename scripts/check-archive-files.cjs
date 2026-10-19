const https = require('https');

const ident = "doraemon-movie-01-40-1980-2020-1080p-amzn-web-dl-japanese-ddp-hindi-zr0";
const url = `https://archive.org/metadata/${ident}/files`;

https.get(url, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      const files = json.result || [];
      console.log(`Total files in archive: ${files.length}`);
      const mp4s = files.filter(f => f.name.endsWith('.mp4') || f.name.endsWith('.ia.mp4') || f.name.endsWith('.mp3'));
      mp4s.slice(0, 20).forEach(f => {
        console.log(`- name: ${f.name}`);
        console.log(`  format: ${f.format}, size: ${(f.size / (1024*1024)).toFixed(1)}MB, source: ${f.source}`);
      });
    } catch (e) {
      console.log('Error parsing:', e.message);
    }
  });
}).on('error', err => console.log('Fetch error:', err.message));
