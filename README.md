# PMPML Real-Time Bus Tracking System

A real-time tracking system for Pune Mahanagar Parivahan Mahamandal Ltd. (PMPML) buses with a **1-second (`1000ms`) telemetry interval**, full route & timetable support, and a shared REST + WebSocket backend designed to power both the **Web Prototype (Phase 1)** and the upcoming **Mobile App (Phase 4)**.

## Quick Start (Phase 1 Prototype)

1. **Start the 1s Telemetry Backend** (port `4000`):
   ```bash
   npm run dev:backend
   ```
2. **Start the Web Map Prototype** (port `5173`):
   ```bash
   npm run dev:web
   ```
3. Open `http://localhost:5173` in your browser.

## API & WebSocket Endpoints

- `GET /api/health` — Service status & active bus count
- `GET /api/routes` — All PMPML routes, corridors, stops, and live bus counts
- `GET /api/routes/:id` — Route details, polyline shape, timetable, and active buses
- `GET /api/stops` — All stops with serving routes
- `GET /api/timetable?routeId=100` — Full UP/DN timetable for a route
- `GET /api/buses` — Current snapshot of all live buses
- `POST /api/telemetry` — Ingest real 1s GPS coordinates (`{ busId, lat, lng, bearing, speedKmph }`)
- `WS /ws` — Real-time WebSocket stream emitting `bus_positions` every `1000ms`

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full 5-phase roadmap.
