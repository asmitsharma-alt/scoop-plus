import json
import sys

sys.stdout.reconfigure(encoding='utf-8')

# 1. Load original 3616-episode catalog
with open(r'C:\Users\admin\Documents\Maestro\src\data\catalog.json', 'r', encoding='utf-8') as f:
    full_catalog = json.load(f)

# Multi-audio special feature for Shinchan
multi_audio_shinchan = {
    "id": "shinchan_movie_adult_empire",
    "title": "Shin Chan: The Adult Empire Strikes Back (5-Audio Theatrical Remaster)",
    "cleanTitle": "The Adult Empire Strikes Back (Multi-Audio)",
    "seasonNumber": 1,
    "episodeNumber": 0,
    "filename": "ShinChanAdultEmpire.mkv",
    "sizeMb": 1850.5,
    "streamUrl": "https://archive.org/download/www.-1-tamil-blasters.tw-shin-chan-the-adult-empire-strikes-back-2001-1080p-hdri/www.1TamilBlasters.tw%20-%20Shin%20Chan%20The%20Adult%20Empire%20Strikes%20Back%20%282001%29%5B1080p%20HDRip%20-%20%5BTamil%20_%20Tel%20_%20Hin%20_%20Ml%20_%20Jap%5D.mkv",
    "directStreamUrl": "https://archive.org/download/www.-1-tamil-blasters.tw-shin-chan-the-adult-empire-strikes-back-2001-1080p-hdri/www.1TamilBlasters.tw%20-%20Shin%20Chan%20The%20Adult%20Empire%20Strikes%20Back%20%282001%29%5B1080p%20HDRip%20-%20%5BTamil%20_%20Tel%20_%20Hin%20_%20Ml%20_%20Jap%5D.mkv",
    "isMovie": True,
    "stillPath": "https://image.tmdb.org/t/p/w500/yK9qMvD38mYJ3sJzJ3mGfA1.jpg"
}

# Add multi-audio feature into shinchan_movies
for fr in full_catalog['franchises']:
    if fr['id'] == 'shinchan_movies':
        existing_ids = [e['id'] for e in fr['seasons'][0]['episodes']]
        if 'shinchan_movie_adult_empire' not in existing_ids:
            fr['seasons'][0]['episodes'].insert(0, multi_audio_shinchan)

# 2. Open Cinema & Licensed franchise (Creative Commons open movies)
cinema_franchise = {
    "id": "cinema",
    "name": "Open Cinema & Licensed",
    "mediaType": "movie",
    "tmdbId": 88888,
    "rating": 8.9,
    "year": "2024",
    "tagline": "Creative Commons Open Cinema",
    "overview": "High-definition open cinema projects created by the Blender Open Movie Project, released under the Creative Commons Attribution license.",
    "badge": "4K CINEMA",
    "accentColor": "#FFD600",
    "posterPath": "https://image.tmdb.org/t/p/w500/cinema_poster.jpg",
    "backdropPath": "https://image.tmdb.org/t/p/w780/75hnqZf8mKzV8Z4nK7hH4H5x14u.jpg",
    "totalEpisodes": 4,
    "seasons": [
        {
            "id": "cinema_s1",
            "name": "Blender Open Collection",
            "seasonNumber": 1,
            "episodes": [
                {
                    "id": "cinema_sintel",
                    "title": "Sintel (Open Movie)",
                    "cleanTitle": "Sintel",
                    "seasonNumber": 1,
                    "episodeNumber": 1,
                    "filename": "sintel.mp4",
                    "sizeMb": 120.0,
                    "streamUrl": "https://archive.org/download/Sintel/sintel-2048-surround.mp4",
                    "directStreamUrl": "https://archive.org/download/Sintel/sintel-2048-surround.mp4",
                    "isMovie": True,
                    "stillPath": "https://image.tmdb.org/t/p/w500/cinema_poster.jpg"
                },
                {
                    "id": "cinema_tears_of_steel",
                    "title": "Tears of Steel (VFX Sci-Fi)",
                    "cleanTitle": "Tears of Steel",
                    "seasonNumber": 1,
                    "episodeNumber": 2,
                    "filename": "tears_of_steel.mp4",
                    "sizeMb": 180.0,
                    "streamUrl": "https://archive.org/download/Tears-of-Steel/tears_of_steel_1080p.mp4",
                    "directStreamUrl": "https://archive.org/download/Tears-of-Steel/tears_of_steel_1080p.mp4",
                    "isMovie": True,
                    "stillPath": "https://image.tmdb.org/t/p/w500/cinema_poster.jpg"
                },
                {
                    "id": "cinema_cosmos",
                    "title": "Cosmos Laundromat",
                    "cleanTitle": "Cosmos Laundromat",
                    "seasonNumber": 1,
                    "episodeNumber": 3,
                    "filename": "cosmos.mp4",
                    "sizeMb": 210.0,
                    "streamUrl": "https://archive.org/download/CosmosLaundromat/Cosmos_Laundromat_First_Cycle_1080p.mp4",
                    "directStreamUrl": "https://archive.org/download/CosmosLaundromat/Cosmos_Laundromat_First_Cycle_1080p.mp4",
                    "isMovie": True,
                    "stillPath": "https://image.tmdb.org/t/p/w500/cinema_poster.jpg"
                },
                {
                    "id": "cinema_elephants_dream",
                    "title": "Elephants Dream",
                    "cleanTitle": "Elephants Dream",
                    "seasonNumber": 1,
                    "episodeNumber": 4,
                    "filename": "elephants_dream.mp4",
                    "sizeMb": 160.0,
                    "streamUrl": "https://archive.org/download/ElephantsDream_1080p/ed_1024_51.mp4",
                    "directStreamUrl": "https://archive.org/download/ElephantsDream_1080p/ed_1024_51.mp4",
                    "isMovie": True,
                    "stillPath": "https://image.tmdb.org/t/p/w500/cinema_poster.jpg"
                }
            ]
        }
    ]
}

# 3. Add cinema_franchise if not already present
franchise_ids = [f['id'] for f in full_catalog['franchises']]
if 'cinema' not in franchise_ids:
    full_catalog['franchises'].append(cinema_franchise)

# Recalculate totals
total_eps = sum(sum(len(s.get('episodes', [])) for s in f.get('seasons', [])) for f in full_catalog['franchises'])
full_catalog['totalFranchises'] = len(full_catalog['franchises'])
full_catalog['totalEpisodes'] = total_eps
full_catalog['version'] = "2.2.0"

out_path = r'C:\Users\admin\Documents\Maestro\android\app\src\main\assets\catalog.json'
with open(out_path, 'w', encoding='utf-8') as out_f:
    json.dump(full_catalog, out_f, indent=2, ensure_ascii=False)

print(f"Generated full master catalog at {out_path}!")
print(f"Total Franchises: {full_catalog['totalFranchises']}")
print(f"Total Episodes: {full_catalog['totalEpisodes']}")
for f in full_catalog['franchises']:
    eps = sum(len(s.get('episodes', [])) for s in f.get('seasons', []))
    print(f" - [{f['id']}] {f['name']}: {eps} episodes")
