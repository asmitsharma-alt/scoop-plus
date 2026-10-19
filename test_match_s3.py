import json
import re

with open('wikipedia_doraemon_all.json', 'r', encoding='utf-8') as f:
    wiki_eps = json.load(f)

with open('src/data/catalog.json', 'r', encoding='utf-8') as f:
    cat = json.load(f)

dora = next(f for f in cat['franchises'] if f['id'] == 'doraemon')

# Build lookup by Japanese / Romaji translit
translit_map = {}
for w in wiki_eps:
    t = w['translit']
    if t:
        # Normalize
        norm = re.sub(r'[^a-zA-Z0-9]', '', t.lower())
        if norm and norm not in translit_map:
            translit_map[norm] = w['title']
    nat = w['native']
    if nat:
        norm_nat = re.sub(r'[\s\u3000]', '', nat)
        if norm_nat and norm_nat not in translit_map:
            translit_map[norm_nat] = w['title']

print(f"Translit map size: {len(translit_map)}")

# Test matching Season 3
s3 = next(s for s in dora['seasons'] if s['seasonNumber'] == 3)
matched_s3 = 0
for ep in s3['episodes']:
    clean = ep.get('cleanTitle', '')
    norm = re.sub(r'[^a-zA-Z0-9]', '', clean.lower())
    match = translit_map.get(norm)
    if not match:
        # Try substring match
        for k, v in translit_map.items():
            if (len(k) > 6 and k in norm) or (len(norm) > 6 and norm in k):
                match = v
                break
    if match:
        matched_s3 += 1
        print(f"S3E{ep['episodeNumber']}: '{clean}' -> '{match}'")
    else:
        print(f"S3E{ep['episodeNumber']}: '{clean}' -> [NO MATCH]")

print(f"\nSeason 3 matched: {matched_s3}/{len(s3['episodes'])}")
