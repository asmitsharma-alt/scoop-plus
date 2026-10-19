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

        // Click "Create new key"
        const clickRes = await send('Runtime.evaluate', {
          expression: `(() => {
            const items = Array.from(document.querySelectorAll('*'));
            const item = items.find(el => el.innerText && el.innerText.trim() === 'Create new key');
            if (item) {
              const rect = item.getBoundingClientRect();
              item.click();
              return { success: true, rect };
            }
            return { success: false };
          })()`,
          returnByValue: true
        });

        console.log('Click Item Result:', clickRes.result.value);

        // If rect found, also dispatch mouse click
        if (clickRes.result.value && clickRes.result.value.rect) {
          const r = clickRes.result.value.rect;
          const x = r.x + r.width / 2;
          const y = r.y + r.height / 2;
          await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
          await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
          console.log('Dispatched mouse click at', x, y);
        }

        // Wait 2s for dialog
        await new Promise(r => setTimeout(r, 2000));

        const shot = await send('Page.captureScreenshot', { format: 'png' });
        if (shot && shot.data) {
          fs.writeFileSync('gcp_modal_opened.png', Buffer.from(shot.data, 'base64'));
          console.log('Saved gcp_modal_opened.png');
        }

        ws.close();
        process.exit(0);
      };
    });
  });
}

run();
