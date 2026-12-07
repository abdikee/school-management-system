/**
 * create-dashboard-credentials.ts
 *
 * Creates one login account for every dashboard role in School of Marvel Asella.
 * Run with:
 *   cd backend
 *   cp .env.local .env   # if not already done
 *   npx ts-node --project tsconfig.json prisma/create-dashboard-credentials.ts
 *
 * All accounts are created with status ACTIVE and emailVerified = true so they
 * can log in immediately without any email step.
 */

import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const SCHOOL_ID = 'school-marvel-asella';
const SALT_ROUNDS = 10;

// ─── Credential definitions ──────────────────────────────────────────────────
// Every role that has a dashboard gets one account.
// Passwords follow the pattern  Role@Marvel2026  (easy to remember, still strong).
const accounts: Array<{
  role: UserRole;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  note: string;
}> = [
  {
    role: UserRole.SUPER_ADMIN,
    email: 'superadmin@marvelasella.edu.et',
    password: 'SuperAdmin@Marvel2026',
    firstName: 'System',
    lastName: 'Administrator',
    phone: '+251-911-000-001',
    note: 'Full platform access — manage users, settings, audit log, integrations',
  },
  {
    role: UserRole.ADMIN,
    email: 'admin@marvelasella.edu.et',
    password: 'Admin@Marvel2026',
    firstName: 'School',
    lastName: 'Admin',
    phone: '+251-911-000-002',
    note: 'School-level administration — users, academic years, finance overview',
  },
  {
    role: UserRole.PRINCIPAL,
    email: 'principal@marvelasella.edu.et',
    password: 'Principal@Marvel2026',
    firstName: 'Abiy',
    lastName: 'Teshome',
    phone: '+251-911-000-003',
    note: 'School principal — attendance, academic performance, approvals, activity',
  },
  {
    role: UserRole.VICE_PRINCIPAL,
    email: 'vp@marvelasella.edu.et',
    password: 'VicePrincipal@Marvel2026',
    firstName: 'Meron',
    lastName: 'Alemu',
    phone: '+251-911-000-004',
    note: 'Vice principal — discipline, delegated approvals, attendance monitoring',
  },
  {
    role: UserRole.ACADEMIC_DIRECTOR,
    email: 'academic@marvelasella.edu.et',
    password: 'Academic@Marvel2026',
    firstName: 'Biruk',
    lastName: 'Haile',
    phone: '+251-911-000-005',
    note: 'Academic director — marks, results, class/subject averages, promotion',
  },
  {
    role: UserRole.REGISTRAR,
    email: 'registrar@marvelasella.edu.et',
    password: 'Registrar@Marvel2026',
    firstName: 'Hana',
    lastName: 'Worku',
    phone: '+251-911-000-006',
    note: 'Registrar — admissions, enrollment, transfers, withdrawals, guardians',
  },
  {
    role: UserRole.EXAM_COORDINATOR,
    email: 'examcoord@marvelasella.edu.et',
    password: 'ExamCoord@Marvel2026',
    firstName: 'Yonas',
    lastName: 'Bekele',
    phone: '+251-911-000-007',
    note: 'Exam coordinator — examinations, schedules, marks entry, review queue',
  },
  {
    role: UserRole.DEPARTMENT_HEAD,
    email: 'depthead@marvelasella.edu.et',
    password: 'DeptHead@Marvel2026',
    firstName: 'Tigist',
    lastName: 'Kebede',
    phone: '+251-911-000-008',
    note: 'Department head — subjects, teacher assignments, subject-level results',
  },
  {
    role: UserRole.TEACHER,
    email: 'teacher@marvelasella.edu.et',
    password: 'Teacher@Marvel2026',
    firstName: 'Leul',
    lastName: 'Mekonnen',
    phone: '+251-911-000-009',
    note: 'Teacher — classes, attendance, marks entry, assessments, assignments',
  },
  {
    role: UserRole.HOMEROOM_TEACHER,
    email: 'homeroom@marvelasella.edu.et',
    password: 'Homeroom@Marvel2026',
    firstName: 'Selamawit',
    lastName: 'Girma',
    phone: '+251-911-000-010',
    note: 'Homeroom teacher — class attendance, corrections, student performance',
  },
  {
    role: UserRole.ACCOUNTANT,
    email: 'accountant@marvelasella.edu.et',
    password: 'Accountant@Marvel2026',
    firstName: 'Ermias',
    lastName: 'Tadesse',
    phone: '+251-911-000-011',
    note: 'Accountant — fee structures, invoices, monthly revenue, refunds',
  },
  {
    role: UserRole.CASHIER,
    email: 'cashier@marvelasella.edu.et',
    password: 'Cashier@Marvel2026',
    firstName: 'Rahel',
    lastName: 'Solomon',
    phone: '+251-911-000-012',
    note: 'Cashier — daily collections, payments, receipts, invoice lookup',
  },
  {
    role: UserRole.HR_OFFICER,
    email: 'hr@marvelasella.edu.et',
    password: 'HROfficer@Marvel2026',
    firstName: 'Kidist',
    lastName: 'Tesfaye',
    phone: '+251-911-000-013',
    note: 'HR officer — staff attendance, leave requests, employee records',
  },
  {
    role: UserRole.LIBRARIAN,
    email: 'librarian@marvelasella.edu.et',
    password: 'Librarian@Marvel2026',
    firstName: 'Natnael',
    lastName: 'Ayele',
    phone: '+251-911-000-014',
    note: 'Librarian — book catalog, loans, overdue items, fines',
  },
  {
    role: UserRole.GUIDANCE_COUNSELOR,
    email: 'counselor@marvelasella.edu.et',
    password: 'Counselor@Marvel2026',
    firstName: 'Bethlehem',
    lastName: 'Mamo',
    phone: '+251-911-000-015',
    note: 'Guidance counselor — cases, interventions, referrals, follow-ups',
  },
  {
    role: UserRole.STUDENT,
    email: 'student@marvelasella.edu.et',
    password: 'Student@Marvel2026',
    firstName: 'Demo',
    lastName: 'Student',
    phone: '+251-911-000-016',
    note: 'Student — attendance, results, assignments, exams, fees, announcements',
  },
  {
    role: UserRole.PARENT,
    email: 'parent@marvelasella.edu.et',
    password: 'Parent@Marvel2026',
    firstName: 'Demo',
    lastName: 'Parent',
    phone: '+251-911-000-017',
    note: 'Parent — children overview, attendance, results, fees, communication',
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function padEnd(str: string, len: number): string {
  return str.length >= len ? str : str + ' '.repeat(len - str.length);
}

async function ensureStudentProfile(userId: string): Promise<void> {
  const existing = await prisma.student.findUnique({ where: { userId } });
  if (existing) return;

  const grade = await prisma.gradeLevel.findFirst({
    where: { schoolId: SCHOOL_ID },
    orderBy: { order: 'asc' },
  });

  await prisma.student.create({
    data: {
      userId,
      studentId: 'STU-DEMO-9999',
      dateOfBirth: new Date('2010-01-01'),
      gender: 'MALE',
      gradeLevelId: grade?.id,
    },
  });
}

async function ensureParentProfile(userId: string): Promise<void> {
  const existing = await prisma.parent.findUnique({ where: { userId } });
  if (existing) return;
  await prisma.parent.create({ data: { userId } });
}

async function ensureTeacherProfile(userId: string, employeeId: string): Promise<void> {
  const existing = await prisma.teacher.findUnique({ where: { userId } });
  if (existing) return;
  await prisma.teacher.create({
    data: {
      userId,
      employeeId,
      hireDate: new Date('2024-09-01'),
      taughtSubjects: [],
    },
  });
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n╔══════════════════════════════════════════════════════════════════╗');
  console.log('║   Creating dashboard credentials — School of Marvel Asella        ║');
  console.log('╚══════════════════════════════════════════════════════════════════╝\n');

  const school = await prisma.school.findUnique({ where: { id: SCHOOL_ID } });
  if (!school) {
    console.error(`\n❌  School "${SCHOOL_ID}" not found.\n`);
    console.error('    Run  npx ts-node prisma/create-school.ts  first, then re-run this script.\n');
    process.exit(1);
  }

  console.log(`📍  School: ${school.name}\n`);

  const created: typeof accounts = [];
  const updated: typeof accounts = [];
  const failed: Array<{ account: typeof accounts[0]; error: string }> = [];

  for (const account of accounts) {
    try {
      const passwordHash = await bcrypt.hash(account.password, SALT_ROUNDS);

      const existing = await prisma.user.findUnique({ where: { email: account.email } });

      const user = await prisma.user.upsert({
        where: { email: account.email },
        create: {
          email: account.email,
          passwordHash,
          firstName: account.firstName,
          lastName: account.lastName,
          phone: account.phone,
          role: account.role,
          status: 'ACTIVE',
          emailVerified: true,
          schoolId: SCHOOL_ID,
        },
        update: {
          passwordHash,
          firstName: account.firstName,
          lastName: account.lastName,
          phone: account.phone,
          role: account.role,
          status: 'ACTIVE',
          emailVerified: true,
          schoolId: SCHOOL_ID,
        },
      });

      // Create role-specific profile records where required
      if (account.role === UserRole.STUDENT) {
        await ensureStudentProfile(user.id);
      } else if (account.role === UserRole.PARENT) {
        await ensureParentProfile(user.id);
      } else if (
        account.role === UserRole.TEACHER ||
        account.role === UserRole.HOMEROOM_TEACHER ||
        account.role === UserRole.DEPARTMENT_HEAD
      ) {
        // Use a demo employee ID based on role
        const empIdMap: Partial<Record<UserRole, string>> = {
          [UserRole.TEACHER]: 'EMP-DEMO-0009',
          [UserRole.HOMEROOM_TEACHER]: 'EMP-DEMO-0010',
          [UserRole.DEPARTMENT_HEAD]: 'EMP-DEMO-0008',
        };
        await ensureTeacherProfile(user.id, empIdMap[account.role] ?? 'EMP-DEMO-0000');
      }

      if (existing) {
        updated.push(account);
        console.log(`  ♻️   Updated  ${padEnd(account.role, 20)}  ${account.email}`);
      } else {
        created.push(account);
        console.log(`  ✅  Created  ${padEnd(account.role, 20)}  ${account.email}`);
      }
    } catch (err: any) {
      failed.push({ account, error: err?.message ?? String(err) });
      console.error(`  ❌  Failed   ${padEnd(account.role, 20)}  ${account.email}  →  ${err?.message ?? err}`);
    }
  }

  // ─── Summary ───────────────────────────────────────────────────────────────

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  console.log(`  Created  ${created.length}   Updated  ${updated.length}   Failed  ${failed.length}`);
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  if (failed.length > 0) {
    console.log('⚠️   Some accounts could not be created:\n');
    for (const { account, error } of failed) {
      console.log(`    ${account.role}: ${error}`);
    }
    console.log('');
  }

  // ─── Credential table ──────────────────────────────────────────────────────

  console.log('╔══════════════════════════════════════════════════════════════════════════════════════════════╗');
  console.log('║                        LOGIN CREDENTIALS — SCHOOL OF MARVEL ASELLA                          ║');
  console.log('╠══════════════════════╦══════════════════════════════════════════╦══════════════════════════╣');
  console.log('║ ROLE                 ║ EMAIL                                    ║ PASSWORD                 ║');
  console.log('╠══════════════════════╬══════════════════════════════════════════╬══════════════════════════╣');

  for (const account of accounts) {
    const isFailed = failed.some((f) => f.account.email === account.email);
    const prefix = isFailed ? '✗' : ' ';
    const role = padEnd(account.role, 20);
    const email = padEnd(account.email, 40);
    const pwd = padEnd(account.password, 24);
    console.log(`║ ${prefix}${role} ║ ${email} ║ ${pwd} ║`);
  }

  console.log('╚══════════════════════╩══════════════════════════════════════════╩══════════════════════════╝');
  console.log('');
  console.log('  Login URL: http://localhost:5173/login  (or your configured frontend URL)');
  console.log('');
  console.log('  Notes:');
  console.log('  • All accounts are ACTIVE with email verification bypassed — log in immediately.');
  console.log('  • The STUDENT and PARENT demo accounts have minimal profile data.');
  console.log('    For realistic data use existing seeded students/parents from add-students-parents.ts.');
  console.log('  • Re-running this script is safe — it uses upsert and resets passwords.');
  console.log('');
}

main()
  .catch((err) => {
    console.error('\n❌  Fatal error:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
