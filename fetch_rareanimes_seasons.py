import urllib.request
import re
import json

season_urls = {
    14: "https://www.rareanimes.mov/doraemon-season-14-hindi-tamil-telugu-episodes-download-hd/",
    15: "https://www.rareanimes.mov/doraemon-season-15-hindi-tamil-telugu-episodes-download-hd/",
    16: "https://www.rareanimes.mov/doraemon-season-16-hindi-tamil-telugu-episodes-download-hd/",
    17: "https://www.rareanimes.mov/doraemon-season-17-hindi-tamil-telugu-episodes-download-hd/",
    18: "https://www.rareanimes.mov/doraemon-season-18-hindi-episodes-download-hd/",
    19: "https://www.rareanimes.mov/doraemon-season-19-hindi-dubbed-episodes-download-hd/",
    20: "https://www.rareanimes.mov/doraemon-season-20-hindi-episodes-download-hd/",
    21: "https://www.rareanimes.mov/doraemon-season-21-episodes-hindi-dubbed-download-hd/",
    22: "https://www.rareanimes.mov/doraemon-season-22-episodes-hindi-dubbed-download-hd/"
}

headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}

results = {}

for sn, url in season_urls.items():
    print(f"Fetching Season {sn}: {url}...")
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=15) as resp:
            html = resp.read().decode('utf-8', errors='ignore')
            
            # Find all episode patterns: Episode XX - Title or Episode XX : Title or Episode XX – Title
            # Also handle HTML tags between Episode and Title
            matches = re.findall(r'(?:Episode|Ep\.?)\s*(\d+)[\s–—:-]+([^<>\r\n]+)', html, re.IGNORECASE)
            cleaned = []
            seen = set()
            for ep_num, title in matches:
                ep_int = int(ep_num)
                clean_t = re.sub(r'\s+', ' ', title).strip()
                # strip trailing junk like [WatchOnline] or Hindi etc
                clean_t = re.sub(r'\s*(?:Hindi|Tamil|Telugu|Dual Audio|Download|WatchOnline|WatchMultiQuality|DLBeta|\[.*?\]|\(.*?\)).*$', '', clean_t, flags=re.I).strip()
                clean_t = clean_t.strip('–—- :')
                if ep_int not in seen and clean_t and len(clean_t) > 2:
                    seen.add(ep_int)
                    cleaned.append({'episode': ep_int, 'title': clean_t})
                    
            print(f"  Found {len(cleaned)} episodes for Season {sn}")
            if cleaned:
                print(f"  Sample: {cleaned[:3]}")
            results[sn] = cleaned
    except Exception as e:
        print(f"  Error: {e}")

with open('rareanimes_doraemon_seasons.json', 'w', encoding='utf-8') as f:
    json.dump(results, f, indent=2, ensure_ascii=False)
print("Saved to rareanimes_doraemon_seasons.json")
