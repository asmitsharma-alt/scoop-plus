const fs = require('fs');
const http = require('http');

async function getPages() {
  return new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9222/json/list', res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve(JSON.parse(d)));
    }).on('error', reject);
  });
}

async function run() {
  const pages = await getPages();
  const credPage = pages.find(p => p.url.includes('credentials') || p.title.includes('Credentials') || p.title.includes('APIs'));
  if (!credPage) {
    console.log('No cred page found.');
    return;
  }

  console.log('Target Page:', credPage.title, credPage.url);
  const ws = new WebSocket(credPage.webSocketDebuggerUrl);

  let msgId = 1;
  const send = (method, params = {}) => {
    return new Promise((resolve) => {
      const id = msgId++;
      const handler = (event) => {
        const resp = JSON.parse(event.data);
        if (resp.id === id) {
          ws.removeEventListener('message', handler);
          resolve(resp.result);
        }
      };
      ws.addEventListener('message', handler);
      ws.send(JSON.stringify({ id, method, params }));
    });
  };

  ws.onopen = async () => {
    console.log('Connected! Navigating with authuser=2...');
    await send('Page.navigate', { url: 'https://console.cloud.google.com/apis/credentials?project=scoop-plus&authuser=2' });
    
    // Wait 4 seconds for page load
    await new Promise(r => setTimeout(r, 4000));

    const evalRes = await send('Runtime.evaluate', {
      expression: `(() => {
        return {
          title: document.title,
          url: location.href,
          text: document.body.innerText.slice(0, 3000),
          serviceAccounts: Array.from(document.querySelectorAll('a, button, span, tr')).map(el => el.innerText).filter(t => t && t.includes('@'))
        };
      })()`,
      returnByValue: true
    });

    console.log('PAGE EVAL RESULT:');
    console.log('Title:', evalRes.result.value.title);
    console.log('URL:', evalRes.result.value.url);
    console.log('Service Accounts / Emails found:', evalRes.result.value.serviceAccounts);
    console.log('\n--- BODY TEXT PREVIEW ---');
    console.log(evalRes.result.value.text.slice(0, 1000));

    const shot = await send('Page.captureScreenshot', { format: 'png' });
    if (shot && shot.data) {
      fs.writeFileSync('gcp_tab_screenshot_auth2.png', Buffer.from(shot.data, 'base64'));
      console.log('\nScreenshot saved to gcp_tab_screenshot_auth2.png');
    }

    ws.close();
    process.exit(0);
  };
}

run().catch(console.error);
