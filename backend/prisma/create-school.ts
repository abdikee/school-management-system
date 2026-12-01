import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Creating School of Marvel Asella...');

  const school = await prisma.school.upsert({
    where: { id: 'school-marvel-asella' },
    update: {},
    create: {
      id: 'school-marvel-asella',
      name: 'School of Marvel Asella',
      address: 'Asella, Oromia Region, Ethiopia',
      phone: '+251-22-111-2233',
      email: 'info@marvelasella.edu.et',
      website: 'https://marvelasella.edu.et',
      academicYearStart: 2026,
      academicYearEnd: 2027,
      timezone: 'Africa/Addis_Ababa',
      currency: 'ETB',
    },
  });

  console.log('✅ Created school:', school.name);
  console.log('   ID:', school.id);
  console.log('   Address:', school.address);
  console.log('   Academic Year:', school.academicYearStart, '-', school.academicYearEnd);
  console.log('   Currency:', school.currency);
  console.log('   Timezone:', school.timezone);

  // Also create grade levels for Grades 9-12 (Ethiopian secondary school)
  const gradeLevels = [
    { name: 'Grade 9', order: 9 },
    { name: 'Grade 10', order: 10 },
    { name: 'Grade 11', order: 11 },
    { name: 'Grade 12', order: 12 },
  ];

  for (const grade of gradeLevels) {
    await prisma.gradeLevel.upsert({
      where: { schoolId_name: { schoolId: school.id, name: grade.name } },
      update: {},
      create: {
        ...grade,
        schoolId: school.id,
      },
    });
    console.log(`✅ Created grade level: ${grade.name}`);
  }

  console.log('\n🎉 School of Marvel Asella setup completed!');
}

main()
  .catch((e) => {
    console.error('❌ Error creating school:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });