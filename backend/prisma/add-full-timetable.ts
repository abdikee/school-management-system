import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Period time mapping
const periodTimes: Record<number, { start: string; end: string }> = {
  1: { start: '08:00', end: '08:45' },
  2: { start: '08:45', end: '09:30' },
  3: { start: '09:30', end: '10:15' },
  4: { start: '10:15', end: '11:00' },
  5: { start: '11:30', end: '12:15' },
  6: { start: '12:15', end: '13:00' },
  7: { start: '14:00', end: '14:45' },
  8: { start: '14:45', end: '15:30' },
};

// Subject order for each grade (core subjects first, then electives)
// We'll rotate subjects across days to create balanced schedules
const gradeSubjects = {
  'Grade 9': ['AMH', 'ENG', 'MAT', 'PHY', 'CHM', 'BIO', 'GEO', 'HIS', 'CIV', 'PE', 'ICT'],
  'Grade 10': ['AMH', 'ENG', 'MAT', 'PHY', 'CHM', 'BIO', 'GEO', 'HIS', 'CIV', 'PE', 'ICT'],
  'Grade 11': ['AMH', 'ENG', 'MAT', 'PHY', 'CHM', 'BIO', 'TD', 'BUS', 'CIV', 'PE', 'ICT', 'ECO'],
  'Grade 12': ['AMH', 'ENG', 'MAT', 'PHY', 'CHM', 'BIO', 'TD', 'BUS', 'CIV', 'PE', 'ICT', 'ECO'],
};

// Generate timetable for all classes, all days (Mon-Fri), all periods
function generateTimetableEntries() {
  const entries: any[] = [];
  const classes = [
    '9A', '9B', '9C',
    '10A', '10B', '10C',
    '11A', '11B', '11C',
    '12A', '12B', '12C',
  ];

  for (const className of classes) {
    const gradeNum = parseInt(className.slice(0, -1));
    const gradeName = `Grade ${gradeNum}`;
    const subjects = gradeSubjects[gradeName as keyof typeof gradeSubjects] || [];

    // Create a rotating schedule for each day
    for (let day = 1; day <= 5; day++) { // Mon-Fri
      // Shift subjects by day to create variety
      const daySubjects = [...subjects];
      // Rotate by (day-1) * 2 positions
      const shift = (day - 1) * 2;
      for (let i = 0; i < shift; i++) {
        daySubjects.push(daySubjects.shift()!);
      }

      // Fill 8 periods per day
      for (let period = 1; period <= 8; period++) {
        const subjectIndex = (period - 1) % daySubjects.length;
        entries.push({
          className,
          subjectCode: daySubjects[subjectIndex],
          dayOfWeek: day,
          period,
        });
      }
    }
  }
  return entries;
}

const timetableData = generateTimetableEntries();

async function main() {
  console.log('🌱 Creating full timetable entries (Mon-Fri, 8 periods/day)...\n');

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
    include: { teacher: true, subject: true },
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
  let skippedCount = 0;

  for (const entry of timetableData) {
    const classId = classMap.get(entry.className);
    if (!classId) {
      skippedCount++;
      continue;
    }

    const classObj = classes.find(c => c.id === classId);
    if (!classObj) {
      skippedCount++;
      continue;
    }

    // Find subject for this grade level and code
    const subjectKey = `${classObj.gradeLevelId}-${entry.subjectCode}`;
    const subjectId = subjectMap.get(subjectKey);

    if (!subjectId) {
      skippedCount++;
      continue;
    }

    // Find teacher for this subject
    const teacherId = teacherSubjectMap.get(subjectKey);

    if (!teacherId) {
      skippedCount++;
      continue;
    }

    const timeSlot = periodTimes[entry.period];
    if (!timeSlot) {
      skippedCount++;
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
      // Entry might already exist (unique constraint), skip
      skippedCount++;
    }
  }

  console.log(`\n✅ Created ${createdCount} new timetable entries`);
  console.log(`⏭️  Skipped ${skippedCount} (already exist or missing data)`);
  console.log('🎉 Full timetable creation completed!');
}

main()
  .catch((e) => {
    console.error('❌ Error creating timetable:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });