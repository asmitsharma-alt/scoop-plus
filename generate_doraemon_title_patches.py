import json
import re

with open('wikipedia_master_db.json', 'r', encoding='utf-8') as f:
    master_db = json.load(f)

# Helper function to clean and normalize romaji
def clean_romaji(s):
    if not s: return ''
    s = s.normalize('NFD') if hasattr(s, 'normalize') else s
    # Convert macrons
    repl = {'ō': 'o', 'ū': 'u', 'ā': 'a', 'ē': 'e', 'ī': 'i',
            'Ō': 'o', 'Ū': 'u', 'Ā': 'a', 'Ē': 'e', 'Ī': 'i'}
    for k, v in repl.items():
        s = s.replace(k, v)
    s = s.lower()
    s = re.sub(r'ou', 'o', s)
    s = re.sub(r'uu', 'u', s)
    s = re.sub(r'aa', 'a', s)
    s = re.sub(r'ee', 'e', s)
    s = re.sub(r'ii', 'i', s)
    s = re.sub(r'[^a-z0-9]', '', s)
    return s

# Build dictionary of Romaji -> English title
romaji_to_title = {}
for item in master_db:
    # Multiple titles
    t_list = item.get('titles_list', [])
    tr_list = item.get('translits_list', [])
    if len(t_list) == len(tr_list) and t_list:
        for t, tr in zip(t_list, tr_list):
            if t and tr:
                k = clean_romaji(tr)
                if k and k not in romaji_to_title:
                    romaji_to_title[k] = t
    if item.get('title') and item.get('translit'):
        k = clean_romaji(item['translit'])
        if k and k not in romaji_to_title:
            romaji_to_title[k] = item['title']

# 2005 series by EpisodeNumber
wiki_2005_by_num = {}
for item in master_db:
    if '2005' in item['source']:
        try:
            n = int(item['episode_number'])
            wiki_2005_by_num[n] = item['title']
        except ValueError:
            pass

print(f"Romaji map entries: {len(romaji_to_title)}")
print(f"2005 series episodes: {len(wiki_2005_by_num)}")

with open('src/data/catalog.json', 'r', encoding='utf-8') as f:
    cat = json.load(f)

dora = next(f for f in cat['franchises'] if f['id'] == 'doraemon')

def lookup_romaji(text):
    if not text: return None
    clean_k = clean_romaji(text)
    if clean_k in romaji_to_title:
        return romaji_to_title[clean_k]
    
    # Try parts separated by punctuation
    parts = re.split(r'[!?…\.\,\/–~:;]+', text)
    matches = []
    for p in parts:
        p_clean = clean_romaji(p)
        if len(p_clean) >= 6:
            if p_clean in romaji_to_title:
                matches.append(romaji_to_title[p_clean])
            else:
                for rk, rt in romaji_to_title.items():
                    if len(rk) >= 8 and (rk in p_clean or p_clean in rk):
                        matches.append(rt)
                        break
    if matches:
        return " / ".join(dict.fromkeys(matches))
    return None

# Test on Seasons 3, 4, 9, 10
for snum in [3, 4, 9, 10]:
    s = next(x for x in dora['seasons'] if x['seasonNumber'] == snum)
    resolved = 0
    for ep in s['episodes']:
        cur = ep['cleanTitle']
        # Check if already pure english
        is_english = not re.search(r'\b(?:Zenjinrui|Boku|wa|ni|o|ga|no|to|de|Naru|Totta|Tsuribori|Utsutsu|Kouhen|Zenpen|Dougu|Majo|Neko|Kusenaoshi|Nise|Miyou|Mangaka|Shiawase|Shutsugeki)\b', cur, re.I)
        res = lookup_romaji(cur)
        if res:
            resolved += 1
    print(f"Season {snum} Romaji resolved: {resolved}/{len(s['episodes'])}")
