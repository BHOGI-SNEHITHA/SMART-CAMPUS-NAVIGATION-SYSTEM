/**
 * Idempotent Phase 5 & Phase 6 academic & campus location enrichment seed.
 * Zero dummy attendance records are seeded.
 */
export function seedPhase56Data(db) {
  // 1. Institution settings defaults
  const insertSetting = db.prepare(
    `INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)`
  );
  insertSetting.run('faculty_logout_set_offline', 'false');
  insertSetting.run('institution_name', 'Aditya Institute of Technology and Management (AITAM)');
  insertSetting.run('min_attendance_percentage', '75');
  insertSetting.run('active_academic_year', '2026-27');

  // 2. Authentic AITAM Departments
  const departments = [
    ['CSE', 'Computer Science and Engineering', 'Academic Block B', 'Dr. Srinivasa Rao'],
    ['ECE', 'Electronics and Communication Engineering', 'Academic Block C', 'Prof. Anitha Devi'],
    ['EEE', 'Electrical and Electronics Engineering', 'Academic Block C', ''],
    ['IT', 'Information Technology', 'Academic Block B', ''],
    ['MECH', 'Mechanical Engineering', 'Academic Block D', ''],
    ['CE', 'Civil Engineering', 'Academic Block D', ''],
    ['CSE-AIML', 'CSE - Artificial Intelligence & Machine Learning', 'Academic Block E', ''],
    ['CSE-DS', 'CSE - Data Science', 'Academic Block E', ''],
    ['BS&H', 'Basic Sciences and Humanities', 'Academic Block A', ''],
  ];
  const insertDept = db.prepare(`
    INSERT OR IGNORE INTO departments (code, name, building, hod_name, is_active)
    VALUES (?, ?, ?, ?, 1)
  `);
  for (const d of departments) insertDept.run(...d);

  // 3. Academic Years, Semesters & Sections
  db.prepare(`INSERT OR IGNORE INTO academic_years (label, is_current, is_active) VALUES ('2025-26', 0, 1)`).run();
  db.prepare(`INSERT OR IGNORE INTO academic_years (label, is_current, is_active) VALUES ('2026-27', 1, 1)`).run();

  const insertSem = db.prepare(`INSERT OR IGNORE INTO semesters (number, label) VALUES (?, ?)`);
  for (let i = 1; i <= 8; i += 1) {
    insertSem.run(i, `Semester ${i}`);
  }

  const insertSec = db.prepare(`INSERT OR IGNORE INTO sections (name) VALUES (?)`);
  for (const s of ['A', 'B', 'C']) insertSec.run(s);

  // 4. Subjects matching faculty courses
  const subjects = [
    ['CS301', 'Computer Networks', 'Computer Science and Engineering', 3, 6],
    ['CS302', 'Database Management Systems', 'Computer Science and Engineering', 3, 6],
    ['CS303', 'Software Engineering', 'Computer Science and Engineering', 3, 6],
    ['EC301', 'VLSI Design', 'Electronics and Communication Engineering', 3, 6],
    ['EC302', 'Digital Signal Processing', 'Electronics and Communication Engineering', 3, 6],
    ['ME301', 'Thermal Engineering', 'Mechanical Engineering', 3, 6],
  ];
  const insertSub = db.prepare(`
    INSERT OR IGNORE INTO subjects (code, name, department, year_of_study, semester, is_active)
    VALUES (?, ?, ?, ?, ?, 1)
  `);
  for (const sub of subjects) insertSub.run(...sub);

  // 5. Classrooms
  const rooms = [
    ['B-201', 'CSE Lecture Hall 201', 'Academic Block B', '2nd Floor', 65, 'AITAM-BLK-B'],
    ['B-204', 'CSE Lecture Hall & Faculty Wing', 'Academic Block B', '2nd Floor', 60, 'AITAM-BLK-B'],
    ['C-105', 'ECE Lecture Hall 105', 'Academic Block C', '1st Floor', 65, 'AITAM-BLK-C'],
    ['C-108', 'ECE Seminar & Cabin Wing', 'Academic Block C', '1st Floor', 60, 'AITAM-BLK-C'],
    ['D-102', 'Mechanical Lecture Hall 102', 'Academic Block D', '1st Floor', 60, 'AITAM-BLK-D'],
    ['E-201', 'AI&ML Smart Classroom', 'Academic Block E', '2nd Floor', 65, 'AITAM-BLK-E'],
  ];
  const insertRoom = db.prepare(`
    INSERT OR IGNORE INTO classrooms (room_code, name, building, floor, capacity, location_code)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const r of rooms) insertRoom.run(...r);

  // 6. Add Examination Section & Faculty Cabins QR checkpoints to campus_locations if missing
  const extraLocations = [
    {
      code: 'AITAM-EXAM-01',
      name: 'Examination Section',
      shortName: 'Exam Section',
      category: 'admin',
      building: 'Administrative Block — 1st Floor',
      floor: '1st Floor',
      description: 'Controller of Examinations, hall tickets, transcripts, and revaluation desk.',
      mapX: 605,
      mapY: 485,
      connectTo: 'AITAM-ADM-01',
      dist: 35,
      note: 'Take stairs inside Administrative Block to the East Wing',
    },
    {
      code: 'AITAM-CAB-CSE',
      name: 'CSE Faculty Cabins',
      shortName: 'CSE Cabins',
      category: 'facility',
      building: 'Academic Block B — 2nd Floor',
      floor: '2nd Floor',
      description: 'Faculty cabins for Computer Science & Engineering department (B-201 to B-212).',
      mapX: 225,
      mapY: 315,
      connectTo: 'AITAM-BLK-B',
      dist: 25,
      note: 'Take the Block B center staircase to the 2nd floor faculty wing',
    },
  ];

  const findLoc = db.prepare(`SELECT id FROM campus_locations WHERE code = ?`);
  const insertLoc = db.prepare(`
    INSERT OR IGNORE INTO campus_locations
      (code, name, short_name, category, building, floor, description, map_x, map_y, is_qr_enabled, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
  `);
  const insertEdge = db.prepare(`
    INSERT OR IGNORE INTO campus_edges
      (from_location_id, to_location_id, distance_meters, path_notes, is_bidirectional)
    VALUES (?, ?, ?, ?, 1)
  `);

  for (const loc of extraLocations) {
    if (findLoc.get(loc.code)) continue;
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
    const parent = findLoc.get(loc.connectTo);
    if (parent && res.lastInsertRowid) {
      insertEdge.run(Number(res.lastInsertRowid), parent.id, loc.dist, loc.note);
    }
  }
}
