/**
 * Safe, idempotent migration adding real geographic coordinate support (Leaflet/OSM)
 * and admin-verified campus paths / building outlines to `campus_locations`.
 *
 * IMPORTANT: Existing location rows are NOT assigned invented per-building lat/lng values.
 * Only the publicly verified campus center of AITAM Tekkali (Wikipedia/OpenStreetMap)
 * is stored in `system_settings` as the default map viewport center.
 */
export function runLeafletMigrations(db) {
  const cols = db.prepare(`PRAGMA table_info(campus_locations)`).all();
  const colNames = new Set(cols.map((c) => c.name));

  if (!colNames.has('latitude')) {
    db.exec(`ALTER TABLE campus_locations ADD COLUMN latitude REAL;`);
  }
  if (!colNames.has('longitude')) {
    db.exec(`ALTER TABLE campus_locations ADD COLUMN longitude REAL;`);
  }
  if (!colNames.has('coordinates_verified')) {
    db.exec(
      `ALTER TABLE campus_locations ADD COLUMN coordinates_verified INTEGER NOT NULL DEFAULT 0 CHECK (coordinates_verified IN (0, 1));`
    );
  }
  if (!colNames.has('department')) {
    db.exec(`ALTER TABLE campus_locations ADD COLUMN department TEXT;`);
  }
  if (!colNames.has('cabin_number')) {
    db.exec(`ALTER TABLE campus_locations ADD COLUMN cabin_number TEXT;`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS campus_map_shapes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      shape_type TEXT NOT NULL CHECK (shape_type IN ('path', 'building')),
      geojson TEXT NOT NULL,
      stroke_color TEXT NOT NULL DEFAULT '#1554A1',
      fill_color TEXT NOT NULL DEFAULT '#2B7DE9',
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Verified campus center from Wikipedia / OpenStreetMap: AITAM Tekkali (18.56599 N, 84.19628 E)
  const insertSetting = db.prepare(
    `INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)`
  );
  insertSetting.run('campus_center_lat', '18.56599');
  insertSetting.run('campus_center_lng', '84.19628');
  insertSetting.run('campus_default_zoom', '17');
}
