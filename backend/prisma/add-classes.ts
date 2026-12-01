import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Sections for each grade level
const sectionsByGrade = {
  'Grade 9': ['9A', '9B', '9C'],
  'Grade 10': ['10A', '10B', '10C'],
  'Grade 11': ['11A', '11B', '11C'],
  'Grade 12': ['12A', '12B', '12C'],
};

async function main() {
  console.log('🌱 Creating classes/sections for all grade levels...\n');

  // Get academic year
  const academicYear = await prisma.academicYear.findFirst({
    where: { schoolId: 'school-marvel-asella' },
  });

  if (!academicYear) {
    console.error('❌ No academic year found for school-marvel-asella');
    process.exit(1);
  }

  console.log(`📅 Using academic year: ${academicYear.name} (${academicYear.id})`);

  // Get grade levels
  const gradeLevels = await prisma.gradeLevel.findMany({
    where: { schoolId: 'school-marvel-asella' },
    orderBy: { order: 'asc' },
  });

  for (const gradeLevel of gradeLevels) {
    const sections = sectionsByGrade[gradeLevel.name as keyof typeof sectionsByGrade];
    if (!sections) {
      console.log(`⚠️  No sections defined for ${gradeLevel.name}`);
      continue;
    }

    console.log(`\n🏫 Creating classes for ${gradeLevel.name}:`);

    for (const sectionName of sections) {
      try {
        const created = await prisma.class.upsert({
          where: { gradeLevelId_academicYearId_name: { gradeLevelId: gradeLevel.id, academicYearId: academicYear.id, name: sectionName } },
          update: {},
          create: {
            name: sectionName,
            gradeLevelId: gradeLevel.id,
            academicYearId: academicYear.id,
            capacity: 45,
          },
        });
        console.log(`  ✅ ${sectionName} (capacity: 45)`);
      } catch (error) {
        console.log(`  ❌ ${sectionName}: ${error.message}`);
      }
    }
  }

  console.log('\n🎉 All classes/sections created successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error creating classes:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });