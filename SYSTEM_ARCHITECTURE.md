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
│   │   ├── catalog.json                # Bundled catalog (3,890+ episodes, 9 franchises)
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
| **TOTAL** | **9 Franchises** | — | **84** | **3,890 Episodes**| — |
