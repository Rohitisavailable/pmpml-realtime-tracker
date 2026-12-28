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

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(props)) {
    if (key === 'className') node.className = val;
    else if (key === 'style' && typeof val === 'object') Object.assign(node.style, val);
    else if (key === 'dataset' && typeof val === 'object') Object.assign(node.dataset, val);
    else if (key.startsWith('on') && typeof val === 'function') node.addEventListener(key.slice(2).toLowerCase(), val);
    else node.setAttribute(key, String(val));
  }
  for (const child of children) {
    if (child == null) continue;
    node.append(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
  }
  return node;
}

function createBusIcon(bus, isDimmed) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  const path = document.createElementNS(svgNS, 'path');
  path.setAttribute('d', 'M12 2L19 20L12 16L5 20L12 2Z');
  path.setAttribute('fill', '#ffffff');
  svg.appendChild(path);

  const wrap = el(
    'div',
    { className: 'bus-marker-wrap', style: { opacity: String(isDimmed ? 0.35 : 1) } },
    el(
      'div',
      {
        className: 'bus-arrow',
        style: {
          background: bus.routeColor,
          transform: `rotate(${Number(bus.bearing) || 0}deg)`
        }
      },
      svg
    ),
    el('span', { className: 'bus-label' }, bus.routeShortName)
  );

  return L.divIcon({
    className: 'pmpml-bus-icon',
    html: wrap,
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
  return el(
    'div',
    { style: { minWidth: '200px', fontFamily: 'Inter,sans-serif', fontSize: '12px', lineHeight: '1.5' } },
    el(
      'div',
      { style: { fontWeight: '700', fontSize: '13px', marginBottom: '4px' } },
      `Route ${bus.routeShortName} • ${bus.fleetNumber}`
    ),
    el('div', {}, el('strong', {}, 'Direction: '), `${bus.direction} (${bus.routeLongName})`),
    el('div', {}, el('strong', {}, 'Pinpoint: '), `${bus.lat.toFixed(6)}, ${bus.lng.toFixed(6)}`),
    el('div', {}, el('strong', {}, 'Speed: '), `${bus.speedKmph} km/h • `, el('strong', {}, 'Bearing: '), `${bus.bearing}°`),
    el('div', {}, el('strong', {}, 'Next Stop: '), `${bus.nextStopName} (${formatEta(bus.etaSeconds)})`),
    el('div', {}, el('strong', {}, 'Occupancy: '), bus.occupancy)
  );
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
    const popupEl = el(
      'div',
      {},
      el('strong', {}, stop.name),
      document.createElement('br'),
      el('span', { style: { color: '#64748b' } }, stop.area)
    );
    L.circleMarker([stop.lat, stop.lng], {
      radius: selectedRouteId ? 6 : 4,
      color: '#ffffff',
      weight: 1.5,
      fillColor: '#0ea5e9',
      fillOpacity: 0.95
    })
      .bindPopup(popupEl)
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

  const cards = filtered.map((r) => {
    const activeCount = latestBuses.filter((b) => b.routeId === r.id).length || r.activeBusCount;
    const activeClass = selectedRouteId === r.id ? ' active' : '';
    return el(
      'div',
      {
        className: `route-card${activeClass}`,
        dataset: { routeId: r.id },
        onClick: () => selectRoute(r.id)
      },
      el('div', { className: 'route-num', style: { background: r.color } }, r.shortName),
      el(
        'div',
        { className: 'route-info' },
        el('div', { className: 'route-name' }, r.longName),
        el(
          'div',
          { className: 'route-meta' },
          el('span', { className: 'tag' }, r.type),
          el('span', {}, `Every ${r.frequencyMin}m`),
          el('span', {}, `• ${activeCount} live`)
        )
      )
    );
  });

  routeListEl.replaceChildren(...cards);
}

function renderLiveBusesTab() {
  const buses = latestBuses.filter((b) => b.routeId === selectedRouteId);
  if (buses.length === 0) {
    tabLiveEl.replaceChildren(el('p', { className: 'muted' }, 'No active buses on this route right now.'));
    return;
  }

  const cards = buses.map((b) =>
    el(
      'div',
      {
        className: 'bus-telemetry-card',
        dataset: { busId: b.busId },
        onClick: () => {
          map.panTo([b.lat, b.lng], { animate: true });
          const marker = busMarkers.get(b.busId);
          if (marker) marker.openPopup();
        }
      },
      el(
        'div',
        { className: 'bus-card-top' },
        el('span', { className: 'bus-plate' }, b.fleetNumber),
        el('span', { className: 'bus-dir' }, `${b.direction} • ${b.speedKmph} km/h`)
      ),
      el(
        'div',
        { className: 'bus-metrics' },
        el('div', {}, 'Next: ', el('strong', {}, b.nextStopName)),
        el('div', {}, 'ETA: ', el('strong', {}, formatEta(b.etaSeconds))),
        el('div', {}, 'Lat/Lng: ', el('strong', {}, `${b.lat.toFixed(5)}, ${b.lng.toFixed(5)}`)),
        el('div', {}, 'Load: ', el('strong', {}, b.occupancy), ` (${b.progressPct}%)`)
      )
    )
  );

  tabLiveEl.replaceChildren(...cards);
}

async function renderTimetableTab(route) {
  const res = await fetch(`/api/timetable?routeId=${encodeURIComponent(route.id)}`);
  const data = await res.json();
  const trips = (data.trips || []).filter((t) => t.direction === timetableDir);

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const stopChips = (timetableDir === 'UP' ? route.stops : [...route.stops].reverse()).map((s) =>
    el('span', { className: 'stop-chip' }, s.name)
  );

  const upcomingTrips = trips
    .filter((t) => {
      const [h, m] = t.departureTime.split(':').map(Number);
      return h * 60 + m >= nowMin - 10;
    })
    .slice(0, 12);

  const displayTrips = upcomingTrips.length > 0 ? upcomingTrips : trips.slice(0, 12);

  const dirToggle = el(
    'div',
    { className: 'dir-toggle' },
    el(
      'button',
      {
        className: `dir-btn${timetableDir === 'UP' ? ' active' : ''}`,
        onClick: () => {
          timetableDir = 'UP';
          renderTimetableTab(route).catch(console.error);
        }
      },
      `UP → ${route.stops[route.stops.length - 1].name}`
    ),
    el(
      'button',
      {
        className: `dir-btn${timetableDir === 'DN' ? ' active' : ''}`,
        onClick: () => {
          timetableDir = 'DN';
          renderTimetableTab(route).catch(console.error);
        }
      },
      `DN → ${route.stops[0].name}`
    )
  );

  const chipList = el('div', { className: 'stop-chip-list' }, ...stopChips);
  const table = el(
    'table',
    { className: 'timetable-table' },
    el(
      'thead',
      {},
      el('tr', {}, el('th', {}, 'Trip'), el('th', {}, 'Departs'), el('th', {}, 'Arrives'), el('th', {}, 'Headsign'))
    ),
    el(
      'tbody',
      {},
      ...displayTrips.map((t) =>
        el(
          'tr',
          { className: 'trip-row upcoming' },
          el('td', {}, t.tripId),
          el('td', {}, el('strong', {}, t.departureTime)),
          el('td', {}, t.arrivalTime),
          el('td', {}, t.headsign)
        )
      )
    )
  );

  tabTimetableEl.replaceChildren(dirToggle, chipList, table);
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
