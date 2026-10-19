const fs = require('fs');
const http = require('http');

async function run() {
  http.get('http://127.0.0.1:9222/json/list', res => {
    let d = '';
    res.on('data', c => d += c);
    res.on('end', () => {
      const list = JSON.parse(d);
      const p = list.find(x => x.type === 'page');
      const ws = new WebSocket(p.webSocketDebuggerUrl);
      ws.onopen = async () => {
        let msgId = 1;
        const send = (method, params = {}) => new Promise(resolve => {
          const id = msgId++;
          const handler = e => {
            const resp = JSON.parse(e.data);
            if (resp.id === id) {
              ws.removeEventListener('message', handler);
              resolve(resp.result);
            }
          };
          ws.addEventListener('message', handler);
          ws.send(JSON.stringify({ id, method, params }));
        });

        // Set download behavior to allow download
        await send('Browser.setDownloadBehavior', {
          behavior: 'allow',
          downloadPath: 'C:\\Users\\admin\\Downloads'
        }).catch(err => console.log('DownloadBehavior note:', err.message));

        // Click the "Create" button in the dialog
        const clickRes = await send('Runtime.evaluate', {
          expression: `(() => {
            const btns = Array.from(document.querySelectorAll('button, [role="button"]'));
            const createBtn = btns.find(b => b.innerText && b.innerText.trim().toUpperCase() === 'CREATE');
            if (createBtn) {
              createBtn.click();
              return { success: true, text: createBtn.innerText };
            }
            return { success: false, buttons: btns.map(b => b.innerText.trim()).filter(Boolean) };
          })()`,
          returnByValue: true
        });

        console.log('Click Create Result:', JSON.stringify(clickRes.result.value, null, 2));

        // Wait 3s for download and confirmation dialog
        await new Promise(r => setTimeout(r, 3000));

        const shot = await send('Page.captureScreenshot', { format: 'png' });
        if (shot && shot.data) {
          fs.writeFileSync('gcp_after_create.png', Buffer.from(shot.data, 'base64'));
          console.log('Saved gcp_after_create.png');
        }

        ws.close();
        process.exit(0);
      };
    });
  });
}

run();
