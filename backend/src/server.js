import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { ROUTES, STOPS, TIMETABLES } from './data/pmpmlData.js';
import { TelemetryEngine } from './engine/telemetryEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDistDir = path.resolve(__dirname, '../../web/dist');

const PORT = Number(process.env.PORT) || 4000;
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:4000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const app = express();
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    }
  })
);
app.use(express.json());

const engine = new TelemetryEngine();

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'pmpml-realtime-backend',
    tickIntervalMs: 1000,
    activeBuses: engine.buses.size,
    routesCount: ROUTES.length,
    stopsCount: Object.keys(STOPS).length,
    timestamp: Date.now()
  });
});

app.get('/api/routes', (_req, res) => {
  const buses = engine.getSnapshot();
  const payload = ROUTES.map((r) => ({
    ...r,
    stops: r.stopIds.map((id) => STOPS[id]),
    activeBusCount: buses.filter((b) => b.routeId === r.id).length
  }));
  res.json({ routes: payload });
});

app.get('/api/routes/:id', (req, res) => {
  const route = ROUTES.find((r) => r.id === req.params.id);
  if (!route) return res.status(404).json({ error: 'Route not found' });

  res.json({
    route: {
      ...route,
      stops: route.stopIds.map((id) => STOPS[id])
    },
    timetable: TIMETABLES[route.id] || [],
    activeBuses: engine.getSnapshot(route.id)
  });
});

app.get('/api/stops', (_req, res) => {
  const stops = Object.values(STOPS).map((stop) => ({
    ...stop,
    routes: ROUTES.filter((r) => r.stopIds.includes(stop.id)).map((r) => ({
      id: r.id,
      shortName: r.shortName,
      longName: r.longName,
      color: r.color
    }))
  }));
  res.json({ stops });
});

app.get('/api/timetable', (req, res) => {
  const { routeId } = req.query;
  if (routeId) {
    const trips = TIMETABLES[routeId];
    if (!trips) return res.status(404).json({ error: 'Route timetable not found' });
    return res.json({ routeId, trips });
  }
  return res.json({ timetables: TIMETABLES });
});

app.get('/api/buses', (req, res) => {
  const { routeId } = req.query;
  res.json({
    timestamp: Date.now(),
    buses: engine.getSnapshot(routeId || null)
  });
});

app.post('/api/telemetry', (req, res) => {
  const { busId, lat, lng, bearing, speedKmph, nextStopId, etaSeconds } = req.body || {};
  if (!busId || typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'busId, numeric lat, and numeric lng are required' });
  }
  const updated = engine.ingestTelemetry({ busId, lat, lng, bearing, speedKmph, nextStopId, etaSeconds });
  if (!updated) {
    return res.status(404).json({ error: `Unknown busId: ${busId}` });
  }
  return res.json({ status: 'ingested', bus: updated });
});

if (fs.existsSync(webDistDir)) {
  app.use(express.static(webDistDir));
  app.get('/', (_req, res) => {
    res.sendFile(path.join(webDistDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.send(`<!doctype html>
<html><body style="font-family:system-ui;background:#0f172a;color:#f8fafc;padding:32px">
  <h2>PMPML Real-Time Backend is running</h2>
  <p>API endpoints: <a href="/api/health" style="color:#38bdf8">/api/health</a>, <a href="/api/routes" style="color:#38bdf8">/api/routes</a>, <a href="/api/buses" style="color:#38bdf8">/api/buses</a></p>
  <p>To launch the live map UI, run <code>npm run dev:web</code> and open <a href="http://localhost:5173" style="color:#38bdf8">http://localhost:5173</a> (or run <code>npm run build:web</code>).</p>
</body></html>`);
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  let filterRouteId = url.searchParams.get('routeId') || null;

  // Send immediate snapshot
  ws.send(
    JSON.stringify({
      type: 'bus_positions',
      intervalMs: 1000,
      timestamp: Date.now(),
      buses: engine.getSnapshot(filterRouteId)
    })
  );

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'subscribe') {
        filterRouteId = msg.routeId || null;
        ws.send(
          JSON.stringify({
            type: 'bus_positions',
            intervalMs: 1000,
            timestamp: Date.now(),
            buses: engine.getSnapshot(filterRouteId)
          })
        );
      }
    } catch {
      // Ignore malformed client frames
    }
  });

  ws._getFilter = () => filterRouteId;
});

engine.onTick((payload) => {
  for (const client of wss.clients) {
    if (client.readyState !== 1) continue;
    const filter = client._getFilter ? client._getFilter() : null;
    const buses = filter
      ? payload.buses.filter((b) => b.routeId === filter)
      : payload.buses;
    client.send(JSON.stringify({ ...payload, buses }));
  }
});

engine.start(1000);

server.listen(PORT, () => {
  console.log(`PMPML Real-Time Backend listening on http://localhost:${PORT} (WS: ws://localhost:${PORT}/ws)`);
});
