const https = require('https');

const query = 'doraemon movie hindi';
const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(query)}&fl[]=identifier,title,downloads&sort[]=downloads+desc&rows=30&output=json`;

https.get(url, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      const docs = json.response?.docs || [];
      console.log(`Found ${docs.length} items on archive.org:`);
      docs.forEach(d => {
        console.log(`- [${d.identifier}] ${d.title} (${d.downloads} downloads)`);
      });
    } catch (e) {
      console.log('Error:', e.message);
    }
  });
});
