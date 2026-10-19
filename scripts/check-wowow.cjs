const https = require('https');

const ident = "doraemon-movie-collection-1980-2004-wowow-web-rip-remastered-720p-avc-10bit-zr0";
const url = `https://archive.org/metadata/${ident}/files`;

https.get(url, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    try {
      const files = JSON.parse(data).result || [];
      console.log(`Total files: ${files.length}`);
      const mp4s = files.filter(f => f.name.endsWith('.mp4'));
      mp4s.forEach(f => {
        console.log(`- name: ${f.name}`);
        console.log(`  format: ${f.format}, size: ${(f.size / (1024*1024)).toFixed(1)}MB`);
      });
    } catch (e) {
      console.log('Error:', e.message);
    }
  });
});
