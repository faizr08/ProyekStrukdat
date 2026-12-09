import { MapView } from './map.js';
import { UI } from './ui.js';
import { Graph } from './graph.js';
import { fetchDistanceMatrix, fetchOrderedRoute, formatDistance } from './routing.js';
import { findFairMeetingPoint } from './meeting.js';

let idCounter = 0;
let routeSeq = 0;
let routeController = null;
let meetingController = null;
let meetingSeq = 0;
let animationActive = false;
let greedyBusy = false;
let meetingBusy = false;

const state = {
  start: null,
  destinations: [],
  addKind: 'start',
  graphVisible: false,
  route: null,
  meetingHomes: [],
  meetingMode: false,
  meetingResult: null,
};

const mapView = new MapView({
  container: 'map',
  onClick: (lngLat) => {
    if (state.meetingMode) addMeetingHome(lngLat);
    else addPoint(state.addKind, lngLat);
  },
  onMarkerClick: (id) => removePoint(id),
  onMeetingMarkerClick: removeMeetingHome,
});

const ui = new UI({
  onAddKind: setAddKind,
  onReset: resetAll,
  onRemovePoint: removePoint,
  onMovePoint: moveDestination,
  onRoute: handleRoute,
  onSearch: searchPlaces,
  onPickSearch: (place) => {
    if (state.meetingMode) {
      addMeetingHome(place);
    } else {
      addPoint(state.addKind, place);
      ui.showToast(`Ditambahkan: ${place.name.split(',')[0]}`);
    }
  },
  onToggleGraph: (visible) => {
    state.graphVisible = visible;
    mapView.setGraphVisible(visible);
  },
  onToggleMajorRoads: (visible) => mapView.setMajorRoadsVisible(visible),
  onToggleLandmarks: (visible) => mapView.setLandmarksVisible(visible),
  onMeetingMode: () => setMeetingMode(!state.meetingMode),
  onClearMeeting: clearMeetingHomes,
  onFindMeeting: handleFindMeeting,
  onRemoveMeetingHome: removeMeetingHome,
  onGreedy: handleGreedy,
  onAnimate: handleAnimate,
});

function nextId() {
  idCounter += 1;
  return `dest-${idCounter}`;
}

function meetingLabel(index) {
  return String.fromCharCode(65 + index);
}

function setMeetingMode(active) {
  state.meetingMode = active && state.meetingHomes.length < 3;
  ui.setMeetingMode(state.meetingMode, state.meetingHomes.length);
}

function clearMeetingResult() {
  meetingSeq += 1;
  meetingController?.abort();
  meetingController = null;
  meetingBusy = false;
  state.meetingResult = null;
  mapView.clearMeetingResult();
  ui.clearMeetingResult();
  ui.setMeetingBusy(false, state.meetingHomes.length);
}

function updateMeetingHomes() {
  mapView.setMeetingHomes(state.meetingHomes);
  ui.renderMeetingHomes(state.meetingHomes, state.meetingMode);
}

function addMeetingHome({ lng, lat, name }) {
  if (state.meetingHomes.length >= 3) {
    ui.showToast('Tiga rumah sudah ditandai. Hapus salah satu untuk mengganti.', 'error');
    return;
  }

  clearMeetingResult();
  state.meetingHomes.push({
    id: `home-${Date.now()}-${state.meetingHomes.length}`,
    name: name || `Rumah ${meetingLabel(state.meetingHomes.length)}`,
    lat,
    lng,
  });
  if (state.meetingHomes.length === 3) state.meetingMode = false;
  ui.setMeetingMode(state.meetingMode, state.meetingHomes.length);
  updateMeetingHomes();
  if (state.meetingHomes.length === 3) {
    ui.showToast('Tiga rumah siap. Hitung titik temu yang paling seimbang.');
  }
}

function removeMeetingHome(id) {
  if (!state.meetingHomes.some((home) => home.id === id)) return;
  clearMeetingResult();
  state.meetingHomes = state.meetingHomes.filter((home) => home.id !== id);
  updateMeetingHomes();
  ui.setMeetingMode(false, state.meetingHomes.length);
}

function clearMeetingHomes() {
  clearMeetingResult();
  state.meetingHomes = [];
  state.meetingMode = false;
  mapView.setMeetingHomes([]);
  ui.renderMeetingHomes([], false);
  ui.setMeetingMode(false, 0);
}

async function handleFindMeeting() {
  if (state.meetingHomes.length !== 3) {
    ui.showToast('Tandai tepat tiga rumah terlebih dahulu.', 'error');
    return;
  }
  if (meetingBusy) return;

  meetingBusy = true;
  ui.setMeetingBusy(true, state.meetingHomes.length);
  const seq = ++meetingSeq;
  const controller = new AbortController();
  meetingController = controller;

  try {
    const result = await findFairMeetingPoint(state.meetingHomes, { signal: controller.signal });
    if (seq !== meetingSeq) return;
    state.meetingResult = result;
    mapView.setMeetingResult({
      ...result.location,
      name: 'Titik temu yang seimbang',
    });
    mapView.fitPoints([...state.meetingHomes, result.location]);
    ui.renderMeetingResult(result, state.meetingHomes);
  } catch (error) {
    if (seq !== meetingSeq || error.name === 'AbortError') return;
    console.error(error);
    ui.showToast('Gagal menghitung titik temu. Coba lagi.', 'error');
  } finally {
    if (seq === meetingSeq) {
      meetingController = null;
      meetingBusy = false;
      ui.setMeetingBusy(false, state.meetingHomes.length);
    }
  }
}

function addPoint(kind, { lng, lat, name }) {
  invalidateRoute();
  if (kind === 'start') {
    state.start = {
      id: 'start',
      type: 'start',
      lng,
      lat,
      name: name || 'Titik Awal',
    };
    state.addKind = 'dest';
  } else {
    state.destinations.push({
      id: nextId(),
      type: 'dest',
      lng,
      lat,
      name: name || `Tujuan ${state.destinations.length + 1}`,
    });
    state.addKind = 'dest';
  }
  refresh();
}

function removePoint(id) {
  invalidateRoute();
  if (state.start?.id === id) {
    state.start = null;
    state.addKind = 'start';
  } else {
    state.destinations = state.destinations.filter((point) => point.id !== id);
  }
  refresh();
}

function moveDestination(id, direction) {
  const index = state.destinations.findIndex((point) => point.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= state.destinations.length) return;
  invalidateRoute();
  [state.destinations[index], state.destinations[target]] = [
    state.destinations[target],
    state.destinations[index],
  ];
  refresh();
}

function setAddKind(kind) {
  state.addKind = kind;
  ui.setAddKind(kind);
}

function resetAll() {
  invalidateRoute();
  clearMeetingHomes();
  state.start = null;
  state.destinations = [];
  state.addKind = 'start';
  refresh();
}

function refresh() {
  const points = state.start ? [state.start, ...state.destinations] : [...state.destinations];
  const labels = new Map();
  if (state.start) labels.set(state.start.id, 'S');
  state.destinations.forEach((point, index) => labels.set(point.id, String(index + 1)));

  mapView.setMarkers(points, labels);
  ui.renderPoints(state.start, state.destinations);
  ui.setAddKind(state.addKind);
  updateGraph();
}

function stopAnimation() {
  mapView.stopRouteAnimation();
  animationActive = false;
  ui.setAnimating(false);
}

function handleAnimate() {
  if (animationActive) {
    stopAnimation();
    return;
  }
  if (!state.route?.geometry) {
    ui.showToast('Jalankan rute terlebih dahulu.', 'error');
    return;
  }

  animationActive = true;
  ui.setAnimating(true);
  mapView.startRouteAnimation(state.route.geometry, {
    onEnd: () => {
      animationActive = false;
      ui.setAnimating(false);
    },
  });
}

async function applyGreedyOrder(points, signal) {
  const matrix = await fetchDistanceMatrix(points, { signal });
  const graph = new Graph(points).applyMatrix(matrix);
  const targets = state.destinations.map((_, index) => index + 1);
  const result = graph.nearestNeighbor(0, targets);
  const byIndex = new Map(state.destinations.map((point, index) => [index + 1, point]));
  const reordered = result.order.map((index) => byIndex.get(index)).filter(Boolean);

  for (const point of state.destinations) {
    if (!reordered.includes(point)) reordered.push(point);
  }

  state.destinations = reordered;
  refresh();
  return state.destinations.map((_, index) => String(index + 1));
}

function invalidateRoute() {
  stopAnimation();
  routeSeq += 1;
  routeController?.abort();
  routeController = null;
  state.route = null;
  ui.clearRoute();
  ui.setRouteBusy(false);
  mapView.clearRoute();
}

async function handleGreedy() {
  if (greedyBusy) return;
  if (!state.start) {
    ui.showToast('Tambahkan titik awal terlebih dahulu.', 'error');
    return;
  }
  if (state.destinations.length < 2) {
    ui.showToast('Tambahkan minimal dua titik tujuan untuk mengurutkan otomatis.', 'error');
    return;
  }

  greedyBusy = true;
  ui.setGreedyBusy(true);
  stopAnimation();
  mapView.clearRoute();
  ui.clearRoute();
  state.route = null;

  routeController?.abort();
  const seq = ++routeSeq;
  const controller = new AbortController();
  routeController = controller;

  try {
    await applyGreedyOrder([state.start, ...state.destinations], controller.signal);
    if (seq !== routeSeq) return;

    const points = [state.start, ...state.destinations];
    const labels = points.map((point) => point.name || 'Titik');
    const route = await fetchOrderedRoute(points, { signal: controller.signal });
    if (seq !== routeSeq) return;

    state.route = route;
    mapView.setRoute(route.geometry);
    mapView.fitRoute(route.geometry);
    ui.renderRoute({
      distance: route.distance,
      duration: route.duration,
      legs: route.legs,
      labels,
      stopCount: state.destinations.length,
    });
    if (ui.els.routeSummary) {
      ui.els.routeSummary.textContent =
        `Rute otomatis (greedy) diterapkan: ${formatDistance(route.distance)}.`;
    }
    if (ui.els.greedyDistance) ui.els.greedyDistance.textContent = formatDistance(route.distance);
    if (ui.els.greedyMeta) ui.els.greedyMeta.textContent = 'Urutan otomatis sudah diterapkan ke rute.';
    ui.els.greedyRow?.classList.add('is-active');

    ui.showToast(`Rute otomatis diterapkan: ${formatDistance(route.distance)}.`);
  } catch (error) {
    if (seq !== routeSeq) return;
    if (error.name === 'AbortError') return;
    console.error(error);
    ui.showToast('Gagal menerapkan rute otomatis.', 'error');
  } finally {
    if (seq === routeSeq) routeController = null;
    greedyBusy = false;
    ui.setGreedyBusy(false);
  }
}

async function handleRoute() {
  if (!state.start) {
    ui.showToast('Tambahkan titik awal terlebih dahulu.', 'error');
    return;
  }
  if (!state.destinations.length) {
    ui.showToast('Tambahkan minimal satu titik tujuan.', 'error');
    return;
  }

  stopAnimation();
  mapView.clearRoute();
  ui.clearRoute();
  state.route = null;

  routeController?.abort();
  const seq = ++routeSeq;
  const controller = new AbortController();
  routeController = controller;

  ui.setRouteBusy(true);
  try {
    const points = [state.start, ...state.destinations];
    const labels = points.map((point) => point.name || 'Titik');
    const route = await fetchOrderedRoute(points, { signal: controller.signal });
    if (seq !== routeSeq) return;

    state.route = route;
    mapView.setRoute(route.geometry);
    mapView.fitRoute(route.geometry);
    ui.renderRoute({
      distance: route.distance,
      duration: route.duration,
      legs: route.legs,
      labels,
      stopCount: state.destinations.length,
    });

    ui.showToast(`Rute ditemukan: ${formatDistance(route.distance)}.`);
  } catch (error) {
    if (seq !== routeSeq) return;
    if (error.name === 'AbortError') return;
    console.error(error);
    ui.showToast('Gagal menjalankan rute. Coba lagi.', 'error');
  } finally {
    if (seq === routeSeq) {
      routeController = null;
      ui.setRouteBusy(false);
    }
  }
}

function updateGraph() {
  if (!state.start) {
    state.graphVisible = false;
    mapView.setGraph([], []);
    mapView.setGraphVisible(false);
    ui.renderAnalysis({ hasStart: false });
    return;
  }

  const points = [state.start, ...state.destinations];
  const graph = Graph.fromPoints(points);
  const labels = points.map((_, index) => (index === 0 ? 'S' : String(index)));

  const bfs = graph.bfs(0).map((index) => labels[index]);
  const dfs = graph.dfs(0).map((index) => labels[index]);
  const { dist } = graph.dijkstra(0);
  const dijkstra = state.destinations.map((_, offset) => {
    const index = offset + 1;
    return { label: labels[index], distance: formatDistance(dist[index]) };
  });

  const edges = [];
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      edges.push([i, j]);
    }
  }

  mapView.setGraph(points, edges);
  mapView.setGraphVisible(state.graphVisible);
  ui.renderAnalysis({ hasStart: true, bfs, dfs, dijkstra });
}

async function searchPlaces(query) {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(
    query,
  )}`;
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Nominatim HTTP ${response.status}`);
  const data = await response.json();
  return data.map((item) => ({
    name: item.display_name,
    lng: Number(item.lon),
    lat: Number(item.lat),
  }));
}

const threeDBtn = document.getElementById('btn-3d');
threeDBtn?.addEventListener('click', () => {
  const enabled = !mapView.is3D;
  mapView.set3D(enabled);
  threeDBtn.textContent = enabled ? 'Mode 2D' : 'Mode 3D';
});

refresh();

/*tes*/
