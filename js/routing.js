import { CONFIG } from './config.js';

export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '—';
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`;
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const totalSeconds = Math.max(0, Math.round(seconds));
  if (totalSeconds < 60) return `${totalSeconds} detik`;
  const totalMinutes = Math.round(totalSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes} menit`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes ? `${hours} jam ${minutes} menit` : `${hours} jam`;
}

export function buildRouteUrl(points, profile = 'driving') {
  if (!Array.isArray(points) || points.length < 2) {
    throw new Error('Minimal dua titik diperlukan untuk menghitung rute.');
  }

  const coordinates = points
    .map((point) => `${Number(point.lng)},${Number(point.lat)}`)
    .join(';');
  const url = new URL(`${CONFIG.osrmBase}/route/v1/${profile}/${coordinates}`);
  url.searchParams.set('overview', 'full');
  url.searchParams.set('geometries', 'geojson');
  url.searchParams.set('steps', 'false');
  url.searchParams.set('alternatives', 'false');
  return url.toString();
}

export function buildTableUrl(points, profile = 'driving', { sources, destinations } = {}) {
  if (!Array.isArray(points) || points.length < 2) {
    throw new Error('Minimal dua titik diperlukan untuk menghitung matriks jarak.');
  }

  const coordinates = points
    .map((point) => `${Number(point.lng)},${Number(point.lat)}`)
    .join(';');
  const url = new URL(`${CONFIG.osrmBase}/table/v1/${profile}/${coordinates}`);
  url.searchParams.set('annotations', 'distance');
  if (sources) url.searchParams.set('sources', sources.join(';'));
  if (destinations) url.searchParams.set('destinations', destinations.join(';'));
  return url.toString();
}

export function parseTableResponse(payload) {
  if (
    !payload ||
    payload.code !== 'Ok' ||
    !Array.isArray(payload.distances) ||
    !payload.distances.length
  ) {
    throw new Error(`OSRM: ${payload?.code || 'matriks jarak tidak tersedia'}`);
  }

  return payload.distances.map((row) =>
    (Array.isArray(row) ? row : []).map((value) =>
      Number.isFinite(value) ? value : Infinity,
    ),
  );
}

export function parseRouteResponse(payload) {
  if (!payload || payload.code !== 'Ok' || !Array.isArray(payload.routes) || !payload.routes.length) {
    throw new Error(`OSRM: ${payload?.code || 'rute tidak ditemukan'}`);
  }

  const route = payload.routes[0];
  if (!route.geometry?.coordinates?.length) {
    throw new Error('OSRM: geometri rute tidak tersedia.');
  }

  return {
    distance: Number(route.distance) || 0,
    duration: Number(route.duration) || 0,
    geometry: route.geometry,
    legs: (route.legs || []).map((leg) => ({
      distance: Number(leg.distance) || 0,
      duration: Number(leg.duration) || 0,
    })),
  };
}

async function fetchJson(url, { signal } = {}) {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, CONFIG.requestTimeout);
  const onAbort = () => controller.abort();

  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`OSRM HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    if (timedOut) throw new Error('Waktu permintaan OSRM habis.');
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }
}

export async function fetchOrderedRoute(points, options = {}) {
  return parseRouteResponse(await fetchJson(buildRouteUrl(points), options));
}

export async function fetchDistanceMatrix(points, options = {}) {
  return parseTableResponse(await fetchJson(buildTableUrl(points), options));
}

export async function fetchMeetingDistanceMatrix(homes, candidates, options = {}) {
  const points = [...homes, ...candidates];
  const destinations = candidates.map((_, index) => homes.length + index);
  return parseTableResponse(
    await fetchJson(
      buildTableUrl(points, 'driving', {
        sources: homes.map((_, index) => index),
        destinations,
      }),
      options,
    ),
  );
}
