const https = require('https');

const ident = "doraemon-movie-01-40-1980-2020-1080p-amzn-web-dl-japanese-ddp-hindi-zr0";
const url = `https://archive.org/metadata/${ident}/files`;

https.get(url, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    const json = JSON.parse(data);
    const files = json.result || [];
    const movie6Files = files.filter(f => f.name.includes("06. Doraemon"));
    console.log('Files for Movie 06:');
    movie6Files.forEach(f => {
      console.log(`- name: ${f.name}, format: ${f.format}, size: ${f.size}`);
    });
  });
});
