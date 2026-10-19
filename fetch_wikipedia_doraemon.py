import urllib.request
import json
import re

def fetch_wikitext(page_title):
    url = f"https://en.wikipedia.org/w/api.php?action=parse&page={urllib.parse.quote(page_title)}&prop=wikitext&format=json"
    req = urllib.request.Request(url, headers={'User-Agent': 'Antigravity/1.0 (contact@example.com)'})
    with urllib.request.urlopen(req) as resp:
        data = json.loads(resp.read().decode('utf-8'))
        return data.get('parse', {}).get('wikitext', {}).get('*', '')

pages = [
    ("2005_p1", "List of Doraemon (2005 TV series) episodes (2005–2014)"),
    ("2005_p2", "List of Doraemon (2005 TV series) episodes (2015–2024)"),
    ("1979_p1", "List of Doraemon (1979 TV series) episodes (1979–1986)"),
    ("1979_p2", "List of Doraemon (1979 TV series) episodes (1987–2005)"),
]

all_episodes = []

for tag, page in pages:
    print(f"Fetching {page}...")
    wt = fetch_wikitext(page)
    print(f"  Length: {len(wt)}")
    
    # Extract episode blocks
    # Match {{Episode list or {{#invoke:Episode list|list blocks
    blocks = re.split(r'\{\{(?:Episode list|#invoke:Episode list\|list)\s*\n', wt)
    print(f"  Blocks found: {len(blocks) - 1}")
    
    for b in blocks[1:]:
        end_idx = b.find('\n}}')
        if end_idx != -1:
            b_content = b[:end_idx]
        else:
            b_content = b
            
        def get_field(name):
            m = re.search(r'\|\s*' + name + r'\s*=\s*([^|\n]+)', b_content)
            if m:
                val = m.group(1).strip()
                # Clean wikilinks [[link|text]] or [[text]]
                val = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]+)\]\]', r'\1', val)
                # Clean html tags
                val = re.sub(r'<[^>]+>', '', val)
                # Clean templates {{...}}
                val = re.sub(r'\{\{[^}]+\}\}', '', val)
                # Clean quotes
                val = val.strip('"\': ')
                return val
            return ''
            
        ep_num = get_field('EpisodeNumber')
        title = get_field('Title')
        translit = get_field('TranslitTitle')
        native = get_field('NativeTitle')
        
        if title or translit:
            all_episodes.append({
                'source': tag,
                'episode_number': ep_num,
                'title': title,
                'translit': translit,
                'native': native
            })

print(f"\nTotal Wikipedia episodes parsed: {len(all_episodes)}")
with open('wikipedia_doraemon_all.json', 'w', encoding='utf-8') as f:
    json.dump(all_episodes, f, indent=2, ensure_ascii=False)
print("Saved to wikipedia_doraemon_all.json")
