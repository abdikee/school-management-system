import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Period time mapping
const periodTimes: Record<number, { start: string; end: string }> = {
  1: { start: '08:00', end: '08:45' },
  2: { start: '08:45', end: '09:30' },
  3: { start: '09:30', end: '10:15' },
  4: { start: '10:15', end: '11:00' },
  5: { start: '11:30', end: '12:15' }, // After break
  6: { start: '12:15', end: '13:00' },
  7: { start: '14:00', end: '14:45' }, // After lunch
  8: { start: '14:45', end: '15:30' },
};

// Timetable structure for Ethiopian school (Monday-Friday, 8 periods per day)
const timetableData = [
  // Grade 9A
  { className: '9A', subjectCode: 'AMH', dayOfWeek: 1, period: 1 },
  { className: '9A', subjectCode: 'ENG', dayOfWeek: 1, period: 2 },
  { className: '9A', subjectCode: 'MAT', dayOfWeek: 1, period: 3 },
  { className: '9A', subjectCode: 'PHY', dayOfWeek: 1, period: 4 },
  { className: '9A', subjectCode: 'CHM', dayOfWeek: 1, period: 5 },
  { className: '9A', subjectCode: 'BIO', dayOfWeek: 1, period: 6 },
  { className: '9A', subjectCode: 'GEO', dayOfWeek: 1, period: 7 },
  { className: '9A', subjectCode: 'PE', dayOfWeek: 1, period: 8 },

  { className: '9A', subjectCode: 'ENG', dayOfWeek: 2, period: 1 },
  { className: '9A', subjectCode: 'MAT', dayOfWeek: 2, period: 2 },
  { className: '9A', subjectCode: 'HIS', dayOfWeek: 2, period: 3 },
  { className: '9A', subjectCode: 'CIV', dayOfWeek: 2, period: 4 },
  { className: '9A', subjectCode: 'ICT', dayOfWeek: 2, period: 5 },
  { className: '9A', subjectCode: 'AMH', dayOfWeek: 2, period: 6 },
  { className: '9A', subjectCode: 'PHY', dayOfWeek: 2, period: 7 },
  { className: '9A', subjectCode: 'CHM', dayOfWeek: 2, period: 8 },

  { className: '9A', subjectCode: 'MAT', dayOfWeek: 3, period: 1 },
  { className: '9A', subjectCode: 'BIO', dayOfWeek: 3, period: 2 },
  { className: '9A', subjectCode: 'GEO', dayOfWeek: 3, period: 3 },
  { className: '9A', subjectCode: 'HIS', dayOfWeek: 3, period: 4 },
  { className: '9A', subjectCode: 'ENG', dayOfWeek: 3, period: 5 },
  { className: '9A', subjectCode: 'CIV', dayOfWeek: 3, period: 6 },
  { className: '9A', subjectCode: 'AMH', dayOfWeek: 3, period: 7 },
  { className: '9A', subjectCode: 'PE', dayOfWeek: 3, period: 8 },

  { className: '9A', subjectCode: 'PHY', dayOfWeek: 4, period: 1 },
  { className: '9A', subjectCode: 'CHM', dayOfWeek: 4, period: 2 },
  { className: '9A', subjectCode: 'BIO', dayOfWeek: 4, period: 3 },
  { className: '9A', subjectCode: 'MAT', dayOfWeek: 4, period: 4 },
  { className: '9A', subjectCode: 'ENG', dayOfWeek: 4, period: 5 },
  { className: '9A', subjectCode: 'ICT', dayOfWeek: 4, period: 6 },
  { className: '9A', subjectCode: 'GEO', dayOfWeek: 4, period: 7 },
  { className: '9A', subjectCode: 'HIS', dayOfWeek: 4, period: 8 },

  { className: '9A', subjectCode: 'CIV', dayOfWeek: 5, period: 1 },
  { className: '9A', subjectCode: 'AMH', dayOfWeek: 5, period: 2 },
  { className: '9A', subjectCode: 'ENG', dayOfWeek: 5, period: 3 },
  { className: '9A', subjectCode: 'MAT', dayOfWeek: 5, period: 4 },
  { className: '9A', subjectCode: 'PE', dayOfWeek: 5, period: 5 },
  { className: '9A', subjectCode: 'PHY', dayOfWeek: 5, period: 6 },
  { className: '9A', subjectCode: 'CHM', dayOfWeek: 5, period: 7 },
  { className: '9A', subjectCode: 'BIO', dayOfWeek: 5, period: 8 },

  // Grade 9B (similar but shifted)
  { className: '9B', subjectCode: 'ENG', dayOfWeek: 1, period: 1 },
  { className: '9B', subjectCode: 'MAT', dayOfWeek: 1, period: 2 },
  { className: '9B', subjectCode: 'AMH', dayOfWeek: 1, period: 3 },
  { className: '9B', subjectCode: 'PHY', dayOfWeek: 1, period: 4 },
  { className: '9B', subjectCode: 'CHM', dayOfWeek: 1, period: 5 },
  { className: '9B', subjectCode: 'BIO', dayOfWeek: 1, period: 6 },
  { className: '9B', subjectCode: 'HIS', dayOfWeek: 1, period: 7 },
  { className: '9B', subjectCode: 'GEO', dayOfWeek: 1, period: 8 },

  { className: '9B', subjectCode: 'MAT', dayOfWeek: 2, period: 1 },
  { className: '9B', subjectCode: 'ENG', dayOfWeek: 2, period: 2 },
  { className: '9B', subjectCode: 'CIV', dayOfWeek: 2, period: 3 },
  { className: '9B', subjectCode: 'ICT', dayOfWeek: 2, period: 4 },
  { className: '9B', subjectCode: 'PHY', dayOfWeek: 2, period: 5 },
  { className: '9B', subjectCode: 'CHM', dayOfWeek: 2, period: 6 },
  { className: '9B', subjectCode: 'BIO', dayOfWeek: 2, period: 7 },
  { className: '9B', subjectCode: 'PE', dayOfWeek: 2, period: 8 },

  { className: '9B', subjectCode: 'AMH', dayOfWeek: 3, period: 1 },
  { className: '9B', subjectCode: 'GEO', dayOfWeek: 3, period: 2 },
  { className: '9B', subjectCode: 'HIS', dayOfWeek: 3, period: 3 },
  { className: '9B', subjectCode: 'MAT', dayOfWeek: 3, period: 4 },
  { className: '9B', subjectCode: 'ENG', dayOfWeek: 3, period: 5 },
  { className: '9B', subjectCode: 'PHY', dayOfWeek: 3, period: 6 },
  { className: '9B', subjectCode: 'CHM', dayOfWeek: 3, period: 7 },
  { className: '9B', subjectCode: 'BIO', dayOfWeek: 3, period: 8 },

  { className: '9B', subjectCode: 'CIV', dayOfWeek: 4, period: 1 },
  { className: '9B', subjectCode: 'ICT', dayOfWeek: 4, period: 2 },
  { className: '9B', subjectCode: 'AMH', dayOfWeek: 4, period: 3 },
  { className: '9B', subjectCode: 'ENG', dayOfWeek: 4, period: 4 },
  { className: '9B', subjectCode: 'MAT', dayOfWeek: 4, period: 5 },
  { className: '9B', subjectCode: 'PHY', dayOfWeek: 4, period: 6 },
  { className: '9B', subjectCode: 'CHM', dayOfWeek: 4, period: 7 },
  { className: '9B', subjectCode: 'BIO', dayOfWeek: 4, period: 8 },

  { className: '9B', subjectCode: 'PE', dayOfWeek: 5, period: 1 },
  { className: '9B', subjectCode: 'GEO', dayOfWeek: 5, period: 2 },
  { className: '9B', subjectCode: 'HIS', dayOfWeek: 5, period: 3 },
  { className: '9B', subjectCode: 'CIV', dayOfWeek: 5, period: 4 },
  { className: '9B', subjectCode: 'AMH', dayOfWeek: 5, period: 5 },
  { className: '9B', subjectCode: 'ENG', dayOfWeek: 5, period: 6 },
  { className: '9B', subjectCode: 'MAT', dayOfWeek: 5, period: 7 },
  { className: '9B', subjectCode: 'ICT', dayOfWeek: 5, period: 8 },

  // Add more classes for Grade 10, 11, 12
  // Grade 10A
  { className: '10A', subjectCode: 'AMH', dayOfWeek: 1, period: 1 },
  { className: '10A', subjectCode: 'ENG', dayOfWeek: 1, period: 2 },
  { className: '10A', subjectCode: 'MAT', dayOfWeek: 1, period: 3 },
  { className: '10A', subjectCode: 'PHY', dayOfWeek: 1, period: 4 },
  { className: '10A', subjectCode: 'CHM', dayOfWeek: 1, period: 5 },
  { className: '10A', subjectCode: 'BIO', dayOfWeek: 1, period: 6 },
  { className: '10A', subjectCode: 'GEO', dayOfWeek: 1, period: 7 },
  { className: '10A', subjectCode: 'PE', dayOfWeek: 1, period: 8 },

  // Grade 10B
  { className: '10B', subjectCode: 'ENG', dayOfWeek: 1, period: 1 },
  { className: '10B', subjectCode: 'MAT', dayOfWeek: 1, period: 2 },
  { className: '10B', subjectCode: 'AMH', dayOfWeek: 1, period: 3 },
  { className: '10B', subjectCode: 'PHY', dayOfWeek: 1, period: 4 },
  { className: '10B', subjectCode: 'CHM', dayOfWeek: 1, period: 5 },
  { className: '10B', subjectCode: 'BIO', dayOfWeek: 1, period: 6 },
  { className: '10B', subjectCode: 'HIS', dayOfWeek: 1, period: 7 },
  { className: '10B', subjectCode: 'GEO', dayOfWeek: 1, period: 8 },

  // Grade 11A (Natural Science)
  { className: '11A', subjectCode: 'AMH', dayOfWeek: 1, period: 1 },
  { className: '11A', subjectCode: 'ENG', dayOfWeek: 1, period: 2 },
  { className: '11A', subjectCode: 'MAT', dayOfWeek: 1, period: 3 },
  { className: '11A', subjectCode: 'PHY', dayOfWeek: 1, period: 4 },
  { className: '11A', subjectCode: 'CHM', dayOfWeek: 1, period: 5 },
  { className: '11A', subjectCode: 'BIO', dayOfWeek: 1, period: 6 },
  { className: '11A', subjectCode: 'CIV', dayOfWeek: 1, period: 7 },
  { className: '11A', subjectCode: 'ICT', dayOfWeek: 1, period: 8 },

  // Grade 11B (Social Science)
  { className: '11B', subjectCode: 'ENG', dayOfWeek: 1, period: 1 },
  { className: '11B', subjectCode: 'MAT', dayOfWeek: 1, period: 2 },
  { className: '11B', subjectCode: 'AMH', dayOfWeek: 1, period: 3 },
  { className: '11B', subjectCode: 'HIS', dayOfWeek: 1, period: 4 },
  { className: '11B', subjectCode: 'GEO', dayOfWeek: 1, period: 5 },
  { className: '11B', subjectCode: 'CIV', dayOfWeek: 1, period: 6 },
  { className: '11B', subjectCode: 'ECO', dayOfWeek: 1, period: 7 },
  { className: '11B', subjectCode: 'ICT', dayOfWeek: 1, period: 8 },

  // Grade 12A (Natural Science)
  { className: '12A', subjectCode: 'AMH', dayOfWeek: 1, period: 1 },
  { className: '12A', subjectCode: 'ENG', dayOfWeek: 1, period: 2 },
  { className: '12A', subjectCode: 'MAT', dayOfWeek: 1, period: 3 },
  { className: '12A', subjectCode: 'PHY', dayOfWeek: 1, period: 4 },
  { className: '12A', subjectCode: 'CHM', dayOfWeek: 1, period: 5 },
  { className: '12A', subjectCode: 'BIO', dayOfWeek: 1, period: 6 },
  { className: '12A', subjectCode: 'CIV', dayOfWeek: 1, period: 7 },
  { className: '12A', subjectCode: 'TD', dayOfWeek: 1, period: 8 },

  // Grade 12B (Business)
  { className: '12B', subjectCode: 'ENG', dayOfWeek: 1, period: 1 },
  { className: '12B', subjectCode: 'MAT', dayOfWeek: 1, period: 2 },
  { className: '12B', subjectCode: 'AMH', dayOfWeek: 1, period: 3 },
  { className: '12B', subjectCode: 'BUS', dayOfWeek: 1, period: 4 },
  { className: '12B', subjectCode: 'ECO', dayOfWeek: 1, period: 5 },
  { className: '12B', subjectCode: 'CIV', dayOfWeek: 1, period: 6 },
  { className: '12B', subjectCode: 'ICT', dayOfWeek: 1, period: 7 },
  { className: '12B', subjectCode: 'PE', dayOfWeek: 1, period: 8 },
];

async function main() {
  console.log('🌱 Creating timetable entries...\n');

  // Get academic year
  const academicYear = await prisma.academicYear.findFirst({
    where: { schoolId: 'school-marvel-asella' },
  });

  if (!academicYear) {
    console.error('❌ No academic year found');
    process.exit(1);
  }

  // Get classes
  const classes = await prisma.class.findMany({
    where: { gradeLevel: { schoolId: 'school-marvel-asella' } },
  });
  const classMap = new Map(classes.map(c => [c.name, c.id]));

  // Get subjects
  const subjects = await prisma.subject.findMany({
    where: { gradeLevel: { schoolId: 'school-marvel-asella' } },
  });
  const subjectMap = new Map();
  for (const subj of subjects) {
    const key = `${subj.gradeLevelId}-${subj.code}`;
    subjectMap.set(key, subj.id);
  }

  // Get teachers for subject assignments
  const teacherAssignments = await prisma.teacherAssignment.findMany({
    where: {
      academicYearId: academicYear.id,
      subjectId: { not: null },
      isActive: true,
    },
    include: { teacher: true, subject: true, department: true },
  });

  // Build teacher-subject-class mapping
  const teacherSubjectMap = new Map();
  for (const ta of teacherAssignments) {
    if (ta.subject) {
      const key = `${ta.subject.gradeLevelId}-${ta.subject.code}`;
      if (!teacherSubjectMap.has(key)) {
        teacherSubjectMap.set(key, ta.teacherId);
      }
    }
  }

  let createdCount = 0;

  for (const entry of timetableData) {
    const classId = classMap.get(entry.className);
    if (!classId) {
      console.log(`  ⚠️  Class ${entry.className} not found`);
      continue;
    }

    const classObj = classes.find(c => c.id === classId);
    if (!classObj) continue;

    // Find subject for this grade level and code
    const subjectKey = `${classObj.gradeLevelId}-${entry.subjectCode}`;
    const subjectId = subjectMap.get(subjectKey);

    if (!subjectId) {
      console.log(`  ⚠️  Subject ${entry.subjectCode} not found for ${entry.className}`);
      continue;
    }

    // Find teacher for this subject
    const teacherId = teacherSubjectMap.get(subjectKey);

    if (!teacherId) {
      console.log(`  ⚠️  No teacher assigned for ${entry.subjectCode} in ${entry.className}`);
      continue;
    }

    const timeSlot = periodTimes[entry.period];
    if (!timeSlot) {
      console.log(`  ⚠️  Invalid period ${entry.period}`);
      continue;
    }

    try {
      await prisma.timetableEntry.create({
        data: {
          classId,
          subjectId,
          teacherId,
          dayOfWeek: entry.dayOfWeek,
          startTime: timeSlot.start,
          endTime: timeSlot.end,
          room: `${entry.className}-Room`,
          isActive: true,
        },
      });
      createdCount++;
    } catch (error) {
      // Entry might already exist, skip
    }
  }

  console.log(`\n✅ Created ${createdCount} timetable entries`);
  console.log('🎉 Timetable creation completed!');
}

main()
  .catch((e) => {
    console.error('❌ Error creating timetable:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });