const fs = require('fs');
const path = require('path');

const pokeCat = require('C:/Users/admin/pokemon_catalog.json');
const catalogPath = path.join(__dirname, 'src/data/catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

const pokemon = catalog.franchises.find(f => f.id === 'pokemon');

if (!pokemon) {
  console.error('Pokemon franchise not found in catalog!');
  process.exit(1);
}

// 1. Season 1 (Indigo League)
const s1App = pokemon.seasons.find(s => s.seasonNumber === 1);
const s1Cat = pokeCat[0];
if (s1App && s1Cat) {
  const ident = s1Cat.ident;
  console.log(`Patching Pokémon Season 1 (${s1App.episodes.length} episodes)...`);
  s1App.episodes.forEach((ep, idx) => {
    const catFile = s1Cat.files[idx];
    if (catFile) {
      ep.streamUrl = `https://archive.org/download/${ident}/${encodeURIComponent(catFile.name)}`;
      ep.directStreamUrl = ep.streamUrl;
      ep.filename = catFile.name;
      ep.sizeMb = Math.round((parseInt(catFile.size, 10) / (1024 * 1024)) * 10) / 10;
    }
  });
}

// 2. Season 3 (The Johto Journeys)
const s3App = pokemon.seasons.find(s => s.seasonNumber === 3);
const s3Cat = pokeCat[2];
if (s3App && s3Cat) {
  const ident = s3Cat.ident;
  console.log(`Patching Pokémon Season 3 (${s3App.episodes.length} episodes)...`);
  s3App.episodes.forEach((ep, idx) => {
    const catFile = s3Cat.files[idx];
    if (catFile) {
      ep.streamUrl = `https://archive.org/download/${ident}/${encodeURIComponent(catFile.name)}`;
      ep.directStreamUrl = ep.streamUrl;
      ep.filename = catFile.name;
      ep.sizeMb = Math.round((parseInt(catFile.size, 10) / (1024 * 1024)) * 10) / 10;
    }
  });
}

// 3. Season 4 (Johto League Champions)
const s4App = pokemon.seasons.find(s => s.seasonNumber === 4);
const s4Cat = pokeCat[3];
if (s4App && s4Cat) {
  const ident = s4Cat.ident;
  console.log(`Patching Pokémon Season 4 (${s4App.episodes.length} episodes)...`);
  s4App.episodes.forEach((ep, idx) => {
    const catFile = s4Cat.files[idx];
    if (catFile) {
      ep.streamUrl = `https://archive.org/download/${ident}/${encodeURIComponent(catFile.name)}`;
      ep.directStreamUrl = ep.streamUrl;
      ep.filename = catFile.name;
      ep.sizeMb = Math.round((parseInt(catFile.size, 10) / (1024 * 1024)) * 10) / 10;
    }
  });
}

// 4. Season 6 (Advanced / Hoenn)
const s6App = pokemon.seasons.find(s => s.seasonNumber === 6);
const s6Cat = pokeCat[5];
if (s6App && s6Cat) {
  const ident = s6Cat.ident;
  console.log(`Patching Pokémon Season 6 (${s6App.episodes.length} episodes)...`);
  s6App.episodes.forEach((ep, idx) => {
    const catFile = s6Cat.files[idx];
    if (catFile) {
      ep.streamUrl = `https://archive.org/download/${ident}/${encodeURIComponent(catFile.name)}`;
      ep.directStreamUrl = ep.streamUrl;
      ep.filename = catFile.name;
      ep.sizeMb = Math.round((parseInt(catFile.size, 10) / (1024 * 1024)) * 10) / 10;
    }
  });
}

// 5. Season 2 (Orange Islands) - match MP4s
const s2App = pokemon.seasons.find(s => s.seasonNumber === 2);
const s2Cat = pokeCat[1];
if (s2App && s2Cat) {
  const ident = s2Cat.ident;
  console.log(`Patching Pokémon Season 2...`);
  s2App.episodes.forEach(ep => {
    const epNumStr = ep.episodeNumber.toString().padStart(2, '0');
    const matchedFile = s2Cat.files.find(f => 
      f.name.includes(`EP${epNumStr}`) || 
      f.name.includes(`E${epNumStr}`) || 
      f.name.includes(`ep-${epNumStr}`)
    );
    if (matchedFile) {
      ep.streamUrl = `https://archive.org/download/${ident}/${encodeURIComponent(matchedFile.name)}`;
      ep.directStreamUrl = ep.streamUrl;
      ep.filename = matchedFile.name;
      ep.sizeMb = Math.round((parseInt(matchedFile.size, 10) / (1024 * 1024)) * 10) / 10;
    }
  });
}

// 6. Season 5 (Master Quest)
const s5App = pokemon.seasons.find(s => s.seasonNumber === 5);
const s5Cat = pokeCat[4];
if (s5App && s5Cat) {
  const ident = s5Cat.ident;
  console.log(`Patching Pokémon Season 5 (${s5App.episodes.length} episodes)...`);
  s5App.episodes.forEach(ep => {
    const epNumStr = ep.episodeNumber.toString().padStart(2, '0');
    const matchedFile = s5Cat.files.find(f => 
      f.name.includes(`EP${epNumStr}`) || 
      f.name.includes(`E${epNumStr}`) || 
      f.name.includes(`ep-${epNumStr}`)
    );
    if (matchedFile) {
      ep.streamUrl = `https://archive.org/download/${ident}/${encodeURIComponent(matchedFile.name)}`;
      ep.directStreamUrl = ep.streamUrl;
      ep.filename = matchedFile.name;
      ep.sizeMb = Math.round((parseInt(matchedFile.size, 10) / (1024 * 1024)) * 10) / 10;
    }
  });
}

fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2), 'utf8');
console.log('✓ Successfully patched Pokémon stream URLs to Archive.org high-speed direct streams!');
