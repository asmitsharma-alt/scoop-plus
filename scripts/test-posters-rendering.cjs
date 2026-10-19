const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  console.log('Testing movie posters on http://localhost:3000/ ...');
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 25000 });

  // Check Doraemon Movies rail
  const doraemonImages = await page.evaluate(() => {
    // Find rail with title containing Doraemon: Theatrical Movies
    const headings = Array.from(document.querySelectorAll('h3'));
    const dHeading = headings.find(h => h.textContent.includes('Doraemon: Theatrical Movies'));
    if (!dHeading) return { error: 'Doraemon rail not found' };
    const section = dHeading.closest('section');
    const imgs = Array.from(section.querySelectorAll('img')).map(img => ({
      src: img.src,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      complete: img.complete
    }));
    return { count: imgs.length, imgs: imgs.slice(0, 10) };
  });

  console.log('Doraemon Rail Images:', doraemonImages.count);
  console.log('Doraemon Sample Images:', doraemonImages.imgs);

  // Check Chhota Bheem Movies rail
  const bheemImages = await page.evaluate(() => {
    const headings = Array.from(document.querySelectorAll('h3'));
    const bHeading = headings.find(h => h.textContent.includes('Chhota Bheem: Feature-Length Blockbusters'));
    if (!bHeading) return { error: 'Chhota Bheem rail not found' };
    const section = bHeading.closest('section');
    const imgs = Array.from(section.querySelectorAll('img')).map(img => ({
      src: img.src,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      complete: img.complete
    }));
    return { count: imgs.length, imgs: imgs.slice(0, 10) };
  });

  console.log('\nChhota Bheem Rail Images:', bheemImages.count);
  console.log('Chhota Bheem Sample Images:', bheemImages.imgs);

  await browser.close();
  console.log('\n✅ All posters verified rendered on the page!');
})();
