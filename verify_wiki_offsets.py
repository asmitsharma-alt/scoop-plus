import json
import re

with open('wikipedia_doraemon_all.json', 'r', encoding='utf-8') as f:
    wiki_eps = json.load(f)

# Collect 2005 series by EpisodeNumber
wiki_2005 = {}
for w in wiki_eps:
    if '2005' in w['source']:
        try:
            num = int(w['episode_number'])
            wiki_2005[num] = w['title']
        except ValueError:
            pass

print(f"Total 2005 series indexed: {len(wiki_2005)} (max ep {max(wiki_2005.keys())})")

with open('src/data/catalog.json', 'r', encoding='utf-8') as f:
    cat = json.load(f)

dora = next(f for f in cat['franchises'] if f['id'] == 'doraemon')

# Check Season 3 (eps 119 to 157)
print("\n--- Testing Season 3 (offset 118: ep 1 -> 119) ---")
s3 = next(s for s in dora['seasons'] if s['seasonNumber'] == 3)
for ep in s3['episodes'][:5]:
    wiki_ep = ep['episodeNumber'] + 118
    print(f"S3E{ep['episodeNumber']} (Wiki #{wiki_ep}): Catalog='{ep['cleanTitle']}' | Wiki='{wiki_2005.get(wiki_ep)}'")

# Check Season 4 (eps 168 to 219)
print("\n--- Testing Season 4 (offset 167: ep 3 -> 170) ---")
s4 = next(s for s in dora['seasons'] if s['seasonNumber'] == 4)
for ep in s4['episodes'][1:6]:
    wiki_ep = ep['episodeNumber'] + 167
    print(f"S4E{ep['episodeNumber']} (Wiki #{wiki_ep}): Catalog='{ep['cleanTitle']}' | Wiki='{wiki_2005.get(wiki_ep)}'")

# Check Season 5 (ep 1 -> 231)
print("\n--- Testing Season 5 (offset 230: ep 1 -> 231) ---")
s5 = next(s for s in dora['seasons'] if s['seasonNumber'] == 5)
for ep in s5['episodes'][:5]:
    wiki_ep = ep['episodeNumber'] + 230
    print(f"S5E{ep['episodeNumber']} (Wiki #{wiki_ep}): Catalog='{ep['cleanTitle']}' | Wiki='{wiki_2005.get(wiki_ep)}'")
