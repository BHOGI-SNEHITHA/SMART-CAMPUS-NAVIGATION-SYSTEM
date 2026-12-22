import { Router } from 'express';
import QRCode from 'qrcode';
import { getDatabase } from '../db/connection.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  ALLOWED_CATEGORIES,
  mapLocationRow,
  mapEdgeRow,
  normalizeLocationCode,
} from '../utils/navigation.js';
import { resolveQrBaseUrl, buildQrNavigationUrl } from './navigation.js';

const router = Router();

// Strictly protect all admin routes
router.use(requireAuth, requireRole('admin'));

function parseCoordinate(value, min, max, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    return null;
  }
  return Math.round(num * 10) / 10;
}

function parseOptionalLatLng(latRaw, lngRaw) {
  const latEmpty = latRaw === undefined || latRaw === null || latRaw === '';
  const lngEmpty = lngRaw === undefined || lngRaw === null || lngRaw === '';
  if (latEmpty && lngEmpty) {
    return { latitude: null, longitude: null, verified: 0 };
  }
  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { error: 'Latitude must be between -90 and 90, and Longitude between -180 and 180.' };
  }
  return {
    latitude: Number(lat.toFixed(7)),
    longitude: Number(lng.toFixed(7)),
    verified: 1,
  };
}

// GET /api/admin/locations — full admin view (active + inactive + edges + shapes + counts)
router.get('/locations', (_req, res) => {
  const db = getDatabase();
  const locations = db
    .prepare(`SELECT * FROM campus_locations ORDER BY category ASC, name ASC`)
    .all()
    .map(mapLocationRow);
  const edges = db
    .prepare(`SELECT * FROM campus_edges ORDER BY id ASC`)
    .all()
    .map(mapEdgeRow);

  let shapes = [];
  try {
    shapes = db
      .prepare(`SELECT * FROM campus_map_shapes ORDER BY id DESC`)
      .all()
      .map((s) => ({
        id: s.id,
        name: s.name,
        shapeType: s.shape_type,
        geojson: s.geojson,
        strokeColor: s.stroke_color,
        fillColor: s.fill_color,
        notes: s.notes || '',
      }));
  } catch {
    shapes = [];
  }

  const edgeCountByLoc = new Map();
  for (const e of edges) {
    edgeCountByLoc.set(e.fromLocationId, (edgeCountByLoc.get(e.fromLocationId) || 0) + 1);
    if (e.isBidirectional) {
      edgeCountByLoc.set(e.toLocationId, (edgeCountByLoc.get(e.toLocationId) || 0) + 1);
    }
  }

  const enriched = locations.map((loc) => ({
    ...loc,
    connectionCount: edgeCountByLoc.get(loc.id) || 0,
  }));

  return res.status(200).json({
    locations: enriched,
    edges,
    shapes,
    summary: {
      totalLocations: locations.length,
      activeLocations: locations.filter((l) => l.isActive).length,
      qrEnabledLocations: locations.filter((l) => l.isActive && l.isQrEnabled).length,
      verifiedCoordinates: locations.filter((l) => l.latitude !== null && l.longitude !== null).length,
      totalPathways: edges.length,
    },
  });
});

// POST /api/admin/locations — add a new campus location (+ optional initial edges)
router.post('/locations', (req, res) => {
  const code = normalizeLocationCode(req.body?.code);
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const shortName =
    typeof req.body?.shortName === 'string' && req.body.shortName.trim()
      ? req.body.shortName.trim()
      : name.slice(0, 22);
  const category =
    typeof req.body?.category === 'string' ? req.body.category.trim().toLowerCase() : '';
  const building = typeof req.body?.building === 'string' ? req.body.building.trim() : '';
  const department = typeof req.body?.department === 'string' ? req.body.department.trim() : '';
  const cabinNumber = typeof req.body?.cabinNumber === 'string' ? req.body.cabinNumber.trim() : '';
  const floor =
    typeof req.body?.floor === 'string' && req.body.floor.trim()
      ? req.body.floor.trim()
      : 'Ground Floor';
  const description =
    typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const mapX = parseCoordinate(req.body?.mapX, 20, 980, 500);
  const mapY = parseCoordinate(req.body?.mapY, 20, 620, 325);
  const geo = parseOptionalLatLng(req.body?.latitude, req.body?.longitude);
  if (geo.error) {
    return res.status(400).json({ error: geo.error });
  }
  const isQrEnabled = req.body?.isQrEnabled === false ? 0 : 1;
  const isActive = req.body?.isActive === false ? 0 : 1;
  const initialConnections = Array.isArray(req.body?.connections) ? req.body.connections : [];

  if (!code || code.length < 3 || code.length > 32) {
    return res.status(400).json({
      error: 'Location ID must be 3–32 characters using letters, numbers, hyphens, or underscores.',
    });
  }
  if (!name || name.length > 100) {
    return res.status(400).json({ error: 'Please provide a valid location name (max 100 chars).' });
  }
  if (!ALLOWED_CATEGORIES.has(category)) {
    return res.status(400).json({ error: 'Please select a valid location category.' });
  }
  if (mapX === null || mapY === null) {
    return res
      .status(400)
      .json({ error: 'Please choose valid map coordinates (X: 20–980, Y: 20–620).' });
  }

  const db = getDatabase();
  const exists = db.prepare('SELECT id FROM campus_locations WHERE code = ?').get(code);
  if (exists) {
    return res.status(409).json({
      error: `A location with ID "${code}" already exists. Location IDs must be unique.`,
    });
  }

  db.exec('BEGIN;');
  try {
    const result = db
      .prepare(
        `INSERT INTO campus_locations
          (code, name, short_name, category, building, department, cabin_number, floor, description, map_x, map_y, latitude, longitude, coordinates_verified, is_qr_enabled, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        code,
        name,
        shortName.slice(0, 30),
        category,
        building.slice(0, 80),
        department.slice(0, 80),
        cabinNumber.slice(0, 40),
        floor.slice(0, 50),
        description.slice(0, 300),
        mapX,
        mapY,
        geo.latitude,
        geo.longitude,
        geo.verified,
        isQrEnabled,
        isActive
      );

    const newId = Number(result.lastInsertRowid);

    const insertEdge = db.prepare(
      `INSERT OR IGNORE INTO campus_edges
        (from_location_id, to_location_id, distance_meters, path_notes, is_bidirectional)
       VALUES (?, ?, ?, ?, 1)`
    );

    for (const conn of initialConnections) {
      const targetId = Number(conn?.toLocationId);
      const distance = Number(conn?.distanceMeters);
      if (!Number.isInteger(targetId) || targetId === newId) continue;
      if (!Number.isFinite(distance) || distance <= 0) continue;
      const targetRow = db.prepare('SELECT id FROM campus_locations WHERE id = ?').get(targetId);
      if (!targetRow) continue;
      const note =
        typeof conn?.pathNotes === 'string' ? conn.pathNotes.trim().slice(0, 180) : '';
      insertEdge.run(newId, targetId, Math.round(distance), note);
    }

    db.exec('COMMIT;');
    const created = db.prepare('SELECT * FROM campus_locations WHERE id = ?').get(newId);
    return res.status(201).json({ location: mapLocationRow(created) });
  } catch (err) {
    db.exec('ROLLBACK;');
    console.error('[admin create location]', err?.message || err);
    return res.status(500).json({ error: 'Could not save campus location.' });
  }
});

// PUT /api/admin/locations/:id — update existing campus location
router.put('/locations/:id', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid location record ID.' });
  }

  const db = getDatabase();
  const existing = db.prepare('SELECT * FROM campus_locations WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Campus location not found.' });
  }

  const code =
    req.body?.code !== undefined ? normalizeLocationCode(req.body.code) : existing.code;
  const name =
    typeof req.body?.name === 'string' ? req.body.name.trim() : existing.name;
  const shortName =
    typeof req.body?.shortName === 'string' && req.body.shortName.trim()
      ? req.body.shortName.trim()
      : existing.short_name;
  const category =
    typeof req.body?.category === 'string'
      ? req.body.category.trim().toLowerCase()
      : existing.category;
  const building =
    typeof req.body?.building === 'string' ? req.body.building.trim() : existing.building;
  const department =
    typeof req.body?.department === 'string' ? req.body.department.trim() : existing.department || '';
  const cabinNumber =
    typeof req.body?.cabinNumber === 'string' ? req.body.cabinNumber.trim() : existing.cabin_number || '';
  const floor =
    typeof req.body?.floor === 'string' && req.body.floor.trim()
      ? req.body.floor.trim()
      : existing.floor;
  const description =
    typeof req.body?.description === 'string'
      ? req.body.description.trim()
      : existing.description;
  const mapX = parseCoordinate(req.body?.mapX, 20, 980, existing.map_x);
  const mapY = parseCoordinate(req.body?.mapY, 20, 620, existing.map_y);
  const geo =
    req.body?.latitude !== undefined || req.body?.longitude !== undefined
      ? parseOptionalLatLng(req.body?.latitude, req.body?.longitude)
      : {
          latitude: existing.latitude,
          longitude: existing.longitude,
          verified: existing.coordinates_verified,
        };
  if (geo.error) {
    return res.status(400).json({ error: geo.error });
  }
  const isQrEnabled =
    req.body?.isQrEnabled !== undefined
      ? req.body.isQrEnabled
        ? 1
        : 0
      : existing.is_qr_enabled;
  const isActive =
    req.body?.isActive !== undefined ? (req.body.isActive ? 1 : 0) : existing.is_active;

  if (!code || code.length < 3 || code.length > 32) {
    return res.status(400).json({ error: 'Location ID must be 3–32 characters.' });
  }
  if (!name || name.length > 100) {
    return res.status(400).json({ error: 'Location name is required (max 100 chars).' });
  }
  if (!ALLOWED_CATEGORIES.has(category)) {
    return res.status(400).json({ error: 'Invalid location category.' });
  }
  if (mapX === null || mapY === null) {
    return res.status(400).json({ error: 'Invalid map coordinates.' });
  }

  const conflict = db
    .prepare('SELECT id FROM campus_locations WHERE code = ? AND id != ?')
    .get(code, id);
  if (conflict) {
    return res.status(409).json({
      error: `Another location already uses ID "${code}".`,
    });
  }

  db.prepare(
    `UPDATE campus_locations
     SET code = ?, name = ?, short_name = ?, category = ?, building = ?, department = ?, cabin_number = ?, floor = ?,
         description = ?, map_x = ?, map_y = ?, latitude = ?, longitude = ?, coordinates_verified = ?, is_qr_enabled = ?, is_active = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    code,
    name,
    shortName.slice(0, 30),
    category,
    (building || '').slice(0, 80),
    (department || '').slice(0, 80),
    (cabinNumber || '').slice(0, 40),
    floor.slice(0, 50),
    (description || '').slice(0, 300),
    mapX,
    mapY,
    geo.latitude,
    geo.longitude,
    geo.verified,
    isQrEnabled,
    isActive,
    id
  );

  const updated = db.prepare('SELECT * FROM campus_locations WHERE id = ?').get(id);
  return res.status(200).json({ location: mapLocationRow(updated) });
});

// DELETE /api/admin/locations/:id
router.delete('/locations/:id', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid location record ID.' });
  }

  const db = getDatabase();
  const existing = db.prepare('SELECT id, name FROM campus_locations WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Campus location not found.' });
  }

  db.prepare('DELETE FROM campus_locations WHERE id = ?').run(id);
  return res.status(200).json({ message: `Deleted "${existing.name}" and its connected pathways.` });
});

// POST /api/admin/edges — create a walkable pathway between two locations
router.post('/edges', (req, res) => {
  const fromLocationId = Number.parseInt(req.body?.fromLocationId, 10);
  const toLocationId = Number.parseInt(req.body?.toLocationId, 10);
  const distanceMeters = Number.parseInt(req.body?.distanceMeters, 10);
  const pathNotes =
    typeof req.body?.pathNotes === 'string' ? req.body.pathNotes.trim().slice(0, 180) : '';
  const isBidirectional = req.body?.isBidirectional === false ? 0 : 1;

  if (!Number.isInteger(fromLocationId) || !Number.isInteger(toLocationId)) {
    return res.status(400).json({ error: 'Select both starting and ending locations.' });
  }
  if (fromLocationId === toLocationId) {
    return res.status(400).json({ error: 'A pathway cannot connect a location to itself.' });
  }
  if (!Number.isInteger(distanceMeters) || distanceMeters <= 0 || distanceMeters > 5000) {
    return res.status(400).json({ error: 'Distance must be between 1 and 5000 meters.' });
  }

  const db = getDatabase();
  const fromRow = db.prepare('SELECT id FROM campus_locations WHERE id = ?').get(fromLocationId);
  const toRow = db.prepare('SELECT id FROM campus_locations WHERE id = ?').get(toLocationId);
  if (!fromRow || !toRow) {
    return res.status(404).json({ error: 'Selected locations do not exist.' });
  }

  const duplicate = db
    .prepare(
      `SELECT id FROM campus_edges
       WHERE (from_location_id = ? AND to_location_id = ?)
          OR (from_location_id = ? AND to_location_id = ?)`
    )
    .get(fromLocationId, toLocationId, toLocationId, fromLocationId);

  if (duplicate) {
    return res.status(409).json({ error: 'A pathway already exists between these two locations.' });
  }

  const result = db
    .prepare(
      `INSERT INTO campus_edges (from_location_id, to_location_id, distance_meters, path_notes, is_bidirectional)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(fromLocationId, toLocationId, distanceMeters, pathNotes, isBidirectional);

  const created = db
    .prepare('SELECT * FROM campus_edges WHERE id = ?')
    .get(Number(result.lastInsertRowid));
  return res.status(201).json({ edge: mapEdgeRow(created) });
});

// DELETE /api/admin/edges/:id
router.delete('/edges/:id', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid pathway ID.' });
  }

  const db = getDatabase();
  const resInfo = db.prepare('DELETE FROM campus_edges WHERE id = ?').run(id);
  if (resInfo.changes === 0) {
    return res.status(404).json({ error: 'Pathway not found.' });
  }

  return res.status(200).json({ message: 'Pathway removed.' });
});

// GET /api/admin/qr-batch?baseUrl=... — generate scannable QR codes for all QR-enabled locations
router.get('/qr-batch', async (req, res) => {
  const db = getDatabase();
  const locations = db
    .prepare(
      `SELECT * FROM campus_locations
       WHERE is_active = 1 AND is_qr_enabled = 1
       ORDER BY category ASC, name ASC`
    )
    .all()
    .map(mapLocationRow);

  const baseUrl = resolveQrBaseUrl(req.query.baseUrl, req);

  try {
    const items = await Promise.all(
      locations.map(async (location) => {
        const qrUrl = buildQrNavigationUrl(baseUrl, location.code);
        const dataUrl = await QRCode.toDataURL(qrUrl, {
          errorCorrectionLevel: 'M',
          margin: 2,
          width: 320,
          color: {
            dark: '#0B2E59',
            light: '#FFFFFF',
          },
        });
        return { location, qrUrl, dataUrl };
      })
    );

    return res.status(200).json({ baseUrl, items });
  } catch (err) {
    console.error('[qr batch error]', err?.message || err);
    return res.status(500).json({ error: 'Failed to generate printable QR batch.' });
  }
});

// POST /api/admin/shapes — add verified campus path (LineString) or building outline (Polygon)
router.post('/shapes', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const shapeType = req.body?.shapeType === 'building' ? 'building' : 'path';
  const strokeColor =
    typeof req.body?.strokeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.strokeColor)
      ? req.body.strokeColor
      : shapeType === 'building'
        ? '#0B2E59'
        : '#1554A1';
  const fillColor =
    typeof req.body?.fillColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.fillColor)
      ? req.body.fillColor
      : '#2B7DE9';
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 200) : '';

  if (!name) {
    return res.status(400).json({ error: 'Shape name is required.' });
  }

  let geometry;
  try {
    geometry =
      typeof req.body?.geojson === 'string' ? JSON.parse(req.body.geojson) : req.body?.geojson;
  } catch {
    return res.status(400).json({ error: 'Invalid GeoJSON geometry payload.' });
  }

  if (!geometry || !geometry.type || !Array.isArray(geometry.coordinates)) {
    return res.status(400).json({
      error: 'GeoJSON must include "type" ("LineString" or "Polygon") and "coordinates".',
    });
  }

  const db = getDatabase();
  const info = db
    .prepare(
      `INSERT INTO campus_map_shapes (name, shape_type, geojson, stroke_color, fill_color, notes)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(name, shapeType, JSON.stringify(geometry), strokeColor, fillColor, notes);

  return res.status(201).json({ id: Number(info.lastInsertRowid), name, shapeType });
});

// DELETE /api/admin/shapes/:id
router.delete('/shapes/:id', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid shape ID.' });
  getDatabase().prepare(`DELETE FROM campus_map_shapes WHERE id = ?`).run(id);
  return res.status(200).json({ message: 'Campus map shape removed.' });
});

export default router;
