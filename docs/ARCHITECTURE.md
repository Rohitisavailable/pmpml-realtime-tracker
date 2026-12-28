# PMPML Real-Time Bus Tracking System — Architecture & Phased Roadmap

## 1. System Architecture

The system is designed with a **shared API & 1-second real-time streaming core** so the **Web Prototype (Phase 1)** and the **Mobile App (Phase 4)** use the exact same backend contracts.

```
+---------------------------+        +---------------------------+
|  GPS Hardware / Driver App|        |  1s Telemetry Simulator   |
|  (POST /api/telemetry)    |        |  (Phase 1 Bus Engine)     |
+-------------+-------------+        +-------------+-------------+
              |                                    |
              +-----------------+------------------+
                                |
                                v
+----------------------------------------------------------------+
|                Node.js + Express + WebSocket Core              |
|  - GTFS-aligned Route, Stop, Shape & Timetable Store           |
|  - 1000ms (1s) Tick Loop & Bearing/ETA Calculator              |
|  - REST API (/api/routes, /api/stops, /api/timetable, /buses)  |
|  - WebSocket Stream (ws://.../ws -> 1s bus_positions payload)  |
+---------------+-------------------------------+----------------+
                |                               |
                v                               v
+-------------------------------+ +------------------------------+
|  Web Prototype (Phase 1)      | |  Mobile App (Phase 4)        |
|  - Leaflet + OSM Map (Pune)   | |  - React Native / Expo       |
|  - 1s Live Pinpoint Markers   | |  - Native Maps + Push Alerts |
|  - Route & Timetable Drawer   | |  - Driver GPS Broadcast Mode |
+-------------------------------+ +------------------------------+
```

### Core Data Model (GTFS-Aligned)
- **Routes** (`id`, `shortName`, `longName`, `type`, `color`, `corridor`, `frequencyMin`, `firstBus`, `lastBus`)
- **Stops** (`id`, `name`, `lat`, `lng`, `area`)
- **Shapes** (ordered `[lat, lng]` coordinates along Pune road corridors)
- **Timetable / Trips** (`tripId`, `routeId`, `direction`, `departureTime`, `stopTimes[]` with scheduled arrival/departure offsets)
- **Live Bus Telemetry** (`busId`, `fleetNumber`, `routeId`, `tripId`, `direction`, `lat`, `lng`, `bearing`, `speedKmph`, `nextStopId`, `nextStopName`, `etaSeconds`, `scheduleStatus`, `timestamp`)

---

## 2. Phased Implementation Plan

### Phase 1: Architecture, PMPML Dataset, 1s Telemetry Backend & Web Prototype *(Current)*
- Set up `backend/` (Node.js, Express, `ws`) and `web/` (Vite + Vanilla/Modern JS + Leaflet).
- Model authentic Pune PMPML corridors (Swargate, Shivajinagar, Katraj, Hinjewadi, Pune Station, Kharadi, Hadapsar, Pimpri-Chinchwad).
- Implement 1000ms WebSocket broadcast of pinpoint bus coordinates, bearing, speed, and live stop ETAs.
- Build interactive map UI with route selection, timetable viewer, live bus inspector, and 1s telemetry pulse indicator.

### Phase 2: Timetable Intelligence, Journey Planner & Stop-Level ETAs
- Stop-centric departure board ("All buses arriving at Swargate in the next 30 mins").
- Origin-to-destination route finder with transfer suggestions.
- Schedule adherence tracking (On Time / Early / Delayed) and simulated traffic profiles.

### Phase 3: Production Database, Redis Pub/Sub & GTFS Importer
- Migrate JSON/in-memory store to PostgreSQL + PostGIS.
- Add Redis Pub/Sub for horizontal WebSocket scaling at 1Hz across thousands of buses.
- Build a GTFS ZIP importer for official PMPML / OpenCity Pune datasets.

### Phase 4: Mobile Application (React Native / Expo)
- Build iOS & Android passenger app sharing the Phase 1–3 REST + WebSocket APIs.
- Add "Near Me" stops via device GPS, favorite routes, and arrival push notifications.
- Add Driver Mode to stream real phone GPS at 1s intervals to `POST /api/telemetry`.

### Phase 5: Hardware GPS Gateway, Testing & Deployment
- MQTT / AIS-140 GPS hardware ingestion bridge.
- Load testing for 2,000+ concurrent buses at 1s intervals.
- Containerized deployment (Docker) with CI/CD.
