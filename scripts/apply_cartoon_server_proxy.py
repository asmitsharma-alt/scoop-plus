import json
import re
import urllib.parse

def clean_str(s):
    if not s: return ''
    s = s.lower()
    s = re.sub(r'[^a-z0-9]', '', s)
    return s

def extract_movie_keywords(title):
    t = title.lower()
    t = re.sub(r'movie \d+|episode \d+|\(.*?\)|\d{4}', '', t)
    words = [w for w in re.findall(r'[a-z]{3,}', t) if w not in ['doraemon', 'nobita', 'the', 'and', 'amzn', 'web', 'hindi']]
    return set(words)

# 1. Load server episodes
server_eps = json.load(open('server_episodes_map.json', encoding='utf-8'))
base_proxy = 'https://cartoon-server-50046883835.development.catalystappsail.in'

# Build indices
server_by_fn = {}
server_by_title = {}
server_by_show_fn = {}
server_by_show_title = {}
doraemon_movies_server = []

for ep in server_eps:
    show = ep['show']
    fn = ep.get('filename') or ''
    t = ep.get('title') or ''
    k = ep.get('key') or ''
    enc_k = urllib.parse.quote(k)
    stream_url = f"{base_proxy}/api/stream?key={enc_k}"
    
    cfn = clean_str(fn)
    ct = clean_str(t)
    
    server_by_fn[cfn] = (stream_url, k)
    server_by_title[ct] = (stream_url, k)
    server_by_show_fn[(show, cfn)] = (stream_url, k)
    server_by_show_title[(show, ct)] = (stream_url, k)

    if show == 'doraemon-movies':
        doraemon_movies_server.append({
            'title': t,
            'keywords': extract_movie_keywords(t),
            'stream_url': stream_url,
            'key': k
        })

# Map catalog franchises to server show IDs
franchise_map = {
    'pokemon': 'pokemon',
    'oggy': 'oggy',
    'chhotabheem': 'chhota-bheem',
    'doraemon': 'doraemon',
    'shinchan': 'shinchan',
    'doraemon_movies': 'doraemon-movies'
}

cat = json.load(open('android/app/src/main/assets/catalog.json', encoding='utf-8'))

updated_count = 0
total_episodes = 0

for f in cat['franchises']:
    fid = f['id']
    show_id = franchise_map.get(fid)

    for s in f['seasons']:
        for ep in s['episodes']:
            total_episodes += 1
            fn = ep.get('filename') or ''
            t = ep.get('title') or ''
            ct = ep.get('cleanTitle') or ''

            cfn = clean_str(fn)
            ctitle = clean_str(t)
            cctitle = clean_str(ct)

            match = None
            if show_id:
                match = (
                    server_by_show_fn.get((show_id, cfn)) or
                    server_by_show_title.get((show_id, ctitle)) or
                    server_by_show_title.get((show_id, cctitle))
                )

            if not match:
                match = (
                    server_by_fn.get(cfn) or
                    server_by_title.get(ctitle) or
                    server_by_title.get(cctitle)
                )

            # Special matching for Doraemon movies
            if not match and fid == 'doraemon_movies':
                kw = extract_movie_keywords(t)
                for s_mov in doraemon_movies_server:
                    s_kw = s_mov['keywords']
                    if kw and s_kw and len(kw.intersection(s_kw)) >= min(2, len(kw)):
                        match = (s_mov['stream_url'], s_mov['key'])
                        break

            if match:
                stream_url, key = match
                ep['streamUrl'] = stream_url
                ep['directStreamUrl'] = stream_url
                ep['catalystKey'] = key
                updated_count += 1

print(f"Updated {updated_count} / {total_episodes} episodes to Catalyst AppSail cartoon-server!")

# Write updated catalog
with open('android/app/src/main/assets/catalog.json', 'w', encoding='utf-8') as f:
    json.dump(cat, f, indent=2)

print("Saved updated android/app/src/main/assets/catalog.json")
