import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { getDatabase, closeDatabase } from './connection.js';
import { initializeSchema } from './schema.js';
import { runMigrations } from './migrations.js';
import { runPhase56Migrations } from './migrationsPhase56.js';
import { seedNavigationData } from './seedNavigation.js';
import { seedPhase34Config } from './seedPhase34.js';
import { seedPhase56Data } from './seedPhase56.js';
import { runVisitorMigrations } from './migrationsVisitor.js';
import { runLeafletMigrations } from './migrationsLeaflet.js';
import { hashPassword } from '../utils/security.js';

/**
 * Initial administrator bootstrap account.
 * Student and faculty accounts are created exclusively through the Admin Panel
 * (/admin/students and /admin/faculty).
 */
export const DEV_SEED_ACCOUNTS = [
  {
    externalId: 'ADMIN001',
    role: 'admin',
    password: 'Admin@123',
    fullName: 'Campus Administrator',
    email: 'admin@aitam.edu.in',
    department: 'Campus Administration & Smart Systems',
  },
];

export function seedDatabase(db) {
  const findUserStmt = db.prepare('SELECT id FROM users WHERE external_id = ?');
  const insertUserStmt = db.prepare(`
    INSERT INTO users (external_id, role, password_hash, full_name, email, department)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertStudentStmt = db.prepare(`
    INSERT INTO student_profiles (user_id, roll_number, program, year_of_study, semester, section)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertFacultyStmt = db.prepare(`
    INSERT INTO faculty_profiles (user_id, designation, cabin_number, building, floor, availability_status, status_note)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  let inserted = 0;

  db.exec('BEGIN');
  try {
    for (const account of DEV_SEED_ACCOUNTS) {
      const existing = findUserStmt.get(account.externalId);
      if (existing) {
        continue;
      }

      const passwordHash = hashPassword(account.password);
      const result = insertUserStmt.run(
        account.externalId,
        account.role,
        passwordHash,
        account.fullName,
        account.email,
        account.department
      );
      const userId = Number(result.lastInsertRowid);

      if (account.role === 'student' && account.studentProfile) {
        const sp = account.studentProfile;
        insertStudentStmt.run(
          userId,
          sp.rollNumber,
          sp.program,
          sp.yearOfStudy,
          sp.semester,
          sp.section
        );
      } else if (account.role === 'faculty' && account.facultyProfile) {
        const fp = account.facultyProfile;
        insertFacultyStmt.run(
          userId,
          fp.designation,
          fp.cabinNumber,
          fp.building,
          fp.floor,
          fp.availabilityStatus,
          fp.statusNote
        );
      }
      inserted += 1;
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return inserted;
}

// Allow direct execution via `npm run db:seed`
const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const db = getDatabase();
  initializeSchema(db);
  runMigrations(db);
  runPhase56Migrations(db);
  const count = seedDatabase(db);
  const navStats = seedNavigationData(db);
  const p34Stats = seedPhase34Config(db);
  seedPhase56Data(db);
  runVisitorMigrations(db);
  runLeafletMigrations(db);
  console.log(
    `Database schema ready. Seeded ${count} new account(s), ${navStats.locationsInserted} campus location(s), ${navStats.edgesInserted} pathway(s), ${p34Stats.coursesAdded} course assignment(s).`
  );
  closeDatabase();
}
