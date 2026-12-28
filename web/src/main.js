import L from 'leaflet';
import './styles.css';

// State
let routes = [];
let stops = [];
let selectedRouteId = null;
let selectedBusId = null;
let timetableDir = 'UP';
let latestBuses = [];
let tickCount = 0;

// Map setup (centered on Pune)
const map = L.map('map', {
  zoomControl: true
}).setView([18.5204, 73.8567], 12);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

const routeLayerGroup = L.layerGroup().addTo(map);
const stopLayerGroup = L.layerGroup().addTo(map);
const busMarkers = new Map();

// DOM Elements
const routeListEl = document.getElementById('routeList');
const searchInputEl = document.getElementById('searchInput');
const statRoutesEl = document.getElementById('statRoutes');
const statBusesEl = document.getElementById('statBuses');
const wsStatusEl = document.getElementById('wsStatus');
const wsStatusTextEl = document.getElementById('wsStatusText');
const hudClockEl = document.getElementById('hudClock');
const hudLastTickEl = document.getElementById('hudLastTick');
const detailDrawerEl = document.getElementById('detailDrawer');
const drawerRouteBadgeEl = document.getElementById('drawerRouteBadge');
const drawerRouteTitleEl = document.getElementById('drawerRouteTitle');
const drawerRouteMetaEl = document.getElementById('drawerRouteMeta');
const tabLiveEl = document.getElementById('tabLive');
const tabTimetableEl = document.getElementById('tabTimetable');

// Clock HUD
setInterval(() => {
  hudClockEl.textContent = new Date().toLocaleTimeString('en-IN', { hour12: false });
}, 1000);

function createBusIcon(bus, isDimmed) {
  const opacity = isDimmed ? 0.35 : 1;
  const html = `
    <div class="bus-marker-wrap" style="opacity:${opacity}">
      <div class="bus-arrow" style="background:${bus.routeColor}; transform: rotate(${bus.bearing}deg);">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M12 2L19 20L12 16L5 20L12 2Z" fill="#ffffff"/>
        </svg>
      </div>
      <span class="bus-label">${bus.routeShortName}</span>
    </div>
  `;
  return L.divIcon({
    className: 'pmpml-bus-icon',
    html,
    iconSize: [38, 44],
    iconAnchor: [19, 22]
  });
}

function formatEta(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return `${mins}m ${rem}s`;
}

function renderBusPopup(bus) {
  return `
    <div style="min-width:200px;font-family:Inter,sans-serif;font-size:12px;line-height:1.5">
      <div style="font-weight:700;font-size:13px;margin-bottom:4px">
        Route ${bus.routeShortName} • ${bus.fleetNumber}
      </div>
      <div><strong>Direction:</strong> ${bus.direction} (${bus.routeLongName})</div>
      <div><strong>Pinpoint:</strong> ${bus.lat.toFixed(6)}, ${bus.lng.toFixed(6)}</div>
      <div><strong>Speed:</strong> ${bus.speedKmph} km/h • <strong>Bearing:</strong> ${bus.bearing}°</div>
      <div><strong>Next Stop:</strong> ${bus.nextStopName} (${formatEta(bus.etaSeconds)})</div>
      <div><strong>Occupancy:</strong> ${bus.occupancy}</div>
    </div>
  `;
}

function updateBusMarkers(buses) {
  latestBuses = buses;
  statBusesEl.textContent = buses.length;

  const seen = new Set();
  for (const bus of buses) {
    seen.add(bus.busId);
    const isDimmed = selectedRouteId && bus.routeId !== selectedRouteId;
    const existing = busMarkers.get(bus.busId);

    if (existing) {
      existing.setLatLng([bus.lat, bus.lng]);
      existing.setIcon(createBusIcon(bus, isDimmed));
      if (existing.isPopupOpen()) {
        existing.setPopupContent(renderBusPopup(bus));
      }
    } else {
      const marker = L.marker([bus.lat, bus.lng], {
        icon: createBusIcon(bus, isDimmed),
        zIndexOffset: 1000
      })
        .bindPopup(renderBusPopup(bus))
        .on('click', () => {
          selectedBusId = bus.busId;
          if (selectedRouteId !== bus.routeId) {
            selectRoute(bus.routeId, false);
          }
        })
        .addTo(map);
      busMarkers.set(bus.busId, marker);
    }
  }

  for (const [id, marker] of busMarkers.entries()) {
    if (!seen.has(id)) {
      map.removeLayer(marker);
      busMarkers.delete(id);
    }
  }

  if (selectedRouteId) {
    renderLiveBusesTab();
  }
}

function renderRoutesMap() {
  routeLayerGroup.clearLayers();
  stopLayerGroup.clearLayers();

  for (const route of routes) {
    const isSelected = !selectedRouteId || selectedRouteId === route.id;
    L.polyline(route.shape, {
      color: route.color,
      weight: selectedRouteId === route.id ? 6 : 3.5,
      opacity: isSelected ? 0.88 : 0.2
    })
      .on('click', () => selectRoute(route.id))
      .addTo(routeLayerGroup);
  }

  const activeStops = selectedRouteId
    ? routes.find((r) => r.id === selectedRouteId)?.stops || []
    : stops;

  for (const stop of activeStops) {
    L.circleMarker([stop.lat, stop.lng], {
      radius: selectedRouteId ? 6 : 4,
      color: '#ffffff',
      weight: 1.5,
      fillColor: '#0ea5e9',
      fillOpacity: 0.95
    })
      .bindPopup(`<strong>${stop.name}</strong><br/><span style="color:#64748b">${stop.area}</span>`)
      .addTo(stopLayerGroup);
  }
}

function renderRouteList() {
  const q = searchInputEl.value.trim().toLowerCase();
  const filtered = routes.filter((r) => {
    if (!q) return true;
    const stopMatch = r.stops.some((s) => s.name.toLowerCase().includes(q));
    return (
      r.shortName.toLowerCase().includes(q) ||
      r.longName.toLowerCase().includes(q) ||
      r.corridor.toLowerCase().includes(q) ||
      stopMatch
    );
  });

  routeListEl.innerHTML = filtered
    .map((r) => {
      const activeCount = latestBuses.filter((b) => b.routeId === r.id).length || r.activeBusCount;
      const activeClass = selectedRouteId === r.id ? 'active' : '';
      return `
        <div class="route-card ${activeClass}" data-route-id="${r.id}">
          <div class="route-num" style="background:${r.color}">${r.shortName}</div>
          <div class="route-info">
            <div class="route-name">${r.longName}</div>
            <div class="route-meta">
              <span class="tag">${r.type}</span>
              <span>Every ${r.frequencyMin}m</span>
              <span>• ${activeCount} live</span>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  routeListEl.querySelectorAll('.route-card').forEach((card) => {
    card.addEventListener('click', () => selectRoute(card.dataset.routeId));
  });
}

function renderLiveBusesTab() {
  const buses = latestBuses.filter((b) => b.routeId === selectedRouteId);
  if (buses.length === 0) {
    tabLiveEl.innerHTML = '<p class="muted">No active buses on this route right now.</p>';
    return;
  }

  tabLiveEl.innerHTML = buses
    .map(
      (b) => `
      <div class="bus-telemetry-card" data-bus-id="${b.busId}">
        <div class="bus-card-top">
          <span class="bus-plate">${b.fleetNumber}</span>
          <span class="bus-dir">${b.direction} • ${b.speedKmph} km/h</span>
        </div>
        <div class="bus-metrics">
          <div>Next: <strong>${b.nextStopName}</strong></div>
          <div>ETA: <strong>${formatEta(b.etaSeconds)}</strong></div>
          <div>Lat/Lng: <strong>${b.lat.toFixed(5)}, ${b.lng.toFixed(5)}</strong></div>
          <div>Load: <strong>${b.occupancy}</strong> (${b.progressPct}%)</div>
        </div>
      </div>
    `
    )
    .join('');

  tabLiveEl.querySelectorAll('.bus-telemetry-card').forEach((card) => {
    card.addEventListener('click', () => {
      const bus = latestBuses.find((b) => b.busId === card.dataset.busId);
      if (bus) {
        map.panTo([bus.lat, bus.lng], { animate: true });
        const marker = busMarkers.get(bus.busId);
        if (marker) marker.openPopup();
      }
    });
  });
}

async function renderTimetableTab(route) {
  const res = await fetch(`/api/timetable?routeId=${encodeURIComponent(route.id)}`);
  const data = await res.json();
  const trips = (data.trips || []).filter((t) => t.direction === timetableDir);

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const stopChips = (timetableDir === 'UP' ? route.stops : [...route.stops].reverse())
    .map((s) => `<span class="stop-chip">${s.name}</span>`)
    .join('');

  const upcomingTrips = trips
    .filter((t) => {
      const [h, m] = t.departureTime.split(':').map(Number);
      return h * 60 + m >= nowMin - 10;
    })
    .slice(0, 12);

  const displayTrips = upcomingTrips.length > 0 ? upcomingTrips : trips.slice(0, 12);

  tabTimetableEl.innerHTML = `
    <div class="dir-toggle">
      <button class="dir-btn ${timetableDir === 'UP' ? 'active' : ''}" data-dir="UP">
        UP → ${route.stops[route.stops.length - 1].name}
      </button>
      <button class="dir-btn ${timetableDir === 'DN' ? 'active' : ''}" data-dir="DN">
        DN → ${route.stops[0].name}
      </button>
    </div>
    <div class="stop-chip-list">${stopChips}</div>
    <table class="timetable-table">
      <thead>
        <tr>
          <th>Trip</th>
          <th>Departs</th>
          <th>Arrives</th>
          <th>Headsign</th>
        </tr>
      </thead>
      <tbody>
        ${displayTrips
          .map(
            (t) => `
          <tr class="trip-row upcoming">
            <td>${t.tripId}</td>
            <td><strong>${t.departureTime}</strong></td>
            <td>${t.arrivalTime}</td>
            <td>${t.headsign}</td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;

  tabTimetableEl.querySelectorAll('.dir-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      timetableDir = btn.dataset.dir;
      renderTimetableTab(route);
    });
  });
}

function selectRoute(routeId, fitBounds = true) {
  selectedRouteId = routeId;
  const route = routes.find((r) => r.id === routeId);
  if (!route) return;

  renderRouteList();
  renderRoutesMap();
  updateBusMarkers(latestBuses);

  if (fitBounds) {
    map.fitBounds(L.latLngBounds(route.shape), { padding: [50, 50] });
  }

  drawerRouteBadgeEl.textContent = route.shortName;
  drawerRouteBadgeEl.style.background = route.color;
  drawerRouteTitleEl.textContent = route.longName;
  drawerRouteMetaEl.textContent = `${route.corridor} • ${route.type} • ${route.firstBus}–${route.lastBus} • ${route.fareRange}`;
  detailDrawerEl.classList.remove('hidden');

  renderLiveBusesTab();
  renderTimetableTab(route);
}

function clearRouteSelection() {
  selectedRouteId = null;
  detailDrawerEl.classList.add('hidden');
  renderRouteList();
  renderRoutesMap();
  updateBusMarkers(latestBuses);
  map.setView([18.5204, 73.8567], 12);
}

// Drawer tabs
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    const target = btn.dataset.tab === 'live' ? tabLiveEl : tabTimetableEl;
    target.classList.add('active');
  });
});

document.getElementById('closeDrawerBtn').addEventListener('click', clearRouteSelection);
document.getElementById('showAllBtn').addEventListener('click', clearRouteSelection);
searchInputEl.addEventListener('input', renderRouteList);

function connectWebSocket() {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${proto}//${window.location.host}/ws`;
  const ws = new WebSocket(wsUrl);

  ws.addEventListener('open', () => {
    wsStatusEl.classList.remove('disconnected');
    wsStatusTextEl.textContent = 'Live 1s Stream';
  });

  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.type === 'bus_positions') {
      tickCount++;
      const latency = Math.max(0, Date.now() - msg.timestamp);
      hudLastTickEl.textContent = `Tick #${tickCount} • ${msg.buses.length} buses • ${latency}ms`;
      updateBusMarkers(msg.buses);
    }
  });

  ws.addEventListener('close', () => {
    wsStatusEl.classList.add('disconnected');
    wsStatusTextEl.textContent = 'Reconnecting…';
    setTimeout(connectWebSocket, 2000);
  });
}

async function init() {
  const [routesRes, stopsRes] = await Promise.all([fetch('/api/routes'), fetch('/api/stops')]);
  const routesData = await routesRes.json();
  const stopsData = await stopsRes.json();

  routes = routesData.routes || [];
  stops = stopsData.stops || [];
  statRoutesEl.textContent = routes.length;

  renderRouteList();
  renderRoutesMap();
  connectWebSocket();
}

init();
