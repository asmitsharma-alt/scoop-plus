import sys, json, re
sys.stdout.reconfigure(encoding='utf-8')

with open('src/data/catalog.json', 'r', encoding='utf-8') as f:
    cat = json.load(f)

dora = next(f for f in cat['franchises'] if f['id'] == 'doraemon')

romaji_pattern = re.compile(r'\b(?:Zenjinrui|Boku|wa|ni|o|ga|no|to|de|Naru|Totta|Tsuribori|Utsutsu|Kouhen|Zenpen|Dougu|Majo|Neko|Kusenaoshi|Nise|Miyou|Mangaka|Shiawase|Shutsugeki|Kamisama|Byoudouba|Tasukeron|Santain|Shibai|Hyakuten|Chonmage|Konchuu|Kaitei|Sanpo|Manatsu|Dame|Inu|Kobi|Homereba|Geijutsuka|Migi|Hidari|Jinsei|Kazenoko|Nozomi|Jitsugenki|Tsururin|Daifuugou|Petanko|Mimi|Tako|Hanashi|Suneotto|Doronpa|Apaato|Kenshou|Jiken|Daisakusen|Sokkuri|Otakara|Tanjou|Mukashi|Kaki|Monogatari|Nori|Gutsu|Shougakusei|Saiouba|Inchiki|Kusuri|Kagayaku|Hyougaki|Genpeigassen|Daishuugo|Doguu|Nazo|Naiheyadoa|Kakuu|Jinbutsu|Meiwaku|Garibou|Kousenjuu|Haidoutazuna|Arakajime|Nuigurumi|Kyoufushou|Akirame|Poinsechia)\b', re.I)

for s in dora['seasons']:
    snum = s['seasonNumber']
    eps = s['episodes']
    issues = []
    for ep in eps:
        ct = ep.get('cleanTitle', '')
        epn = ep.get('episodeNumber')
        if '`' in ct:
            issues.append((epn, 'backtick', ct))
        elif '\ufffd' in ct:
            issues.append((epn, 'corrupt_char', ct))
        elif 'Gadget Adventure' in ct:
            issues.append((epn, 'placeholder', ct))
        elif romaji_pattern.search(ct):
            issues.append((epn, 'romaji', ct))
    
    print(f"Season {snum:02d}: {len(eps)} episodes | {len(issues)} issues")
    if issues:
        for iss in issues[:3]:
            print(f"   Ep {iss[0]} [{iss[1]}]: {iss[2]}")
        if len(issues) > 3:
            print(f"   ... and {len(issues) - 3} more issues")
