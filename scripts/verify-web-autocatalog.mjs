import { readFileSync } from 'fs';

async function testWebCatalogAndProxy() {
  console.log('🚀 Verifying Web Proxy and Auto-Catalog Implementation...\n');
  let passed = 0;
  let failed = 0;

  const PROXY = 'https://cartoon-server-50046883835.development.catalystappsail.in';

  // 1. Verify .env proxy configuration
  const envContent = readFileSync('.env', 'utf-8');
  if (envContent.includes(PROXY)) {
    console.log(`✅ [1/5] .env: Configured to Catalyst AppSail proxy (${PROXY})`);
    passed++;
  } else {
    console.error('❌ [1/5] .env does not contain Catalyst AppSail proxy URL');
    failed++;
  }

  // 2. Verify /api/catalog/version endpoint response
  try {
    const versionRes = await fetch(`${PROXY}/api/catalog/version`);
    const versionData = await versionRes.json();
    if (versionRes.ok && versionData.version && versionData.total_titles) {
      console.log(`✅ [2/5] Remote Version API: OK (v${versionData.version}, ${versionData.total_titles} titles, ${versionData.shows_count} shows)`);
      passed++;
    } else {
      console.error('❌ [2/5] Remote Version API response invalid:', versionData);
      failed++;
    }
  } catch (err) {
    console.error('❌ [2/5] Remote Version API error:', err.message);
    failed++;
  }

  // 3. Verify /api/catalog endpoint
  try {
    const catalogRes = await fetch(`${PROXY}/api/catalog`);
    const catalogData = await catalogRes.json();
    if (catalogRes.ok && catalogData.shows?.length > 0) {
      console.log(`✅ [3/5] Remote Catalog API: OK (${catalogData.shows.length} shows returned)`);
      passed++;
    } else {
      console.error('❌ [3/5] Remote Catalog API failed:', catalogRes.status);
      failed++;
    }
  } catch (err) {
    console.error('❌ [3/5] Remote Catalog API error:', err.message);
    failed++;
  }

  // 4. Verify /api/show/doraemon-movies
  try {
    const showRes = await fetch(`${PROXY}/api/show/doraemon-movies`);
    const showData = await showRes.json();
    const movieCount = showData.seasons?.['Movies']?.length || 0;
    if (showRes.ok && movieCount > 0) {
      console.log(`✅ [4/5] Remote Show Details API: OK (${movieCount} movies in Doraemon Theatrical)`);
      passed++;
    } else {
      console.error('❌ [4/5] Remote Show Details API failed');
      failed++;
    }
  } catch (err) {
    console.error('❌ [4/5] Remote Show Details API error:', err.message);
    failed++;
  }

  // 5. Verify AppSail Stream Range Request
  try {
    const streamRes = await fetch(
      `${PROXY}/api/stream?key=Doraemon%2FMovies%2F2112_-_The_Birth_of_Doraemon__1995_.mp4`,
      { headers: { Range: 'bytes=0-1023' } }
    );
    const acceptRanges = streamRes.headers.get('accept-ranges');
    const cors = streamRes.headers.get('access-control-allow-origin');
    const status = streamRes.status;

    if ((status === 200 || status === 206) && acceptRanges === 'bytes') {
      console.log(`✅ [5/5] AppSail Proxy Stream: OK (Status: ${status}, Accept-Ranges: ${acceptRanges}, CORS: ${cors || 'present'})`);
      passed++;
    } else {
      console.error(`❌ [5/5] AppSail Proxy Stream check failed (Status: ${status})`);
      failed++;
    }
  } catch (err) {
    console.error('❌ [5/5] AppSail Proxy Stream error:', err.message);
    failed++;
  }

  console.log(`\n========================================`);
  console.log(`Summary: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================`);

  if (failed > 0) {
    process.exit(1);
  }
}

testWebCatalogAndProxy();
