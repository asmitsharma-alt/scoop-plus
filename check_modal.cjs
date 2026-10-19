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

        const evalRes = await send('Runtime.evaluate', {
          expression: `(() => {
            const allElements = Array.from(document.querySelectorAll('*'));
            const dialog = allElements.find(el => el.getAttribute('role') === 'dialog' || el.tagName === 'DIALOG' || (el.className && typeof el.className === 'string' && el.className.includes('dialog')));
            const btns = Array.from(document.querySelectorAll('button, [role="button"], input[type="button"]')).map(b => ({
              text: b.innerText ? b.innerText.trim() : b.value,
              tag: b.tagName,
              role: b.getAttribute('role'),
              aria: b.getAttribute('aria-label')
            }));
            return {
              dialogFound: !!dialog,
              dialogText: dialog ? dialog.innerText : null,
              buttons: btns
            };
          })()`,
          returnByValue: true
        });

        console.log('EVAL RESULT:', JSON.stringify(evalRes.result.value, null, 2));

        const shot = await send('Page.captureScreenshot', { format: 'png' });
        if (shot && shot.data) {
          fs.writeFileSync('gcp_modal_state.png', Buffer.from(shot.data, 'base64'));
          console.log('Screenshot saved to gcp_modal_state.png');
        }

        ws.close();
        process.exit(0);
      };
    });
  });
}

run();
