import json
import re

with open('wikipedia_master_db.json', 'r', encoding='utf-8') as f:
    master_db = json.load(f)

# Build a comprehensive lookup table
# 1. Exact translit segment -> English title segment
# 2. Normalized translit -> English title
lookup = {}

def norm_str(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())

for item in master_db:
    # Pair up translits_list and titles_list if same length
    t_list = item.get('titles_list', [])
    tr_list = item.get('translits_list', [])
    
    if len(t_list) == len(tr_list) and len(t_list) > 0:
        for t, tr in zip(t_list, tr_list):
            if t and tr:
                lookup[norm_str(tr)] = t
    
    # Also whole translit -> whole title
    if item.get('title') and item.get('translit'):
        lookup[norm_str(item['translit'])] = item['title']

print(f"Total lookup entries: {len(lookup)}")

with open('src/data/catalog.json', 'r', encoding='utf-8') as f:
    cat = json.load(f)

dora = next(f for f in cat['franchises'] if f['id'] == 'doraemon')

def find_best_title(clean):
    if not clean:
        return None
    n = norm_str(clean)
    if n in lookup:
        return lookup[n]
    
    # Check if any key is contained in n or vice versa
    best_k = None
    best_len = 0
    for k in lookup:
        if len(k) >= 8 and (k in n or n in k):
            if len(k) > best_len:
                best_len = len(k)
                best_k = k
    if best_k:
        return lookup[best_k]
    return None

for snum in [3, 4, 6, 9, 10]:
    s = next(x for x in dora['seasons'] if x['seasonNumber'] == snum)
    print(f"\n=== Testing Season {snum} ({len(s['episodes'])} eps) ===")
    matched = 0
    for ep in s['episodes']:
        cur = ep['cleanTitle']
        m = find_best_title(cur)
        if m and m.lower() != cur.lower():
            matched += 1
            if matched <= 5:
                print(f"  Ep {ep['episodeNumber']}: '{cur}' -> '{m}'")
    print(f"Total updated in Season {snum}: {matched}/{len(s['episodes'])}")
