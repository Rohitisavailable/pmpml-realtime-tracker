import { ROUTES, STOPS } from '../data/pmpmlData.js';

const EARTH_RADIUS_M = 6371000;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function toDeg(rad) {
  return (rad * 180) / Math.PI;
}

export function haversineMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function computeBearing(lat1, lng1, lat2, lng2) {
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function buildPolylineMetrics(shape) {
  const cumulative = [0];
  let total = 0;
  for (let i = 1; i < shape.length; i++) {
    const dist = haversineMeters(shape[i - 1][0], shape[i - 1][1], shape[i][0], shape[i][1]);
    total += dist;
    cumulative.push(total);
  }
  return { shape, cumulative, totalMeters: total };
}

function interpolateAlongPolyline(metrics, distanceMeters) {
  const { shape, cumulative, totalMeters } = metrics;
  const clamped = Math.max(0, Math.min(totalMeters, distanceMeters));

  for (let i = 1; i < cumulative.length; i++) {
    if (clamped <= cumulative[i]) {
      const segStart = cumulative[i - 1];
      const segLen = cumulative[i] - segStart || 1;
      const t = (clamped - segStart) / segLen;
      const [lat1, lng1] = shape[i - 1];
      const [lat2, lng2] = shape[i];
      const lat = lat1 + (lat2 - lat1) * t;
      const lng = lng1 + (lng2 - lng1) * t;
      const bearing = computeBearing(lat1, lng1, lat2, lng2);
      return { lat, lng, bearing };
    }
  }

  const last = shape[shape.length - 1];
  const prev = shape[shape.length - 2];
  return {
    lat: last[0],
    lng: last[1],
    bearing: computeBearing(prev[0], prev[1], last[0], last[1])
  };
}

function mapStopsToDistances(route, metrics) {
  return route.stopIds.map((stopId) => {
    const stop = STOPS[stopId];
    let bestDistOnRoute = 0;
    let minGap = Infinity;

    for (let i = 0; i < metrics.shape.length; i++) {
      const [pLat, pLng] = metrics.shape[i];
      const gap = haversineMeters(stop.lat, stop.lng, pLat, pLng);
      if (gap < minGap) {
        minGap = gap;
        bestDistOnRoute = metrics.cumulative[i];
      }
    }

    return {
      stopId,
      stopName: stop.name,
      distMeters: bestDistOnRoute
    };
  });
}

export class TelemetryEngine {
  constructor() {
    this.routeMetrics = new Map();
    this.routeStopDists = new Map();
    this.buses = new Map();
    this.tickTimer = null;
    this.listeners = new Set();

    this.initRoutesAndFleet();
  }

  initRoutesAndFleet() {
    const fleetPlates = [
      'MH-12-PQ-4102', 'MH-12-PQ-4119', 'MH-12-PQ-4188',
      'MH-14-EM-8821', 'MH-14-EM-8840', 'MH-14-EM-8895',
      'MH-12-RN-2041', 'MH-12-RN-2077', 'MH-12-RN-2093',
      'MH-12-SF-5510', 'MH-12-SF-5532',
      'MH-12-TV-7104', 'MH-12-TV-7129',
      'MH-14-BT-9301', 'MH-14-BT-9318', 'MH-14-BT-9344'
    ];
    let plateIdx = 0;
    const occupancies = ['Low', 'Moderate', 'Crowded'];

    for (const route of ROUTES) {
      const metrics = buildPolylineMetrics(route.shape);
      this.routeMetrics.set(route.id, metrics);
      this.routeStopDists.set(route.id, mapStopsToDistances(route, metrics));

      const busCount = route.id === '2' || route.id === '100' || route.id === '158' || route.id === '301' ? 3 : 2;
      for (let i = 0; i < busCount; i++) {
        const direction = i % 2 === 0 ? 1 : -1; // 1 = UP, -1 = DN
        const frac = (i + 0.5) / busCount;
        const distMeters = metrics.totalMeters * frac;
        const busId = `PMPML-${route.id}-${i + 1}`;
        const speedMps = 6.5 + (i % 3) * 1.4; // ~23 to 33 km/h urban speed

        this.buses.set(busId, {
          busId,
          fleetNumber: fleetPlates[plateIdx % fleetPlates.length],
          routeId: route.id,
          routeShortName: route.shortName,
          routeLongName: route.longName,
          routeColor: route.color,
          direction, // 1 UP, -1 DN
          distMeters,
          baseSpeedMps: speedMps,
          speedKmph: Math.round(speedMps * 3.6),
          dwellSeconds: 0,
          occupancy: occupancies[(plateIdx + i) % occupancies.length],
          lat: route.shape[0][0],
          lng: route.shape[0][1],
          bearing: 0,
          nextStopId: null,
          nextStopName: '',
          etaSeconds: 0,
          progressPct: 0,
          source: 'simulator',
          externalOverrideUntil: 0,
          timestamp: Date.now()
        });
        plateIdx++;
      }
    }

    // Run one initial position computation so snapshot is immediately populated
    this.stepSimulation(0);
  }

  stepSimulation(dtSeconds = 1) {
    const now = Date.now();

    for (const bus of this.buses.values()) {
      const metrics = this.routeMetrics.get(bus.routeId);
      const stopDists = this.routeStopDists.get(bus.routeId);
      if (!metrics || !stopDists) continue;

      // If an external GPS feed updated this bus recently, keep its coordinates
      if (bus.externalOverrideUntil > now) {
        bus.timestamp = now;
        continue;
      }
      bus.source = 'simulator';

      if (bus.dwellSeconds > 0) {
        bus.dwellSeconds = Math.max(0, bus.dwellSeconds - dtSeconds);
        bus.speedKmph = 0;
      } else {
        // Subtle speed variation to feel like real Pune traffic
        const jitter = Math.sin(now / 5000 + bus.distMeters / 200) * 1.1;
        const activeSpeedMps = Math.max(3.5, bus.baseSpeedMps + jitter);
        const prevDist = bus.distMeters;
        bus.distMeters += bus.direction * activeSpeedMps * dtSeconds;
        bus.speedKmph = Math.round(activeSpeedMps * 3.6);

        // Reverse at terminals with a brief 4s dwell
        if (bus.distMeters >= metrics.totalMeters) {
          bus.distMeters = metrics.totalMeters;
          bus.direction = -1;
          bus.dwellSeconds = 4;
        } else if (bus.distMeters <= 0) {
          bus.distMeters = 0;
          bus.direction = 1;
          bus.dwellSeconds = 4;
        } else {
          // Check if we crossed an intermediate stop -> brief 3s boarding dwell
          for (const st of stopDists) {
            const crossedForward = bus.direction === 1 && prevDist < st.distMeters && bus.distMeters >= st.distMeters;
            const crossedBackward = bus.direction === -1 && prevDist > st.distMeters && bus.distMeters <= st.distMeters;
            if (crossedForward || crossedBackward) {
              bus.dwellSeconds = 3;
              break;
            }
          }
        }
      }

      const pos = interpolateAlongPolyline(metrics, bus.distMeters);
      bus.lat = Number(pos.lat.toFixed(6));
      bus.lng = Number(pos.lng.toFixed(6));
      bus.bearing = Math.round(bus.direction === 1 ? pos.bearing : (pos.bearing + 180) % 360);
      bus.progressPct = Math.round((bus.distMeters / metrics.totalMeters) * 100);

      // Find next upcoming stop in direction of travel
      const orderedStops = bus.direction === 1 ? stopDists : [...stopDists].reverse();
      let nextStop = orderedStops.find((st) =>
        bus.direction === 1 ? st.distMeters >= bus.distMeters : st.distMeters <= bus.distMeters
      );
      if (!nextStop) nextStop = orderedStops[orderedStops.length - 1];

      const distToNext = Math.abs(nextStop.distMeters - bus.distMeters);
      const effectiveSpeed = Math.max(4, bus.baseSpeedMps);
      bus.nextStopId = nextStop.stopId;
      bus.nextStopName = nextStop.stopName;
      bus.etaSeconds = Math.max(5, Math.round(distToNext / effectiveSpeed) + bus.dwellSeconds);
      bus.timestamp = now;
    }
  }

  ingestTelemetry({ busId, lat, lng, bearing = 0, speedKmph = 0, nextStopId = null, etaSeconds = 0 }) {
    const bus = this.buses.get(busId);
    if (!bus) return null;

    bus.lat = Number(Number(lat).toFixed(6));
    bus.lng = Number(Number(lng).toFixed(6));
    bus.bearing = Math.round(Number(bearing) || 0);
    bus.speedKmph = Math.round(Number(speedKmph) || 0);
    if (nextStopId && STOPS[nextStopId]) {
      bus.nextStopId = nextStopId;
      bus.nextStopName = STOPS[nextStopId].name;
    }
    if (etaSeconds) bus.etaSeconds = Number(etaSeconds);
    bus.source = 'gps-ingest';
    bus.externalOverrideUntil = Date.now() + 30000;
    bus.timestamp = Date.now();
    return this.serializeBus(bus);
  }

  serializeBus(bus) {
    return {
      busId: bus.busId,
      fleetNumber: bus.fleetNumber,
      routeId: bus.routeId,
      routeShortName: bus.routeShortName,
      routeLongName: bus.routeLongName,
      routeColor: bus.routeColor,
      direction: bus.direction === 1 ? 'UP' : 'DN',
      lat: bus.lat,
      lng: bus.lng,
      bearing: bus.bearing,
      speedKmph: bus.speedKmph,
      nextStopId: bus.nextStopId,
      nextStopName: bus.nextStopName,
      etaSeconds: bus.etaSeconds,
      progressPct: bus.progressPct,
      occupancy: bus.occupancy,
      source: bus.source,
      timestamp: bus.timestamp
    };
  }

  getSnapshot(routeId = null) {
    const list = [];
    for (const bus of this.buses.values()) {
      if (!routeId || bus.routeId === routeId) {
        list.push(this.serializeBus(bus));
      }
    }
    return list;
  }

  onTick(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  start(intervalMs = 1000) {
    if (this.tickTimer) return;
    this.tickTimer = setInterval(() => {
      this.stepSimulation(intervalMs / 1000);
      const snapshot = this.getSnapshot();
      const timestamp = Date.now();
      for (const cb of this.listeners) {
        cb({ type: 'bus_positions', intervalMs, timestamp, buses: snapshot });
      }
    }, intervalMs);
  }

  stop() {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }
}
