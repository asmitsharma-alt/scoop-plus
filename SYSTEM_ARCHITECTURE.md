# 🎬 CineStream / SCOOP+ OTT — System Architecture & Video Playback Deep Dive

> Comprehensive technical documentation detailing the **backend proxy pipeline**, **video streaming engine**, **WebAssembly multi-track audio decoder**, **caching architecture**, and **full technology stack**.

---

## 📑 Table of Contents
1. [High-Level Architecture Diagram](#1-high-level-architecture-diagram)
2. [Technology Stack](#2-technology-stack)
3. [The Backend: Cloudflare Edge Streaming Proxy](#3-the-backend-cloudflare-edge-streaming-proxy)
   - [Authentication & OAuth2 JWT Flow](#authentication--oauth2-jwt-flow)
   - [2MB Slice Caching Pipeline](#2mb-slice-caching-pipeline)
   - [HTTP 206 Range Request Engine](#http-206-range-request-engine)
4. [The Video Playback Engine](#4-the-video-playback-engine)
   - [HTML5 Custom Player Architecture](#html5-custom-player-architecture)
   - [HLS.js & mpegts.js Transmuxing](#hlsjs--mpegtsjs-transmuxing)
   - [WebAssembly Dolby Digital (AC-3 / E-AC-3) Decoder](#webassembly-dolby-digital-ac-3--e-ac-3-decoder)
   - [Web Audio API Synchronization Pipeline](#web-audio-api-synchronization-pipeline)
5. [Complete Playback Lifecycle (Step-by-Step)](#5-complete-playback-lifecycle-step-by-step)
6. [Catalog & Data Layer Architecture](#6-catalog--data-layer-architecture)
   - [SWR (Stale-While-Revalidate) & IndexedDB Upgrade](#swr-stale-while-revalidate--indexeddb-upgrade)
   - [Multi-Tier Source Failover](#multi-tier-source-failover)
7. [Directory Structure & Key File Map](#7-directory-structure--key-file-map)

---

## 1. High-Level Architecture Diagram

```mermaid
flowchart TD
    subgraph Client["💻 Frontend Client (Vercel)"]
        UI["React 19 + Tailwind CSS UI"]
        CVP["CustomVideoPlayer (HTML5 Video)"]
        WAB["WasmAudioBridge (WebAssembly + Web Audio API)"]
        IDB["IndexedDB Catalog Cache (3,890+ Episodes)"]
    end

    subgraph Edge["⚡ Edge CDN Layer (Cloudflare)"]
        CFW["Cloudflare Worker (cinestream-proxy)"]
        CF_CACHE["Cloudflare Cache API (2MB SSD Slices)"]
    end

    subgraph Storage["☁️ Media Storage & Upstreams"]
        GDRIVE_API["Google Drive API v3 (Service Account)"]
        GDRIVE_DL["Google Drive Direct Origin"]
        ARCHIVE["Archive.org Fast CDN (Direct MP4)"]
        TMDB["The Movie Database (TMDB v3 API)"]
    end

    UI --> IDB
    UI --> TMDB
    CVP -->|"Range: bytes=0-2097151"| CFW
    CFW -->|"Check Cache Key"| CF_CACHE
    CF_CACHE -.->|"Cache HIT (<10ms)"| CFW
    CFW -->|"Cache MISS (Bearer JWT)"| GDRIVE_API
    CFW -.->|"Failover"| GDRIVE_DL
    CVP -.->|"Client Failover"| ARCHIVE
    CVP -->|"Direct Audio Stream"| WAB
    WAB -->|"Decode AC-3/E-AC-3 PCM"| CVP
```

---

## 2. Technology Stack

| Layer | Technology | Purpose & Implementation |
| :--- | :--- | :--- |
| **Frontend Framework** | **React 19** + **TypeScript (Strict)** | Core application UI, concurrent rendering, and reactive state management. |
| **Build Tool & Bundler** | **Vite 6** | Instant HMR development server and Rollup-optimized production builds. |
| **Styling & Design System** | **Tailwind CSS v4** | Neo-Brutalist design language (hard 2px/3px black borders, drop shadows `4px 4px 0px #000`, vibrant accent tokens). |
| **Icons** | **Lucide React** | Featherweight tree-shaken SVG icons (zero emoji reliance). |
| **Edge Compute** | **Cloudflare Workers** (V8 isolates) | Serverless edge reverse proxy handling Google Drive authentication, range slicing, and caching. |
| **Wrangler CLI** | **Wrangler v4** | Infrastructure-as-code deployment pipeline for Cloudflare Worker edge code. |
| **Video Engine** | **HTML5 `<video>`** + **HLS.js** + **mpegts.js** | Multi-format video playback engine (MP4, HLS `.m3u8`, and client-side MPEG-TS MSE transmuxing). |
| **Dolby Audio Engine** | **WebAssembly (WASM)** + **Web Audio API** | Client-side Dolby Digital (AC-3 / E-AC-3) frame decoding directly to raw PCM audio buffers. |
| **Container Parser** | **mp4box.js** | Client-side MP4 box parsing (`moov`, `trak`, `mdia`, `stbl`) for track discovery and sample extraction. |
| **Client Database** | **IndexedDB** (`idb-keyval` / custom wrapper) | 0ms cold-boot offline catalog persistence with Stale-While-Revalidate auto-upgrade. |
| **External Metadata** | **The Movie Database (TMDB API v3)** | Cast, crew, backdrop graphics, poster images, ratings, and synopsis data. |
| **Hosting & CI/CD** | **Vercel Production** | Edge-deployed static and SSR frontend with automated Git push deployments. |

---

## 3. The Backend: Cloudflare Edge Streaming Proxy

Located at [`cloudflare-worker/src/index.ts`](cloudflare-worker/src/index.ts) and live globally at `https://cinestream-proxy.asmit-sharma.workers.dev`.

### Authentication & OAuth2 JWT Flow
When accessing private or high-volume Google Drive files, public download links throttle or fail with HTML virus warnings on files $>100\text{ MB}$. The Worker authenticates directly with a **Google Cloud Service Account**:

1. **In-Memory Cryptography**: The Worker imports the RSA private key PEM using the Web Crypto API (`crypto.subtle.importKey` with `RSASSA-PKCS1-v1_5` and `SHA-256`).
2. **JWT Assertion Generation**: It signs a short-lived JSON Web Token scoped to `https://www.googleapis.com/auth/drive.readonly`.
3. **OAuth2 Token Caching**: Exchanges the assertion at `https://oauth2.googleapis.com/token`. The returned Bearer `access_token` is cached in Worker global memory (`cachedToken`) with a 5-minute pre-expiration buffer. Subsequent requests reuse the token with **0 ms authentication overhead**.

### 2MB Slice Caching Pipeline
Standard video CDNs struggle with 500 MB – 6 GB files because caching entire files wastes bandwidth and exceeds edge memory limits. The Worker utilizes **2 MB chunk alignment**:

$$\text{Chunk Index} = \left\lfloor \frac{\text{Requested Start Byte}}{\text{CHUNK\_SIZE}} \right\rfloor$$
$$\text{Chunk Start} = \text{Chunk Index} \times 2{,}097{,}152$$
$$\text{Chunk End} = \text{Chunk Start} + 2{,}097{,}152 - 1$$

* **Cache Key**: `https://cinestream-cache.internal/chunk/{fileId}/{chunkStart}-{chunkEnd}`
* **Edge Storage**: Cached in Cloudflare's global edge cache (`caches.default`) for 7 days (`Cache-Control: public, max-age=604800`).
* **Cache HIT**: The 2 MB slice is served from local edge SSDs in **<10 ms** with `X-Cache-Status: HIT`.
* **Cache MISS**: The Worker requests only that specific 2 MB range from Google Drive API v3, stores it in edge cache via `ctx.waitUntil(cache.put)`, and returns HTTP 206 to the client.

### HTTP 206 Range Request Engine
The Worker fully supports the HTTP 206 Partial Content standard:
* **Sub-chunk Slicing**: If a player seeks to byte `2,500,000` (inside Chunk 1: `2,097,152 – 4,194,303`), the Worker extracts only the requested sub-slice from the chunk.
* **Response Headers**:
  ```http
  HTTP/1.1 206 Partial Content
  Content-Type: video/mp4
  Content-Range: bytes 2097152-4194303/890851076
  Content-Length: 2097152
  Accept-Ranges: bytes
  Access-Control-Allow-Origin: *
  X-Cache-Status: HIT
  ```

---

## 4. The Video Playback Engine

Located at [`src/components/player/CustomVideoPlayer.tsx`](src/components/player/CustomVideoPlayer.tsx).

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Player as CustomVideoPlayer
    participant Video as HTML5 Video Tag
    participant Bridge as WasmAudioBridge
    participant Worker as Cloudflare Proxy
    participant Cache as Edge Cache

    User->>Player: Clicks Episode / Play
    Player->>Video: Set video.src = Proxy URL
    Video->>Worker: HTTP Range: bytes=0-
    Worker->>Cache: Query Chunk 0 (0-2MB)
    alt Cache HIT
        Cache-->>Worker: 2MB Slice Buffer (<10ms)
    else Cache MISS
        Worker-->>Google: Google Drive API v3 Range
        Google-->>Worker: 2MB Buffer
        Worker->>Cache: Asynchronously store chunk
    end
    Worker-->>Video: HTTP 206 (bytes 0-2097151)
    Video->>Video: Read moov box & start rendering

    par Parallel Audio Probe
        Player->>Bridge: probeAndCreate(video, streamUrl)
        Bridge->>Worker: Fetch headers / moov box
        Bridge->>Bridge: Check Audio Codec
        alt Dolby AC-3 / E-AC-3 Detected
            Bridge->>Video: video.muted = true
            Bridge->>Bridge: Initialize WASM Decoder + Web Audio API
            Bridge-->>Player: Populate Audio Tracks Menu
            loop Every Video Frame
                Bridge->>Bridge: Sync AudioContext.currentTime with video.currentTime
            end
        else Standard AAC Audio
            Bridge-->>Player: Fallback to Native HTML5 Audio
        end
    end
```

### HTML5 Custom Player Architecture
* **Zero External Player Iframe Dependencies**: Completely eliminates third-party iframes and player wrappers.
* **Dual Layout Modes**:
  * **Desktop**: Compact settings popups with neo-brutalist styling, floating scrubber thumbnails, and keyboard bindings (`Space` play/pause, `F` fullscreen, `M` mute, `P` PiP, `Left/Right` 10s skip).
  * **Mobile**: Touch-optimized bottom drawer menus, double-tap left/right 10s skipping, and auto-hiding HUD overlays.

### HLS.js & mpegts.js Transmuxing
* **HLS Adaptive Bitrate**: If a title provides `.m3u8` playlists, `hls.js` attaches to MediaSource Extensions (MSE) for adaptive bitrate switching.
* **Client-Side MPEG-TS Fallback**: For legacy broadcast streams or MPEG-TS formats, `mpegts.js` transmuxes MPEG-TS chunks into ISO BMFF (MP4) in real-time inside a dedicated Web Worker.

### WebAssembly Dolby Digital (AC-3 / E-AC-3) Decoder
Located at [`src/services/wasmAudioBridge.ts`](src/services/wasmAudioBridge.ts).

Most desktop and Android browsers (Chrome, Firefox, Edge) **cannot play Dolby Digital (AC-3 / E-AC-3)** audio tracks inside MP4 containers due to patent and licensing restrictions, resulting in completely silent video playback.

CineStream solves this using a **pure client-side WebAssembly audio bridge**:
1. **Container Inspection**: Uses `mp4box.js` to parse the MP4 container structure (`moov` $\to$ `trak` $\to$ `mdia` $\to$ `minf` $\to$ `stbl` $\to$ `stsd`).
2. **Codec Identification**: Detects track format boxes:
   * `ac-3` / `dac3`: Dolby Digital
   * `ec-3` / `dec3`: Dolby Digital Plus (Enhanced AC-3)
   * `mp4a`: Advanced Audio Coding (AAC)
3. **WebAssembly Frame Decoding**: Audio samples are passed to a compiled WebAssembly binary that decodes the compressed AC-3 bitstream into uncompressed 32-bit floating-point raw PCM samples (`Float32Array`).

### Web Audio API Synchronization Pipeline
* **Native Video Muting**: The video element's audio output is muted (`video.muted = true`) so the browser doesn't throw unsupported codec errors.
* **AudioContext Routing**: The decoded PCM samples are loaded into an `AudioContext` with an `AudioBufferSourceNode` routed through a `GainNode` for hardware-accelerated volume control.
* **Timeline Synchronization**:
  $$\Delta t = |\text{AudioContext.currentTime} - \text{video.currentTime}|$$
  If drift exceeds **$100\text{ ms}$** (e.g. after scrubbing, pause, or frame drops), the audio timeline immediately resynchronizes to the video position:
  ```typescript
  if (Math.abs(audioTime - videoTime) > 0.1) {
    audioNode.seek(videoTime);
  }
  ```

---

## 5. Complete Playback Lifecycle (Step-by-Step)

```
[User clicks Episode]
        │
        ▼
1. CatalogService.getPlayableAsset(franchiseId, season, episode)
   ├── Compiles Tier 1: Cloudflare Worker High-Speed Proxy Stream
   ├── Compiles Tier 2: Direct Google Drive Origin
   └── Compiles Tier 3: Archive.org Fast CDN (Direct MP4)
        │
        ▼
2. CustomVideoPlayer mounts in WatchPage
   ├── Restores user progress from StorageService (localStorage)
   └── Assigns video.src = sources[0].url
        │
        ▼
3. Browser requests initial chunk (Range: bytes=0-)
   └── Cloudflare Worker receives request
       ├── Checks Edge Cache (caches.default)
       │   ├── Cache HIT  ──► Returns 2MB slice in <10ms
       │   └── Cache MISS ──► Authenticates Service Account with JWT
       │                      └── Fetches bytes 0-2097151 from Drive API v3
       │                      └── Caches slice at Edge via ctx.waitUntil
       └── Browser receives HTTP 206 Partial Content
        │
        ▼
4. Video tag receives MP4 header ('moov' atom)
   ├── Dispatches 'loadedmetadata' event
   ├── Video duration and aspect ratio populated
   └── Frame 1 renders on screen
        │
        ▼
5. In Parallel: WasmAudioBridge probes audio tracks
   ├── Extracts audio tracks from MP4 container
   ├── If Dolby AC-3: activates WASM decoder + Web Audio API
   └── If AAC: utilizes native browser audio decoder
        │
        ▼
6. Continuous Playback Loop
   ├── Video element requests consecutive 2MB chunks as buffer depletes
   ├── Progress saved every 3s to Continue Watching rail
   └── Player reaches EOF ──► Autoplay next episode triggers
```

---

## 6. Catalog & Data Layer Architecture

### SWR (Stale-While-Revalidate) & IndexedDB Upgrade
Located at [`src/services/catalogService.ts`](src/services/catalogService.ts) and [`src/services/catalogCache.ts`](src/services/catalogCache.ts).

```mermaid
flowchart TD
    Boot["App Boot (0ms Cold Start)"] --> Bundled["Load bundled catalog.json"]
    Bundled --> CheckIDB["Check IndexedDB Cache"]
    CheckIDB --> Comp{"Is bundled catalog newer than IndexedDB?"}
    Comp -->|"Yes (New version or more episodes)"| Upgrade["Upgrade IndexedDB to bundled catalog"]
    Comp -->|"No (IndexedDB has fresh sync)"| Hydrate["Hydrate active catalog from IndexedDB"]
    Upgrade --> Notify["Notify UI Listeners via CatalogService.subscribe()"]
    Hydrate --> Notify
```

* **0 ms Cold Boot**: The application renders immediately using the bundled JSON catalog without waiting for network requests.
* **Automated Upgrade Detection**: If a new deployment includes additional episodes or an updated version number (e.g. `v2.4.0` with Lucky Man), the application detects:
  $$\text{bundledEpisodes} > \text{cachedEpisodes} \quad \lor \quad \text{bundledVersion} > \text{cachedVersion}$$
  and automatically overwrites any stale IndexedDB data.

### Multi-Tier Source Failover
Every episode entry in the catalog supports a **3-tier failover system**:

1. **Tier 1 (Primary)**: Cloudflare Worker Edge Proxy (`/stream?id={fileId}`)
   - 2 MB edge chunk slice caching.
   - Bypasses download limits and Google throttling.
2. **Tier 2 (Fallback 1)**: Direct Google Drive Download Origin
   - Used if the edge proxy encounters rate limits or upstream errors.
3. **Tier 3 (Fallback 2)**: Archive.org Fast CDN Direct MP4 Link
   - Direct high-speed HTTP link providing independent failover resilience.

---

## 7. Directory Structure & Key File Map

```
Maestro/
├── cloudflare-worker/                  # Cloudflare Edge Proxy Service
│   ├── src/
│   │   └── index.ts                    # Service Account auth, 2MB range slicing, edge caching
│   ├── wrangler.toml                   # Cloudflare Worker configuration & environment bindings
│   └── package.json
│
├── src/
│   ├── components/
│   │   ├── player/
│   │   │   ├── CustomVideoPlayer.tsx   # Native HTML5 player HUD, scrub bar, desktop/mobile menus
│   │   │   └── TrailerDialog.tsx       # YouTube trailer modal
│   │   ├── media/
│   │   │   ├── FranchiseModal.tsx      # Multi-season franchise explorer & episode selector
│   │   │   ├── EpisodeCard.tsx         # Media rail episode thumbnail card
│   │   │   └── TitleDetailsModal.tsx   # TMDB search detail viewer
│   │   ├── home/
│   │   │   ├── HeroSection.tsx         # Featured nostalgia backdrop showcase
│   │   │   ├── ContinueWatchingRail.tsx# Persistent playback progress rail
│   │   │   ├── FranchiseGrid.tsx       # Bento grid franchise directory
│   │   │   └── EpisodeRail.tsx         # Horizontal scrollable episode carousels
│   │   └── watch/
│   │       └── WatchPage.tsx           # Fullscreen playback page with playlist drawer
│   │
│   ├── services/
│   │   ├── catalogService.ts           # Catalog SWR engine, asset resolver, curated rails
│   │   ├── catalogCache.ts            # IndexedDB persistence layer
│   │   ├── wasmAudioBridge.ts          # WebAssembly Dolby AC-3 / E-AC-3 decoder & Web Audio sync
│   │   ├── tmdb.ts                     # The Movie Database REST client with memory cache
│   │   ├── storage.ts                  # localStorage adapter (Watchlist & Progress)
│   │   └── externalPlayerService.ts    # Deep-linking for VLC / MPV / MX Player
│   │
│   ├── data/
│   │   ├── catalog.json                # Bundled catalog (4,326 episodes, 11 franchises)
│   │   └── mediaCatalog.ts             # Keyword resolver & title matching
│   │
│   ├── types/
│   │   ├── media.ts                    # Full TypeScript types (CatalogFranchise, Episode, PlayableAsset)
│   │   └── tmdb.ts                     # TMDB API response interfaces
│   │
│   ├── App.tsx                         # Main router, route navigation, layout wrappers
│   └── main.tsx                        # Application entry point
│
├── public/
│   └── logos/                          # Official franchise transparent PNG logos
├── package.json                        # Frontend dependencies & scripts
├── vite.config.ts                      # Vite configuration & build options
└── SYSTEM_ARCHITECTURE.md              # This architecture document
```

---

## 8. Summary of Active Franchises

| Franchise | Franchise ID | TMDB ID | Seasons | Total Episodes | Format & Audio |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Pokémon** | `pokemon` | 60572 | 23 | 1,147 | 1080p / Hindi Dub |
| **Doraemon TV** | `doraemon` | 65733 | 21 | 1,266 | 1080p / Hindi Dub |
| **Crayon Shin-chan** | `shinchan` | 30623 | 14 | 632 | 1080p / Hindi Dub |
| **Oggy & the Cockroaches** | `oggy` | 2777 | 4 | 206 | 1080p / Hindi Audio |
| **Doraemon: The Movies** | `doraemon_movies`| 65733 | 1 | 40 | Theatrical Films (1980–2024) |
| **Chhota Bheem & Movies**| `chhotabheem` | 32035 | 2 | 307 | TV Seasons & Blockbusters |
| **Shin-chan: The Movies**| `shinchan_movies`| 30623 | 1 | 15 | Blockbuster Theatrical Releases |
| **Ben 10** | `ben10` | 4686 | 17 | 227 | Complete Classic to Reboot |
| **Lucky Man** | `luckyman` | 152487 | 1 | 50 | 1080p Remastered Multi-Audio |
| **Adventure Time** | `adventure_time` | 15260 | 10 | 289 | 1080p Complete Series & Specials |
| **Haddi Mera Buddy** | `haddi_mera_buddy` | 897 | 6 | 147 | 576p WEB-DL Multi-Audio (Hindi Dub) |
| **TOTAL** | **11 Franchises** | — | **100** | **4,326 Episodes**| — |

---

## 9. CHANGELOG: Video Playback & Edge Caching Optimization v2.0

> Implemented across Cloudflare Worker Edge Proxy and React Custom Video Player for instant startup (<500ms cache HIT), zero-buffering sequential streaming, and seamless background pre-caching without modifying source media.

### Cloudflare Worker (`cloudflare-worker/src/index.ts`)
1. **Read-Ahead & Isolate In-Flight Deduplication** (`384d05a`):
   - Added module-scoped `inFlightFetches = new Map<string, Promise>()` per isolate to coalesce concurrent requests for the same chunk into a single origin round-trip.
   - Added `triggerReadAhead()` via `ctx.waitUntil` to pre-cache chunks $N+1$ and $N+2$ asynchronously upon request for chunk $N$.
2. **Parallel Origin Fetch with Backoff on MISS** (`4558383`):
   - Concurrently triggers requested chunk and read-ahead chunks (`Promise.all`, max 3 concurrent) on cache MISS.
   - Added exponential backoff and retry on HTTP 429 and 5xx responses.
3. **Variable First Chunk & Multi-Chunk Boundary Stitching** (`7a09281`):
   - Defined chunk 0 as 512 KB (`0 - 524,287`) for instant Time-To-First-Frame (TTFF) metadata delivery.
   - Aligned subsequent chunks to 2 MB boundaries (`STANDARD_CHUNK_SIZE`).
   - Implemented full RFC 7233 range parsing (open-ended `bytes=N-`, suffix `bytes=-N`, sub-slices, and multi-chunk boundary stitching).
   - Added HTTP 416 Range Not Satisfiable compliance.
4. **Tail Chunk Pre-Caching & 24-Hour File Size Edge Caching** (`7f77961`):
   - Automatically pre-caches the final 2 MB slice of media files where non-faststart MP4 `moov` atoms reside.
   - Caches total file size in Cloudflare Cache API (`https://cinestream-cache.internal/filesize/{fileId}`, 24h TTL) to eliminate repeated origin HEAD requests.
5. **OAuth Access Token Edge Persistence** (`66ee747`):
   - Caches Google Service Account OAuth Bearer tokens in Edge Cache (`https://cinestream-cache.internal/oauth/google-token`) with a 5-minute pre-expiry buffer. Cold isolates skip expensive RSA-SHA256 signing and token exchange.
   - Deduplicates concurrent token refreshes within the isolate.
6. **Automated Edge Warming Endpoint & Cron Trigger** (`a4e403e`):
   - Added `GET /warm?id={fileId}` to warm chunk 0 (512 KB) + tail chunk in parallel.
   - Added `scheduled()` handler to pre-warm popular catalog titles on a recurring cron (`0 */6 * * *` configured in `wrangler.jsonc`) with rate-limited Drive API quota preservation.
7. **Immutable Cache Headers & Granular Cache Telemetry** (`668c765`):
   - Emits `Cache-Control: public, max-age=604800, immutable`, `Timing-Allow-Origin: *`, and `X-Cache-Status: HIT | PREFETCH | MISS`.
   - Exposed all caching and range headers in CORS preflight response headers.
8. **Feature-Flagged R2 Storage Tiering** (`863955d`):
   - Conditional failover to Cloudflare R2 bucket (`env.R2_BUCKET`). Serves from R2 first when present, and performs background byte-for-byte stream copy on MISS.

### Player & Frontend Engine (`src/components/player/CustomVideoPlayer.tsx`, `src/services/*`)
9. **Edge Preconnect & Video Preload Auto** (`f882b5a`):
   - Added `<link rel="preconnect">` and `<link rel="dns-prefetch">` for `cinestream-proxy.asmit-sharma.workers.dev` in `index.html`.
   - Guaranteed `preload="auto"` on HTML5 `<video>` element.
10. **Debounced Card Hover & 60s Next-Episode Prefetch** (`c9b6caa`):
    - Added `src/services/edgeWarmingService.ts`. Triggers debounced, cancelable `/warm` calls on episode card hover and focus events (250ms debounce) and on modal open.
    - Proactively warms next episode (chunk 0 + tail) during the final 60 seconds of playback for instantaneous autoplay transition.
11. **Non-Blocking Audio Probe & Lazy-Loaded WASM Decoder** (`790a486`):
    - Starts video playback immediately while running container probe in the background.
    - Code-splits `@mediabunny/ac3` (1.15 MB WASM binary) into a dynamic chunk that is only downloaded over the wire if AC-3 / E-AC-3 audio is detected.
    - Added `src/services/codecCacheService.ts` to cache detected codecs in IndexedDB, allowing repeat plays of AAC media to bypass probing completely.
12. **Proactive Stall Detection & State-Restoring Failover** (`62d830e`):
    - Listens to `waiting`, `stalled`, and `error` events. If stalled >3s or if `loadeddata` does not arrive within 1.5s, switches to the next streaming tier.
    - Restores `currentTime` and active play state on the new tier. Avoids ping-pong loops (max one full pass, then retry Tier 1).
13. **Poster-First UI with Smooth First-Frame Fade-In** (`d5bf30e`):
    - Displays high-resolution backdrop graphic with blur until `loadeddata` / first frame is ready.
    - Fades video in (`duration-300`) and poster out (`duration-500`), eliminating black screens.
14. **Playback Telemetry Ring-Buffer & Shift+D Diagnostics HUD** (`819d04f`):
    - Added `src/services/telemetryService.ts`. Records Time-To-First-Frame (TTFF), stall count, stall duration, active tier, and `X-Cache-Status` in a localStorage circular ring-buffer.
    - Added hidden developer Diagnostics HUD toggled via <kbd>Shift+D</kbd>.

---

## 10. Manual Test Checklist & Verification Guide

### Cloudflare Worker Edge Proxy Tests (`curl`)

Execute these commands against the live Cloudflare Worker proxy (`https://cinestream-proxy.asmit-sharma.workers.dev`):

#### 1. Lead Chunk 0 (512 KB Slice)
```bash
curl -i -X GET "https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=1K2sXo9r73YlEw_qj4d9m5z8k_demo" \
  -H "Range: bytes=0-524287"
```
- **Expected Status**: `HTTP/1.1 206 Partial Content`
- **Expected Headers**:
  - `Content-Range: bytes 0-524287/<total>`
  - `Content-Length: 524288`
  - `Accept-Ranges: bytes`
  - `Cache-Control: public, max-age=604800, immutable`
  - `X-Cache-Status: HIT` or `MISS`

#### 2. Sub-slice Within a Single Chunk
```bash
curl -i -X GET "https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=1K2sXo9r73YlEw_qj4d9m5z8k_demo" \
  -H "Range: bytes=1000-4999"
```
- **Expected Status**: `HTTP/1.1 206 Partial Content`
- **Expected Headers**: `Content-Range: bytes 1000-4999/<total>`, `Content-Length: 4000`

#### 3. Multi-Chunk Boundary Stitching (Crossing Chunk 0 and Chunk 1)
```bash
curl -i -X GET "https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=1K2sXo9r73YlEw_qj4d9m5z8k_demo" \
  -H "Range: bytes=500000-600000"
```
- **Expected Status**: `HTTP/1.1 206 Partial Content`
- **Expected Headers**: `Content-Range: bytes 500000-600000/<total>`, `Content-Length: 100001`
- **Validation**: Worker fetches chunk 0 and chunk 1 and stitches bytes across the boundary.

#### 4. Suffix Range Request (Reading Tail `moov` Atom)
```bash
curl -i -X GET "https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=1K2sXo9r73YlEw_qj4d9m5z8k_demo" \
  -H "Range: bytes=-524288"
```
- **Expected Status**: `HTTP/1.1 206 Partial Content`
- **Expected Headers**: `Content-Range: bytes (<total>-524288)-(<total>-1)/<total>`, `Content-Length: 524288`

#### 5. Open-Ended Range Request
```bash
curl -i -X GET "https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=1K2sXo9r73YlEw_qj4d9m5z8k_demo" \
  -H "Range: bytes=0-"
```
- **Expected Status**: `HTTP/1.1 206 Partial Content`
- **Expected Headers**: `Content-Range: bytes 0-524287/<total>`, `Content-Length: 524288`

#### 6. Edge Pre-Warming Endpoint
```bash
curl -i -X GET "https://cinestream-proxy.asmit-sharma.workers.dev/warm?id=1K2sXo9r73YlEw_qj4d9m5z8k_demo"
```
- **Expected Status**: `HTTP/1.1 200 OK`
- **Expected Body**: `{"status":"warmed","fileId":"...","totalSize":...,"timestamp":"..."}`

#### 7. Cache Verification (Second Request Instant HIT)
```bash
curl -i -s -X GET "https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=1K2sXo9r73YlEw_qj4d9m5z8k_demo" \
  -H "Range: bytes=0-524287" | grep -i "x-cache-status"
```
- **Expected Output**: `X-Cache-Status: HIT`

#### 8. Out-of-Bounds Range Validation
```bash
curl -i -X GET "https://cinestream-proxy.asmit-sharma.workers.dev/stream?id=1K2sXo9r73YlEw_qj4d9m5z8k_demo" \
  -H "Range: bytes=999999999999-"
```
- **Expected Status**: `HTTP/1.1 416 Range Not Satisfiable`
- **Expected Headers**: `Content-Range: bytes */<total>`

---

### Player UI & Streaming Scenarios Checklist

| Test Scenario | Steps to Perform | Expected Behavior |
| :--- | :--- | :--- |
| **Instant Cache HIT Start** | Click an episode card, pause, exit to browse, and click the same episode again. | Second play starts in **<500ms** (TTFF in Shift+D overlay displays `<500ms`, `X-Cache-Status: HIT`). |
| **Hover Pre-Warming** | Hover mouse over any episode card for >250ms (or focus via keyboard tab). | Inspect DevTools Network tab: a background `/warm?id=...` request fires and returns 200. Cancel timer works if mouse leaves immediately (<250ms). |
| **Modal Pre-Warming** | Click a franchise card (e.g. Doraemon, Pokémon) to open `FranchiseModal`. | Episode 1 is warmed immediately (`/warm` called). Hovering items in the list pre-warms them. |
| **Next-Episode Autoplay Pre-Warming** | Seek video to 55 seconds before the end of an episode (`duration - currentTime <= 60`). | Network tab shows `/warm?id=<nextEpisodeFileId>` fires automatically. When episode completes, next episode starts with 0ms buffering. |
| **Non-Blocking Probing & Code-Splitting** | Play an AAC video (e.g. Pokémon S01E01). | Video starts instantly with native audio unmuted. Check Network tab: `mediabunny-ac3.js` (1.15 MB) is **NOT** loaded. Repeat play uses IndexedDB cache. |
| **Dolby AC-3 Playback & Sync** | Play an AC-3 movie or episode. | Native video starts muted; `@mediabunny/ac3` is loaded dynamically; `WasmAudioBridge` starts and unmutes audio in <100ms sync drift. |
| **Stall Detection & Failover** | Throttle network to offline or block Tier 1 proxy in DevTools Network tab. | Player stalls for 3s (or fails `loadeddata` in 1.5s), automatically switches to Tier 2 (Direct Drive Origin), and restores exact playback position (`currentTime`). |
| **Poster-First UI** | Start any video on cold connection. | High-res backdrop graphic displays with soft backdrop blur. When first frame arrives (`loadeddata`), poster smoothly fades out (`opacity-0`) and video fades in with zero black screen. |
| **Diagnostics HUD** | Press <kbd>Shift+D</kbd> during video playback. | Neon Neo-Brutalist HUD pops up in the top-left showing active Tier, live TTFF in ms, `X-Cache-Status` badge, buffer stall count & duration, and active audio engine. |
| **Keyboard Controls** | Press Space (play/pause), Left/Right (seek ±10s with animated badges), Up/Down (volume), F (fullscreen), M (mute). | All hotkeys respond instantly with zero lag or desync. |
