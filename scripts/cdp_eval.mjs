// cdp_eval.mjs - CDP evaluation tool for Android WebView
import http from 'http';

async function getWsUrl() {
  return new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9222/json/list', res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => {
        try {
          const list = JSON.parse(d);
          const page = list.find(p => p.type === 'page' && p.webSocketDebuggerUrl) || list[0];
          if (!page) reject(new Error('No inspectable page found'));
          else resolve(page.webSocketDebuggerUrl);
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

export async function evalInWebview(expression) {
  const wsUrl = await getWsUrl();
  const ws = new WebSocket(wsUrl);

  return new Promise((resolve, reject) => {
    let msgId = 1;
    ws.onopen = () => {
      const id = msgId++;
      const handler = (evt) => {
        const resp = JSON.parse(evt.data);
        if (resp.id === id) {
          ws.close();
          if (resp.error) {
            reject(new Error(resp.error.message));
          } else {
            resolve(resp.result);
          }
        }
      };
      ws.onmessage = handler;
      ws.send(JSON.stringify({
        id,
        method: 'Runtime.evaluate',
        params: {
          expression,
          returnByValue: true,
          awaitPromise: true
        }
      }));
    };
    ws.onerror = reject;
  });
}

// CLI usage
if (process.argv[2]) {
  let expr = process.argv.slice(2).join(' ');
  evalInWebview(expr)
    .then(res => {
      if (res && res.result && res.result.value !== undefined) {
        console.log(JSON.stringify(res.result.value, null, 2));
      } else {
        console.log(JSON.stringify(res, null, 2));
      }
      process.exit(0);
    })
    .catch(err => {
      console.error('CDP Error:', err.message);
      process.exit(1);
    });
}
