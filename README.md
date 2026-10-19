# CineStream — Premium Neo-Brutalism OTT Platform

> **A next-generation OTT video streaming architecture inspired by Netflix & Amazon Prime Video, styled with an authentic Neo-Brutalism design system and powered by the official TMDB API.**

---

## 🌟 Key Highlights

* **Neo-Brutalism Design System**: Bold 2px-3px borders, hard-edged shadows (`box-shadow: 4px 4px 0px #000`), tactile press micro-interactions (`active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0px_#000]`), and high-impact accent tokens (Electric Lime, Lavender, Cyber Yellow, Hot Coral, Mint Green).
* **Official TMDB Integration**: Live movie and television discovery across Trending, Popular, Top Rated, Genre collections, Cast rails, and High-Resolution 16:9 Backdrops and 2:3 Posters.
* **100% Custom Video Player**:
  * Native HTML5 video engine paired with **HLS.js** for adaptive `.m3u8` multi-bitrate streaming.
  * Zero default Google Drive iframes or preview pages.
  * Custom controls: Scrubber with buffered progress, Play/Pause, 10s skip forward/back, Volume slider with mute, Playback speed selector (0.5x – 2x), Fullscreen (<kbd>F</kbd>), Picture-in-Picture (<kbd>P</kbd>), Quality switcher, Subtitle selector.
  * Touch gesture controls on Android: Double-tap left/right to skip 10s, single tap to toggle HUD overlay.
* **Persistent User Features**:
  * **Continue Watching**: Tracks current timestamp, duration, and progress percentage in versioned LocalStorage every 3 seconds. Resumes playback seamlessly.
  * **My List (Watchlist)**: One-click toggle from cards, hero, or title details modal with reactive badge counters.
* **Android-First Responsiveness**: Handcrafted bottom navigation bar for mobile thumb ergonomics, touch-friendly scroll rails with CSS scroll snap, and full responsiveness across 360px to 4K displays.

---

## 🛠️ Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | React 19 + TypeScript (Strict Mode) |
| **Build Tool** | Vite 6 |
| **Styling** | Tailwind CSS v4 + Custom Neo-Brutalist design tokens |
| **Icons** | `lucide-react` (SVG, zero emoji UI icons) |
| **Video Engine** | Native HTML5 `<video>` + `hls.js` |
| **Data Layer** | The Movie Database (TMDB) API v3/v4 with client caching |
| **Persistence** | Versioned `localStorage` Adapter |

---

## 🚀 Quick Start Guide

### 1. Prerequisites
* **Node.js**: v18.0.0 or higher (v20+ recommended)
* **npm**: v9.0.0 or higher

### 2. Installation
```bash
git clone <repository_url>
cd Maestro
npm install
```

### 3. Environment Configuration
Create a `.env` file in the project root (see `.env.example`):
```env
# TMDB API Credentials (https://www.themoviedb.org/settings/api)
VITE_TMDB_API_KEY=your_tmdb_api_key_here
VITE_TMDB_ACCESS_TOKEN=your_tmdb_read_access_token_here

# Brand Configuration
VITE_APP_NAME=CineStream
```

### 4. Development Server
Start the local development server:
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 5. Production Build
Compile and verify the TypeScript production bundle:
```bash
npm run build
```

### 6. Run Verification Suite
Execute the automated test suite:
```bash
npm run test
```

---

## 📺 Media Source Configuration & Licensing

CineStream separates **content metadata** from **video delivery sources** via a clean abstraction layer: [`src/data/mediaCatalog.ts`](src/data/mediaCatalog.ts).

### How to Map Playable Assets
To connect an authorized movie or episode stream to a TMDB ID, add an entry in `src/data/mediaCatalog.ts`:

```typescript
{
  id: 'stream_my_movie',
  tmdbId: 550, // Fight Club
  mediaType: 'movie',
  title: 'Fight Club',
  hasFullStream: true,
  sources: [
    {
      url: 'https://media.yourdomain.com/hls/fight_club/master.m3u8',
      type: 'hls',
      quality: '1080p Adaptive HLS',
      isAuthorized: true
    }
  ]
}
```

### Handling Unconfigured Titles
When a title does not have an authorized media stream configured:
1. CineStream displays the title's official high-definition trailer.
2. A prominent Neo-Brutalism badge informs the user:
   > *"Licensed full-length media origin (Cloudflare R2 / AWS S3 / HLS) not configured for this title. Displaying official high-definition trailer."*
3. The application never shows a broken player or misleads the user.

---

## ⌨️ Global Keyboard Shortcuts

| Key | Action |
| :---: | :--- |
| <kbd>Ctrl</kbd> + <kbd>K</kbd> | Open Live TMDB Search Overlay |
| <kbd>Space</kbd> / <kbd>K</kbd> | Play / Pause Video |
| <kbd>←</kbd> / <kbd>→</kbd> | Skip 10 Seconds Backward / Forward |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Adjust Volume Up / Down (10%) |
| <kbd>F</kbd> | Toggle Fullscreen |
| <kbd>M</kbd> | Toggle Mute |
| <kbd>P</kbd> | Toggle Picture-in-Picture |
| <kbd>Esc</kbd> | Exit Player / Close Modal |

---

## 📄 License
MIT License. Content metadata and imagery are provided by TMDB.
