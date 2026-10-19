import json
import re

with open('wikipedia_doraemon_all.json', 'r', encoding='utf-8') as f:
    wiki_eps = json.load(f)

wiki_2005 = {}
for w in wiki_eps:
    if '2005' in w['source']:
        try:
            num = int(w['episode_number'])
            wiki_2005[num] = w['title']
        except ValueError:
            pass

with open('src/data/catalog.json', 'r', encoding='utf-8') as f:
    cat = json.load(f)

dora = next(f for f in cat['franchises'] if f['id'] == 'doraemon')

# S6: 50 eps, starts around 283
print("\n--- Testing Season 6 ---")
s6 = next(s for s in dora['seasons'] if s['seasonNumber'] == 6)
# Search where S6E1 'Shizuka-chan Disappeared!?' matches in wiki_2005
s6_ep1 = s6['episodes'][0]['cleanTitle']
for num, title in wiki_2005.items():
    if 'Shizuka' in title and ('Disappear' in title or 'Vanished' in title):
        print(f"Match found at #{num}: {title}")

# S7: 52 eps, starts with 'Create Gian`s Weakness'
print("\n--- Testing Season 7 ---")
for num, title in wiki_2005.items():
    if 'Weakness' in title and 'Gian' in title:
        print(f"Match found at #{num}: {title}")

# S8: 51 eps, starts with 'Pilark of the Puddle' / 'Puddle'
print("\n--- Testing Season 8 ---")
for num, title in wiki_2005.items():
    if 'Puddle' in title or 'Gian Battery' in title:
        print(f"Match found at #{num}: {title}")

# S9: 95 eps, starts with 'Apaato no Ki' (The Apartment Tree)
print("\n--- Testing Season 9 ---")
for num, title in wiki_2005.items():
    if 'Apartment Tree' in title:
        print(f"Match found at #{num}: {title}")

# S10: 97 eps, starts with 'What Kinda Day is Halloween?'
print("\n--- Testing Season 10 ---")
for num, title in wiki_2005.items():
    if 'Halloween' in title:
        print(f"Match found at #{num}: {title}")
