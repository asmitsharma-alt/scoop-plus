import urllib.request
import urllib.parse
import json
import re

def fetch_section_wikitext(page_title, section_index):
    url = f"https://en.wikipedia.org/w/api.php?action=parse&page={urllib.parse.quote(page_title)}&section={section_index}&prop=wikitext&format=json"
    req = urllib.request.Request(url, headers={'User-Agent': 'Antigravity/1.0 (contact@example.com)'})
    with urllib.request.urlopen(req) as resp:
        data = json.loads(resp.read().decode('utf-8'))
        return data.get('parse', {}).get('wikitext', {}).get('*', '')

def parse_episode_blocks(wt):
    blocks = re.split(r'\{\{(?:Episode list|#invoke:Episode list\|list)\s*\n', wt)
    episodes = []
    for b in blocks[1:]:
        end_idx = b.find('\n}}')
        b_content = b[:end_idx] if end_idx != -1 else b
        
        def get_field(name):
            m = re.search(r'\|\s*' + name + r'\s*=\s*([^|\n]+)', b_content)
            if m:
                val = m.group(1).strip()
                val = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]+)\]\]', r'\1', val)
                val = re.sub(r'<[^>]+>', '', val)
                val = re.sub(r'\{\{[^}]+\}\}', '', val)
                val = val.strip('"\': ')
                return val
            return ''
            
        ep_num = get_field('EpisodeNumber')
        title = get_field('Title')
        translit = get_field('TranslitTitle')
        native = get_field('NativeTitle')
        date = get_field('OriginalAirDate')
        
        if title:
            # Clean up title: e.g. "Story A" <br /> "Story B"
            clean_title = re.sub(r'\s*<br\s*/?>\s*', ' / ', title)
            clean_title = re.sub(r'\s+', ' ', clean_title).strip(' "')
            episodes.append({
                'episode_number': ep_num,
                'title': clean_title,
                'translit': translit,
                'native': native,
                'date': date
            })
    return episodes

year_sections_p1 = {
    2005: 2,
    2006: 3,
    2007: 4,
    2008: 5,
    2009: 6,
    2010: 7,
    2011: 8,
    2012: 9,
    2013: 10,
    2014: 11
}

year_sections_p2 = {
    2015: 3,
    2016: 4,
    2017: 5,
    2018: 6,
    2019: 7,
    2020: 8,
    2021: 9,
    2022: 10,
    2023: 11,
    2024: 12
}

all_by_year = {}

print("Fetching 2005-2014 sections...")
page_p1 = "List of Doraemon (2005 TV series) episodes (2005–2014)"
for y, sec in year_sections_p1.items():
    wt = fetch_section_wikitext(page_p1, sec)
    eps = parse_episode_blocks(wt)
    print(f"Year {y}: {len(eps)} episodes")
    all_by_year[y] = eps

print("\nFetching 2015-2024 sections...")
page_p2 = "List of Doraemon (2005 TV series) episodes (2015–2024)"
for y, sec in year_sections_p2.items():
    wt = fetch_section_wikitext(page_p2, sec)
    eps = parse_episode_blocks(wt)
    print(f"Year {y}: {len(eps)} episodes")
    all_by_year[y] = eps

with open('doraemon_episodes_by_year.json', 'w', encoding='utf-8') as f:
    json.dump(all_by_year, f, indent=2, ensure_ascii=False)
print("Saved to doraemon_episodes_by_year.json")
