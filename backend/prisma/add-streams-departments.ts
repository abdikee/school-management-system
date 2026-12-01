import { PrismaClient, StreamType } from '@prisma/client';

const prisma = new PrismaClient();

// Departments for the school
const departments = [
  { name: 'Languages', code: 'LANG', description: 'Language departments (Amharic, English, etc.)' },
  { name: 'Mathematics', code: 'MATH', description: 'Mathematics department' },
  { name: 'Natural Sciences', code: 'SCI', description: 'Physics, Chemistry, Biology' },
  { name: 'Social Sciences', code: 'SOC', description: 'History, Geography, Civics' },
  { name: 'Business & Economics', code: 'BUS', description: 'Business Education, Economics' },
  { name: 'Technical & Vocational', code: 'TECH', description: 'Technical Drawing, ICT' },
  { name: 'Physical Education', code: 'PE', description: 'Physical Education and Sports' },
];

// Streams for Grade 11 and 12
const streams = [
  // Grade 11 streams
  { name: 'Natural Science', code: 'SCI', type: StreamType.SCIENCE, description: 'Science stream with focus on Physics, Chemistry, Biology, Mathematics', gradeLevelName: 'Grade 11', maxStudents: 40, gradeLevelId: '' },
  { name: 'Social Science', code: 'SOC', type: StreamType.SOCIAL_SCIENCE, description: 'Social science stream with focus on History, Geography, Civics', gradeLevelName: 'Grade 11', maxStudents: 45, gradeLevelId: '' },
  { name: 'Business', code: 'BUS', type: StreamType.BUSINESS, description: 'Business stream with focus on Business Education, Economics, Mathematics', gradeLevelName: 'Grade 11', maxStudents: 40, gradeLevelId: '' },
  { name: 'Technical', code: 'TECH', type: StreamType.TECHNICAL, description: 'Technical stream with focus on Technical Drawing, Physics, Mathematics, ICT', gradeLevelName: 'Grade 11', maxStudents: 35, gradeLevelId: '' },

  // Grade 12 streams (same as Grade 11)
  { name: 'Natural Science', code: 'SCI', type: StreamType.SCIENCE, description: 'Science stream with focus on Physics, Chemistry, Biology, Mathematics', gradeLevelName: 'Grade 12', maxStudents: 40, gradeLevelId: '' },
  { name: 'Social Science', code: 'SOC', type: StreamType.SOCIAL_SCIENCE, description: 'Social science stream with focus on History, Geography, Civics', gradeLevelName: 'Grade 12', maxStudents: 45, gradeLevelId: '' },
  { name: 'Business', code: 'BUS', type: StreamType.BUSINESS, description: 'Business stream with focus on Business Education, Economics, Mathematics', gradeLevelName: 'Grade 12', maxStudents: 40, gradeLevelId: '' },
  { name: 'Technical', code: 'TECH', type: StreamType.TECHNICAL, description: 'Technical stream with focus on Technical Drawing, Physics, Mathematics, ICT', gradeLevelName: 'Grade 12', maxStudents: 35, gradeLevelId: '' },
];

// Subject combinations for each stream
const streamSubjects = {
  'Natural Science': [
    { subjectCode: 'PHY', isRequired: true },
    { subjectCode: 'CHM', isRequired: true },
    { subjectCode: 'BIO', isRequired: true },
    { subjectCode: 'MAT', isRequired: true },
    { subjectCode: 'ENG', isRequired: true },
    { subjectCode: 'AMH', isRequired: true },
    { subjectCode: 'CIV', isRequired: true },
    { subjectCode: 'ICT', isRequired: false },
    { subjectCode: 'PE', isRequired: false },
  ],
  'Social Science': [
    { subjectCode: 'HIS', isRequired: true },
    { subjectCode: 'GEO', isRequired: true },
    { subjectCode: 'CIV', isRequired: true },
    { subjectCode: 'MAT', isRequired: true },
    { subjectCode: 'ENG', isRequired: true },
    { subjectCode: 'AMH', isRequired: true },
    { subjectCode: 'ECO', isRequired: false }, // If economics exists
    { subjectCode: 'ICT', isRequired: false },
    { subjectCode: 'PE', isRequired: false },
  ],
  'Business': [
    { subjectCode: 'BUS', isRequired: true },
    { subjectCode: 'MAT', isRequired: true },
    { subjectCode: 'ENG', isRequired: true },
    { subjectCode: 'AMH', isRequired: true },
    { subjectCode: 'CIV', isRequired: true },
    { subjectCode: 'ECO', isRequired: false },
    { subjectCode: 'ICT', isRequired: false },
    { subjectCode: 'PE', isRequired: false },
  ],
  'Technical': [
    { subjectCode: 'TD', isRequired: true },
    { subjectCode: 'PHY', isRequired: true },
    { subjectCode: 'MAT', isRequired: true },
    { subjectCode: 'ENG', isRequired: true },
    { subjectCode: 'AMH', isRequired: true },
    { subjectCode: 'CIV', isRequired: true },
    { subjectCode: 'ICT', isRequired: true },
    { subjectCode: 'PE', isRequired: false },
  ],
};

async function main() {
  console.log('🌱 Creating departments and streams...\n');

  // Get school and grade levels
  const gradeLevels = await prisma.gradeLevel.findMany({
    where: { schoolId: 'school-marvel-asella' },
    orderBy: { order: 'asc' },
  });

  const gradeLevelMap = new Map(gradeLevels.map(g => [g.name, g]));

  // Create departments
  console.log('🏢 Creating departments:');
  for (const dept of departments) {
    try {
      const created = await prisma.department.upsert({
        where: { schoolId_code: { schoolId: 'school-marvel-asella', code: dept.code } },
        update: { name: dept.name, description: dept.description },
        create: { ...dept, schoolId: 'school-marvel-asella' },
      });
      console.log(`  ✅ ${created.name} (${created.code})`);
    } catch (error) {
      console.log(`  ❌ ${dept.name}: ${error.message}`);
    }
  }

  // Create streams
  console.log('\n🌊 Creating streams:');
  for (const stream of streams) {
    const gradeLevel = gradeLevelMap.get(stream.gradeLevelName);
    if (!gradeLevel) {
      console.log(`  ⚠️  Grade level ${stream.gradeLevelName} not found`);
      continue;
    }
    stream.gradeLevelId = gradeLevel.id;

    try {
      const created = await prisma.stream.upsert({
        where: { schoolId_gradeLevelId_code: { schoolId: 'school-marvel-asella', gradeLevelId: gradeLevel.id, code: stream.code } },
        update: { name: stream.name, type: stream.type, description: stream.description, maxStudents: stream.maxStudents },
        create: {
          name: stream.name,
          code: stream.code,
          type: stream.type,
          description: stream.description,
          maxStudents: stream.maxStudents,
          schoolId: 'school-marvel-asella',
          gradeLevelId: gradeLevel.id,
          isActive: true,
        },
      });
      console.log(`  ✅ ${created.name} (${stream.gradeLevelName}) - ${created.maxStudents} max students`);
    } catch (error) {
      console.log(`  ❌ ${stream.name} (${stream.gradeLevelName}): ${error.message}`);
    }
  }

  // Create subject combinations for each stream
  console.log('\n🔗 Creating subject combinations for streams:');
  const allStreams = await prisma.stream.findMany({
    where: { schoolId: 'school-marvel-asella' },
    include: { gradeLevel: true },
  });

  const allSubjects = await prisma.subject.findMany({
    where: { gradeLevel: { schoolId: 'school-marvel-asella' } },
  });
  const subjectMap = new Map(allSubjects.map(s => [s.code, s]));

  for (const stream of allStreams) {
    const subjects = streamSubjects[stream.name as keyof typeof streamSubjects];
    if (!subjects) continue;

    console.log(`\n  📚 ${stream.name} (${stream.gradeLevel.name}):`);
    for (const subj of subjects) {
      const subject = subjectMap.get(subj.subjectCode);
      if (!subject) {
        console.log(`    ⚠️  Subject ${subj.subjectCode} not found for ${stream.gradeLevel.name}`);
        continue;
      }

      try {
        await prisma.subjectCombination.upsert({
          where: { streamId_subjectId: { streamId: stream.id, subjectId: subject.id } },
          update: { isRequired: subj.isRequired },
          create: {
            streamId: stream.id,
            subjectId: subject.id,
            isRequired: subj.isRequired,
            order: 0,
          },
        });
        console.log(`    ✅ ${subject.name} (${subj.isRequired ? 'Required' : 'Elective'})`);
      } catch (error) {
        console.log(`    ❌ ${subject.name}: ${error.message}`);
      }
    }
  }

  console.log('\n🎉 Departments and streams created successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error creating departments/streams:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });