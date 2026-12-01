import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Stream enrollment mapping based on student classes
// Grade 11A -> Natural Science, 11B -> Social Science, 11C -> Business
// Grade 12A -> Natural Science, 12B -> Business, 12C -> Technical
const streamEnrollments = {
  '11A': 'Natural Science',
  '11B': 'Social Science',
  '11C': 'Business',
  '12A': 'Natural Science',
  '12B': 'Business',
  '12C': 'Technical',
};

async function main() {
  console.log('🌱 Enrolling students in streams...\n');

  // Get academic year
  const academicYear = await prisma.academicYear.findFirst({
    where: { schoolId: 'school-marvel-asella' },
  });

  if (!academicYear) {
    console.error('❌ No academic year found');
    process.exit(1);
  }

  // Get streams
  const streams = await prisma.stream.findMany({
    where: { schoolId: 'school-marvel-asella', isActive: true },
  });
  const streamMap = new Map(streams.map(s => [`${s.gradeLevelId}-${s.code}`, s.id]));

  // Get grade levels
  const gradeLevels = await prisma.gradeLevel.findMany({
    where: { schoolId: 'school-marvel-asella' },
  });
  const gradeLevelMap = new Map(gradeLevels.map(g => [g.name, g.id]));

  // Get students with their classes
  const students = await prisma.student.findMany({
    where: { gradeLevel: { schoolId: 'school-marvel-asella' } },
    include: {
      class: { include: { gradeLevel: true } },
      user: true,
    },
  });

  for (const student of students) {
    if (!student.class || !student.user) continue;

    const className = student.class.name;
    const gradeName = student.class.gradeLevel.name;
    const gradeLevelId = student.class.gradeLevel.id;

    // Only enroll Grade 11 and 12 students in streams
    if (gradeName === 'Grade 11' || gradeName === 'Grade 12') {
      const streamName = streamEnrollments[className as keyof typeof streamEnrollments];
      if (!streamName) {
        console.log(`  ⚠️  No stream mapping for class ${className}`);
        continue;
      }

      const streamKey = `${gradeLevelId}-${streamName.split(' ')[0].toUpperCase()}`;
      // Find stream by grade level and name
      const stream = streams.find(s => s.gradeLevelId === gradeLevelId && s.name === streamName);

      if (!stream) {
        console.log(`  ❌ Stream ${streamName} not found for ${gradeName}`);
        continue;
      }

      try {
        await prisma.studentStream.upsert({
          where: { studentId_academicYearId: { studentId: student.id, academicYearId: academicYear.id } },
          update: { streamId: stream.id },
          create: {
            studentId: student.id,
            streamId: stream.id,
            academicYearId: academicYear.id,
          },
        });
        console.log(`  ✅ ${student.user.firstName} ${student.user.lastName} (${className}) -> ${streamName}`);
      } catch (error) {
        console.log(`  ❌ ${student.user.firstName} ${student.user.lastName}: ${error.message}`);
      }
    }
  }

  console.log('\n🎉 Stream enrollment completed!');
}

main()
  .catch((e) => {
    console.error('❌ Error enrolling streams:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });