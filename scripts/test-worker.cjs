const https = require('https');

const url = 'https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=1Xh3ivVSmdsOrb5g8MLncwjzQg8NVwop7';

https.get(url, { headers: { 'Range': 'bytes=0-1000' } }, (res) => {
  console.log('Worker Status:', res.statusCode);
  console.log('Worker Headers:', res.headers);
  let data = '';
  res.on('data', chunk => {
    if (data.length < 500) data += chunk.toString();
  });
  res.on('end', () => {
    console.log('Data sample:', data.slice(0, 300));
  });
}).on('error', err => {
  console.log('Worker Error:', err.message);
});
