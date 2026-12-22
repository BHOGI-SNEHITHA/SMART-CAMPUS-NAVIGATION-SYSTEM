/**
 * Campus shortest-path routing engine (Dijkstra's algorithm) & location helpers.
 */

export const WALKING_SPEED_METERS_PER_MIN = 72;

export const ALLOWED_CATEGORIES = new Set([
  'gate',
  'academic',
  'library',
  'canteen',
  'admin',
  'lab',
  'parking',
  'facility',
]);

export function mapLocationRow(row) {
  if (!row) return null;
  const lat = row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null;
  const lng = row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null;
  const hasCoords =
    lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng);
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    shortName: row.short_name,
    category: row.category,
    building: row.building || '',
    department: row.department || '',
    cabinNumber: row.cabin_number || '',
    floor: row.floor || 'Ground Floor',
    description: row.description || '',
    mapX: Number(row.map_x),
    mapY: Number(row.map_y),
    latitude: hasCoords ? lat : null,
    longitude: hasCoords ? lng : null,
    coordinatesVerified: Boolean(hasCoords && row.coordinates_verified),
    isQrEnabled: Boolean(row.is_qr_enabled),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapEdgeRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    fromLocationId: row.from_location_id,
    toLocationId: row.to_location_id,
    distanceMeters: Number(row.distance_meters),
    pathNotes: row.path_notes || '',
    isBidirectional: Boolean(row.is_bidirectional),
  };
}

function getCardinalDirection(fromX, fromY, toX, toY) {
  const dx = toX - fromX;
  const dy = fromY - toY; // SVG Y grows downward, so invert for north
  if (Math.hypot(dx, dy) < 1) return 'ahead';
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angleDeg >= -22.5 && angleDeg < 22.5) return 'east';
  if (angleDeg >= 22.5 && angleDeg < 67.5) return 'north-east';
  if (angleDeg >= 67.5 && angleDeg < 112.5) return 'north';
  if (angleDeg >= 112.5 && angleDeg < 157.5) return 'north-west';
  if (angleDeg >= 157.5 || angleDeg < -157.5) return 'west';
  if (angleDeg >= -157.5 && angleDeg < -112.5) return 'south-west';
  if (angleDeg >= -112.5 && angleDeg < -67.5) return 'south';
  return 'south-east';
}

/**
 * Normalizes a unique QR location code (e.g. "aitam-mg-01" -> "AITAM-MG-01").
 */
export function normalizeLocationCode(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

/**
 * Computes shortest walkable route between two active campus locations using Dijkstra.
 */
export function findShortestRoute(locations, edges, fromCode, toCode) {
  const byId = new Map();
  const byCode = new Map();

  for (const loc of locations) {
    if (!loc.isActive) continue;
    byId.set(loc.id, loc);
    byCode.set(loc.code.toUpperCase(), loc);
  }

  const start = byCode.get(normalizeLocationCode(fromCode));
  const end = byCode.get(normalizeLocationCode(toCode));

  if (!start || !end) {
    return { error: 'One or both selected campus locations could not be found.', status: 404 };
  }

  if (start.id === end.id) {
    return {
      start,
      destination: end,
      stops: [start],
      segments: [],
      totalDistanceMeters: 0,
      estimatedWalkMinutes: 0,
      instructions: [`You are already at ${end.name} (${end.code}).`],
    };
  }

  // Build weighted adjacency list
  const adj = new Map();
  for (const loc of byId.values()) {
    adj.set(loc.id, []);
  }

  for (const edge of edges) {
    if (!byId.has(edge.fromLocationId) || !byId.has(edge.toLocationId)) continue;
    adj.get(edge.fromLocationId).push({
      to: edge.toLocationId,
      weight: edge.distanceMeters,
      note: edge.pathNotes,
    });
    if (edge.isBidirectional) {
      adj.get(edge.toLocationId).push({
        to: edge.fromLocationId,
        weight: edge.distanceMeters,
        note: edge.pathNotes,
      });
    }
  }

  // Dijkstra's algorithm
  const dist = new Map();
  const prev = new Map();
  const visited = new Set();

  for (const id of byId.keys()) {
    dist.set(id, Infinity);
  }
  dist.set(start.id, 0);

  while (visited.size < byId.size) {
    let current = null;
    let best = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < best) {
        best = d;
        current = id;
      }
    }

    if (current === null || best === Infinity) break;
    if (current === end.id) break;

    visited.add(current);

    for (const neighbor of adj.get(current) || []) {
      if (visited.has(neighbor.to)) continue;
      const candidate = best + neighbor.weight;
      if (candidate < dist.get(neighbor.to)) {
        dist.set(neighbor.to, candidate);
        prev.set(neighbor.to, { fromId: current, weight: neighbor.weight, note: neighbor.note });
      }
    }
  }

  if (dist.get(end.id) === Infinity) {
    return {
      error: `No walkable pathway currently connects ${start.name} to ${end.name}. Please ask an administrator to add a pathway edge.`,
      status: 422,
    };
  }

  // Reconstruct path
  const stops = [];
  const segments = [];
  let cursor = end.id;

  while (cursor !== start.id) {
    const loc = byId.get(cursor);
    stops.unshift(loc);
    const step = prev.get(cursor);
    const fromLoc = byId.get(step.fromId);
    const direction = getCardinalDirection(fromLoc.mapX, fromLoc.mapY, loc.mapX, loc.mapY);
    segments.unshift({
      fromId: fromLoc.id,
      fromCode: fromLoc.code,
      fromName: fromLoc.name,
      toId: loc.id,
      toCode: loc.code,
      toName: loc.name,
      distanceMeters: step.weight,
      direction,
      note: step.note || `Proceed ${direction} toward ${loc.shortName}`,
    });
    cursor = step.fromId;
  }
  stops.unshift(start);

  const totalDistanceMeters = dist.get(end.id);
  const estimatedWalkMinutes = Math.max(
    1,
    Math.ceil(totalDistanceMeters / WALKING_SPEED_METERS_PER_MIN)
  );

  const instructions = [
    `Start at ${start.name} (${start.code}) — scanned QR checkpoint.`,
    ...segments.map(
      (seg, idx) =>
        `Step ${idx + 1}: Head ${seg.direction} to ${seg.toName} (${seg.distanceMeters} m)${
          seg.note ? ` — ${seg.note}` : ''
        }.`
    ),
    `Arrive at ${end.name}${end.floor ? ` (${end.floor})` : ''}.`,
  ];

  return {
    start,
    destination: end,
    stops,
    segments,
    totalDistanceMeters,
    estimatedWalkMinutes,
    instructions,
  };
}
