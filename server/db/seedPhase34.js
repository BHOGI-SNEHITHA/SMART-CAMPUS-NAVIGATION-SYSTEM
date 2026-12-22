/**
 * Idempotent Phase 3 & Phase 4 configuration seeding:
 *  - Default institution setting: auto-mark faculty Not Available on logout
 *  - Links existing faculty profiles to their campus_locations code for Phase 2 navigation
 *  - Authorized faculty class/subject assignments (faculty_courses)
 *
 * NOTE: Per institutional rules, NO dummy attendance records or fake face templates are seeded.
 */
export function seedPhase34Config(db) {
  // 1. Institution settings
  db.prepare(
    `INSERT OR IGNORE INTO system_settings (key, value) VALUES ('faculty_logout_set_offline', 'false')`
  ).run();

  // 2. Link faculty cabins to Phase 2 campus map location codes
  const cabinLinks = [
    ['FAC1001', 'AITAM-BLK-B'],
    ['FAC1002', 'AITAM-BLK-C'],
  ];
  const updateCabinCode = db.prepare(`
    UPDATE faculty_profiles
    SET cabin_location_code = ?
    WHERE user_id = (SELECT id FROM users WHERE external_id = ?)
      AND (cabin_location_code IS NULL OR cabin_location_code = '')
  `);
  for (const [facId, locCode] of cabinLinks) {
    updateCabinCode.run(locCode, facId);
  }

  // 3. Seed authorized faculty course assignments (no dummy attendance records!)
  const assignments = [
    {
      facultyExternalId: 'FAC1001',
      subject: 'Computer Networks',
      department: 'Computer Science and Engineering',
      yearOfStudy: 3,
      section: 'A',
      classLabel: 'CSE 3-A • Room B-201',
    },
    {
      facultyExternalId: 'FAC1001',
      subject: 'Database Management Systems',
      department: 'Computer Science and Engineering',
      yearOfStudy: 3,
      section: 'A',
      classLabel: 'CSE 3-A • Room B-204',
    },
    {
      facultyExternalId: 'FAC1002',
      subject: 'VLSI Design',
      department: 'Electronics and Communication Engineering',
      yearOfStudy: 3,
      section: 'B',
      classLabel: 'ECE 3-B • Room C-105',
    },
    {
      facultyExternalId: 'FAC1002',
      subject: 'Digital Signal Processing',
      department: 'Electronics and Communication Engineering',
      yearOfStudy: 3,
      section: 'B',
      classLabel: 'ECE 3-B • Room C-108',
    },
  ];

  const findFaculty = db.prepare(`SELECT id FROM users WHERE external_id = ? AND role = 'faculty'`);
  const insertCourse = db.prepare(`
    INSERT OR IGNORE INTO faculty_courses
      (faculty_user_id, subject, department, year_of_study, section, class_label, is_active)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `);

  let coursesAdded = 0;
  for (const a of assignments) {
    const fac = findFaculty.get(a.facultyExternalId);
    if (!fac) continue;
    const res = insertCourse.run(
      fac.id,
      a.subject,
      a.department,
      a.yearOfStudy,
      a.section,
      a.classLabel
    );
    if (res.changes > 0) coursesAdded += 1;
  }

  return { coursesAdded };
}
