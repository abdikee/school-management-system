import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Adding Economics subject for Grades 11-12...\n');

  // Get grade levels 11 and 12
  const gradeLevels = await prisma.gradeLevel.findMany({
    where: {
      schoolId: 'school-marvel-asella',
      name: { in: ['Grade 11', 'Grade 12'] }
    },
    orderBy: { order: 'asc' },
  });

  for (const gradeLevel of gradeLevels) {
    try {
      const created = await prisma.subject.upsert({
        where: { gradeLevelId_code: { gradeLevelId: gradeLevel.id, code: 'ECO' } },
        update: {},
        create: {
          name: 'Economics',
          code: 'ECO',
          description: 'Economics',
          isCore: false,
          category: 'ELECTIVE',
          credits: 1,
          color: '#FF9F1C',
          gradeLevelId: gradeLevel.id,
        },
      });
      console.log(`  ✅ ${gradeLevel.name}: Economics (ECO)`);
    } catch (error) {
      console.log(`  ❌ ${gradeLevel.name}: ${error.message}`);
    }
  }

  console.log('\n🎉 Economics subjects added!');
}

main()
  .catch((e) => {
    console.error('❌ Error adding Economics:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });