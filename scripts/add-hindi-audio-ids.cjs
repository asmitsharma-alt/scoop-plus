/**
 * Injects hindiAudioFileId into the 34 Doraemon movies that have eac3 audio
 * as Track 0 (Japanese) and Hindi as Track 1.
 *
 * Episode ID index (1-based) → Catalog episode ID → Movie number → File ID
 */

const fs = require('fs');
const path = require('path');

const CATALOG_PATH = path.join(__dirname, '../src/data/catalog.json');

// Map: catalog episode ID → Google Drive file ID for Hindi audio
// Episode index 2 = doraemon_movie_2 = Movie 01 Nobita's Dinosaur
// (Index 1 = doraemon_movie_1 = 2112 Birth of Doraemon — already works natively)
const HINDI_AUDIO_MAP = {
  'doraemon_movie_2':  '1K__Q3bMmKayiCb9dNHZDOcUTLWRuh58u',  // Movie 01
  'doraemon_movie_3':  '1YRTXHSVK5DBO_JtH5lOkxnqw16MgQ-Hv',  // Movie 04
  'doraemon_movie_4':  '1nkf2MIuMMQtGqnZ2q2XaWA1nYaPHjX3z',  // Movie 06
  'doraemon_movie_5':  '1NulW_a6Lk8LD-35q4HOSpyMSV-B0vrrZ',  // Movie 08
  'doraemon_movie_6':  '1UWYQOr9GzDpnckvU2ygF-5SfwbHJwb80',  // Movie 09
  'doraemon_movie_7':  '1U_-XMZ3HgAUIgc9FAMYzDnoVlvTPeuND',  // Movie 10
  'doraemon_movie_8':  '1XjN-FrfPxlsQZZfkRGnOY60HkJL4bvdJ',  // Movie 11
  'doraemon_movie_9':  '1rX-MYS6pqEeFybY0SPOyHaNSZAFqutTs',  // Movie 12
  'doraemon_movie_10': '1OMFj7b31K9p_t-sdzGrj0qphQFF5OSqi',  // Movie 13
  'doraemon_movie_11': '1VfPSpwhkXzGcDKeqyaSVUtvjQHU9-lDk',  // Movie 14
  'doraemon_movie_12': '1JSYM7m6TKGvBVU9EptzHWk6O-gO9LYMr',  // Movie 15
  'doraemon_movie_13': '1CW39VDZehZsl7-cLeDZ-D9Gs31iXuPdG',  // Movie 16
  'doraemon_movie_14': '11lrU0Z1z3bkGXKvioxU-CY3qpmnradEC',  // Movie 17
  'doraemon_movie_15': '17EdYqMbvfvIFbvfh5vMWWiHZHLrOPor8',  // Movie 18
  'doraemon_movie_16': '1DNucVIpLaCr-Bl5vNVXjbup1v5h3k_kY',  // Movie 19
  'doraemon_movie_17': '1AnIxwo18CbpXzS98VgmkaPGHQoMciH4G',  // Movie 20
  'doraemon_movie_18': '1a6VPKstZQMQmyL7P00f3-BSQmqkMKTQU',  // Movie 21
  'doraemon_movie_19': '1Op7SVRT1AkEscC7p1XrBA4_jdih1HCLV',  // Movie 22
  'doraemon_movie_20': '1AwVaJTE0ajUho0pRuhQ7-7us2yB2om-r',  // Movie 23
  'doraemon_movie_21': '1pAnXYIzpBz5dVghsEIoBNGP1nWsTdyZ8',  // Movie 24
  'doraemon_movie_22': '1p0s43tKzjAzwJORY4aZZv21ayuEplDHn',  // Movie 25
  'doraemon_movie_23': '1ONyTpoekf-JGhm9bcds9-WxkdxtrChtp',  // Movie 27
  'doraemon_movie_24': '1M6AuhC8Hx1LzEFDTmX-aeqyj6pYhPcq6',  // Movie 28
  'doraemon_movie_25': '1g5KFrcxtNiV9alEswwJfBmBs-R7i4Sov',  // Movie 29
  'doraemon_movie_26': '1mOhPDQWicNovekWpuDlqZdPr-LIJvQDA',  // Movie 30
  'doraemon_movie_27': '1aQV_CQIFghXlNIl6SZ_9LTzVmEMdElQI',  // Movie 31
  'doraemon_movie_28': '1WC4-us1_TyizcLkqo46tlilWQg7v9itA',  // Movie 32
  'doraemon_movie_29': '1jKyc5aycGY52mfq9cBk5cbrfdukzu56m',  // Movie 33
  'doraemon_movie_30': '1_o8rDJdAnz3NhPzm54va9Mtb79KDGgyx',  // Movie 34
  'doraemon_movie_31': '1Urxv7GMk5uFPX3Sq3sRWtNmaBxo9UkAn',  // Movie 35
  'doraemon_movie_32': '1tUHLZdaz3B8jGoZMDe9kjOpYFm0YztdD',  // Movie 37
  'doraemon_movie_33': '1VSAfMHArcT0qyj1p6Lu7svPnD4MiXib_',  // Movie 38
  'doraemon_movie_34': '1oVLBhkap5vXNR5wbQMvQZghmdGLSK8GF',  // Movie 39
  'doraemon_movie_35': '17MuVgyUzbwre88TBpNi1cROpuGzpe-yR',  // Movie 40
};

// Read catalog
const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));

const doraemonFranchise = catalog.franchises.find(f => f.id === 'doraemon_movies');
if (!doraemonFranchise) {
  console.error('❌ Could not find doraemon_movies franchise in catalog.json');
  process.exit(1);
}

const episodes = doraemonFranchise.seasons[0].episodes;
let updated = 0;
let skipped = 0;

for (const episode of episodes) {
  const fileId = HINDI_AUDIO_MAP[episode.id];
  if (fileId) {
    episode.hindiAudioFileId = fileId;
    updated++;
    console.log(`✅ ${episode.id} → ${episode.title.slice(0, 45)}`);
  } else {
    skipped++;
  }
}

// Write back
fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2), 'utf8');

console.log(`\n🎉 Done! Updated ${updated} episodes, skipped ${skipped} (native audio already works).`);
