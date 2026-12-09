import { fetchMeetingDistanceMatrix } from './routing.js';

export function generateMeetingCandidates(homes, divisions = 4) {
  if (homes.length < 2) throw new Error('Minimal dua rumah diperlukan untuk mencari titik temu.');

  const lats = homes.map((home) => home.lat);
  const lngs = homes.map((home) => home.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const candidates = new Map();

  for (let row = 0; row <= divisions; row += 1) {
    for (let column = 0; column <= divisions; column += 1) {
      const lat = minLat + ((maxLat - minLat) * row) / divisions;
      const lng = minLng + ((maxLng - minLng) * column) / divisions;
      candidates.set(`${lat.toFixed(6)},${lng.toFixed(6)}`, {
        id: `candidate-${row}-${column}`,
        name: 'Kandidat titik temu',
        lat,
        lng,
      });
    }
  }

  const center = {
    lat: lats.reduce((sum, lat) => sum + lat, 0) / lats.length,
    lng: lngs.reduce((sum, lng) => sum + lng, 0) / lngs.length,
  };
  candidates.set(`${center.lat.toFixed(6)},${center.lng.toFixed(6)}`, {
    id: 'candidate-center',
    name: 'Kandidat titik temu',
    ...center,
  });

  return [...candidates.values()];
}

export function selectFairMeetingPoint(candidates, distances) {
  let best = null;

  candidates.forEach((location, index) => {
    const legs = distances.map((row) => row[index]);
    if (!legs.length || legs.some((distance) => !Number.isFinite(distance))) return;

    const maxDistance = Math.max(...legs);
    const spread = maxDistance - Math.min(...legs);
    const totalDistance = legs.reduce((sum, distance) => sum + distance, 0);
    if (
      !best ||
      maxDistance < best.maxDistance ||
      (maxDistance === best.maxDistance && spread < best.spread) ||
      (maxDistance === best.maxDistance &&
        spread === best.spread &&
        totalDistance < best.totalDistance)
    ) {
      best = { location, distances: legs, maxDistance, spread, totalDistance };
    }
  });

  if (!best) throw new Error('Tidak ada kandidat titik temu yang terhubung melalui jalan.');
  return best;
}

export async function findFairMeetingPoint(homes, options = {}) {
  if (homes.length !== 3) throw new Error('Pilih tepat tiga rumah untuk mencari titik temu.');
  const candidates = generateMeetingCandidates(homes);
  const distances = await fetchMeetingDistanceMatrix(homes, candidates, options);
  return selectFairMeetingPoint(candidates, distances);
}
