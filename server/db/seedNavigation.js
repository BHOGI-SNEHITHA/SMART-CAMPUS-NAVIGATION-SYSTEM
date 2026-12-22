/**
 * Authentic AITAM Tekkali campus locations and walkable pathway graph (1000 x 640 map space).
 * Seeded idempotently so existing edits by admins are never overwritten.
 */
export const SEED_CAMPUS_LOCATIONS = [
  {
    code: 'AITAM-MG-01',
    name: 'Main Gate',
    shortName: 'Main Gate',
    category: 'gate',
    building: 'South Entrance',
    floor: 'Ground Level',
    description: 'Primary campus entrance on K. Kotturu Road with security desk and visitor checkpoint.',
    mapX: 500,
    mapY: 590,
  },
  {
    code: 'AITAM-PKG-01',
    name: 'Student & Visitor Parking Area',
    shortName: 'Parking',
    category: 'parking',
    building: 'South-West Lot',
    floor: 'Ground Level',
    description: 'Dedicated two-wheeler and four-wheeler parking near the Main Gate.',
    mapX: 280,
    mapY: 560,
  },
  {
    code: 'AITAM-ADM-01',
    name: 'Administrative Office',
    shortName: 'Admin Office',
    category: 'admin',
    building: 'Administrative Block',
    floor: 'Ground Floor',
    description: 'Principal office, Registrar, Accounts, Admissions, and Examination Cell.',
    mapX: 500,
    mapY: 465,
  },
  {
    code: 'AITAM-MED-01',
    name: 'Health Centre & First Aid',
    shortName: 'Health Centre',
    category: 'facility',
    building: 'East Entrance Annex',
    floor: 'Ground Floor',
    description: 'On-campus medical care room, nurse station, and emergency first aid.',
    mapX: 735,
    mapY: 540,
  },
  {
    code: 'AITAM-PLZ-01',
    name: 'Central Courtyard Plaza',
    shortName: 'Central Plaza',
    category: 'facility',
    building: 'Central Lawn Hub',
    floor: 'Ground Level',
    description: 'Main campus plaza connecting academic blocks, library, canteen, and auditorium.',
    mapX: 500,
    mapY: 325,
  },
  {
    code: 'AITAM-BLK-A',
    name: 'Academic Block A (BS&H)',
    shortName: 'Block A',
    category: 'academic',
    building: 'Block A',
    floor: 'Ground – 3rd Floor',
    description: 'Basic Sciences & Humanities classrooms, physics/chemistry labs, and first-year wings.',
    mapX: 300,
    mapY: 405,
  },
  {
    code: 'AITAM-BLK-B',
    name: 'Academic Block B (CSE & IT)',
    shortName: 'Block B',
    category: 'academic',
    building: 'Block B',
    floor: 'Ground – 3rd Floor',
    description: 'Computer Science & Engineering and Information Technology classrooms and faculty cabins.',
    mapX: 265,
    mapY: 255,
  },
  {
    code: 'AITAM-BLK-C',
    name: 'Academic Block C (ECE & EEE)',
    shortName: 'Block C',
    category: 'academic',
    building: 'Block C',
    floor: 'Ground – 3rd Floor',
    description: 'Electronics & Communication and Electrical Engineering classrooms and department offices.',
    mapX: 735,
    mapY: 255,
  },
  {
    code: 'AITAM-BLK-D',
    name: 'Academic Block D (MECH & Civil)',
    shortName: 'Block D',
    category: 'academic',
    building: 'Block D',
    floor: 'Ground – 2nd Floor',
    description: 'Mechanical and Civil Engineering lecture halls, drawing halls, and faculty rooms.',
    mapX: 710,
    mapY: 405,
  },
  {
    code: 'AITAM-BLK-E',
    name: 'Academic Block E (AI&ML, DS & Cyber)',
    shortName: 'Block E',
    category: 'academic',
    building: 'Block E',
    floor: 'Ground – 3rd Floor',
    description: 'Emerging technologies block housing CSE (AI&ML), Data Science, and Cyber Security.',
    mapX: 375,
    mapY: 130,
  },
  {
    code: 'AITAM-LIB-01',
    name: 'Central Library',
    shortName: 'Library',
    category: 'library',
    building: 'Knowledge Resource Centre',
    floor: 'Ground – 2nd Floor',
    description: 'AITAM Central Library with reference sections, digital library, journals, and reading halls.',
    mapX: 500,
    mapY: 195,
  },
  {
    code: 'AITAM-CNT-01',
    name: 'Campus Canteen',
    shortName: 'Canteen',
    category: 'canteen',
    building: 'Student Amenities Block',
    floor: 'Ground Floor',
    description: 'Main food court, tiffin centre, tea & coffee kiosk, and shaded student seating.',
    mapX: 645,
    mapY: 120,
  },
  {
    code: 'AITAM-AUD-01',
    name: 'Central Auditorium',
    shortName: 'Auditorium',
    category: 'facility',
    building: 'Convention Centre',
    floor: 'Ground Floor',
    description: 'Air-conditioned auditorium for convocations, technical fests, placements, and seminars.',
    mapX: 870,
    mapY: 325,
  },
  {
    code: 'AITAM-LAB-CSE',
    name: 'CSE Computing & AI Lab',
    shortName: 'CSE / AI Lab',
    category: 'lab',
    building: 'Block B — West Wing',
    floor: '1st Floor',
    description: 'High-speed programming, cloud computing, machine learning, and project development labs.',
    mapX: 125,
    mapY: 220,
  },
  {
    code: 'AITAM-LAB-ECE',
    name: 'ECE VLSI & Embedded Lab',
    shortName: 'ECE Lab',
    category: 'lab',
    building: 'Block C — East Wing',
    floor: '1st Floor',
    description: 'Microprocessors, VLSI design, DSP, IoT, and digital electronics laboratories.',
    mapX: 875,
    mapY: 195,
  },
  {
    code: 'AITAM-LAB-MECH',
    name: 'Mechanical Workshop & CAD Lab',
    shortName: 'Mech Workshop',
    category: 'lab',
    building: 'Workshop Complex',
    floor: 'Ground Floor',
    description: 'Engineering workshop, lathe & welding bay, fluid mechanics, and CAD/CAM simulation lab.',
    mapX: 865,
    mapY: 455,
  },
  {
    code: 'AITAM-SPT-01',
    name: 'Sports Complex & Playground',
    shortName: 'Sports Ground',
    category: 'facility',
    building: 'North-West Grounds',
    floor: 'Ground Level',
    description: 'Cricket & football ground, basketball/volleyball courts, and indoor badminton hall.',
    mapX: 135,
    mapY: 410,
  },
];

/**
 * Bidirectional walkable campus pathways with realistic walking distances in meters.
 */
export const SEED_CAMPUS_EDGES = [
  // South entrance corridor
  ['AITAM-MG-01', 'AITAM-PKG-01', 65, 'Head west along the main entrance driveway toward parking'],
  ['AITAM-MG-01', 'AITAM-ADM-01', 55, 'Walk straight north along Palm Avenue to the Administrative Block'],
  ['AITAM-MG-01', 'AITAM-MED-01', 75, 'Take the paved east entrance walkway toward the Health Centre'],
  ['AITAM-PKG-01', 'AITAM-ADM-01', 70, 'Walk north-east from parking via the student footpath'],
  ['AITAM-PKG-01', 'AITAM-BLK-A', 60, 'Take the west shaded lane toward Academic Block A'],
  ['AITAM-PKG-01', 'AITAM-SPT-01', 90, 'Follow the outer west road to the Sports Complex'],

  // Administrative & inner ring
  ['AITAM-ADM-01', 'AITAM-PLZ-01', 55, 'Pass through the Administrative Arcade straight into Central Plaza'],
  ['AITAM-ADM-01', 'AITAM-BLK-A', 68, 'Walk west along the South Corridor to Block A'],
  ['AITAM-ADM-01', 'AITAM-BLK-D', 72, 'Walk east along the South Corridor to Block D'],
  ['AITAM-MED-01', 'AITAM-BLK-D', 58, 'Walk north along the east sidewalk to Block D'],
  ['AITAM-MED-01', 'AITAM-LAB-MECH', 62, 'Follow the East Service Lane north to the Mechanical Workshop'],

  // Central Plaza hub connections
  ['AITAM-PLZ-01', 'AITAM-BLK-A', 72, 'Head south-west across the courtyard toward Block A'],
  ['AITAM-PLZ-01', 'AITAM-BLK-B', 80, 'Head north-west along the covered walkway to Block B (CSE & IT)'],
  ['AITAM-PLZ-01', 'AITAM-BLK-C', 80, 'Head north-east along the covered walkway to Block C (ECE & EEE)'],
  ['AITAM-PLZ-01', 'AITAM-BLK-D', 74, 'Head south-east across the courtyard toward Block D'],
  ['AITAM-PLZ-01', 'AITAM-LIB-01', 50, 'Walk straight north across the lawn path to Central Library'],

  // Academic outer links
  ['AITAM-BLK-A', 'AITAM-BLK-B', 58, 'Walk north along the West Academic Corridor'],
  ['AITAM-BLK-A', 'AITAM-SPT-01', 60, 'Exit the west gate of Block A to the Sports Complex'],
  ['AITAM-BLK-B', 'AITAM-LAB-CSE', 52, 'Enter Block B West Wing and take the stairs to the 1st Floor'],
  ['AITAM-BLK-B', 'AITAM-BLK-E', 62, 'Take the North-West pathway to Block E (AI&ML / DS)'],
  ['AITAM-BLK-B', 'AITAM-LIB-01', 74, 'Follow the library courtyard walkway east'],

  // North zone (AI Block, Library, Canteen)
  ['AITAM-BLK-E', 'AITAM-LIB-01', 54, 'Walk south-east across the northern garden path to Central Library'],
  ['AITAM-BLK-E', 'AITAM-CNT-01', 85, 'Take the North Ring Road east straight to the Campus Canteen'],
  ['AITAM-LIB-01', 'AITAM-CNT-01', 64, 'Walk north-east past the Reading Lawn to the Campus Canteen'],
  ['AITAM-LIB-01', 'AITAM-BLK-C', 74, 'Follow the east courtyard walkway to Block C (ECE & EEE)'],
  ['AITAM-CNT-01', 'AITAM-BLK-C', 60, 'Walk south from the Canteen along the food court lane to Block C'],
  ['AITAM-CNT-01', 'AITAM-LAB-ECE', 90, 'Follow the North-East corridor directly toward ECE Labs'],

  // East zone (ECE, Labs, Auditorium, Workshop)
  ['AITAM-BLK-C', 'AITAM-LAB-ECE', 50, 'Take the East Wing connector to the ECE VLSI & Embedded Lab'],
  ['AITAM-BLK-C', 'AITAM-AUD-01', 64, 'Head south-east along Convention Avenue to the Auditorium'],
  ['AITAM-BLK-C', 'AITAM-BLK-D', 58, 'Walk south along the East Academic Corridor'],
  ['AITAM-AUD-01', 'AITAM-BLK-D', 65, 'Walk south-west from the Auditorium Plaza to Block D'],
  ['AITAM-AUD-01', 'AITAM-LAB-MECH', 56, 'Walk south past the Auditorium parking bay to the Mechanical Workshop'],
  ['AITAM-BLK-D', 'AITAM-LAB-MECH', 58, 'Walk east through the Mechanical courtyard to the Workshop'],
];

export function seedNavigationData(db) {
  const count = db.prepare('SELECT COUNT(*) AS count FROM campus_locations').get().count;
  if (count > 0) {
    return { locationsInserted: 0, edgesInserted: 0 };
  }

  const insertLoc = db.prepare(`
    INSERT INTO campus_locations
      (code, name, short_name, category, building, floor, description, map_x, map_y, is_qr_enabled, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
  `);

  const insertEdge = db.prepare(`
    INSERT OR IGNORE INTO campus_edges
      (from_location_id, to_location_id, distance_meters, path_notes, is_bidirectional)
    VALUES (?, ?, ?, ?, 1)
  `);

  const codeToId = new Map();
  let locationsInserted = 0;
  let edgesInserted = 0;

  db.exec('BEGIN;');
  try {
    for (const loc of SEED_CAMPUS_LOCATIONS) {
      const res = insertLoc.run(
        loc.code,
        loc.name,
        loc.shortName,
        loc.category,
        loc.building,
        loc.floor,
        loc.description,
        loc.mapX,
        loc.mapY
      );
      codeToId.set(loc.code, Number(res.lastInsertRowid));
      locationsInserted += 1;
    }

    for (const [fromCode, toCode, distance, note] of SEED_CAMPUS_EDGES) {
      const fromId = codeToId.get(fromCode);
      const toId = codeToId.get(toCode);
      if (!fromId || !toId) continue;
      insertEdge.run(fromId, toId, distance, note);
      edgesInserted += 1;
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return { locationsInserted, edgesInserted };
}
