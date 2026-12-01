import { PrismaClient, UserRole, Gender } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

// Teachers data for School of Marvel Asella
const teachers = [
  // Homeroom teachers
  {
    email: 'tesfaye.kebede@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Tesfaye',
    lastName: 'Kebede',
    phone: '+251-911-111-111',
    role: UserRole.HOMEROOM_TEACHER,
    employeeId: 'EMP-2026-001',
    hireDate: new Date('2020-09-01'),
    qualification: 'MSc in Physics, BSc in Physics',
    bio: 'Senior Physics teacher with 15 years experience. Head of Natural Sciences Department.',
    subjects: ['PHY', 'MAT'],
    homeroomClass: '11A',
    departmentCode: 'SCI',
  },
  {
    email: 'alemitu.bekele@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Alemitu',
    lastName: 'Bekele',
    phone: '+251-911-222-222',
    role: UserRole.HOMEROOM_TEACHER,
    employeeId: 'EMP-2026-002',
    hireDate: new Date('2018-09-01'),
    qualification: 'MA in Amharic Literature, BA in Amharic',
    bio: 'Senior Amharic teacher with 12 years experience. Head of Languages Department.',
    subjects: ['AMH'],
    homeroomClass: '11B',
    departmentCode: 'LANG',
  },
  {
    email: 'dawit.mengistu@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Dawit',
    lastName: 'Mengistu',
    phone: '+251-911-333-333',
    role: UserRole.HOMEROOM_TEACHER,
    employeeId: 'EMP-2026-003',
    hireDate: new Date('2019-09-01'),
    qualification: 'MSc in Chemistry, BSc in Chemistry',
    bio: 'Chemistry teacher with 10 years experience. Specializes in organic and inorganic chemistry.',
    subjects: ['CHM'],
    homeroomClass: '12A',
    departmentCode: 'SCI',
  },
  {
    email: 'hirut.assefa@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Hirut',
    lastName: 'Assefa',
    phone: '+251-911-444-444',
    role: UserRole.HOMEROOM_TEACHER,
    employeeId: 'EMP-2026-004',
    hireDate: new Date('2021-09-01'),
    qualification: 'MA in English Literature, BA in English',
    bio: 'English teacher with 8 years experience. Focus on literature and academic writing.',
    subjects: ['ENG'],
    homeroomClass: '12B',
    departmentCode: 'LANG',
  },
  {
    email: 'mulugeta.tadesse@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Mulugeta',
    lastName: 'Tadesse',
    phone: '+251-911-555-555',
    role: UserRole.HOMEROOM_TEACHER,
    employeeId: 'EMP-2026-005',
    hireDate: new Date('2017-09-01'),
    qualification: 'MSc in Mathematics, BSc in Mathematics',
    bio: 'Senior Mathematics teacher with 18 years experience. Head of Mathematics Department.',
    subjects: ['MAT'],
    homeroomClass: '9A',
    departmentCode: 'MATH',
  },
  {
    email: 'selam.awoke@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Selam',
    lastName: 'Awoke',
    phone: '+251-911-666-666',
    role: UserRole.HOMEROOM_TEACHER,
    employeeId: 'EMP-2026-006',
    hireDate: new Date('2020-09-01'),
    qualification: 'MSc in Biology, BSc in Biology',
    bio: 'Biology teacher with 10 years experience. Specializes in molecular biology and genetics.',
    subjects: ['BIO'],
    homeroomClass: '9B',
    departmentCode: 'SCI',
  },
  {
    email: 'abebe.kebede@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Abebe',
    lastName: 'Kebede',
    phone: '+251-911-777-777',
    role: UserRole.HOMEROOM_TEACHER,
    employeeId: 'EMP-2026-007',
    hireDate: new Date('2018-09-01'),
    qualification: 'MA in History, BA in History',
    bio: 'History teacher with 12 years experience. Focus on Ethiopian and African history.',
    subjects: ['HIS'],
    homeroomClass: '10A',
    departmentCode: 'SOC',
  },
  {
    email: 'tigist.haile@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Tigist',
    lastName: 'Haile',
    phone: '+251-911-888-888',
    role: UserRole.HOMEROOM_TEACHER,
    employeeId: 'EMP-2026-008',
    hireDate: new Date('2022-09-01'),
    qualification: 'MSc in Geography, BA in Geography',
    bio: 'Geography teacher with 6 years experience. Focus on physical and human geography.',
    subjects: ['GEO'],
    homeroomClass: '10B',
    departmentCode: 'SOC',
  },
  {
    email: 'solomon.getachew@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Solomon',
    lastName: 'Getachew',
    phone: '+251-911-999-999',
    role: UserRole.HOMEROOM_TEACHER,
    employeeId: 'EMP-2026-009',
    hireDate: new Date('2019-09-01'),
    qualification: 'MA in Civics & Ethical Education, BA in Civics',
    bio: 'Civics and Ethical Education teacher with 9 years experience.',
    subjects: ['CIV'],
    homeroomClass: '10C',
    departmentCode: 'SOC',
  },
  // Additional subject teachers
  {
    email: 'bereket.teshome@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Bereket',
    lastName: 'Teshome',
    phone: '+251-922-111-111',
    role: UserRole.TEACHER,
    employeeId: 'EMP-2026-010',
    hireDate: new Date('2021-09-01'),
    qualification: 'BSc in Computer Science, MSc in ICT Education',
    bio: 'ICT teacher with 7 years experience. Teaches programming and digital literacy.',
    subjects: ['ICT'],
    departmentCode: 'TECH',
  },
  {
    email: 'meseret.worku@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Meseret',
    lastName: 'Worku',
    phone: '+251-922-222-222',
    role: UserRole.TEACHER,
    employeeId: 'EMP-2026-011',
    hireDate: new Date('2020-09-01'),
    qualification: 'BSc in Physical Education, MSc in Sports Science',
    bio: 'Physical Education teacher with 8 years experience. Coaches school sports teams.',
    subjects: ['PE'],
    departmentCode: 'PE',
  },
  {
    email: 'yared.hailu@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Yared',
    lastName: 'Hailu',
    phone: '+251-922-333-333',
    role: UserRole.TEACHER,
    employeeId: 'EMP-2026-012',
    hireDate: new Date('2022-09-01'),
    qualification: 'BSc in Technical Drawing, MEd in Technical Education',
    bio: 'Technical Drawing teacher with 5 years experience. Specializes in engineering graphics.',
    subjects: ['TD'],
    departmentCode: 'TECH',
  },
  {
    email: 'eden.mekonnen@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Eden',
    lastName: 'Mekonnen',
    phone: '+251-922-444-444',
    role: UserRole.TEACHER,
    employeeId: 'EMP-2026-013',
    hireDate: new Date('2021-09-01'),
    qualification: 'MBA, BSc in Business Administration',
    bio: 'Business Education teacher with 7 years experience. Focus on entrepreneurship and finance.',
    subjects: ['BUS', 'ECO'],
    departmentCode: 'BUS',
  },
  {
    email: 'samuel.tekle@marvelasella.edu.et',
    password: 'Teacher123!',
    firstName: 'Samuel',
    lastName: 'Tekle',
    phone: '+251-922-555-555',
    role: UserRole.TEACHER,
    employeeId: 'EMP-2026-014',
    hireDate: new Date('2019-09-01'),
    qualification: 'MSc in Physics, BSc in Physics',
    bio: 'Physics teacher with 10 years experience. Also teaches advanced mathematics.',
    subjects: ['PHY', 'MAT'],
    departmentCode: 'SCI',
  },
];

async function main() {
  console.log('🌱 Creating teachers...\n');

  // Get departments
  const departments = await prisma.department.findMany({
    where: { schoolId: 'school-marvel-asella' },
  });
  const deptMap = new Map(departments.map(d => [d.code, d]));

  // Get classes for homeroom assignment
  const classes = await prisma.class.findMany({
    where: { gradeLevel: { schoolId: 'school-marvel-asella' } },
    include: { gradeLevel: true },
  });
  const classMap = new Map(classes.map(c => [`${c.gradeLevel.name}${c.name}`, c.id]));

  // Get grade levels
  const gradeLevels = await prisma.gradeLevel.findMany({
    where: { schoolId: 'school-marvel-asella' },
  });
  const gradeLevelMap = new Map(gradeLevels.map(g => [g.name, g]));

  for (const teacher of teachers) {
    console.log(`\n👨‍🏫 Creating teacher: ${teacher.firstName} ${teacher.lastName}`);

    try {
      // Create user
      const passwordHash = await bcrypt.hash(teacher.password, 10);
      const user = await prisma.user.upsert({
        where: { email: teacher.email },
        update: {
          firstName: teacher.firstName,
          lastName: teacher.lastName,
          phone: teacher.phone,
          role: teacher.role,
          status: 'ACTIVE',
          emailVerified: true,
          schoolId: 'school-marvel-asella',
        },
        create: {
          email: teacher.email,
          passwordHash,
          firstName: teacher.firstName,
          lastName: teacher.lastName,
          phone: teacher.phone,
          role: teacher.role,
          status: 'ACTIVE',
          emailVerified: true,
          schoolId: 'school-marvel-asella',
        },
      });
      console.log(`  ✅ User created: ${user.email}`);

      // Create teacher profile
      const dept = deptMap.get(teacher.departmentCode);

      const teacherProfile = await prisma.teacher.upsert({
        where: { userId: user.id },
        update: {
          employeeId: teacher.employeeId,
          hireDate: teacher.hireDate,
          qualification: teacher.qualification,
          bio: teacher.bio,
        },
        create: {
          userId: user.id,
          employeeId: teacher.employeeId,
          hireDate: teacher.hireDate,
          qualification: teacher.qualification,
          bio: teacher.bio,
          taughtSubjects: teacher.subjects,
        },
      });
      console.log(`  ✅ Teacher profile created: ${teacherProfile.employeeId}`);

      // Assign homeroom class if specified
      if (teacher.homeroomClass) {
        const homeroomClassId = classMap.get(teacher.homeroomClass);
        if (homeroomClassId) {
          await prisma.class.update({
            where: { id: homeroomClassId },
            data: { homeroomTeacherId: teacherProfile.id },
          });
          console.log(`  ✅ Assigned as homeroom teacher for: ${teacher.homeroomClass}`);
        }
      }

      // Assign subjects to teacher (this also links them to departments)
      const academicYear = await prisma.academicYear.findFirst({ where: { schoolId: 'school-marvel-asella' } });
      for (const subjectCode of teacher.subjects) {
        // Find subjects across all grade levels
        const subjects = await prisma.subject.findMany({
          where: {
            gradeLevel: { schoolId: 'school-marvel-asella' },
            code: subjectCode,
          },
        });

        for (const subject of subjects) {
          if (!dept) {
            console.log(`  ⚠️  Skipping subject assignment for ${subjectCode} - no department`);
            continue;
          }
          await prisma.teacherAssignment.upsert({
            where: {
              teacherId_departmentId_academicYearId_subjectId: {
                teacherId: teacherProfile.id,
                departmentId: dept.id,
                academicYearId: academicYear!.id,
                subjectId: subject.id,
              }
            },
            update: { isActive: true },
            create: {
              teacherId: teacherProfile.id,
              departmentId: dept.id,
              subjectId: subject.id,
              academicYearId: academicYear!.id,
              isActive: true,
            },
          });
        }
        console.log(`  ✅ Assigned subject: ${subjectCode}`);
      }

    } catch (error) {
      console.log(`  ❌ Error: ${error.message}`);
    }
  }

  console.log('\n🎉 All teachers created successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error creating teachers:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });