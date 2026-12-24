<div align="center">

<img src="docs/brand/myos-lockup-dark.svg" alt="myOS Hexa-Fold Loop" width="400" />

### Ambient Glass Home Server OS &amp; TV Dashboard

**`192.168.1.10`** · **Android TV / Google TV Experience** · **BMKG Radar &amp; Weather** · **Hikvision ISAPI DVR** · **90-Day Service Uptime**

[![Version](https://img.shields.io/badge/release-v1.0.0-38BDF8?style=for-the-badge&logo=github&logoColor=white)](#)
[![Design](https://img.shields.io/badge/Figma-Theme%20OS%20v3.0-818CF8?style=for-the-badge&logo=figma&logoColor=white)](#ui--figma-design-system)
[![Runtime](https://img.shields.io/badge/Node.js-22%20%2B%20React%2019-10B981?style=for-the-badge&logo=node.js&logoColor=white)](#architecture)
[![Security](https://img.shields.io/badge/DVR-Hikvision%20ISAPI%20%2B%20RTSP-F59E0B?style=for-the-badge)](#architecture)

</div>

---

## Visual Identity · Hexa-Fold Loop

**myOS** adopts the **Hexa-Fold Loop** emblem (`120°` tri-fold ribbon geometry with a crisp hexagonal negative-space core representing orchestrated server nodes) paired with an **Ambient Glass Dark** surface system built for 3-meter TV legibility (`1920×1080`), desktop (`1440×900`), and mobile (`390×844`).

<div align="center">

| Primary Dark | Primary Light | PWA / TV App Icon | Favicon (`≤32px`) |
| :---: | :---: | :---: | :---: |
| <img src="docs/brand/myos-logo-hexafold.svg" width="84" /> | <img src="docs/brand/myos-logo-hexafold-light.svg" width="84" /> | <img src="docs/brand/myos-logo-hexafold-appicon-dark.svg" width="84" /> | <img src="docs/brand/myos-favicon.svg" width="48" /> |

</div>

| Token | Hex | Usage |
| :--- | :--- | :--- |
| **Cyan Crest** | `#22D3EE` | Primary logo highlight &amp; active telemetry |
| **Sky Fold** | `#38BDF8` | TV D-Pad focus ring, BMKG weather kicker, person bounding box |
| **Royal Blue** | `#3B82F6` | Action gradient &amp; active radar sweeps |
| **Deep Indigo** | `#4F46E5` | Ambient radial backdrop &amp; folded brand shadow |
| **Canvas Dark** | `#070B14` | Permanent TV-safe dark canvas |
| **Surface Glass** | `#111A2E` | Frosted card container (`blur 18px`) |

---

## UI &amp; Figma Design System

Designed in Figma (`Personal Workspace → myOS TV`, v3.0 — local preview exports in `docs/previews/`) with full D-Pad (`Arrow` + `OK` + `Back`) TV remote focus rings and zero-slop iconography.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ [Hexa] myOS  192.168.1.10   ( Beranda | App Hub | DVR | Status | Cuaca ) 00:15│
├───────────────────────────────────────┬──────────────────────────────────────┤
│ CUACA & RADAR BMKG · SURABAYA         │ DVR KEAMANAN · 6 KAMERA              │
│ 29°C Berawan   [ Animated Radar Map ] │ [ CAM 01 + Person BBox ]  [ CAM 02 ] │
│ [01:00][04:00][10:00][16:00]          │ [ Orang A · 00:14:28   ]  [ CAM 03 ] │
│ ⚠ Peringatan Dini BMKG                │ [ 7-Day Event Retention ] [+2 Cam  ] │
├───────────────────────────────────────┴──────────────────────────────────────┤
│ App Hub · Akses Cepat Layanan Server                                         │
│ [WaveBooth] [Pilah Studio] [9Router] [DVR] [BMKG] [Cloudflare] [Docker] [Set]│
├───────────────────────────────────────┬──────────────────────────────────────┤
│ MONITORING SERVER · id1igijatim       │ STATUS LAYANAN · 90 HARI             │
│ (CPU%)  (RAM%)  (Storage%)  (Suhu°C)  │ WaveBooth   ||||||||||||||..|| 99.95%│
│                                       │ warp-proxy  |||||||---|||||    84.20%│
└───────────────────────────────────────┴──────────────────────────────────────┘
```

| Screen | Target Resolution | Highlights |
| :--- | :--- | :--- |
| **01 · TV Home** | `1920×1080` | BMKG weather + live radar, featured DVR camera with bounding box, App Hub strip, hardware gauges, 90-day uptime bars |
| **02 · Weather &amp; Radar** | `1920×1080` | Animated precipitation radar scrubber, layer toggles, BMKG warnings, AutoGempa, 7-day forecast |
| **03 · DVR Wall** | `1920×1080` | 6-camera Hikvision grid / `1+Fokus`, person bounding boxes, `Orang A/B/C/Tak Dikenal` filter, 7-day timeline |
| **04 · Service Status** | `1920×1080` | Honest status banner, Docker/systemd auto-discovery, 90-day bars with **hollow dashed gaps ("bolong")** when server is off |
| **05 · App Hub** | `1920×1080` | Native icons for server apps, clean typography fallback, embedded viewer with Back button, custom bookmarks |
| **06–07 · Notif &amp; Ambient** | `1920×1080` | Categorized TV notification drawer + Google TV-style Ambient screensaver |
| **08–11 · Laptop &amp; Mobile** | `1440×900` / `390×844` | Responsive web &amp; mobile bottom navigation bar |

---

## Key Capabilities

- **Auto-Discovered Service Registry &amp; Honest 90-Day Uptime:** Scans Docker Engine (`/var/run/docker.sock`), `systemd` units, and listening ports automatically. When the host server powers off, heartbeat gaps automatically leave **empty dashed slots ("bolong")** in the 90-day timeline until the server recovers.
- **BMKG Forecast &amp; Live Weather Radar:** Integrates official BMKG `adm4` forecasts, BMKG AutoGempa alerts, early-warning banners, and animated Doppler precipitation layers.
- **Hikvision ISAPI + `mediamtx` DVR Hub:** Proxies RTSP/HLS/WebRTC feeds and server-side Digest-Auth ISAPI snapshots/events (`192.168.1.55`), renders person bounding boxes with timestamps, categorizes profiles (`Orang A / B / C / Tak Dikenal`), and auto-prunes stored events after **7 days**.
- **Google TV-Style App Hub:** Launches local server apps inside an embedded frame (with a one-click TV Back button) or external bookmarks in a new tab, displaying authentic SVG icons where available and clean typography otherwise.
- **PIN-Protected Controls:** Anyone on the home LAN/TV can view telemetry, weather, and cameras, while service restarts, App Hub edits, and event re-labeling are guarded by an Admin PIN (`x-myos-pin`).

---

## Architecture

```mermaid
flowchart LR
  TV["Smart TV / Laptop / HP (192.168.1.10)"] -->|"HTTP :80 + WebSocket /ws"| UI["myOS Frontend (React 19 + Vite)"]
  UI --> API["myOS Backend (Node.js 22 + SQLite)"]
  API --> Disc["Auto-Discovery (Docker Socket, Systemd, TCP)"]
  API --> Uptime["90-Day Uptime + Outage Gap Recorder"]
  API --> Sys["Hardware Telemetry (CPU, RAM, Disk, Temp, Net)"]
  API --> BMKG["BMKG API + Radar Layer Proxy"]
  API -->|"Digest Auth ISAPI (LAN only)"| DVR["Hikvision DVR (192.168.1.55:80)"]
  DVR -->|"RTSP :554"| MTX["mediamtx (:8888 HLS / :8889 WebRTC)"]
```

---

## Quickstart &amp; Deployment (`192.168.1.10`)

```bash
# 1. Install dependencies & build UI
npm --prefix server install
npm --prefix client install
npm --prefix client run build

# 2. Configure environment
cp .env.example .env
# Fill DVR_USER / DVR_PASS & ADMIN_PIN in .env

# 3. Start server (or deploy via deploy/myos.service + deploy/nginx-myos.conf)
npm start
```

### Verification

```bash
npm test
```

### Release History

- **v1.0.0** — Initial production release with **Hexa-Fold Loop** v3.0 UI, `node:sqlite` 90-day uptime &amp; server-down gap tracking, BMKG weather/radar, Hikvision ISAPI Digest Auth + 7-day retention, App Hub, D-Pad TV navigation, and deployment configs for `192.168.1.10`.
