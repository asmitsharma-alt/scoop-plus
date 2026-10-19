const ids = [
  { name: 'Pokemon S1 E1', id: '1KVJlqwTIdr2lxrHQuzf6fnbR10Djm4OI' },
  { name: 'Pokemon S2 E1', id: '1b7o5Fn3VXhvhv1LpCMP0eTHnvhGTFlFs' },
  { name: 'Doraemon S1 E1', id: '1-T3EzfKYWntiNKDJwnfC_L7eyaWrZ8VD' },
  { name: 'Doraemon Movie 1', id: '1Xh3ivVSmdsOrb5g8MLncwjzQg8NVwop7' }
];

async function testStreams() {
  for (const item of ids) {
    const url = 'https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=' + item.id;
    const controller = new AbortController();
    const res = await fetch(url, {
      headers: { Range: 'bytes=0-1024' },
      signal: controller.signal
    });
    const reader = res.body.getReader();
    const chunk = await reader.read();
    controller.abort();

    const buf = Buffer.from(chunk.value);
    const textStart = buf.toString('utf8', 0, Math.min(100, buf.length));
    const isHtml = textStart.includes('<html') || textStart.includes('<!DOCTYPE');
    const isJson = textStart.includes('{"error"');
    console.log(item.name, {
      status: res.status,
      contentType: res.headers.get('content-type'),
      contentRange: res.headers.get('content-range'),
      bytesRead: buf.length,
      isHtml,
      isJson,
      magicHex: buf.subarray(0, 8).toString('hex')
    });
  }
}

testStreams().catch(console.error);
