// Realistic Pune PMPML Stops, Routes, Corridors & Timetables (GTFS-aligned)

export const STOPS = {
  // Central & South Pune
  SWARGATE: { id: 'SWARGATE', name: 'Swargate Bus Stand', lat: 18.5018, lng: 73.8636, area: 'Swargate' },
  MANDAI: { id: 'MANDAI', name: 'Mahatma Phule Mandai', lat: 18.5117, lng: 73.8553, area: 'Shukrawar Peth' },
  SHIVAJINAGAR: { id: 'SHIVAJINAGAR', name: 'Shivajinagar ST Stand', lat: 18.5314, lng: 73.8499, area: 'Shivajinagar' },
  MANAPA: { id: 'MANAPA', name: 'Ma.Na.Pa. (PMC)', lat: 18.5236, lng: 73.8532, area: 'Shivajinagar' },
  DECCAN: { id: 'DECCAN', name: 'Deccan Gymkhana', lat: 18.5162, lng: 73.8421, area: 'Deccan' },
  PUNE_STATION: { id: 'PUNE_STATION', name: 'Pune Railway Station', lat: 18.5289, lng: 73.8744, area: 'Station Road' },
  KATRAJ: { id: 'KATRAJ', name: 'Katraj Bus Depot', lat: 18.4529, lng: 73.8565, area: 'Katraj' },
  PADMAVATI: { id: 'PADMAVATI', name: 'Padmavati Corner', lat: 18.4748, lng: 73.8576, area: 'Sahakar Nagar' },
  BHARATI_VIDYAPEETH: { id: 'BHARATI_VIDYAPEETH', name: 'Bharati Vidyapeeth', lat: 18.4575, lng: 73.8508, area: 'Dhankawadi' },

  // West / IT Corridor (Hinjewadi & Kothrud)
  UNIVERSITY_GATE: { id: 'UNIVERSITY_GATE', name: 'Savitribai Phule Pune Univ.', lat: 18.5529, lng: 73.8286, area: 'Ganeshkhind' },
  AUNDH: { id: 'AUNDH', name: 'Aundh Gaon / Parihar Chowk', lat: 18.5602, lng: 73.8034, area: 'Aundh' },
  BALEWADI: { id: 'BALEWADI', name: 'Balewadi Phata', lat: 18.5718, lng: 73.7745, area: 'Baner' },
  WAKAD_BRIDGE: { id: 'WAKAD_BRIDGE', name: 'Wakad Bridge', lat: 18.5912, lng: 73.7615, area: 'Wakad' },
  HINJEWADI_P1: { id: 'HINJEWADI_P1', name: 'Hinjewadi Phase 1 (Wipro)', lat: 18.5913, lng: 73.7389, area: 'Hinjewadi' },
  HINJEWADI_P3: { id: 'HINJEWADI_P3', name: 'Hinjewadi Phase 3 (TCS)', lat: 18.5808, lng: 73.6943, area: 'Hinjewadi' },
  NAL_STOP: { id: 'NAL_STOP', name: 'Nal Stop', lat: 18.5089, lng: 73.8312, area: 'Erandwane' },
  KOTHRUD_STAND: { id: 'KOTHRUD_STAND', name: 'Kothrud Depot', lat: 18.5074, lng: 73.8077, area: 'Kothrud' },
  CHANDANI_CHOWK: { id: 'CHANDANI_CHOWK', name: 'Chandani Chowk', lat: 18.5082, lng: 73.7798, area: 'Bavdhan' },

  // East Corridor (Kharadi, Viman Nagar, Hadapsar)
  RUBY_HALL: { id: 'RUBY_HALL', name: 'Ruby Hall Clinic', lat: 18.5335, lng: 73.8772, area: 'Bund Garden' },
  YERWADA: { id: 'YERWADA', name: 'Yerwada Gunjan Chowk', lat: 18.5521, lng: 73.8832, area: 'Yerwada' },
  VIMAN_NAGAR: { id: 'VIMAN_NAGAR', name: 'Viman Nagar Corner', lat: 18.5679, lng: 73.9143, area: 'Viman Nagar' },
  KHARADI_BYPASS: { id: 'KHARADI_BYPASS', name: 'Kharadi Bypass', lat: 18.5535, lng: 73.9378, area: 'Kharadi' },
  EON_IT_PARK: { id: 'EON_IT_PARK', name: 'EON IT Park Kharadi', lat: 18.5516, lng: 73.9519, area: 'Kharadi' },
  PULGATE: { id: 'PULGATE', name: 'Pulgate Bus Stand', lat: 18.5142, lng: 73.8805, area: 'Camp' },
  FATIMA_NAGAR: { id: 'FATIMA_NAGAR', name: 'Fatima Nagar', lat: 18.5042, lng: 73.9022, area: 'Wanowrie' },
  HADAPSAR: { id: 'HADAPSAR', name: 'Hadapsar Gadital', lat: 18.5015, lng: 73.9375, area: 'Hadapsar' },

  // North PCMC Corridor
  DAPODI: { id: 'DAPODI', name: 'Dapodi', lat: 18.5824, lng: 73.8336, area: 'Dapodi' },
  KASARWADI: { id: 'KASARWADI', name: 'Kasarwadi', lat: 18.6095, lng: 73.8226, area: 'Kasarwadi' },
  PIMPRI: { id: 'PIMPRI', name: 'Pimpri Chowk', lat: 18.6276, lng: 73.8058, area: 'Pimpri' },
  BHOSARI: { id: 'BHOSARI', name: 'Bhosari Terminal', lat: 18.6288, lng: 73.8484, area: 'Bhosari' }
};

export const ROUTES = [
  {
    id: '2',
    shortName: '2',
    longName: 'Katraj ↔ Shivajinagar',
    corridor: 'Satara Road BRT',
    type: 'BRT',
    color: '#ef4444',
    frequencyMin: 8,
    firstBus: '05:30',
    lastBus: '23:15',
    fareRange: '₹10 – ₹25',
    stopIds: ['KATRAJ', 'BHARATI_VIDYAPEETH', 'PADMAVATI', 'SWARGATE', 'MANDAI', 'MANAPA', 'SHIVAJINAGAR'],
    shape: [
      [18.4529, 73.8565],
      [18.4575, 73.8508],
      [18.4660, 73.8545],
      [18.4748, 73.8576],
      [18.4890, 73.8610],
      [18.5018, 73.8636],
      [18.5117, 73.8553],
      [18.5236, 73.8532],
      [18.5314, 73.8499]
    ]
  },
  {
    id: '100',
    shortName: '100',
    longName: 'Ma.Na.Pa. ↔ Hinjewadi Phase 3',
    corridor: 'University – Baner – Hinjewadi IT',
    type: 'AC E-Bus',
    color: '#2563eb',
    frequencyMin: 12,
    firstBus: '06:00',
    lastBus: '22:45',
    fareRange: '₹15 – ₹40',
    stopIds: ['MANAPA', 'SHIVAJINAGAR', 'UNIVERSITY_GATE', 'AUNDH', 'BALEWADI', 'WAKAD_BRIDGE', 'HINJEWADI_P1', 'HINJEWADI_P3'],
    shape: [
      [18.5236, 73.8532],
      [18.5314, 73.8499],
      [18.5425, 73.8390],
      [18.5529, 73.8286],
      [18.5602, 73.8034],
      [18.5718, 73.7745],
      [18.5912, 73.7615],
      [18.5913, 73.7389],
      [18.5875, 73.7150],
      [18.5808, 73.6943]
    ]
  },
  {
    id: '158',
    shortName: '158',
    longName: 'Pune Station ↔ EON IT Park Kharadi',
    corridor: 'Nagar Road BRT',
    type: 'AC E-Bus',
    color: '#10b981',
    frequencyMin: 10,
    firstBus: '05:45',
    lastBus: '23:00',
    fareRange: '₹10 – ₹30',
    stopIds: ['PUNE_STATION', 'RUBY_HALL', 'YERWADA', 'VIMAN_NAGAR', 'KHARADI_BYPASS', 'EON_IT_PARK'],
    shape: [
      [18.5289, 73.8744],
      [18.5335, 73.8772],
      [18.5430, 73.8805],
      [18.5521, 73.8832],
      [18.5600, 73.8980],
      [18.5679, 73.9143],
      [18.5595, 73.9280],
      [18.5535, 73.9378],
      [18.5516, 73.9519]
    ]
  },
  {
    id: '115',
    shortName: '115',
    longName: 'Pune Station ↔ Hadapsar Gadital',
    corridor: 'Solapur Road',
    type: 'Regular',
    color: '#f59e0b',
    frequencyMin: 10,
    firstBus: '05:30',
    lastBus: '23:00',
    fareRange: '₹10 – ₹25',
    stopIds: ['PUNE_STATION', 'PULGATE', 'FATIMA_NAGAR', 'HADAPSAR'],
    shape: [
      [18.5289, 73.8744],
      [18.5215, 73.8780],
      [18.5142, 73.8805],
      [18.5085, 73.8910],
      [18.5042, 73.9022],
      [18.5028, 73.9200],
      [18.5015, 73.9375]
    ]
  },
  {
    id: '81',
    shortName: '81',
    longName: 'Pune Station ↔ Chandani Chowk (Kothrud)',
    corridor: 'Karve Road – Paud Road',
    type: 'Regular',
    color: '#8b5cf6',
    frequencyMin: 15,
    firstBus: '06:00',
    lastBus: '22:30',
    fareRange: '₹10 – ₹25',
    stopIds: ['PUNE_STATION', 'MANAPA', 'DECCAN', 'NAL_STOP', 'KOTHRUD_STAND', 'CHANDANI_CHOWK'],
    shape: [
      [18.5289, 73.8744],
      [18.5260, 73.8640],
      [18.5236, 73.8532],
      [18.5162, 73.8421],
      [18.5089, 73.8312],
      [18.5074, 73.8077],
      [18.5082, 73.7798]
    ]
  },
  {
    id: '301',
    shortName: '301',
    longName: 'Swargate ↔ Bhosari Terminal',
    corridor: 'Old Mumbai-Pune Hwy BRT',
    type: 'BRT',
    color: '#ec4899',
    frequencyMin: 12,
    firstBus: '05:30',
    lastBus: '23:15',
    fareRange: '₹10 – ₹35',
    stopIds: ['SWARGATE', 'SHIVAJINAGAR', 'DAPODI', 'KASARWADI', 'PIMPRI', 'BHOSARI'],
    shape: [
      [18.5018, 73.8636],
      [18.5170, 73.8565],
      [18.5314, 73.8499],
      [18.5560, 73.8410],
      [18.5824, 73.8336],
      [18.6095, 73.8226],
      [18.6276, 73.8058],
      [18.6282, 73.8280],
      [18.6288, 73.8484]
    ]
  }
];

// Generate structured daily timetable trips from route frequency & stop count
function parseHHMM(str) {
  const [h, m] = str.split(':').map(Number);
  return h * 60 + m;
}

function formatHHMM(totalMin) {
  const wrapped = ((totalMin % 1440) + 1440) % 1440;
  const h = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const m = String(wrapped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function buildTimetables() {
  const timetables = {};
  for (const route of ROUTES) {
    const startMin = parseHHMM(route.firstBus);
    const endMin = parseHHMM(route.lastBus);
    const avgLegMin = 6; // average 6 min between major stops
    const trips = [];
    let idx = 1;

    for (let dep = startMin; dep <= endMin; dep += route.frequencyMin) {
      const forwardStops = route.stopIds.map((stopId, sIdx) => ({
        stopId,
        stopName: STOPS[stopId].name,
        scheduledTime: formatHHMM(dep + sIdx * avgLegMin)
      }));

      trips.push({
        tripId: `${route.id}-UP-${String(idx).padStart(3, '0')}`,
        direction: 'UP',
        headsign: STOPS[route.stopIds[route.stopIds.length - 1]].name,
        departureTime: formatHHMM(dep),
        arrivalTime: forwardStops[forwardStops.length - 1].scheduledTime,
        stopTimes: forwardStops
      });

      const reverseIds = [...route.stopIds].reverse();
      const reverseStops = reverseIds.map((stopId, sIdx) => ({
        stopId,
        stopName: STOPS[stopId].name,
        scheduledTime: formatHHMM(dep + 4 + sIdx * avgLegMin)
      }));

      trips.push({
        tripId: `${route.id}-DN-${String(idx).padStart(3, '0')}`,
        direction: 'DN',
        headsign: STOPS[reverseIds[reverseIds.length - 1]].name,
        departureTime: formatHHMM(dep + 4),
        arrivalTime: reverseStops[reverseStops.length - 1].scheduledTime,
        stopTimes: reverseStops
      });

      idx++;
    }

    timetables[route.id] = trips;
  }
  return timetables;
}

export const TIMETABLES = buildTimetables();
