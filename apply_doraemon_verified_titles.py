import sys, json, re
sys.stdout.reconfigure(encoding='utf-8')

with open('wikipedia_master_db.json', 'r', encoding='utf-8') as f:
    master_db = json.load(f)

with open('rareanimes_doraemon_seasons.json', 'r', encoding='utf-8') as f:
    rare_db = json.load(f)

with open('src/data/catalog.json', 'r', encoding='utf-8') as f:
    cat = json.load(f)

dora = next(f for f in cat['franchises'] if f['id'] == 'doraemon')

def clean_text(s):
    if not s:
        return ''
    s = s.replace('`', "'").replace('’', "'").replace('‘', "'")
    s = s.replace('“', '"').replace('”', '"')
    s = s.replace('\ufffd', "'")
    s = re.sub(r'\s+', ' ', s).strip()
    return s

# 2005 series index
p1_2005 = {int(e['episode_number']): e for e in master_db if e.get('source') == '2005_p1' and e.get('episode_number', '').isdigit()}
p2_2005 = {int(e['episode_number']): e for e in master_db if e.get('source') == '2005_p2' and e.get('episode_number', '').isdigit()}

def get_2005_title(num):
    if num in p1_2005:
        return clean_text(p1_2005[num].get('title', ''))
    if num in p2_2005:
        return clean_text(p2_2005[num].get('title', ''))
    return None

def pair_2005_titles(num1, num2):
    t1 = get_2005_title(num1)
    t2 = get_2005_title(num2)
    if t1 and t2:
        return f"{t1} / {t2}"
    return t1 or t2 or f"Doraemon Episode #{num1}"

def norm_key(s):
    if not s: return ''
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

translit_to_title = {}
for ep in master_db:
    t = ep.get('title')
    tr = ep.get('translit')
    if t and tr:
        k = norm_key(tr)
        if k and k not in translit_to_title:
            translit_to_title[k] = clean_text(t)

season3_verified = {
    1: "The Equality Bomb",
    2: "Please Save Me",
    3: "Watercycline",
    4: "The Reality Pillow",
    5: "Doraemon's Song",
    6: "Lighter Play",
    7: "What!! Nobita Got 100 Points",
    8: "The Devil Card",
    9: "The Light or Heavy Meter",
    10: "The Strange Encounter Machine",
    11: "The Absconding Leaf",
    12: "God Robot Extends His Hand of Love!",
    13: "The Tax Bird",
    14: "Invisibility Eye Drop",
    15: "The Confidence Eliminator",
    16: "The Bad Luck Diamond",
    17: "The Fearsome Justice Rope",
    18: "The Mini Hot-Air Balloon",
    19: "The Four-Dimensional Building Extension Blocks",
    20: "The Conclusion Yarn",
    21: "The Devil Passport",
    22: "The Cute Rock Story",
    23: "The What-If Phone Box",
    24: "Winning Back Shizuka-chan (Part 1)",
    25: "Winning Back Shizuka-chan (Part 2)",
    26: "Oh, Lovely Mii-chan!",
    27: "The Sleeping Genius Nobita",
    28: "Robinson Crusoe Set",
    29: "The Lie Speaker",
    30: "Big Problem! Suneo's Test Paper",
    31: "The Worldwide Flood",
    32: "The Couple Test Badges",
    33: "Exploring the Earth (Part 1)",
    34: "Exploring the Earth (Part 2)",
    35: "A World Without Mirrors",
    36: "Nobita's Black Hole",
    37: "There's No Way We Can Produce an Animation",
    38: "Nobita Rescue Team",
    39: "The Thankful Halo / Noble Nobita"
}

season4_overrides = {
    1: "Secret Gadget Contest Winner: That Person Is Now...",
    7: "Will You Buy Doraemon?",
    8: "The Horror of Gian's Birthday",
    16: "The Pitch-Black Pop Stars",
    17: "Midsummer Secret Gadget Shopping!",
    18: "A Cat Made a Company, Meow",
    19: "The Forceful Athletic House",
    20: "Scoop! Nobita and the Secret Date",
    21: "A Pool Inside the Cloud",
    23: "The Hungry Master",
    24: "Steal Mom's Diamond Ring",
    25: "Beware of Shopping From the Future",
    26: "Doraemon Falls Seriously Ill?",
    29: "Running Errands with Sun Wukong, Dusting with Cinderella",
    30: "Nobita Becomes a Hermit!?",
    48: "Salute to Captain Nobita!",
    49: "Genius Dekisugi's Rocket Project",
    52: "Trial Farewell"
}

season6_overrides = {
    3: "Doraemon Goes on a Diet!?",
    4: "The Nobi Family Budget in a Pinch",
    5: "Ally of Justice: Self Mask",
    7: "Gian the Freeloader",
    8: "Become My Friend, Topknot",
    13: "Let's Ride an Insect Airplane",
    14: "Walking the Seabed Without Entering the Sea",
    15: "Winter Arrives in Midsummer",
    20: "Useless Dog, Muku",
    21: "The Dwarf Robot is a Hard Worker!?",
    39: "Praise Nobita and He's an Artist",
    40: "Right or Left: The Life Course",
    41: "The Child of the Wind Headband",
    42: "The Overachieving Wish-Fulfilling Machine",
    44: "Slippery! Teacher Won't Stop",
    45: "Millionaire Nobita",
    46: "Moving with the Flattening Roller",
    47: "Calluses on Nobita's Ears"
}

season2_overrides = {
    24: "Revive, Pero!",
    39: "Adventures on an Uninhabited Island: Nobita's Castaway Story",
    40: "Leave the Cleaning to Nobita: The 2D Pocket Camera",
    43: "Survive the Test of Courage: The Assorted Ghost Set",
    44: "That is a Lie and This is the Truth"
}

season5_overrides = {
    4: "Nobita is Admirable Once Again",
    14: "My Spirit Bodyguard",
    25: "Fortune Telling Through Tongue Reading",
    29: "The Rumors of Love Just Won't Stop",
    32: "Suneo's Invincible Fortress",
    39: "Slope Cane",
    40: "Nobita's 0-Point Escape Plan"
}

season8_overrides = {
    13: "Magic Lamp Without a Genie",
    14: "Nobita's Ninja Training",
    15: "The Shells That Make Things Happen",
    20: "The Giant Rocking Horse",
    21: "The Dream Director Chair",
    22: "Nobita's Submarine",
    31: "The Around the World Quiz",
    32: "Green Pepper Fields in the Attic",
    41: "Suneo Works Part-Time at Gouda's Goods",
    42: "The Making of a Television Channel",
    43: "Freeze-Framing Him",
    44: "I'll Use the Nurse-to-Death Stick on You",
    47: "Nobita's Son Ran Away From Home",
    48: "Let's Take a Bath in a Delicious Hot Spring!",
    49: "The Make-Believe Treasure Hunter Set",
    51: "A Golden Week Sheltered From People"
}

season9_overrides = {
    14: "The Lookalike Sweet Bean Jelly",
    22: "Sortie! The Submarine Nobita"
}

season10_overrides = {
    8: "Sparkling Christmas Plan",
    9: "Good House, Bad House",
    10: "The Fear Cure",
    11: "A House Made of Snow",
    12: "The Red Shoes Girl",
    13: "Castaway in the Vacant Lot",
    14: "The Peck-Peck Grasshopper",
    15: "Nobita's Secret Tunnel",
    16: "The Space Wars in the Attic",
    17: "The Transformation Biscuits",
    18: "Goodbye, Shizuka",
    19: "The Mood-Changing Orchestra",
    20: "The Woodcutter's Pond",
    21: "Ancestors, Come On!",
    22: "Operation Compliment",
    23: "The Weather Box",
    24: "The Shadow Hunter",
    25: "The Antique Wars",
    98: "Turning Everything into Stuffed Toys"
}

s17_tataplay = {
    1: "Ultra Mixer / Sneeze Busters!",
    2: "Demons In! Luck In! Bean / Good-Bye Shizuka Part II",
    3: "Gian Stew / Animal Training Shop",
    4: "A Warm Snow Fight / Suneo Works At the Goda Family",
    5: "We Started a TV Station / Freeze",
    6: "Devotion Horsetail / Delay Candy",
    7: "Let's Enjoy Life / Nobita's Son Has Run Away From Home",
    8: "Delicious Hot Spring Bathing / Treasure Hunting Kit",
    9: "Doraemon's 100 Year Time Capsule",
    10: "A Golden Week Sheltered from People / The Apartment Tree",
    26: "Werewolf Cream 2 / Human Time Switch",
    42: "Napping in Heaven / Dictator Switch",
    44: "Escape! The Honekawa House of Terror / Helmet of Telepathy",
    49: "Reverse World Mirror / Nobita's Secret Tunnel"
}

s21_rare = {ep['episode']: clean_text(ep['title']) for ep in rare_db.get('21', [])}
s22_rare = {ep['episode']: clean_text(ep['title']) for ep in rare_db.get('22', [])}

def extract_title_from_fn(fn):
    fn_clean = re.sub(r'\.(?:mkv|mp4)$', '', fn, flags=re.I)
    fn_clean = re.sub(r'^\[.*?\]\s*', '', fn_clean)
    m = re.search(r'S\d+E\d+[a-z]?\s*[-–.]*\s*(.*)', fn_clean, re.I)
    if m:
        t = m.group(1).strip()
        t = re.sub(r'\.(?:1080p|720p|480p|HS-DSNP|WEB-DL|AAC|x264|REVOLT|HINDI).*$', '', t, flags=re.I)
        t = re.sub(r'\s*-\s*\[\d+.*$', '', t)
        t = re.sub(r'\s*x264.*$', '', t)
        t = t.replace('.', ' ')
        return clean_text(t)
    return clean_text(fn_clean)

def find_full_wiki_title(short_title):
    if not short_title or len(short_title) < 4:
        return short_title
    st_low = short_title.lower()
    for ep in master_db:
        t = ep.get('title', '')
        if t.lower().startswith(st_low) or (len(st_low) >= 8 and st_low in t.lower()):
            return clean_text(t)
    return short_title

changes_count = 0
for s in dora['seasons']:
    snum = s['seasonNumber']
    for ep in s['episodes']:
        epn = ep['episodeNumber']
        old_title = ep.get('cleanTitle', '')
        fn = ep.get('filename', '')
        new_title = old_title
        
        if snum == 1:
            new_title = clean_text(old_title)
            if epn == 49:
                new_title = "Invincible Bug Pill"
        elif snum == 2:
            if epn in season2_overrides:
                new_title = season2_overrides[epn]
            else:
                new_title = clean_text(old_title)
        elif snum == 3:
            new_title = season3_verified.get(epn, clean_text(old_title))
        elif snum == 4:
            if epn in season4_overrides:
                new_title = season4_overrides[epn]
            else:
                new_title = clean_text(old_title)
        elif snum == 5:
            if epn in season5_overrides:
                new_title = season5_overrides[epn]
            else:
                new_title = clean_text(old_title)
        elif snum == 6:
            if epn in season6_overrides:
                new_title = season6_overrides[epn]
            else:
                new_title = clean_text(old_title)
        elif snum == 7:
            new_title = clean_text(old_title)
        elif snum == 8:
            if epn in season8_overrides:
                new_title = season8_overrides[epn]
            else:
                new_title = clean_text(old_title)
        elif snum == 9:
            if epn in season9_overrides:
                new_title = season9_overrides[epn]
            else:
                wiki_num = 474 + epn
                t = get_2005_title(wiki_num)
                new_title = t if t else clean_text(old_title)
        elif snum == 10:
            if epn in season10_overrides:
                new_title = season10_overrides[epn]
            else:
                wiki_num = 579 + epn
                t = get_2005_title(wiki_num)
                k = norm_key(old_title)
                if k in translit_to_title:
                    new_title = translit_to_title[k]
                elif t and any(w in old_title.lower() for w in ['ni', 'ga', 'no', 'wa', 'o', 'mo', 'de']):
                    new_title = t
                else:
                    new_title = clean_text(old_title)
        elif snum == 11 or snum == 12:
            extracted = extract_title_from_fn(fn)
            if extracted and not extracted.startswith('Doraemon'):
                full_wiki = find_full_wiki_title(extracted)
                new_title = full_wiki
            else:
                k = norm_key(old_title)
                if k in translit_to_title:
                    new_title = translit_to_title[k]
                else:
                    new_title = clean_text(old_title)
        elif snum == 14:
            extracted = extract_title_from_fn(fn)
            if extracted and not extracted.lower().startswith('episode') and not extracted.startswith('Doraemon'):
                new_title = clean_text(extracted)
            elif epn >= 43:
                wiki_num = 272 + (epn - 43)
                t = get_2005_title(wiki_num)
                new_title = t if t else clean_text(old_title)
            else:
                new_title = clean_text(old_title)
        elif snum == 15:
            s1 = 272 + (epn - 1) * 2
            s2 = s1 + 1
            new_title = pair_2005_titles(s1, s2)
        elif snum == 16:
            s1 = 376 + (epn - 1) * 2
            s2 = s1 + 1
            new_title = pair_2005_titles(s1, s2)
        elif snum == 17:
            if epn in s17_tataplay:
                new_title = s17_tataplay[epn]
            else:
                s1 = 456 + (epn - 1) * 2
                s2 = s1 + 1
                new_title = pair_2005_titles(s1, s2)
        elif snum == 18:
            s1 = 560 + (epn - 1) * 2
            s2 = s1 + 1
            new_title = pair_2005_titles(s1, s2)
        elif snum == 19:
            s1 = 664 + (epn - 1) * 2
            s2 = s1 + 1
            new_title = pair_2005_titles(s1, s2)
        elif snum == 20:
            s1 = 766 + (epn - 1) * 2
            s2 = s1 + 1
            new_title = pair_2005_titles(s1, s2)
        elif snum == 21:
            new_title = s21_rare.get(epn, clean_text(old_title))
        elif snum == 22:
            new_title = s22_rare.get(epn, clean_text(old_title))
        
        new_title = clean_text(new_title)
        if new_title != old_title:
            changes_count += 1
            ep['cleanTitle'] = new_title

print(f"\nTotal episodes updated: {changes_count}")

# Print sample from each season
print("\n--- Verification Samples ---")
for s in dora['seasons']:
    snum = s['seasonNumber']
    sample = s['episodes'][0]['cleanTitle']
    print(f"Season {snum:02d} Ep 1: {sample}")

with open('src/data/catalog.json', 'w', encoding='utf-8') as f:
    json.dump(cat, f, indent=2, ensure_ascii=False)

print("Saved updated catalog to src/data/catalog.json successfully!")
