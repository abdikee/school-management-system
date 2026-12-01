import { PrismaClient, UserRole, Gender, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

// Student and parent data for School of Marvel Asella
// We'll create sample students for each class
const students = [
  // Grade 9A
  { studentId: 'STU-2026-001', firstName: 'Abel', lastName: 'Tadesse', gender: Gender.MALE, dateOfBirth: new Date('2011-03-15'), className: '9A', parentEmail: 'parent1@marvelasella.edu.et', parentFirstName: 'Alemu', parentLastName: 'Tadesse', parentPhone: '+251-911-111-101' },
  { studentId: 'STU-2026-002', firstName: 'Bethel', lastName: 'Mengistu', gender: Gender.FEMALE, dateOfBirth: new Date('2011-07-22'), className: '9A', parentEmail: 'parent2@marvelasella.edu.et', parentFirstName: 'Tigist', parentLastName: 'Mengistu', parentPhone: '+251-911-111-102' },
  { studentId: 'STU-2026-003', firstName: 'Dawit', lastName: 'Haile', gender: Gender.MALE, dateOfBirth: new Date('2011-01-10'), className: '9A', parentEmail: 'parent3@marvelasella.edu.et', parentFirstName: 'Selam', parentLastName: 'Haile', parentPhone: '+251-911-111-103' },
  { studentId: 'STU-2026-004', firstName: 'Eden', lastName: 'Kebede', gender: Gender.FEMALE, dateOfBirth: new Date('2011-09-05'), className: '9A', parentEmail: 'parent4@marvelasella.edu.et', parentFirstName: 'Abebe', parentLastName: 'Kebede', parentPhone: '+251-911-111-104' },
  { studentId: 'STU-2026-005', firstName: 'Fikru', lastName: 'Bekele', gender: Gender.MALE, dateOfBirth: new Date('2011-11-30'), className: '9A', parentEmail: 'parent5@marvelasella.edu.et', parentFirstName: 'Mulu', parentLastName: 'Bekele', parentPhone: '+251-911-111-105' },
  { studentId: 'STU-2026-006', firstName: 'Helen', lastName: 'Gebre', gender: Gender.FEMALE, dateOfBirth: new Date('2011-05-18'), className: '9A', parentEmail: 'parent6@marvelasella.edu.et', parentFirstName: 'Worku', parentLastName: 'Gebre', parentPhone: '+251-911-111-106' },
  { studentId: 'STU-2026-007', firstName: 'Kalkidan', lastName: 'Ayele', gender: Gender.FEMALE, dateOfBirth: new Date('2011-02-28'), className: '9A', parentEmail: 'parent7@marvelasella.edu.et', parentFirstName: 'Teshome', parentLastName: 'Ayele', parentPhone: '+251-911-111-107' },
  { studentId: 'STU-2026-008', firstName: 'Mesfin', lastName: 'Tesfaye', gender: Gender.MALE, dateOfBirth: new Date('2011-08-14'), className: '9A', parentEmail: 'parent8@marvelasella.edu.et', parentFirstName: 'Alem', parentLastName: 'Tesfaye', parentPhone: '+251-911-111-108' },

  // Grade 9B
  { studentId: 'STU-2026-009', firstName: 'Nahom', lastName: 'Wolde', gender: Gender.MALE, dateOfBirth: new Date('2011-04-20'), className: '9B', parentEmail: 'parent9@marvelasella.edu.et', parentFirstName: 'Hirut', parentLastName: 'Wolde', parentPhone: '+251-911-111-109' },
  { studentId: 'STU-2026-010', firstName: 'Ruth', lastName: 'Assefa', gender: Gender.FEMALE, dateOfBirth: new Date('2011-10-12'), className: '9B', parentEmail: 'parent10@marvelasella.edu.et', parentFirstName: 'Dawit', parentLastName: 'Assefa', parentPhone: '+251-911-111-110' },
  { studentId: 'STU-2026-011', firstName: 'Samuel', lastName: 'Mamo', gender: Gender.MALE, dateOfBirth: new Date('2011-06-08'), className: '9B', parentEmail: 'parent11@marvelasella.edu.et', parentFirstName: 'Almaz', parentLastName: 'Mamo', parentPhone: '+251-911-111-111' },
  { studentId: 'STU-2026-012', firstName: 'Tsion', lastName: 'Girma', gender: Gender.FEMALE, dateOfBirth: new Date('2011-12-25'), className: '9B', parentEmail: 'parent12@marvelasella.edu.et', parentFirstName: 'Bekele', parentLastName: 'Girma', parentPhone: '+251-911-111-112' },
  { studentId: 'STU-2026-013', firstName: 'Yared', lastName: 'Tekle', gender: Gender.MALE, dateOfBirth: new Date('2011-03-03'), className: '9B', parentEmail: 'parent13@marvelasella.edu.et', parentFirstName: 'Eden', parentLastName: 'Tekle', parentPhone: '+251-911-111-113' },

  // Grade 10A
  { studentId: 'STU-2026-014', firstName: 'Abel', lastName: 'Kassa', gender: Gender.MALE, dateOfBirth: new Date('2010-02-14'), className: '10A', parentEmail: 'parent14@marvelasella.edu.et', parentFirstName: 'Tigist', parentLastName: 'Kassa', parentPhone: '+251-911-111-114' },
  { studentId: 'STU-2026-015', firstName: 'Bethel', lastName: 'Hailu', gender: Gender.FEMALE, dateOfBirth: new Date('2010-08-30'), className: '10A', parentEmail: 'parent15@marvelasella.edu.et', parentFirstName: 'Mulugeta', parentLastName: 'Hailu', parentPhone: '+251-911-111-115' },
  { studentId: 'STU-2026-016', firstName: 'Dawit', lastName: 'Yohannes', gender: Gender.MALE, dateOfBirth: new Date('2010-11-11'), className: '10A', parentEmail: 'parent16@marvelasella.edu.et', parentFirstName: 'Selam', parentLastName: 'Yohannes', parentPhone: '+251-911-111-116' },
  { studentId: 'STU-2026-017', firstName: 'Eden', lastName: 'Mulugeta', gender: Gender.FEMALE, dateOfBirth: new Date('2010-05-07'), className: '10A', parentEmail: 'parent17@marvelasella.edu.et', parentFirstName: 'Abebe', parentLastName: 'Mulugeta', parentPhone: '+251-911-111-117' },

  // Grade 10B
  { studentId: 'STU-2026-018', firstName: 'Fikru', lastName: 'Tadesse', gender: Gender.MALE, dateOfBirth: new Date('2010-09-21'), className: '10B', parentEmail: 'parent18@marvelasella.edu.et', parentFirstName: 'Alemitu', parentLastName: 'Tadesse', parentPhone: '+251-911-111-118' },
  { studentId: 'STU-2026-019', firstName: 'Helen', lastName: 'Bekele', gender: Gender.FEMALE, dateOfBirth: new Date('2010-01-17'), className: '10B', parentEmail: 'parent19@marvelasella.edu.et', parentFirstName: 'Dawit', parentLastName: 'Bekele', parentPhone: '+251-911-111-119' },
  { studentId: 'STU-2026-020', firstName: 'Kalkidan', lastName: 'Haile', gender: Gender.FEMALE, dateOfBirth: new Date('2010-07-09'), className: '10B', parentEmail: 'parent20@marvelasella.edu.et', parentFirstName: 'Mulu', parentLastName: 'Haile', parentPhone: '+251-911-111-120' },

  // Grade 11A (Natural Science stream)
  { studentId: 'STU-2026-021', firstName: 'Mesfin', lastName: 'Gebre', gender: Gender.MALE, dateOfBirth: new Date('2009-04-28'), className: '11A', parentEmail: 'parent21@marvelasella.edu.et', parentFirstName: 'Worku', parentLastName: 'Gebre', parentPhone: '+251-911-111-121' },
  { studentId: 'STU-2026-022', firstName: 'Nahom', lastName: 'Ayele', gender: Gender.MALE, dateOfBirth: new Date('2009-10-05'), className: '11A', parentEmail: 'parent22@marvelasella.edu.et', parentFirstName: 'Teshome', parentLastName: 'Ayele', parentPhone: '+251-911-111-122' },
  { studentId: 'STU-2026-023', firstName: 'Ruth', lastName: 'Tesfaye', gender: Gender.FEMALE, dateOfBirth: new Date('2009-06-19'), className: '11A', parentEmail: 'parent23@marvelasella.edu.et', parentFirstName: 'Alem', parentLastName: 'Tesfaye', parentPhone: '+251-911-111-123' },
  { studentId: 'STU-2026-024', firstName: 'Samuel', lastName: 'Wolde', gender: Gender.MALE, dateOfBirth: new Date('2009-12-13'), className: '11A', parentEmail: 'parent24@marvelasella.edu.et', parentFirstName: 'Hirut', parentLastName: 'Wolde', parentPhone: '+251-911-111-124' },

  // Grade 11B (Social Science stream)
  { studentId: 'STU-2026-025', firstName: 'Tsion', lastName: 'Assefa', gender: Gender.FEMALE, dateOfBirth: new Date('2009-03-01'), className: '11B', parentEmail: 'parent25@marvelasella.edu.et', parentFirstName: 'Dawit', parentLastName: 'Assefa', parentPhone: '+251-911-111-125' },
  { studentId: 'STU-2026-026', firstName: 'Yared', lastName: 'Mamo', gender: Gender.MALE, dateOfBirth: new Date('2009-08-24'), className: '11B', parentEmail: 'parent26@marvelasella.edu.et', parentFirstName: 'Almaz', parentLastName: 'Mamo', parentPhone: '+251-911-111-126' },
  { studentId: 'STU-2026-027', firstName: 'Abel', lastName: 'Girma', gender: Gender.MALE, dateOfBirth: new Date('2009-11-30'), className: '11B', parentEmail: 'parent27@marvelasella.edu.et', parentFirstName: 'Bekele', parentLastName: 'Girma', parentPhone: '+251-911-111-127' },

  // Grade 12A (Natural Science stream)
  { studentId: 'STU-2026-028', firstName: 'Bethel', lastName: 'Tekle', gender: Gender.FEMALE, dateOfBirth: new Date('2008-05-12'), className: '12A', parentEmail: 'parent28@marvelasella.edu.et', parentFirstName: 'Eden', parentLastName: 'Tekle', parentPhone: '+251-911-111-128' },
  { studentId: 'STU-2026-029', firstName: 'Dawit', lastName: 'Kassa', gender: Gender.MALE, dateOfBirth: new Date('2008-01-08'), className: '12A', parentEmail: 'parent29@marvelasella.edu.et', parentFirstName: 'Tigist', parentLastName: 'Kassa', parentPhone: '+251-911-111-129' },
  { studentId: 'STU-2026-030', firstName: 'Eden', lastName: 'Hailu', gender: Gender.FEMALE, dateOfBirth: new Date('2008-09-22'), className: '12A', parentEmail: 'parent30@marvelasella.edu.et', parentFirstName: 'Mulugeta', parentLastName: 'Hailu', parentPhone: '+251-911-111-130' },

  // Grade 12B (Business stream)
  { studentId: 'STU-2026-031', firstName: 'Fikru', lastName: 'Yohannes', gender: Gender.MALE, dateOfBirth: new Date('2008-04-16'), className: '12B', parentEmail: 'parent31@marvelasella.edu.et', parentFirstName: 'Selam', parentLastName: 'Yohannes', parentPhone: '+251-911-111-131' },
  { studentId: 'STU-2026-032', firstName: 'Helen', lastName: 'Mulugeta', gender: Gender.FEMALE, dateOfBirth: new Date('2008-10-29'), className: '12B', parentEmail: 'parent32@marvelasella.edu.et', parentFirstName: 'Abebe', parentLastName: 'Mulugeta', parentPhone: '+251-911-111-132' },
  { studentId: 'STU-2026-033', firstName: 'Kalkidan', lastName: 'Tadesse', gender: Gender.FEMALE, dateOfBirth: new Date('2008-02-11'), className: '12B', parentEmail: 'parent33@marvelasella.edu.et', parentFirstName: 'Alemitu', parentLastName: 'Tadesse', parentPhone: '+251-911-111-133' },
];

async function main() {
  console.log('🌱 Creating students and parents...\n');

  // Get classes
  const classes = await prisma.class.findMany({
    where: { gradeLevel: { schoolId: 'school-marvel-asella' } },
    include: { gradeLevel: true },
  });
  const classMap = new Map(classes.map(c => [c.name, c.id]));
  console.log('Classes found:', Array.from(classMap.keys()));

  // Get grade levels
  const gradeLevels = await prisma.gradeLevel.findMany({
    where: { schoolId: 'school-marvel-asella' },
  });
  const gradeLevelMap = new Map(gradeLevels.map(g => [g.name, g]));

  // Get academic year
  const academicYear = await prisma.academicYear.findFirst({
    where: { schoolId: 'school-marvel-asella' },
  });

  let parentCount = 0;
  let studentCount = 0;

  for (const studentData of students) {
    console.log(`\n👨‍🎓 Creating student: ${studentData.firstName} ${studentData.lastName} (${studentData.className})`);

    try {
      // Get class ID
      const classId = classMap.get(studentData.className);
      if (!classId) {
        console.log(`  ❌ Class ${studentData.className} not found`);
        continue;
      }

      const gradeLevel = gradeLevelMap.get(studentData.className.substring(0, studentData.className.length - 1).replace('Grade ', 'Grade '));
      // Actually the className format is "9A", "10A", "11A", "12A"
      // So grade is just the number part
      const gradeNumber = studentData.className.slice(0, -1);
      const gradeName = `Grade ${gradeNumber}`;
      const gradeLevelObj = gradeLevelMap.get(gradeName);
      if (!gradeLevelObj) {
        console.log(`  ❌ Grade level ${gradeName} not found`);
        continue;
      }

      // Create parent user first
      const parentPasswordHash = await bcrypt.hash('Parent123!', 10);
      const parentUser = await prisma.user.upsert({
        where: { email: studentData.parentEmail },
        update: {
          firstName: studentData.parentFirstName,
          lastName: studentData.parentLastName,
          phone: studentData.parentPhone,
          role: UserRole.PARENT,
          status: 'ACTIVE',
          emailVerified: true,
          schoolId: 'school-marvel-asella',
        },
        create: {
          email: studentData.parentEmail,
          passwordHash: parentPasswordHash,
          firstName: studentData.parentFirstName,
          lastName: studentData.parentLastName,
          phone: studentData.parentPhone,
          role: UserRole.PARENT,
          status: 'ACTIVE',
          emailVerified: true,
          schoolId: 'school-marvel-asella',
        },
      });
      console.log(`  ✅ Parent user created: ${parentUser.email}`);

      // Create parent profile
      const parent = await prisma.parent.upsert({
        where: { userId: parentUser.id },
        update: {
          occupation: 'Parent',
          phone: studentData.parentPhone,
          address: 'Asella, Oromia Region, Ethiopia',
        },
        create: {
          userId: parentUser.id,
          occupation: 'Parent',
          phone: studentData.parentPhone,
          address: 'Asella, Oromia Region, Ethiopia',
        },
      });
      console.log(`  ✅ Parent profile created`);

      // Create student user
      const studentPasswordHash = await bcrypt.hash('Student123!', 10);
      const studentEmail = `${studentData.firstName.toLowerCase()}.${studentData.lastName.toLowerCase()}.${studentData.studentId}@marvelasella.edu.et`;
      const studentUser = await prisma.user.upsert({
        where: { email: studentEmail },
        update: {
          firstName: studentData.firstName,
          lastName: studentData.lastName,
          phone: studentData.parentPhone, // Using parent phone for student
          role: UserRole.STUDENT,
          status: 'ACTIVE',
          emailVerified: true,
          schoolId: 'school-marvel-asella',
        },
        create: {
          email: studentEmail,
          passwordHash: studentPasswordHash,
          firstName: studentData.firstName,
          lastName: studentData.lastName,
          phone: studentData.parentPhone,
          role: UserRole.STUDENT,
          status: 'ACTIVE',
          emailVerified: true,
          schoolId: 'school-marvel-asella',
        },
      });
      console.log(`  ✅ Student user created: ${studentUser.email}`);

      // Create student profile
      const student = await prisma.student.upsert({
        where: { userId: studentUser.id },
        update: {
          studentId: studentData.studentId,
          dateOfBirth: studentData.dateOfBirth,
          gender: studentData.gender,
          address: 'Asella, Oromia Region, Ethiopia',
          bloodGroup: 'O+',
          parentId: parent.id,
          classId: classId,
          gradeLevelId: gradeLevelObj.id,
          enrollmentDate: new Date('2026-09-01'),
          status: 'ACTIVE',
        },
        create: {
          userId: studentUser.id,
          studentId: studentData.studentId,
          dateOfBirth: studentData.dateOfBirth,
          gender: studentData.gender,
          address: 'Asella, Oromia Region, Ethiopia',
          bloodGroup: 'O+',
          parentId: parent.id,
          classId: classId,
          gradeLevelId: gradeLevelObj.id,
          enrollmentDate: new Date('2026-09-01'),
          status: 'ACTIVE',
        },
      });
      console.log(`  ✅ Student profile created: ${student.studentId}`);

      // Link parent to student
      await prisma.parentStudent.upsert({
        where: { parentId_studentId: { parentId: parent.id, studentId: student.id } },
        update: { relationship: 'Father', isPrimary: true },
        create: {
          parentId: parent.id,
          studentId: student.id,
          relationship: 'Father',
          isPrimary: true,
        },
      });
      console.log(`  ✅ Parent-Student link created`);

      parentCount++;
      studentCount++;

    } catch (error) {
      console.log(`  ❌ Error: ${error.message}`);
    }
  }

  console.log(`\n🎉 Created ${parentCount} parents and ${studentCount} students successfully!`);
}

main()
  .catch((e) => {
    console.error('❌ Error creating students/parents:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });