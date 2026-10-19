import urllib.request
import urllib.parse
import json
import re
import time

def fetch_page_wikitext(page_title):
    url = f"https://en.wikipedia.org/w/api.php?action=parse&page={urllib.parse.quote(page_title)}&prop=wikitext&format=json"
    req = urllib.request.Request(url, headers={'User-Agent': 'AntigravityMaster/2.0 (research@example.com)'})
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
    try:
        wt = fetch_page_wikitext(page)
    except Exception as e:
        print(f"  Error fetching: {e}, waiting 3s...")
        time.sleep(3)
        wt = fetch_page_wikitext(page)
        
    print(f"  Length: {len(wt)}")
    
    blocks = re.split(r'\{\{(?:Episode list|#invoke:Episode list\|list)\s*\n', wt)
    print(f"  Blocks found: {len(blocks) - 1}")
    
    for b in blocks[1:]:
        end_idx = b.find('\n}}')
        b_content = b[:end_idx] if end_idx != -1 else b
        
        def clean_val(v):
            v = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]+)\]\]', r'\1', v)
            v = re.sub(r'<[^>]+>', '', v)
            v = re.sub(r'\{\{[^}]+\}\}', '', v)
            v = v.strip('"\': \r\n')
            return v

        # Extract EpisodeNumber
        m_num = re.search(r'\|\s*EpisodeNumber\s*=\s*([^|\n]+)', b_content)
        ep_num = clean_val(m_num.group(1)) if m_num else ''
        
        # Check standard Title or Title_1, Title_2...
        titles = []
        m_title = re.search(r'\|\s*Title\s*=\s*([^|\n]+)', b_content)
        if m_title:
            titles.append(clean_val(m_title.group(1)))
            
        for i in range(1, 10):
            m_ti = re.search(r'\|\s*Title_' + str(i) + r'\s*=\s*([^|\n]+)', b_content)
            if m_ti:
                val = clean_val(m_ti.group(1))
                if val and val not in titles:
                    titles.append(val)
                    
        # Check translits
        translits = []
        m_tr = re.search(r'\|\s*TranslitTitle\s*=\s*([^|\n]+)', b_content)
        if m_tr:
            translits.append(clean_val(m_tr.group(1)))
        for i in range(1, 10):
            m_tri = re.search(r'\|\s*TranslitTitle_' + str(i) + r'\s*=\s*([^|\n]+)', b_content)
            if m_tri:
                val = clean_val(m_tri.group(1))
                if val and val not in translits:
                    translits.append(val)

        # Check natives
        natives = []
        m_nat = re.search(r'\|\s*NativeTitle\s*=\s*([^|\n]+)', b_content)
        if m_nat:
            natives.append(clean_val(m_nat.group(1)))
        for i in range(1, 10):
            m_nati = re.search(r'\|\s*NativeTitle_' + str(i) + r'\s*=\s*([^|\n]+)', b_content)
            if m_nati:
                val = clean_val(m_nati.group(1))
                if val and val not in natives:
                    natives.append(val)

        full_title = " / ".join(titles) if titles else ""
        full_translit = " / ".join(translits) if translits else ""
        full_native = " / ".join(natives) if natives else ""
        
        if full_title or full_translit:
            all_episodes.append({
                'source': tag,
                'episode_number': ep_num,
                'title': full_title,
                'titles_list': titles,
                'translit': full_translit,
                'translits_list': translits,
                'native': full_native,
                'natives_list': natives
            })

    time.sleep(1)

print(f"\nTotal Wikipedia episodes parsed accurately: {len(all_episodes)}")
with open('wikipedia_doraemon_complete.json', 'w', encoding='utf-8') as f:
    json.dump(all_episodes, f, indent=2, ensure_ascii=False)
print("Saved to wikipedia_doraemon_complete.json")
