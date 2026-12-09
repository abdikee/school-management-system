import { PrismaClient, UserRole, UserStatus, Gender, Term, StreamType, SubjectCategory, AcademicYearStatus, SemesterStatus, EnrollmentStatus, AttendanceSessionStatus, AttendanceStatus, PaymentMethod, InvoiceStatus, FeeFrequency, EmployeeStatus, EmploymentType, AssignmentWorkflowStatus, TimetableStatus, ClassroomType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting comprehensive database seed...');

  // Hash password for demo users
  const hashedPassword = await bcrypt.hash('password123', 10);

  // ============================================
  // 1. PERMISSIONS & ROLE PERMISSIONS
  // ============================================
  const permissions = [
    ['audit.read', 'Read authenticated activity records'],
    ['user.manage', 'Manage users and account credentials'],
    ['finance.manage', 'Manage finance configuration and records'],
    ['finance.payment.record', 'Record finance payments'],
    ['academic.manage', 'Manage academic structures'],
    ['attendance.manage', 'Manage attendance records'],
    ['marks.manage', 'Manage assessment marks'],
    ['results.approve', 'Approve academic results'],
    ['admission.manage', 'Manage admission applications'],
    ['enrollment.manage', 'Manage student enrollment'],
    ['timetable.manage', 'Manage timetables'],
    ['library.manage', 'Manage library resources'],
    ['discipline.manage', 'Manage discipline records'],
    ['counseling.manage', 'Manage counseling cases'],
    ['hr.manage', 'Manage HR and staff records'],
    ['inventory.manage', 'Manage inventory'],
    ['file.manage', 'Manage file uploads'],
    ['announcement.manage', 'Manage announcements'],
    ['examination.manage', 'Manage examinations'],
    ['promotion.manage', 'Manage student promotions'],
    ['report.view', 'View reports'],
    ['parent.portal', 'Access parent portal'],
    ['student.portal', 'Access student portal'],
  ] as const;

  const permissionRecords = await Promise.all(
    permissions.map(([key, description]) =>
      prisma.permission.upsert({
        where: { key },
        update: { description },
        create: { key, description },
      }),
    ),
  );

  const adminPermissionKeys = new Set(permissions.map(([key]) => key));
  const teacherPermissionKeys = new Set([
    'attendance.manage',
    'marks.manage',
    'timetable.manage',
    'examination.manage',
  ]);
  const cashierPermissionKeys = new Set([
    'finance.payment.record',
    'finance.manage',
  ]);
  const academicAdminPermissionKeys = new Set([
    'academic.manage',
    'attendance.manage',
    'marks.manage',
    'results.approve',
    'admission.manage',
    'enrollment.manage',
    'timetable.manage',
    'examination.manage',
    'promotion.manage',
    'report.view',
  ]);
  const financeAdminPermissionKeys = new Set([
    'finance.manage',
    'finance.payment.record',
    'report.view',
  ]);
  const registrarPermissionKeys = new Set([
    'academic.manage',
    'user.manage',
    'admission.manage',
    'enrollment.manage',
    'report.view',
  ]);
  const hrPermissionKeys = new Set([
    'user.manage',
    'hr.manage',
    'report.view',
  ]);
  const librarianPermissionKeys = new Set([
    'library.manage',
    'report.view',
  ]);
  const counselorPermissionKeys = new Set([
    'counseling.manage',
    'report.view',
  ]);
  const departmentHeadPermissionKeys = new Set([
    'academic.manage',
    'attendance.manage',
    'marks.manage',
    'timetable.manage',
    'examination.manage',
    'report.view',
  ]);
  const examCoordinatorPermissionKeys = new Set([
    'examination.manage',
    'results.approve',
    'marks.manage',
    'report.view',
  ]);

  const rolePermissionKeys: Record<UserRole, Set<string>> = {
    SUPER_ADMIN: adminPermissionKeys,
    ADMIN: adminPermissionKeys,
    PRINCIPAL: academicAdminPermissionKeys,
    VICE_PRINCIPAL: academicAdminPermissionKeys,
    ACADEMIC_DIRECTOR: academicAdminPermissionKeys,
    REGISTRAR: registrarPermissionKeys,
    EXAM_COORDINATOR: examCoordinatorPermissionKeys,
    DEPARTMENT_HEAD: departmentHeadPermissionKeys,
    TEACHER: teacherPermissionKeys,
    HOMEROOM_TEACHER: teacherPermissionKeys,
    ACCOUNTANT: financeAdminPermissionKeys,
    CASHIER: cashierPermissionKeys,
    HR_OFFICER: hrPermissionKeys,
    LIBRARIAN: librarianPermissionKeys,
    GUIDANCE_COUNSELOR: counselorPermissionKeys,
    STUDENT: new Set(['student.portal']),
    PARENT: new Set(['parent.portal']),
  };

  for (const permission of permissionRecords) {
    for (const role of Object.values(UserRole)) {
      const shouldGrant = rolePermissionKeys[role].has(permission.key);
      if (shouldGrant) {
        await prisma.rolePermission.upsert({
          where: {
            role_permissionId: {
              role,
              permissionId: permission.id,
            },
          },
          update: {},
          create: {
            role,
            permissionId: permission.id,
          },
        });
      } else {
        await prisma.rolePermission.deleteMany({
          where: { role, permissionId: permission.id },
        });
      }
    }
  }

  console.log('✅ Permissions and role-permissions configured');

  // ============================================
  // 2. SCHOOL & ACADEMIC STRUCTURE
  // ============================================
  
  // Create school
  const school = await prisma.school.upsert({
    where: { id: 'clx0000000000000000000001' },
    update: {},
    create: {
      id: 'clx0000000000000000000001',
      name: 'Addis Ababa Secondary School',
      address: 'Bole Subcity, Addis Ababa, Ethiopia',
      phone: '+25111234567',
      email: 'info@aass.edu.et',
      website: 'https://aass.edu.et',
      academicYearStart: 2024,
      academicYearEnd: 2025,
      timezone: 'Africa/Addis_Ababa',
      currency: 'ETB',
    },
  });

  console.log('✅ School created:', school.name);

  // Create Academic Year
  const academicYear = await prisma.academicYear.upsert({
    where: { id: 'clx0000000000000000000002' },
    update: {},
    create: {
      id: 'clx0000000000000000000002',
      name: '2024-2025',
      startDate: new Date('2024-09-01'),
      endDate: new Date('2025-06-30'),
      isCurrent: true,
      status: AcademicYearStatus.ACTIVE,
      schoolId: school.id,
    },
  });

  console.log('✅ Academic Year created:', academicYear.name);

  // Create Semesters
  const semester1 = await prisma.semester.upsert({
    where: { id: 'clx0000000000000000000003' },
    update: {},
    create: {
      id: 'clx0000000000000000000003',
      academicYearId: academicYear.id,
      name: 'SEMESTER_1',
      startDate: new Date('2024-09-01'),
      endDate: new Date('2025-01-31'),
      status: SemesterStatus.ACTIVE,
    },
  });

  const semester2 = await prisma.semester.upsert({
    where: { id: 'clx0000000000000000000004' },
    update: {},
    create: {
      id: 'clx0000000000000000000004',
      academicYearId: academicYear.id,
      name: 'SEMESTER_2',
      startDate: new Date('2025-02-01'),
      endDate: new Date('2025-06-30'),
      status: SemesterStatus.DRAFT,
    },
  });

  console.log('✅ Semesters created');

  // Create Grade Levels (Grade 9-12)
  const gradeLevels = await Promise.all([
    prisma.gradeLevel.upsert({
      where: { id: 'clx0000000000000000000010' },
      update: {},
      create: { id: 'clx0000000000000000000010', name: 'Grade 9', order: 9, schoolId: school.id },
    }),
    prisma.gradeLevel.upsert({
      where: { id: 'clx0000000000000000000011' },
      update: {},
      create: { id: 'clx0000000000000000000011', name: 'Grade 10', order: 10, schoolId: school.id },
    }),
    prisma.gradeLevel.upsert({
      where: { id: 'clx0000000000000000000012' },
      update: {},
      create: { id: 'clx0000000000000000000012', name: 'Grade 11', order: 11, schoolId: school.id },
    }),
    prisma.gradeLevel.upsert({
      where: { id: 'clx0000000000000000000013' },
      update: {},
      create: { id: 'clx0000000000000000000013', name: 'Grade 12', order: 12, schoolId: school.id },
    }),
  ]);

  console.log('✅ Grade levels created');

  // Create Departments
  const departments = await Promise.all([
    prisma.department.upsert({
      where: { id: 'clx0000000000000000000020' },
      update: {},
      create: { id: 'clx0000000000000000000020', name: 'Science', code: 'SCI', schoolId: school.id },
    }),
    prisma.department.upsert({
      where: { id: 'clx0000000000000000000021' },
      update: {},
      create: { id: 'clx0000000000000000000021', name: 'Mathematics', code: 'MATH', schoolId: school.id },
    }),
    prisma.department.upsert({
      where: { id: 'clx0000000000000000000022' },
      update: {},
      create: { id: 'clx0000000000000000000022', name: 'Languages', code: 'LANG', schoolId: school.id },
    }),
    prisma.department.upsert({
      where: { id: 'clx0000000000000000000023' },
      update: {},
      create: { id: 'clx0000000000000000000023', name: 'Social Sciences', code: 'SOC', schoolId: school.id },
    }),
    prisma.department.upsert({
      where: { id: 'clx0000000000000000000024' },
      update: {},
      create: { id: 'clx0000000000000000000024', name: 'Business & Economics', code: 'BUS', schoolId: school.id },
    }),
    prisma.department.upsert({
      where: { id: 'clx0000000000000000000025' },
      update: {},
      create: { id: 'clx0000000000000000000025', name: 'Arts & Physical Education', code: 'ART', schoolId: school.id },
    }),
  ]);

  console.log('✅ Departments created');

  // Create Subjects
  const subjectsData = [
    // Grade 9
    { name: 'Mathematics 9', code: 'MATH9', gradeLevelId: gradeLevels[0].id, departmentId: departments[1].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'English 9', code: 'ENG9', gradeLevelId: gradeLevels[0].id, departmentId: departments[2].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Amharic 9', code: 'AMH9', gradeLevelId: gradeLevels[0].id, departmentId: departments[2].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Physics 9', code: 'PHY9', gradeLevelId: gradeLevels[0].id, departmentId: departments[0].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Chemistry 9', code: 'CHEM9', gradeLevelId: gradeLevels[0].id, departmentId: departments[0].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Biology 9', code: 'BIO9', gradeLevelId: gradeLevels[0].id, departmentId: departments[0].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Geography 9', code: 'GEO9', gradeLevelId: gradeLevels[0].id, departmentId: departments[3].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'History 9', code: 'HIST9', gradeLevelId: gradeLevels[0].id, departmentId: departments[3].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Civics 9', code: 'CIV9', gradeLevelId: gradeLevels[0].id, departmentId: departments[3].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Physical Education 9', code: 'PE9', gradeLevelId: gradeLevels[0].id, departmentId: departments[5].id, isCore: false, category: SubjectCategory.ELECTIVE },
    { name: 'Art 9', code: 'ART9', gradeLevelId: gradeLevels[0].id, departmentId: departments[5].id, isCore: false, category: SubjectCategory.ELECTIVE },
    { name: 'ICT 9', code: 'ICT9', gradeLevelId: gradeLevels[0].id, departmentId: departments[0].id, isCore: false, category: SubjectCategory.ELECTIVE },

    // Grade 10
    { name: 'Mathematics 10', code: 'MATH10', gradeLevelId: gradeLevels[1].id, departmentId: departments[1].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'English 10', code: 'ENG10', gradeLevelId: gradeLevels[1].id, departmentId: departments[2].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Amharic 10', code: 'AMH10', gradeLevelId: gradeLevels[1].id, departmentId: departments[2].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Physics 10', code: 'PHY10', gradeLevelId: gradeLevels[1].id, departmentId: departments[0].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Chemistry 10', code: 'CHEM10', gradeLevelId: gradeLevels[1].id, departmentId: departments[0].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Biology 10', code: 'BIO10', gradeLevelId: gradeLevels[1].id, departmentId: departments[0].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Geography 10', code: 'GEO10', gradeLevelId: gradeLevels[1].id, departmentId: departments[3].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'History 10', code: 'HIST10', gradeLevelId: gradeLevels[1].id, departmentId: departments[3].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Civics 10', code: 'CIV10', gradeLevelId: gradeLevels[1].id, departmentId: departments[3].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Physical Education 10', code: 'PE10', gradeLevelId: gradeLevels[1].id, departmentId: departments[5].id, isCore: false, category: SubjectCategory.ELECTIVE },
    { name: 'Art 10', code: 'ART10', gradeLevelId: gradeLevels[1].id, departmentId: departments[5].id, isCore: false, category: SubjectCategory.ELECTIVE },
    { name: 'ICT 10', code: 'ICT10', gradeLevelId: gradeLevels[1].id, departmentId: departments[0].id, isCore: false, category: SubjectCategory.ELECTIVE },

    // Grade 11
    { name: 'Mathematics 11', code: 'MATH11', gradeLevelId: gradeLevels[2].id, departmentId: departments[1].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'English 11', code: 'ENG11', gradeLevelId: gradeLevels[2].id, departmentId: departments[2].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Amharic 11', code: 'AMH11', gradeLevelId: gradeLevels[2].id, departmentId: departments[2].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Physics 11', code: 'PHY11', gradeLevelId: gradeLevels[2].id, departmentId: departments[0].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Chemistry 11', code: 'CHEM11', gradeLevelId: gradeLevels[2].id, departmentId: departments[0].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Biology 11', code: 'BIO11', gradeLevelId: gradeLevels[2].id, departmentId: departments[0].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Geography 11', code: 'GEO11', gradeLevelId: gradeLevels[2].id, departmentId: departments[3].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'History 11', code: 'HIST11', gradeLevelId: gradeLevels[2].id, departmentId: departments[3].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Economics 11', code: 'ECO11', gradeLevelId: gradeLevels[2].id, departmentId: departments[4].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Business Studies 11', code: 'BUS11', gradeLevelId: gradeLevels[2].id, departmentId: departments[4].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Technical Drawing 11', code: 'TD11', gradeLevelId: gradeLevels[2].id, departmentId: departments[0].id, isCore: false, category: SubjectCategory.ELECTIVE },

    // Grade 12
    { name: 'Mathematics 12', code: 'MATH12', gradeLevelId: gradeLevels[3].id, departmentId: departments[1].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'English 12', code: 'ENG12', gradeLevelId: gradeLevels[3].id, departmentId: departments[2].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Amharic 12', code: 'AMH12', gradeLevelId: gradeLevels[3].id, departmentId: departments[2].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Physics 12', code: 'PHY12', gradeLevelId: gradeLevels[3].id, departmentId: departments[0].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Chemistry 12', code: 'CHEM12', gradeLevelId: gradeLevels[3].id, departmentId: departments[0].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Biology 12', code: 'BIO12', gradeLevelId: gradeLevels[3].id, departmentId: departments[0].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Geography 12', code: 'GEO12', gradeLevelId: gradeLevels[3].id, departmentId: departments[3].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'History 12', code: 'HIST12', gradeLevelId: gradeLevels[3].id, departmentId: departments[3].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Economics 12', code: 'ECO12', gradeLevelId: gradeLevels[3].id, departmentId: departments[4].id, isCore: true, category: SubjectCategory.CORE },
    { name: 'Business Studies 12', code: 'BUS12', gradeLevelId: gradeLevels[3].id, departmentId: departments[4].id, isCore: true, category: SubjectCategory.CORE },
  ];

  const subjects = await Promise.all(
    subjectsData.map((s, i) =>
      prisma.subject.upsert({
        where: { id: `clx0000000000000000000${100 + i}` },
        update: {},
        create: { id: `clx0000000000000000000${100 + i}`, ...s },
      })
    )
  );

  console.log('✅ Subjects created:', subjects.length);

  // Create Streams for Grade 11-12
  const streams = await Promise.all([
    prisma.stream.upsert({
      where: { id: 'clx0000000000000000000300' },
      update: {},
      create: { id: 'clx0000000000000000000300', name: 'Natural Science', code: 'SCI', type: StreamType.SCIENCE, gradeLevelId: gradeLevels[2].id, schoolId: school.id, isActive: true, maxStudents: 40 },
    }),
    prisma.stream.upsert({
      where: { id: 'clx0000000000000000000301' },
      update: {},
      create: { id: 'clx0000000000000000000301', name: 'Social Science', code: 'SOC', type: StreamType.SOCIAL_SCIENCE, gradeLevelId: gradeLevels[2].id, schoolId: school.id, isActive: true, maxStudents: 40 },
    }),
    prisma.stream.upsert({
      where: { id: 'clx0000000000000000000302' },
      update: {},
      create: { id: 'clx0000000000000000000302', name: 'Business & Economics', code: 'BUS', type: StreamType.BUSINESS, gradeLevelId: gradeLevels[2].id, schoolId: school.id, isActive: true, maxStudents: 40 },
    }),
    prisma.stream.upsert({
      where: { id: 'clx0000000000000000000303' },
      update: {},
      create: { id: 'clx0000000000000000000303', name: 'Natural Science', code: 'SCI', type: StreamType.SCIENCE, gradeLevelId: gradeLevels[3].id, schoolId: school.id, isActive: true, maxStudents: 40 },
    }),
    prisma.stream.upsert({
      where: { id: 'clx0000000000000000000304' },
      update: {},
      create: { id: 'clx0000000000000000000304', name: 'Social Science', code: 'SOC', type: StreamType.SOCIAL_SCIENCE, gradeLevelId: gradeLevels[3].id, schoolId: school.id, isActive: true, maxStudents: 40 },
    }),
    prisma.stream.upsert({
      where: { id: 'clx0000000000000000000305' },
      update: {},
      create: { id: 'clx0000000000000000000305', name: 'Business & Economics', code: 'BUS', type: StreamType.BUSINESS, gradeLevelId: gradeLevels[3].id, schoolId: school.id, isActive: true, maxStudents: 40 },
    }),
  ]);

  console.log('✅ Streams created');

  // Create Classes for each grade level
  const classes = await Promise.all([
    // Grade 9 classes
    prisma.class.upsert({ where: { id: 'clx0000000000000000000400' }, update: {}, create: { id: 'clx0000000000000000000400', name: '9A', gradeLevelId: gradeLevels[0].id, academicYearId: academicYear.id, capacity: 40, room: 'Room 101' } }),
    prisma.class.upsert({ where: { id: 'clx0000000000000000000401' }, update: {}, create: { id: 'clx0000000000000000000401', name: '9B', gradeLevelId: gradeLevels[0].id, academicYearId: academicYear.id, capacity: 40, room: 'Room 102' } }),
    prisma.class.upsert({ where: { id: 'clx0000000000000000000402' }, update: {}, create: { id: 'clx0000000000000000000402', name: '9C', gradeLevelId: gradeLevels[0].id, academicYearId: academicYear.id, capacity: 40, room: 'Room 103' } }),
    // Grade 10 classes
    prisma.class.upsert({ where: { id: 'clx0000000000000000000403' }, update: {}, create: { id: 'clx0000000000000000000403', name: '10A', gradeLevelId: gradeLevels[1].id, academicYearId: academicYear.id, capacity: 40, room: 'Room 201' } }),
    prisma.class.upsert({ where: { id: 'clx0000000000000000000404' }, update: {}, create: { id: 'clx0000000000000000000404', name: '10B', gradeLevelId: gradeLevels[1].id, academicYearId: academicYear.id, capacity: 40, room: 'Room 202' } }),
    prisma.class.upsert({ where: { id: 'clx0000000000000000000405' }, update: {}, create: { id: 'clx0000000000000000000405', name: '10C', gradeLevelId: gradeLevels[1].id, academicYearId: academicYear.id, capacity: 40, room: 'Room 203' } }),
    // Grade 11 classes
    prisma.class.upsert({ where: { id: 'clx0000000000000000000406' }, update: {}, create: { id: 'clx0000000000000000000406', name: '11Sci-A', gradeLevelId: gradeLevels[2].id, academicYearId: academicYear.id, capacity: 40, room: 'Room 301' } }),
    prisma.class.upsert({ where: { id: 'clx0000000000000000000407' }, update: {}, create: { id: 'clx0000000000000000000407', name: '11Soc-A', gradeLevelId: gradeLevels[2].id, academicYearId: academicYear.id, capacity: 40, room: 'Room 302' } }),
    prisma.class.upsert({ where: { id: 'clx0000000000000000000408' }, update: {}, create: { id: 'clx0000000000000000000408', name: '11Bus-A', gradeLevelId: gradeLevels[2].id, academicYearId: academicYear.id, capacity: 40, room: 'Room 303' } }),
    // Grade 12 classes
    prisma.class.upsert({ where: { id: 'clx0000000000000000000409' }, update: {}, create: { id: 'clx0000000000000000000409', name: '12Sci-A', gradeLevelId: gradeLevels[3].id, academicYearId: academicYear.id, capacity: 40, room: 'Room 401' } }),
    prisma.class.upsert({ where: { id: 'clx0000000000000000000410' }, update: {}, create: { id: 'clx0000000000000000000410', name: '12Soc-A', gradeLevelId: gradeLevels[3].id, academicYearId: academicYear.id, capacity: 40, room: 'Room 402' } }),
    prisma.class.upsert({ where: { id: 'clx0000000000000000000411' }, update: {}, create: { id: 'clx0000000000000000000411', name: '12Bus-A', gradeLevelId: gradeLevels[3].id, academicYearId: academicYear.id, capacity: 40, room: 'Room 403' } }),
  ]);

  console.log('✅ Classes created:', classes.length);

  // ============================================
  // 3. CREATE USERS FOR ALL ROLES
  // ============================================

  const userData = [
    // SUPER_ADMIN
    { email: 'superadmin@school.com', firstName: 'Super', lastName: 'Admin', role: UserRole.SUPER_ADMIN, phone: '+251911000001' },
    // ADMIN
    { email: 'admin@school.com', firstName: 'Admin', lastName: 'User', role: UserRole.ADMIN, phone: '+251911000002' },
    // PRINCIPAL
    { email: 'principal@school.com', firstName: 'Dr. Abebe', lastName: 'Kebede', role: UserRole.PRINCIPAL, phone: '+251911000003' },
    // VICE_PRINCIPAL
    { email: 'viceprincipal@school.com', firstName: 'Aster', lastName: 'Tadesse', role: UserRole.VICE_PRINCIPAL, phone: '+251911000004' },
    // ACADEMIC_DIRECTOR
    { email: 'academicdirector@school.com', firstName: 'Tewodros', lastName: 'Gebre', role: UserRole.ACADEMIC_DIRECTOR, phone: '+251911000005' },
    // REGISTRAR
    { email: 'registrar@school.com', firstName: 'Meron', lastName: 'Hailu', role: UserRole.REGISTRAR, phone: '+251911000006' },
    // EXAM_COORDINATOR
    { email: 'examcoordinator@school.com', firstName: 'Solomon', lastName: 'Bekele', role: UserRole.EXAM_COORDINATOR, phone: '+251911000007' },
    // DEPARTMENT_HEAD (Science)
    { email: 'depthead_sci@school.com', firstName: 'Dr. Helen', lastName: 'Mekonnen', role: UserRole.DEPARTMENT_HEAD, phone: '+251911000008' },
    // DEPARTMENT_HEAD (Math)
    { email: 'depthead_math@school.com', firstName: 'Prof. Daniel', lastName: 'Assefa', role: UserRole.DEPARTMENT_HEAD, phone: '+251911000009' },
    // TEACHERS (10 teachers)
    { email: 'teacher_math@school.com', firstName: 'Samuel', lastName: 'Tesfaye', role: UserRole.TEACHER, phone: '+251911000010' },
    { email: 'teacher_physics@school.com', firstName: 'Rahel', lastName: 'Girma', role: UserRole.TEACHER, phone: '+251911000011' },
    { email: 'teacher_chem@school.com', firstName: 'Dawit', lastName: 'Lemma', role: UserRole.TEACHER, phone: '+251911000012' },
    { email: 'teacher_bio@school.com', firstName: 'Eden', lastName: 'Worku', role: UserRole.TEACHER, phone: '+251911000013' },
    { email: 'teacher_eng@school.com', firstName: 'Mekdes', lastName: 'Yohannes', role: UserRole.TEACHER, phone: '+251911000014' },
    { email: 'teacher_amh@school.com', firstName: 'Tesfaye', lastName: 'Bekele', role: UserRole.TEACHER, phone: '+251911000015' },
    { email: 'teacher_geo@school.com', firstName: 'Hana', lastName: 'Mulugeta', role: UserRole.TEACHER, phone: '+251911000016' },
    { email: 'teacher_hist@school.com', firstName: 'Bereket', lastName: 'Hailu', role: UserRole.TEACHER, phone: '+251911000017' },
    { email: 'teacher_econ@school.com', firstName: 'Liya', lastName: 'Assefa', role: UserRole.TEACHER, phone: '+251911000018' },
    { email: 'teacher_bus@school.com', firstName: 'Nathan', lastName: 'Gebre', role: UserRole.TEACHER, phone: '+251911000019' },
    // HOMEROOM_TEACHERS
    { email: 'homeroom_9a@school.com', firstName: 'Abeba', lastName: 'Kassa', role: UserRole.HOMEROOM_TEACHER, phone: '+251911000020' },
    { email: 'homeroom_10a@school.com', firstName: 'Kalkidan', lastName: 'Teshome', role: UserRole.HOMEROOM_TEACHER, phone: '+251911000021' },
    { email: 'homeroom_11sci@school.com', firstName: 'Yonas', lastName: 'Mengistu', role: UserRole.HOMEROOM_TEACHER, phone: '+251911000022' },
    { email: 'homeroom_12sci@school.com', firstName: 'Sara', lastName: 'Abebe', role: UserRole.HOMEROOM_TEACHER, phone: '+251911000023' },
    // ACCOUNTANT
    { email: 'accountant@school.com', firstName: 'Fitsum', lastName: 'Tekle', role: UserRole.ACCOUNTANT, phone: '+251911000024' },
    // CASHIER
    { email: 'cashier@school.com', firstName: 'Betelhem', lastName: 'Gebre', role: UserRole.CASHIER, phone: '+251911000025' },
    // HR_OFFICER
    { email: 'hrofficer@school.com', firstName: 'Mulu', lastName: 'Getachew', role: UserRole.HR_OFFICER, phone: '+251911000026' },
    // LIBRARIAN
    { email: 'librarian@school.com', firstName: 'Tsion', lastName: 'Alemu', role: UserRole.LIBRARIAN, phone: '+251911000027' },
    // GUIDANCE_COUNSELOR
    { email: 'counselor@school.com', firstName: 'Dr. Yared', lastName: 'Mamo', role: UserRole.GUIDANCE_COUNSELOR, phone: '+251911000028' },
    // STUDENTS (20 students across grades)
    { email: 'student1@school.com', firstName: 'Abel', lastName: 'Tadesse', role: UserRole.STUDENT, phone: '+251921000001' },
    { email: 'student2@school.com', firstName: 'Beza', lastName: 'Girma', role: UserRole.STUDENT, phone: '+251921000002' },
    { email: 'student3@school.com', firstName: 'Caleb', lastName: 'Hailu', role: UserRole.STUDENT, phone: '+251921000003' },
    { email: 'student4@school.com', firstName: 'Dagmawi', lastName: 'Mulugeta', role: UserRole.STUDENT, phone: '+251921000004' },
    { email: 'student5@school.com', firstName: 'Eleni', lastName: 'Assefa', role: UserRole.STUDENT, phone: '+251921000005' },
    { email: 'student6@school.com', firstName: 'Fikir', lastName: 'Bekele', role: UserRole.STUDENT, phone: '+251921000006' },
    { email: 'student7@school.com', firstName: 'Girum', lastName: 'Gebre', role: UserRole.STUDENT, phone: '+251921000007' },
    { email: 'student8@school.com', firstName: 'Helen', lastName: 'Tekle', role: UserRole.STUDENT, phone: '+251921000008' },
    { email: 'student9@school.com', firstName: 'Isaac', lastName: 'Mamo', role: UserRole.STUDENT, phone: '+251921000009' },
    { email: 'student10@school.com', firstName: 'Jerusalem', lastName: 'Yohannes', role: UserRole.STUDENT, phone: '+251921000010' },
    { email: 'student11@school.com', firstName: 'Kidist', lastName: 'Teshome', role: UserRole.STUDENT, phone: '+251921000011' },
    { email: 'student12@school.com', firstName: 'Luel', lastName: 'Mengistu', role: UserRole.STUDENT, phone: '+251921000012' },
    { email: 'student13@school.com', firstName: 'Mahlet', lastName: 'Abebe', role: UserRole.STUDENT, phone: '+251921000013' },
    { email: 'student14@school.com', firstName: 'Nahom', lastName: 'Kassa', role: UserRole.STUDENT, phone: '+251921000014' },
    { email: 'student15@school.com', firstName: 'Ruth', lastName: 'Lemma', role: UserRole.STUDENT, phone: '+251921000015' },
    { email: 'student16@school.com', firstName: 'Samuel', lastName: 'Worku', role: UserRole.STUDENT, phone: '+251921000016' },
    { email: 'student17@school.com', firstName: 'Tigist', lastName: 'Tesfaye', role: UserRole.STUDENT, phone: '+251921000017' },
    { email: 'student18@school.com', firstName: 'Yohannes', lastName: 'Mekonnen', role: UserRole.STUDENT, phone: '+251921000018' },
    { email: 'student19@school.com', firstName: 'Zewditu', lastName: 'Girma', role: UserRole.STUDENT, phone: '+251921000019' },
    { email: 'student20@school.com', firstName: 'Amanuel', lastName: 'Hailu', role: UserRole.STUDENT, phone: '+251921000020' },
    // PARENTS (10 parents)
    { email: 'parent1@school.com', firstName: 'Ato', lastName: 'Tadesse', role: UserRole.PARENT, phone: '+251931000001' },
    { email: 'parent2@school.com', firstName: 'W/ro', lastName: 'Girma', role: UserRole.PARENT, phone: '+251931000002' },
    { email: 'parent3@school.com', firstName: 'Ato', lastName: 'Hailu', role: UserRole.PARENT, phone: '+251931000003' },
    { email: 'parent4@school.com', firstName: 'W/ro', lastName: 'Mulugeta', role: UserRole.PARENT, phone: '+251931000004' },
    { email: 'parent5@school.com', firstName: 'Ato', lastName: 'Assefa', role: UserRole.PARENT, phone: '+251931000005' },
    { email: 'parent6@school.com', firstName: 'W/ro', lastName: 'Bekele', role: UserRole.PARENT, phone: '+251931000006' },
    { email: 'parent7@school.com', firstName: 'Ato', lastName: 'Gebre', role: UserRole.PARENT, phone: '+251931000007' },
    { email: 'parent8@school.com', firstName: 'W/ro', lastName: 'Tekle', role: UserRole.PARENT, phone: '+251931000008' },
    { email: 'parent9@school.com', firstName: 'Ato', lastName: 'Mamo', role: UserRole.PARENT, phone: '+251931000009' },
    { email: 'parent10@school.com', firstName: 'W/ro', lastName: 'Yohannes', role: UserRole.PARENT, phone: '+251931000010' },
  ];

  // Create all users
  const users = [];
  for (const u of userData) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        passwordHash: hashedPassword,
        firstName: u.firstName,
        lastName: u.lastName,
        phone: u.phone,
        role: u.role,
        status: UserStatus.ACTIVE,
        emailVerified: true,
        schoolId: school.id,
      },
    });
    users.push(user);
    console.log(`✅ Created ${u.role}: ${user.email}`);
  }

  // ============================================
  // 4. CREATE RELATED RECORDS
  // ============================================

  // Map users by role for easy access
  const usersByRole = users.reduce((acc, user) => {
    if (!acc[user.role]) acc[user.role] = [];
    acc[user.role].push(user);
    return acc;
  }, {} as Record<UserRole, typeof users>);

  // Create Teacher records for TEACHER, HOMEROOM_TEACHER, DEPARTMENT_HEAD
  const teacherUsers = [
    ...(usersByRole.TEACHER || []),
    ...(usersByRole.HOMEROOM_TEACHER || []),
    ...(usersByRole.DEPARTMENT_HEAD || []),
  ];

  const teachers = [];
  for (let i = 0; i < teacherUsers.length; i++) {
    const user = teacherUsers[i];
    const deptIndex = i % departments.length;
    const teacher = await prisma.teacher.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        employeeId: `EMP-${String(i + 1).padStart(4, '0')}`,
        hireDate: new Date('2020-09-01'),
        qualification: 'MSc',
        specialization: departments[deptIndex].name,
        employmentStatus: EmployeeStatus.ACTIVE,
        employmentType: EmploymentType.FULL_TIME,
        bio: `Experienced ${departments[deptIndex].name} teacher with 5+ years of experience.`,
      },
    });
    teachers.push(teacher);
    console.log(`✅ Created Teacher record for: ${user.email}`);
  }

  // Update department heads
  const deptHeadSci = usersByRole.DEPARTMENT_HEAD?.[0];
  const deptHeadMath = usersByRole.DEPARTMENT_HEAD?.[1];
  if (deptHeadSci) {
    const teacherSci = teachers.find(t => t.userId === deptHeadSci.id);
    if (teacherSci) {
      await prisma.department.update({
        where: { id: departments[0].id },
        data: { headId: teacherSci.id },
      });
    }
  }
  if (deptHeadMath) {
    const teacherMath = teachers.find(t => t.userId === deptHeadMath.id);
    if (teacherMath) {
      await prisma.department.update({
        where: { id: departments[1].id },
        data: { headId: teacherMath.id },
      });
    }
  }

  console.log('✅ Department heads assigned');

  // Create Student records
  const studentUsers = usersByRole.STUDENT || [];
  const students = [];
  for (let i = 0; i < studentUsers.length; i++) {
    const user = studentUsers[i];
    const gradeIndex = i % 4; // Distribute across 4 grades
    const classIndex = gradeIndex * 3 + (i % 3); // Distribute across classes in grade
    
    const student = await prisma.student.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        studentId: `STU-${String(i + 1).padStart(5, '0')}`,
        dateOfBirth: new Date(2006 + gradeIndex, Math.floor(Math.random() * 12), Math.floor(Math.random() * 28) + 1),
        gender: i % 2 === 0 ? Gender.MALE : Gender.FEMALE,
        address: `Addis Ababa, Subcity ${gradeIndex + 1}, Kebele ${i + 1}`,
        bloodGroup: ['A+', 'B+', 'O+', 'AB+', 'A-', 'B-', 'O-', 'AB-'][i % 8],
        classId: classes[classIndex].id,
        gradeLevelId: gradeLevels[gradeIndex].id,
        enrollmentDate: new Date('2024-09-01'),
        status: UserStatus.ACTIVE,
      },
    });
    students.push(student);
    console.log(`✅ Created Student record for: ${user.email} in ${classes[classIndex].name}`);
  }

  // Create Parent records
  const parentUsers = usersByRole.PARENT || [];
  const parents = [];
  for (let i = 0; i < parentUsers.length; i++) {
    const user = parentUsers[i];
    const parent = await prisma.parent.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        occupation: ['Engineer', 'Doctor', 'Teacher', 'Business Owner', 'Accountant', 'Lawyer', 'Civil Servant', 'Farmer', 'Merchant', 'Nurse'][i],
        phone: user.phone,
        address: `Addis Ababa, Subcity ${i + 1}, Kebele ${i + 1}`,
      },
    });
    parents.push(parent);
    console.log(`✅ Created Parent record for: ${user.email}`);
  }

  // Create Parent-Student relationships
  for (let i = 0; i < parents.length; i++) {
    // Each parent gets 2 students (where possible)
    const studentIndices = [i * 2, i * 2 + 1].filter(idx => idx < students.length);
    for (let j = 0; j < studentIndices.length; j++) {
      const studentIdx = studentIndices[j];
      await prisma.parentStudent.upsert({
        where: { parentId_studentId: { parentId: parents[i].id, studentId: students[studentIdx].id } },
        update: {},
        create: {
          parentId: parents[i].id,
          studentId: students[studentIdx].id,
          relationship: j === 0 ? 'Father' : 'Mother',
          isPrimary: j === 0,
          isVerified: true,
          verifiedAt: new Date(),
        },
      });
    }
  }
  console.log('✅ Parent-Student relationships created');

  // Create Employee records for non-teaching staff
  const staffUsers = [
    ...(usersByRole.ACCOUNTANT || []),
    ...(usersByRole.CASHIER || []),
    ...(usersByRole.HR_OFFICER || []),
    ...(usersByRole.LIBRARIAN || []),
    ...(usersByRole.GUIDANCE_COUNSELOR || []),
    ...(usersByRole.REGISTRAR || []),
    ...(usersByRole.EXAM_COORDINATOR || []),
  ];

  for (let i = 0; i < staffUsers.length; i++) {
    const user = staffUsers[i];
    const deptIndex = i % departments.length;
    await prisma.employee.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        employeeNumber: `EMP-${String(100 + i + 1).padStart(4, '0')}`,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        dateOfBirth: new Date('1985-01-01'),
        gender: Gender.MALE,
        hireDate: new Date('2021-01-15'),
        status: EmployeeStatus.ACTIVE,
        employmentType: EmploymentType.FULL_TIME,
        departmentId: departments[deptIndex].id,
        position: user.role.replace(/_/g, ' '),
        salaryGrade: 'G12',
        bankAccount: `ETB${String(1000000 + i).padStart(10, '0')}`,
        bankName: 'Commercial Bank of Ethiopia',
        schoolId: school.id,
      },
    });
  }
  console.log('✅ Employee records created for staff');

  // ============================================
  // 5. CLASS SUBJECTS & TEACHER ASSIGNMENTS
  // ============================================

  // Assign subjects to classes and teachers
  for (const cls of classes) {
    const gradeSubjects = subjects.filter(s => s.gradeLevelId === cls.gradeLevelId);
    for (const subject of gradeSubjects) {
      // Find a teacher who teaches this subject's department
      const subjectDept = departments.find(d => d.id === subject.departmentId);
      const teacher = teachers.find(t => t.specialization === subjectDept?.name);
      
      await prisma.classSubject.upsert({
        where: { classId_subjectId: { classId: cls.id, subjectId: subject.id } },
        update: {},
        create: {
          classId: cls.id,
          subjectId: subject.id,
          teacherId: teacher?.id,
        },
      });
    }
  }
  console.log('✅ Class subjects assigned');

  // Create Teacher Assignments
  for (let i = 0; i < teachers.length; i++) {
    const teacher = teachers[i];
    const deptIndex = i % departments.length;
    // Check if assignment exists first (subjectId is nullable in unique constraint)
    const existing = await prisma.teacherAssignment.findFirst({
      where: {
        teacherId: teacher.id,
        departmentId: departments[deptIndex].id,
        academicYearId: academicYear.id,
        subjectId: null,
      },
    });
    if (!existing) {
      await prisma.teacherAssignment.create({
        data: {
          teacherId: teacher.id,
          departmentId: departments[deptIndex].id,
          academicYearId: academicYear.id,
          subjectId: null,
          isActive: true,
          status: AssignmentWorkflowStatus.APPROVED,
          approvedAt: new Date(),
          approvedById: usersByRole.PRINCIPAL?.[0]?.id,
        },
      });
    }
  }
  console.log('✅ Teacher assignments created');

  // Assign homeroom teachers
  const homeroomTeachers = usersByRole.HOMEROOM_TEACHER || [];
  for (let i = 0; i < Math.min(homeroomTeachers.length, classes.length); i++) {
    const teacherUser = homeroomTeachers[i];
    const teacher = teachers.find(t => t.userId === teacherUser.id);
    if (teacher) {
      await prisma.class.update({
        where: { id: classes[i].id },
        data: { homeroomTeacherId: teacher.id },
      });
    }
  }
  console.log('✅ Homeroom teachers assigned');

  // ============================================
  // 6. ENROLLMENT HISTORY
  // ============================================

  for (const student of students) {
    await prisma.enrollmentHistory.upsert({
      where: { studentId_academicYearId: { studentId: student.id, academicYearId: academicYear.id } },
      update: {},
      create: {
        studentId: student.id,
        academicYearId: academicYear.id,
        gradeLevelId: student.gradeLevelId!,
        classId: student.classId!,
        status: EnrollmentStatus.ACTIVE,
        enrolledAt: new Date('2024-09-01'),
        isActive: true,
      },
    });
  }
  console.log('✅ Enrollment history created');

  // ============================================
  // 7. FEE STRUCTURES & INVOICES
  // ============================================

  // Create fee structures for each grade level
  const feeStructures = [];
  for (let i = 0; i < gradeLevels.length; i++) {
    const gl = gradeLevels[i];
    const fs = await prisma.feeStructure.upsert({
      where: { id: `clx000000000000000000050${i}` },
      update: {},
      create: {
        id: `clx000000000000000000050${i}`,
        name: `${gl.name} Tuition Fee`,
        schoolId: school.id,
        academicYearId: academicYear.id,
        gradeLevelId: gl.id,
        amount: 15000 + i * 2000, // 15000, 17000, 19000, 21000
        frequency: FeeFrequency.SEMI_ANNUAL,
        description: `Tuition fee for ${gl.name} per semester`,
        isActive: true,
      },
    });
    feeStructures.push(fs);
  }
  console.log('✅ Fee structures created');

  // Create invoices for students
  for (const student of students) {
    const feeStructure = feeStructures.find(f => f.gradeLevelId === student.gradeLevelId);
    if (feeStructure) {
      for (let sem = 0; sem < 2; sem++) {
        const amount = feeStructure.amount;
        const discount = 0;
        const tax = 0;
        const totalAmount = amount - discount + tax;
        const invoiceId = `clx000000000000000000060${student.id.slice(-1)}${sem}`;
        const invoiceNumber = `INV-${academicYear.name.replace('-', '')}-${String(students.indexOf(student) + 1).padStart(4, '0')}-${sem + 1}`;
        await prisma.invoice.upsert({
          where: { id: invoiceId },
          update: {},
          create: {
            id: invoiceId,
            invoiceNumber: invoiceNumber,
            studentId: student.id,
            parentId: student.parentId || parents[0].id,
            academicYearId: academicYear.id,
            feeStructureId: feeStructure.id,
            amount: amount,
            discount: discount,
            tax: tax,
            totalAmount: totalAmount,
            dueDate: sem === 0 ? new Date('2024-10-15') : new Date('2025-03-15'),
            status: sem === 0 ? InvoiceStatus.PARTIAL : InvoiceStatus.PENDING,
            description: `${feeStructure.name} - Semester ${sem + 1}`,
          },
        });
      }
    }
  }
  console.log('✅ Invoices created');

  // ============================================
  // 8. TIMETABLE & PERIODS
  // ============================================

  // Create periods
  const periods = [];
  const periodTimes = [
    { name: 'Period 1', startTime: '08:00', endTime: '08:45' },
    { name: 'Period 2', startTime: '08:45', endTime: '09:30' },
    { name: 'Break', startTime: '09:30', endTime: '09:50' },
    { name: 'Period 3', startTime: '09:50', endTime: '10:35' },
    { name: 'Period 4', startTime: '10:35', endTime: '11:20' },
    { name: 'Period 5', startTime: '11:20', endTime: '12:05' },
    { name: 'Lunch', startTime: '12:05', endTime: '12:45' },
    { name: 'Period 6', startTime: '12:45', endTime: '13:30' },
    { name: 'Period 7', startTime: '13:30', endTime: '14:15' },
    { name: 'Period 8', startTime: '14:15', endTime: '15:00' },
  ];

  for (let i = 0; i < periodTimes.length; i++) {
    const p = await prisma.period.upsert({
      where: { id: `clx000000000000000000070${i}` },
      update: {},
      create: {
        id: `clx000000000000000000070${i}`,
        name: periodTimes[i].name,
        startTime: periodTimes[i].startTime,
        endTime: periodTimes[i].endTime,
        order: i,
        schoolId: school.id,
        isBreak: periodTimes[i].name.includes('Break') || periodTimes[i].name.includes('Lunch'),
      },
    });
    periods.push(p);
  }
  console.log('✅ Periods created');

  // Create timetable
  const timetable = await prisma.timetable.upsert({
    where: { id: 'clx0000000000000000000800' },
    update: {},
    create: {
      id: 'clx0000000000000000000800',
      name: '2024-2025 Main Timetable',
      academicYearId: academicYear.id,
      schoolId: school.id,
      semesterId: semester1.id,
      version: 1,
      status: TimetableStatus.PUBLISHED,
      publishedAt: new Date(),
      publishedById: usersByRole.PRINCIPAL?.[0]?.id,
    },
  });

  // Create timetable entries for each class
  const teachingPeriods = periods.filter(p => !p.isBreak);
  for (const cls of classes) {
    const classSubjects = await prisma.classSubject.findMany({
      where: { classId: cls.id },
      include: { subject: true },
    });
    
    for (let day = 1; day <= 5; day++) { // Monday to Friday
      for (let periodIdx = 0; periodIdx < Math.min(teachingPeriods.length, classSubjects.length); periodIdx++) {
        const cs = classSubjects[periodIdx % classSubjects.length];
        await prisma.timetableEntry.upsert({
          where: { 
            id: `clx000000000000000000081${cls.id.slice(-1)}${day}${periodIdx}`
          },
          update: {},
          create: {
            id: `clx000000000000000000081${cls.id.slice(-1)}${day}${periodIdx}`,
            timetableId: timetable.id,
            classId: cls.id,
            subjectId: cs.subjectId,
            teacherId: cs.teacherId!,
            dayOfWeek: day,
            periodId: teachingPeriods[periodIdx].id,
            startTime: teachingPeriods[periodIdx].startTime,
            endTime: teachingPeriods[periodIdx].endTime,
            room: cls.room,
            semesterId: semester1.id,
            isActive: true,
          },
        });
      }
    }
  }
  console.log('✅ Timetable entries created');

  // ============================================
  // 9. GRADING & PROMOTION POLICIES
  // ============================================

  // Grading Policy
  await prisma.gradingPolicyVersion.upsert({
    where: { id: 'clx0000000000000000000900' },
    update: {},
    create: {
      id: 'clx0000000000000000000900',
      academicYearId: academicYear.id,
      version: 1,
      name: 'Standard Grading Policy 2024-2025',
      assessmentWeights: { homework: 10, quiz: 15, midterm: 25, final: 30, project: 20 },
      gradingScale: { A: { min: 90, max: 100 }, B: { min: 80, max: 89 }, C: { min: 70, max: 79 }, D: { min: 60, max: 69 }, F: { min: 0, max: 59 } },
      semesterWeights: { SEMESTER_1: 50, SEMESTER_2: 50 },
    },
  });

  // Promotion Policy
  await prisma.promotionPolicyVersion.upsert({
    where: { id: 'clx0000000000000000000901' },
    update: {},
    create: {
      id: 'clx0000000000000000000901',
      academicYearId: academicYear.id,
      version: 1,
      name: 'Standard Promotion Policy 2024-2025',
      rules: { passMark: 50, maxFailSubjects: 2, attendanceThreshold: 75 },
    },
  });
  console.log('✅ Grading and promotion policies created');

  // ============================================
  // 10. ASSESSMENT TYPES
  // ============================================

  const assessmentTypes = [
    { name: 'Homework', weight: 10, description: 'Regular homework assignments', color: '#3B82F6', isDefault: true },
    { name: 'Quiz', weight: 15, description: 'Short quizzes', color: '#10B981', isDefault: true },
    { name: 'Midterm Exam', weight: 25, description: 'Mid-semester examination', color: '#F59E0B', isDefault: true },
    { name: 'Final Exam', weight: 30, description: 'End-of-semester examination', color: '#EF4444', isDefault: true },
    { name: 'Project', weight: 20, description: 'Course projects and assignments', color: '#8B5CF6', isDefault: true },
  ];

  for (let i = 0; i < assessmentTypes.length; i++) {
    await prisma.assessmentType.upsert({
      where: { id: `clx000000000000000000091${i}` },
      update: {},
      create: { id: `clx000000000000000000091${i}`, ...assessmentTypes[i] },
    });
  }
  console.log('✅ Assessment types created');

  // ============================================
  // 11. CLASSROOMS
  // ============================================

  const classrooms = [
    { name: 'Room 101', code: 'R101', capacity: 40, building: 'Main Building', floor: '1', hasProjector: true, hasSmartBoard: false, type: ClassroomType.CLASSROOM },
    { name: 'Room 102', code: 'R102', capacity: 40, building: 'Main Building', floor: '1', hasProjector: true, hasSmartBoard: false, type: ClassroomType.CLASSROOM },
    { name: 'Room 103', code: 'R103', capacity: 40, building: 'Main Building', floor: '1', hasProjector: false, hasSmartBoard: false, type: ClassroomType.CLASSROOM },
    { name: 'Room 201', code: 'R201', capacity: 40, building: 'Main Building', floor: '2', hasProjector: true, hasSmartBoard: false, type: ClassroomType.CLASSROOM },
    { name: 'Room 202', code: 'R202', capacity: 40, building: 'Main Building', floor: '2', hasProjector: true, hasSmartBoard: false, type: ClassroomType.CLASSROOM },
    { name: 'Room 203', code: 'R203', capacity: 40, building: 'Main Building', floor: '2', hasProjector: false, hasSmartBoard: false, type: ClassroomType.CLASSROOM },
    { name: 'Room 301', code: 'R301', capacity: 40, building: 'Science Building', floor: '1', hasProjector: true, hasSmartBoard: true, type: ClassroomType.CLASSROOM },
    { name: 'Room 302', code: 'R302', capacity: 40, building: 'Science Building', floor: '1', hasProjector: true, hasSmartBoard: true, type: ClassroomType.CLASSROOM },
    { name: 'Room 303', code: 'R303', capacity: 40, building: 'Science Building', floor: '1', hasProjector: true, hasSmartBoard: true, type: ClassroomType.CLASSROOM },
    { name: 'Room 401', code: 'R401', capacity: 40, building: 'Science Building', floor: '2', hasProjector: true, hasSmartBoard: true, type: ClassroomType.CLASSROOM },
    { name: 'Room 402', code: 'R402', capacity: 40, building: 'Science Building', floor: '2', hasProjector: true, hasSmartBoard: true, type: ClassroomType.CLASSROOM },
    { name: 'Room 403', code: 'R403', capacity: 40, building: 'Science Building', floor: '2', hasProjector: true, hasSmartBoard: true, type: ClassroomType.CLASSROOM },
    { name: 'Lab 1 - Physics', code: 'LAB1', capacity: 30, building: 'Science Building', floor: '1', hasProjector: true, hasSmartBoard: false, type: ClassroomType.LAB },
    { name: 'Lab 2 - Chemistry', code: 'LAB2', capacity: 30, building: 'Science Building', floor: '1', hasProjector: true, hasSmartBoard: false, type: ClassroomType.LAB },
    { name: 'Lab 3 - Biology', code: 'LAB3', capacity: 30, building: 'Science Building', floor: '2', hasProjector: true, hasSmartBoard: false, type: ClassroomType.LAB },
    { name: 'Computer Lab', code: 'CLAB', capacity: 40, building: 'Main Building', floor: '3', hasProjector: true, hasSmartBoard: true, type: ClassroomType.COMPUTER_LAB },
    { name: 'Library', code: 'LIB', capacity: 80, building: 'Main Building', floor: '1', hasProjector: false, hasSmartBoard: false, type: ClassroomType.LIBRARY },
  ];

  for (let i = 0; i < classrooms.length; i++) {
    await prisma.classroom.upsert({
      where: { id: `clx000000000000000000092${i < 10 ? '0' : ''}${i}` },
      update: {},
      create: { id: `clx000000000000000000092${i < 10 ? '0' : ''}${i}`, ...classrooms[i], schoolId: school.id },
    });
  }
  console.log('✅ Classrooms created');

  // ============================================
  // 12. LIBRARY SETUP
  // ============================================

  // Book Categories
  const bookCategories = ['Science', 'Mathematics', 'Languages', 'Social Sciences', 'Fiction', 'Reference', 'Technology', 'Arts'];
  for (let i = 0; i < bookCategories.length; i++) {
    await prisma.bookCategory.upsert({
      where: { id: `clx000000000000000000093${i}` },
      update: {},
      create: { id: `clx000000000000000000093${i}`, name: bookCategories[i], code: bookCategories[i].substring(0, 3).toUpperCase(), schoolId: school.id },
    });
  }

  // Authors
  const authors = [
    { name: 'Albert Einstein', bio: 'German physicist', schoolId: school.id },
    { name: 'Isaac Newton', bio: 'English mathematician', schoolId: school.id },
    { name: 'Stephen Hawking', bio: 'English cosmologist', schoolId: school.id },
    { name: 'Chinua Achebe', bio: 'Nigerian novelist', schoolId: school.id },
    { name: 'Ngugi wa Thiong', bio: 'Kenyan writer', schoolId: school.id },
    { name: 'Ethiopian Authors Collective', bio: 'Various Ethiopian authors', schoolId: school.id },
  ];

  for (let i = 0; i < authors.length; i++) {
    await prisma.author.upsert({
      where: { id: `clx000000000000000000094${i}` },
      update: {},
      create: { id: `clx000000000000000000094${i}`, ...authors[i] },
    });
  }
  console.log('✅ Library setup created');

  // ============================================
  // 13. ATTENDANCE SETTINGS
  // ============================================

  await prisma.attendanceSetting.upsert({
    where: { schoolId: school.id },
    update: {},
    create: {
      schoolId: school.id,
      subjectAttendanceEnabled: true,
      notifyParentOnAbsence: true,
      notifyParentOnLate: true,
      lowAttendanceThreshold: 75,
      autoLockOnClose: true,
    },
  });
  console.log('✅ Attendance settings created');

  // ============================================
  // 14. NOTIFICATION PREFERENCES (for sample users)
  // ============================================

  for (const user of users) {
    await prisma.notificationPreference.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        inApp: true,
        email: user.role !== UserRole.STUDENT,
        sms: user.role === UserRole.PARENT || user.role === UserRole.TEACHER || user.role === UserRole.HOMEROOM_TEACHER,
      },
    });
  }
  console.log('✅ Notification preferences created');

  // ============================================
  // FINAL SUMMARY
  // ============================================
  console.log('\n🎉 Database seeding completed successfully!\n');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('                    DEMO CREDENTIALS SUMMARY');
  console.log('═══════════════════════════════════════════════════════════════\n');
  console.log('All users use password: password123\n');

  const roleGroups = [
    { role: UserRole.SUPER_ADMIN, label: 'SUPER ADMIN' },
    { role: UserRole.ADMIN, label: 'ADMIN' },
    { role: UserRole.PRINCIPAL, label: 'PRINCIPAL' },
    { role: UserRole.VICE_PRINCIPAL, label: 'VICE PRINCIPAL' },
    { role: UserRole.ACADEMIC_DIRECTOR, label: 'ACADEMIC DIRECTOR' },
    { role: UserRole.REGISTRAR, label: 'REGISTRAR' },
    { role: UserRole.EXAM_COORDINATOR, label: 'EXAM COORDINATOR' },
    { role: UserRole.DEPARTMENT_HEAD, label: 'DEPARTMENT HEADS' },
    { role: UserRole.TEACHER, label: 'TEACHERS' },
    { role: UserRole.HOMEROOM_TEACHER, label: 'HOMEROOM TEACHERS' },
    { role: UserRole.ACCOUNTANT, label: 'ACCOUNTANT' },
    { role: UserRole.CASHIER, label: 'CASHIER' },
    { role: UserRole.HR_OFFICER, label: 'HR OFFICER' },
    { role: UserRole.LIBRARIAN, label: 'LIBRARIAN' },
    { role: UserRole.GUIDANCE_COUNSELOR, label: 'GUIDANCE COUNSELOR' },
    { role: UserRole.STUDENT, label: 'STUDENTS' },
    { role: UserRole.PARENT, label: 'PARENTS' },
  ];

  for (const group of roleGroups) {
    const roleUsers = users.filter(u => u.role === group.role);
    if (roleUsers.length > 0) {
      console.log(`${group.label} (${roleUsers.length}):`);
      for (const u of roleUsers) {
        console.log(`  ${u.email}`);
      }
      console.log('');
    }
  }

  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`School: ${school.name}`);
  console.log(`Academic Year: ${academicYear.name}`);
  console.log(`Grade Levels: ${gradeLevels.length}`);
  console.log(`Classes: ${classes.length}`);
  console.log(`Subjects: ${subjects.length}`);
  console.log(`Teachers: ${teachers.length}`);
  console.log(`Students: ${students.length}`);
  console.log(`Parents: ${parents.length}`);
  console.log('═══════════════════════════════════════════════════════════════\n');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });