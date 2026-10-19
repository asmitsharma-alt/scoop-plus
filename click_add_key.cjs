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
  const page = pages.find(p => p.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);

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
    console.log('Connected to Keys page!');
    
    const info = await send('Runtime.evaluate', {
      expression: `(() => {
        const btns = Array.from(document.querySelectorAll('button, a, [role="button"]'));
        return {
          title: document.title,
          url: location.href,
          buttons: btns.map(b => b.innerText.trim()).filter(t => t.length > 0 && t.length < 50)
        };
      })()`,
      returnByValue: true
    });

    console.log('Page info:', JSON.stringify(info.result.value, null, 2));

    // Look for "Add key" or "ADD KEY"
    const clickAddKey = await send('Runtime.evaluate', {
      expression: `(() => {
        const btns = Array.from(document.querySelectorAll('button, [role="button"], span'));
        const addBtn = btns.find(b => b.innerText && b.innerText.toLowerCase().includes('add key'));
        if (addBtn) {
          addBtn.click();
          return 'Clicked Add Key';
        }
        return 'Add Key button not found';
      })()`,
      returnByValue: true
    });

    console.log('Click Add Key Result:', clickAddKey.result.value);

    // Wait 1.5s for menu to appear
    await new Promise(r => setTimeout(r, 1500));

    // Look for "Create new key"
    const clickCreateNewKey = await send('Runtime.evaluate', {
      expression: `(() => {
        const items = Array.from(document.querySelectorAll('button, [role="menuitem"], span, div'));
        const createItem = items.find(i => i.innerText && i.innerText.toLowerCase().includes('create new key'));
        if (createItem) {
          createItem.click();
          return 'Clicked Create New Key';
        }
        return 'Create New Key not found. Visible text: ' + items.map(i => i.innerText).filter(Boolean).slice(0, 10).join(' | ');
      })()`,
      returnByValue: true
    });

    console.log('Click Create New Key Result:', clickCreateNewKey.result.value);

    // Wait 2s for modal to appear
    await new Promise(r => setTimeout(r, 2000));

    // Check modal and click CREATE
    const clickCreate = await send('Runtime.evaluate', {
      expression: `(() => {
        const btns = Array.from(document.querySelectorAll('button, [role="button"]'));
        const createBtn = btns.find(b => b.innerText && b.innerText.trim().toUpperCase() === 'CREATE');
        if (createBtn) {
          createBtn.click();
          return 'Clicked CREATE button in modal!';
        }
        return 'CREATE button not found. Buttons: ' + btns.map(b => b.innerText.trim()).filter(Boolean).join(' | ');
      })()`,
      returnByValue: true
    });

    console.log('Final Modal Click Result:', clickCreate.result.value);

    ws.close();
    process.exit(0);
  };
}

run().catch(console.error);
