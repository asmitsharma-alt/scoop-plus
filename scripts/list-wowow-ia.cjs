const https = require('https');

const ident = "doraemon-movie-collection-1980-2004-wowow-web-rip-remastered-720p-avc-10bit-zr0";
const url = `https://archive.org/metadata/${ident}/files`;

https.get(url, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    const files = JSON.parse(data).result || [];
    const iaMp4s = files.filter(f => f.name.endsWith('.ia.mp4'));
    console.log(`Total .ia.mp4 in WOWOW collection: ${iaMp4s.length}`);
    iaMp4s.forEach((f, i) => {
      console.log(`[${i+1}] ${f.name}`);
    });
  });
});
