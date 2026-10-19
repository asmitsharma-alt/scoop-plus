import json
import re

files = [
    ("2005_p1", "wiki_2005_p1.json"),
    ("2005_p2", "wiki_2005_p2.json"),
    ("1979_p1", "wiki_1979_p1.json"),
    ("1979_p2", "wiki_1979_p2.json"),
]

def clean_val(v):
    if not v:
        return ''
    # remove wikilinks [[link|text]] -> text
    v = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]+)\]\]', r'\1', v)
    # remove html tags
    v = re.sub(r'<[^>]+>', '', v)
    # remove templates {{...}}
    v = re.sub(r'\{\{[^}]+\}\}', '', v)
    v = v.strip('"\': \r\n')
    return v

all_data = []

for tag, filename in files:
    with open(filename, 'r', encoding='utf-8') as f:
        raw = json.load(f)
    wt = raw.get('parse', {}).get('wikitext', {}).get('*', '')
    print(f"Loaded {tag}: {len(wt)} chars")
    
    blocks = re.split(r'\{\{(?:Episode list|#invoke:Episode list\|list)\s*\n', wt)
    print(f"  Blocks in {tag}: {len(blocks) - 1}")
    
    for b in blocks[1:]:
        end_idx = b.find('\n}}')
        b_content = b[:end_idx] if end_idx != -1 else b
        
        m_num = re.search(r'\|\s*EpisodeNumber\s*=\s*([^|\n]+)', b_content)
        ep_num = clean_val(m_num.group(1)) if m_num else ''
        
        # Extract titles
        titles = []
        m_title = re.search(r'\|\s*Title\s*=\s*([^|\n]+)', b_content)
        if m_title:
            val = clean_val(m_title.group(1))
            if val and val != "None":
                titles.append(val)
                
        for i in range(1, 10):
            m_ti = re.search(r'\|\s*Title_' + str(i) + r'\s*=\s*([^|\n]+)', b_content)
            if m_ti:
                val = clean_val(m_ti.group(1))
                if val and val != "None" and val not in titles:
                    titles.append(val)
                    
        # Extract translits
        translits = []
        m_tr = re.search(r'\|\s*TranslitTitle\s*=\s*([^|\n]+)', b_content)
        if m_tr:
            val = clean_val(m_tr.group(1))
            if val: translits.append(val)
        for i in range(1, 10):
            m_tri = re.search(r'\|\s*TranslitTitle_' + str(i) + r'\s*=\s*([^|\n]+)', b_content)
            if m_tri:
                val = clean_val(m_tri.group(1))
                if val and val not in translits:
                    translits.append(val)

        # Extract natives
        natives = []
        m_nat = re.search(r'\|\s*NativeTitle\s*=\s*([^|\n]+)', b_content)
        if m_nat:
            val = clean_val(m_nat.group(1))
            if val: natives.append(val)
        for i in range(1, 10):
            m_nati = re.search(r'\|\s*NativeTitle_' + str(i) + r'\s*=\s*([^|\n]+)', b_content)
            if m_nati:
                val = clean_val(m_nati.group(1))
                if val and val not in natives:
                    natives.append(val)

        # Air date
        m_date = re.search(r'\|\s*OriginalAirDate\s*=\s*([^|\n]+)', b_content)
        date = clean_val(m_date.group(1)) if m_date else ''
        
        full_title = " / ".join(titles) if titles else ""
        full_translit = " / ".join(translits) if translits else ""
        full_native = " / ".join(natives) if natives else ""
        
        if full_title or full_translit:
            all_data.append({
                'source': tag,
                'episode_number': ep_num,
                'title': full_title,
                'titles_list': titles,
                'translit': full_translit,
                'translits_list': translits,
                'native': full_native,
                'natives_list': natives,
                'air_date': date
            })

print(f"Total entries parsed: {len(all_data)}")
with open('wikipedia_master_db.json', 'w', encoding='utf-8') as f:
    json.dump(all_data, f, indent=2, ensure_ascii=False)
print("Saved to wikipedia_master_db.json")
