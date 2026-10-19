const http = require('http');

http.get('http://127.0.0.1:9222/json/list', res => {
  let d = '';
  res.on('data', c => d += c);
  res.on('end', () => {
    const list = JSON.parse(d);
    const p = list.find(x => x.url.includes('credentials'));
    const ws = new WebSocket(p.webSocketDebuggerUrl);
    ws.onopen = () => {
      ws.send(JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: {
          expression: "Array.from(document.querySelectorAll('a')).map(a => ({ text: a.innerText, href: a.href })).filter(x => x.href.includes('serviceaccounts') || x.text.includes('scoop-streamer'))",
          returnByValue: true
        }
      }));
    };
    ws.onmessage = msg => {
      const data = JSON.parse(msg.data);
      console.log('SERVICE ACCOUNT LINKS:', JSON.stringify(data.result.result.value, null, 2));
      ws.close();
      process.exit(0);
    };
  });
});
