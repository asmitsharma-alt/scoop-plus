const https = require('https');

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

async function findTricky() {
  const titles = [
    '2112 The Birth of Doraemon',
    'Sky Utopia',
    'Earth Symphony',
    'Nobita to Sora no Utopia',
    'Nobita no Chikyuu Symphony'
  ];

  for (const t of titles) {
    const res = await queryTmdb(`/search/movie?query=${encodeURIComponent(t)}`);
    console.log(`\nSearch for "${t}":`);
    res?.results?.slice(0, 3).forEach(r => {
      console.log(` - ID: ${r.id} | "${r.title}" (${r.original_title}) | Year: ${r.release_date?.slice(0,4)}`);
    });
  }
}

findTricky();
