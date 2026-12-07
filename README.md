# 🌍 Global Event Tracker (GET)

**Global Event Tracker (GET)** is a full-stack geospatial dashboard that visualizes near-real-time natural events across the globe using **NASA's Earth Observatory Natural Event Tracker (EONET) v3 API** and **NASA Global Imagery Browse Services (GIBS)** satellite overlays.

Built with **React + TypeScript + Vite + Leaflet** on the frontend and **Python + FastAPI** on the backend, GET bridges orbital satellite telemetry with high-resolution ground aerial inspection.

---

## 📸 Dashboard Preview

![Global Event Tracker Overview](docs/global-overview.png)
*Global telemetry view displaying active NASA EONET v3 events across all 13 categories alongside the event detail and satellite overlay drawer.*

![Regional Search and Filtering](docs/regional-search.png)
*Keyword filtering ("South Africa") narrowing the live event feed and map view to regional wildfires and floods.*

![Space-to-Ground Aerial Inspection](docs/ground-aerial.png)
*15x ground-level aerial inspection of an active wildfire near Cape Agulhas with coordinates, peak magnitude, and external terrain links.*

---


---

## ✨ Key Features

* **Live Global Telemetry:** Fetches up to 1,000 active or historical natural events across 13 NASA categories (wildfires, severe storms, volcanoes, earthquakes, floods, sea/lake ice, dust/haze, and more).
* **NASA GIBS Orbital Satellite Overlays:** Dynamically matches event categories and timestamps against NASA GIBS `EPSG:3857` WMTS capabilities to render true-color, thermal, and atmospheric satellite tiles directly on the map.
* **Satellite Date Scrubber (`-1d` / `+1d`):** Step forward or backward across dates to inspect smoke plumes, cloud cover, and storm development before and after an event.
* **Space-to-Ground Inspection:** Toggle seamlessly between **Dark Tactical Map** and **High-Resolution Ground Aerial** (with borders and place labels), zoom directly to `15x` ground level, or launch **Google Street View** and **Mapillary** at the event's coordinates.
* **Animated Track Progression Player:** Replay multi-point events (such as tropical cyclones and spreading wildfires) chronologically along their historical path with live magnitude readouts.
* **Spatial & Proximity Filtering:** Filter events by category, status (`open` / `closed` / `all`), keyword search, current map viewport (**Search This Area** bounding box), or browser geolocation (**Near Me**).

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    subgraph Client ["Frontend (React + Vite + Leaflet)"]
        UI[Sidebar & Event Drawer]
        Map[Leaflet Map Canvas]
    end

    subgraph Server ["Backend (Python + FastAPI)"]
        API[REST API /api/v1]
        Geo[GeoJSON & GIBS Processor]
        Cache[(In-Memory TTL Cache)]
    end

    subgraph NASA ["NASA Earthdata Services"]
        EONET[(EONET v3 API)]
        GIBS[(GIBS WMTS EPSG:3857)]
    end

    subgraph Basemaps ["Map Tile Providers"]
        OSM[OpenStreetMap Tiles]
        ESRI[Esri World Imagery & Labels]
    end

    UI <--> API
    Map <--> API
    API <--> Geo
    Geo <--> Cache
    Cache <--> EONET
    Cache <--> GIBS
    Map -. Direct Raster Tiles .-> GIBS
    Map -. Direct Basemap Tiles .-> OSM
    Map -. Direct Aerial Tiles .-> ESRI
```

### Data Flow Summary
1. **Event Aggregation:** FastAPI fetches raw event feeds from `https://nasa.gov`, caches responses, and transforms multi-point coordinate histories into a unified GeoJSON `FeatureCollection` (`marker`, `track`, and `Polygon` features).
2. **Satellite Tile Resolution:** FastAPI parses NASA GIBS's `WMTSCapabilities.xml` for `EPSG:3857` (Web Mercator), filters compatible layers, prioritizes True Color and Thermal products, and generates ready-to-mount `{z}/{y}/{x}` tile templates injected with the target date.
3. **Interactive Rendering:** Leaflet renders event markers, dashed movement tracks, dark/aerial basemaps, and opacity-controlled NASA GIBS satellite raster layers.

---

## 📁 Project Structure

```text
global-event-tracker/
├── backend/
│   ├── app/
│   │   ├── api/v1/
│   │   │   └── eonet.py           # FastAPI routes (/events/geojson, /categories, /layers)
│   │   ├── core/
│   │   │   └── config.py          # Environment & CORS configuration
│   │   ├── services/
│   │   │   ├── eonet_client.py    # Async httpx client with TTL caching
│   │   │   └── geo_processor.py   # GeoJSON builder & GIBS WMTS parser
│   │   └── main.py                # FastAPI entrypoint
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── eonetApi.ts        # Typed fetch wrappers for backend endpoints
│   │   ├── components/
│   │   │   ├── EventDrawer.tsx    # Detail panel, GIBS selector, playback & ground links
│   │   │   ├── EventMap.tsx       # Leaflet map, basemap toggle, HUD & bbox search
│   │   │   └── Sidebar.tsx        # Search, status toggle, category filter & event feed
│   │   ├── types/
│   │   │   └── eonet.ts           # TypeScript interfaces
│   │   ├── utils/
│   │   │   └── categoryTheme.ts   # Category color mapping
│   │   ├── App.tsx                # Root state & layout orchestration
│   │   └── index.css              # Tailwind CSS & dark basemap filters
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   └── vite.config.ts
├── docker-compose.yml
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites
* **Python** 3.11+
* **Node.js** 20+ and **npm**
* *(Optional)* **Docker** and **Docker Compose**

---

### Option 1: Local Development Setup

#### 1. Start the FastAPI Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate        # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
* Backend API runs at: `http://127.0.0.1:8000`
* Interactive Swagger Docs: `http://127.0.0`

#### 2. Start the React + Vite Frontend
Open a second terminal from the project root:
```bash
cd frontend
npm install
npm run dev
```
* Frontend dashboard runs at: `http://localhost:5173`

---

### Option 2: Run with Docker Compose

Build and start both the FastAPI backend and Nginx-served frontend with a single command from the project root:

```bash
docker compose up --build -d
```
* Open `http://localhost` in your browser.
* To stop the containers:
  ```bash
  docker compose down
  ```

---

## 🔌 Backend API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health check |
| `GET` | `/api/v1/categories` | List all NASA EONET v3 event categories |
| `GET` | `/api/v1/sources` | List official telemetry data sources |
| `GET` | `/api/v1/events` | Raw NASA EONET events (supports `status`, `category`, `days`, `limit`, `bbox`) |
| `GET` | `/api/v1/events/geojson` | Normalized GeoJSON `FeatureCollection` with markers and historical tracks |
| `GET` | `/api/v1/layers/{category_id}` | Web-Mercator (`EPSG:3857`) NASA GIBS tile templates for a category and `?date=YYYY-MM-DD` |

---

## 🛠️ Tech Stack

* **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Leaflet (`react-leaflet`), Lucide Icons
* **Backend:** Python, FastAPI, HTTPX, Pydantic Settings, Uvicorn
* **Data & Imagery:** NASA EONET v3 API, NASA GIBS WMTS, OpenStreetMap, Esri World Imagery
