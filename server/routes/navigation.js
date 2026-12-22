import { Router } from 'express';
import QRCode from 'qrcode';
import { getDatabase } from '../db/connection.js';
import { sendQrSignagePdf } from '../utils/exporters.js';
import {
  mapLocationRow,
  mapEdgeRow,
  findShortestRoute,
  normalizeLocationCode,
} from '../utils/navigation.js';

const router = Router();

/**
 * Safely validates and resolves the base URL encoded inside generated QR codes.
 */
export function resolveQrBaseUrl(rawBaseUrl, req) {
  if (typeof rawBaseUrl === 'string' && rawBaseUrl.trim()) {
    try {
      const parsed = new URL(rawBaseUrl.trim());
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Fall back to request host
    }
  }
  const proto = req.protocol || 'http';
  const host = req.get('host') || 'localhost:3001';
  return `${proto}://${host}`;
}

export function buildQrNavigationUrl(baseUrl, locationCode) {
  return `${baseUrl}/navigate?loc=${encodeURIComponent(locationCode)}`;
}

// GET /api/navigation/map — Full active campus map graph (locations + edges + verified shapes + campus center)
router.get('/map', (_req, res) => {
  const db = getDatabase();
  const locations = db
    .prepare(`SELECT * FROM campus_locations WHERE is_active = 1 ORDER BY name ASC`)
    .all()
    .map(mapLocationRow);

  const activeIds = new Set(locations.map((l) => l.id));
  const edges = db
    .prepare(`SELECT * FROM campus_edges ORDER BY id ASC`)
    .all()
    .map(mapEdgeRow)
    .filter((e) => activeIds.has(e.fromLocationId) && activeIds.has(e.toLocationId));

  let shapes = [];
  try {
    shapes = db
      .prepare(`SELECT * FROM campus_map_shapes ORDER BY id ASC`)
      .all()
      .map((s) => {
        let geometry = null;
        try {
          geometry = JSON.parse(s.geojson);
        } catch {
          geometry = null;
        }
        return {
          id: s.id,
          name: s.name,
          shapeType: s.shape_type,
          geometry,
          strokeColor: s.stroke_color,
          fillColor: s.fill_color,
          notes: s.notes || '',
        };
      })
      .filter((s) => s.geometry);
  } catch {
    shapes = [];
  }

  const getSetting = (key, fallback) => {
    const row = db.prepare(`SELECT value FROM system_settings WHERE key = ?`).get(key);
    return row ? row.value : fallback;
  };

  const campusCenter = {
    lat: Number.parseFloat(getSetting('campus_center_lat', '18.56599')),
    lng: Number.parseFloat(getSetting('campus_center_lng', '84.19628')),
    zoom: Number.parseInt(getSetting('campus_default_zoom', '17'), 10),
    source: 'Verified AITAM Tekkali Campus Center (OpenStreetMap / Wikipedia)',
  };

  return res.status(200).json({ locations, edges, shapes, campusCenter });
});

// GET /api/navigation/osm-route — Real OpenStreetMap pedestrian routing via OSRM foot profile
// Never fabricates straight-line walking routes or fake distances/durations.
router.get('/osm-route', async (req, res) => {
  const fromCode = normalizeLocationCode(req.query.from);
  const toCode = normalizeLocationCode(req.query.to);
  const fromLatRaw = req.query.fromLat;
  const fromLngRaw = req.query.fromLng;

  const db = getDatabase();

  let startPoint = null;
  let startMeta = null;
  if (fromCode) {
    const row = db
      .prepare(`SELECT * FROM campus_locations WHERE code = ? AND is_active = 1`)
      .get(fromCode);
    if (!row) {
      return res.status(404).json({ error: `Starting location "${fromCode}" not found.` });
    }
    startMeta = mapLocationRow(row);
    if (startMeta.latitude === null || startMeta.longitude === null) {
      return res.status(422).json({
        code: 'MISSING_COORDINATES',
        error: `Verified latitude/longitude coordinates have not been entered yet for "${startMeta.name}" (${startMeta.code}). An administrator can set them in Admin → Locations & QR Codes.`,
      });
    }
    startPoint = { lat: startMeta.latitude, lng: startMeta.longitude };
  } else if (fromLatRaw !== undefined && fromLngRaw !== undefined) {
    const lat = Number(fromLatRaw);
    const lng = Number(fromLngRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Invalid GPS starting coordinates.' });
    }
    startPoint = { lat, lng };
    startMeta = { name: 'Your Current GPS Position', code: 'GPS' };
  } else {
    return res.status(400).json({ error: 'Provide a starting QR location code or GPS coordinates.' });
  }

  if (!toCode) {
    return res.status(400).json({ error: 'Destination location code ("to") is required.' });
  }

  const destRow = db
    .prepare(`SELECT * FROM campus_locations WHERE code = ? AND is_active = 1`)
    .get(toCode);
  if (!destRow) {
    return res.status(404).json({ error: `Destination "${toCode}" not found.` });
  }
  const destMeta = mapLocationRow(destRow);
  if (destMeta.latitude === null || destMeta.longitude === null) {
    return res.status(422).json({
      code: 'MISSING_COORDINATES',
      error: `Verified latitude/longitude coordinates have not been entered yet for "${destMeta.name}" (${destMeta.code}). An administrator can set them in Admin → Locations & QR Codes.`,
    });
  }

  const routingBase = (
    process.env.ROUTING_API_URL || 'https://routing.openstreetmap.de/routed-foot'
  ).replace(/\/$/, '');

  const url = `${routingBase}/route/v1/foot/${startPoint.lng},${startPoint.lat};${destMeta.longitude},${destMeta.latitude}?overview=full&geometries=geojson&steps=true`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const upstream = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'AITAM-Smart-Campus-System/1.0' },
    });
    clearTimeout(timer);

    if (!upstream.ok) {
      return res.status(502).json({
        code: 'ROUTING_UNAVAILABLE',
        error: `OpenStreetMap walking routing service returned status ${upstream.status}. Please retry shortly.`,
      });
    }

    const data = await upstream.json();
    const route = data?.routes?.[0];
    if (!route || !route.geometry?.coordinates?.length) {
      return res.status(422).json({
        code: 'NO_ROUTE',
        error: 'No walkable OpenStreetMap path could be found between these two coordinates.',
      });
    }

    // Convert GeoJSON [lng, lat] pairs to Leaflet [lat, lng]
    const polyline = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    const steps = [];
    for (const leg of route.legs || []) {
      for (const st of leg.steps || []) {
        const mod = st.maneuver?.modifier ? ` ${st.maneuver.modifier}` : '';
        const type = st.maneuver?.type || 'continue';
        const name = st.name ? ` onto ${st.name}` : '';
        const dist = Math.round(st.distance || 0);
        steps.push({
          instruction: `${type.charAt(0).toUpperCase() + type.slice(1)}${mod}${name}`,
          distanceMeters: dist,
          durationSeconds: Math.round(st.duration || 0),
        });
      }
    }

    return res.status(200).json({
      provider: 'OpenStreetMap Foot Routing (OSRM)',
      start: startMeta,
      destination: destMeta,
      polyline,
      distanceMeters: Math.round(route.distance),
      durationSeconds: Math.round(route.duration),
      steps,
    });
  } catch (err) {
    return res.status(503).json({
      code: 'ROUTING_UNAVAILABLE',
      error:
        err?.name === 'AbortError'
          ? 'OpenStreetMap walking routing request timed out. Please try again.'
          : 'OpenStreetMap walking routing service is currently unreachable from this server.',
    });
  }
});

// GET /api/navigation/locations?q=&category=
router.get('/locations', (req, res) => {
  const db = getDatabase();
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const category =
    typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';

  let rows = db
    .prepare(`SELECT * FROM campus_locations WHERE is_active = 1 ORDER BY name ASC`)
    .all()
    .map(mapLocationRow);

  if (category && category !== 'all') {
    rows = rows.filter((loc) => loc.category === category);
  }
  if (q) {
    rows = rows.filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.shortName.toLowerCase().includes(q) ||
        loc.code.toLowerCase().includes(q) ||
        loc.building.toLowerCase().includes(q) ||
        loc.department.toLowerCase().includes(q) ||
        loc.cabinNumber.toLowerCase().includes(q) ||
        loc.description.toLowerCase().includes(q)
    );
  }

  return res.status(200).json({ locations: rows });
});

// GET /api/navigation/route?from=CODE&to=CODE
router.get('/route', (req, res) => {
  const fromCode = normalizeLocationCode(req.query.from);
  const toCode = normalizeLocationCode(req.query.to);

  if (!fromCode || !toCode) {
    return res.status(400).json({
      error: 'Both starting location ("from") and destination ("to") codes are required.',
    });
  }

  const db = getDatabase();
  const locations = db
    .prepare(`SELECT * FROM campus_locations WHERE is_active = 1`)
    .all()
    .map(mapLocationRow);
  const edges = db.prepare(`SELECT * FROM campus_edges`).all().map(mapEdgeRow);

  const result = findShortestRoute(locations, edges, fromCode, toCode);
  if (result.error) {
    return res.status(result.status || 400).json({ error: result.error });
  }

  return res.status(200).json(result);
});

// GET /api/navigation/locations/:code/qr?format=svg|png|json&baseUrl=...
router.get('/locations/:code/qr', async (req, res) => {
  const code = normalizeLocationCode(req.params.code);
  const db = getDatabase();
  const row = db
    .prepare(`SELECT * FROM campus_locations WHERE code = ? AND is_active = 1`)
    .get(code);

  if (!row) {
    return res.status(404).json({ error: 'Campus location not found.' });
  }

  const location = mapLocationRow(row);
  const baseUrl = resolveQrBaseUrl(req.query.baseUrl, req);
  const qrUrl = buildQrNavigationUrl(baseUrl, location.code);
  const format = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : 'json';

  try {
    if (format === 'svg') {
      const svg = await QRCode.toString(qrUrl, {
        type: 'svg',
        errorCorrectionLevel: 'M',
        margin: 2,
        width: 360,
        color: {
          dark: '#0B2E59',
          light: '#FFFFFF',
        },
      });
      res.setHeader('Content-Type', 'image/svg+xml');
      if (req.query.download === '1') {
        res.setHeader('Content-Disposition', `attachment; filename="${location.code}-QR.svg"`);
      }
      return res.send(svg);
    }

    if (format === 'pdf') {
      return await sendQrSignagePdf(res, location, qrUrl);
    }

    if (format === 'png') {
      const pngBuffer = await QRCode.toBuffer(qrUrl, {
        type: 'png',
        errorCorrectionLevel: 'M',
        margin: 2,
        width: 600,
        color: {
          dark: '#0B2E59',
          light: '#FFFFFF',
        },
      });
      res.setHeader('Content-Type', 'image/png');
      if (req.query.download === '1') {
        res.setHeader('Content-Disposition', `attachment; filename="${location.code}-QR.png"`);
      }
      return res.send(pngBuffer);
    }

    const dataUrl = await QRCode.toDataURL(qrUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 420,
      color: {
        dark: '#0B2E59',
        light: '#FFFFFF',
      },
    });

    return res.status(200).json({
      location,
      qrUrl,
      dataUrl,
    });
  } catch (err) {
    console.error('[qr error]', err?.message || err);
    return res.status(500).json({ error: 'Failed to generate QR code.' });
  }
});

// GET /api/navigation/locations/:code
router.get('/locations/:code', (req, res) => {
  const code = normalizeLocationCode(req.params.code);
  if (!code) {
    return res.status(400).json({ error: 'Invalid location ID.' });
  }

  const db = getDatabase();
  const row = db
    .prepare(`SELECT * FROM campus_locations WHERE code = ? AND is_active = 1`)
    .get(code);

  if (!row) {
    return res.status(404).json({
      error: `No active campus location matches QR code "${code}".`,
    });
  }

  return res.status(200).json({ location: mapLocationRow(row) });
});

export default router;
