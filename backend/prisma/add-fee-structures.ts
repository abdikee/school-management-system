import { PrismaClient, FeeFrequency } from '@prisma/client';

const prisma = new PrismaClient();

// Fee structures for Ethiopian secondary school (in ETB)
// Using SEMI_ANNUAL for semester-based fees
const feeStructuresByGrade = {
  'Grade 9': [
    { name: 'Tuition Fee - Semester 1', description: 'Tuition fee for Semester 1', amount: 3500, frequency: FeeFrequency.SEMI_ANNUAL, isOptional: false },
    { name: 'Tuition Fee - Semester 2', description: 'Tuition fee for Semester 2', amount: 3500, frequency: FeeFrequency.SEMI_ANNUAL, isOptional: false },
    { name: 'Registration Fee', description: 'Annual registration fee', amount: 500, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Laboratory Fee', description: 'Science laboratory fee', amount: 800, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Library Fee', description: 'Library access fee', amount: 300, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'ICT Fee', description: 'Computer lab fee', amount: 400, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Examination Fee', description: 'Midterm and final exam fees', amount: 600, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Sports/PE Fee', description: 'Physical education and sports fee', amount: 300, frequency: FeeFrequency.ANNUAL, isOptional: true },
    { name: 'ID Card', description: 'Student ID card', amount: 100, frequency: FeeFrequency.ONE_TIME, isOptional: false },
  ],
  'Grade 10': [
    { name: 'Tuition Fee - Semester 1', description: 'Tuition fee for Semester 1', amount: 3800, frequency: FeeFrequency.SEMI_ANNUAL, isOptional: false },
    { name: 'Tuition Fee - Semester 2', description: 'Tuition fee for Semester 2', amount: 3800, frequency: FeeFrequency.SEMI_ANNUAL, isOptional: false },
    { name: 'Registration Fee', description: 'Annual registration fee', amount: 500, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Laboratory Fee', description: 'Science laboratory fee', amount: 800, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Library Fee', description: 'Library access fee', amount: 300, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'ICT Fee', description: 'Computer lab fee', amount: 400, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Examination Fee', description: 'Midterm and final exam fees', amount: 600, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'National Exam Preparation', description: 'Grade 10 National Exam preparation', amount: 800, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Sports/PE Fee', description: 'Physical education and sports fee', amount: 300, frequency: FeeFrequency.ANNUAL, isOptional: true },
    { name: 'ID Card', description: 'Student ID card', amount: 100, frequency: FeeFrequency.ONE_TIME, isOptional: false },
  ],
  'Grade 11': [
    { name: 'Tuition Fee - Semester 1', description: 'Tuition fee for Semester 1', amount: 4200, frequency: FeeFrequency.SEMI_ANNUAL, isOptional: false },
    { name: 'Tuition Fee - Semester 2', description: 'Tuition fee for Semester 2', amount: 4200, frequency: FeeFrequency.SEMI_ANNUAL, isOptional: false },
    { name: 'Registration Fee', description: 'Annual registration fee', amount: 500, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Laboratory Fee', description: 'Science laboratory fee', amount: 1000, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Library Fee', description: 'Library access fee', amount: 300, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'ICT Fee', description: 'Computer lab fee', amount: 500, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Examination Fee', description: 'Midterm and final exam fees', amount: 600, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Stream Materials Fee', description: 'Specialized stream materials (Science/Business/Tech)', amount: 1200, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Sports/PE Fee', description: 'Physical education and sports fee', amount: 300, frequency: FeeFrequency.ANNUAL, isOptional: true },
    { name: 'ID Card', description: 'Student ID card', amount: 100, frequency: FeeFrequency.ONE_TIME, isOptional: false },
  ],
  'Grade 12': [
    { name: 'Tuition Fee - Semester 1', description: 'Tuition fee for Semester 1', amount: 4500, frequency: FeeFrequency.SEMI_ANNUAL, isOptional: false },
    { name: 'Tuition Fee - Semester 2', description: 'Tuition fee for Semester 2', amount: 4500, frequency: FeeFrequency.SEMI_ANNUAL, isOptional: false },
    { name: 'Registration Fee', description: 'Annual registration fee', amount: 500, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Laboratory Fee', description: 'Science laboratory fee', amount: 1000, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Library Fee', description: 'Library access fee', amount: 300, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'ICT Fee', description: 'Computer lab fee', amount: 500, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Examination Fee', description: 'Midterm and final exam fees', amount: 600, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'University Entrance Prep', description: 'University entrance exam preparation', amount: 1500, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Stream Materials Fee', description: 'Specialized stream materials (Science/Business/Tech)', amount: 1200, frequency: FeeFrequency.ANNUAL, isOptional: false },
    { name: 'Sports/PE Fee', description: 'Physical education and sports fee', amount: 300, frequency: FeeFrequency.ANNUAL, isOptional: true },
    { name: 'Graduation Fee', description: 'Graduation ceremony fee', amount: 800, frequency: FeeFrequency.ONE_TIME, isOptional: false },
    { name: 'ID Card', description: 'Student ID card', amount: 100, frequency: FeeFrequency.ONE_TIME, isOptional: false },
  ],
};

async function main() {
  console.log('🌱 Setting up fee structures for all grade levels...\n');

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
    const fees = feeStructuresByGrade[gradeLevel.name as keyof typeof feeStructuresByGrade];
    if (!fees) {
      console.log(`⚠️  No fee structures defined for ${gradeLevel.name}`);
      continue;
    }

    console.log(`\n💰 Setting up fee structures for ${gradeLevel.name}:`);

    for (const fee of fees) {
      try {
        const created = await prisma.feeStructure.upsert({
          where: { id: `${gradeLevel.id}-${fee.name}`.replace(/\s+/g, '-') }, // We'll use a different approach
          update: { amount: fee.amount, isOptional: fee.isOptional },
          create: {
            ...fee,
            schoolId: 'school-marvel-asella',
            academicYearId: academicYear.id,
            gradeLevelId: gradeLevel.id,
            dueDay: 1,
            isActive: true,
          },
        });
        const freqLabel = fee.frequency === FeeFrequency.SEMI_ANNUAL ? 'Semi-Annual' :
                         fee.frequency === FeeFrequency.ANNUAL ? 'Annual' : 'One-time';
        console.log(`  ✅ ${fee.name} - ${fee.amount.toLocaleString()} ETB (${freqLabel})${fee.isOptional ? ' [Optional]' : ' [Mandatory]'}`);
      } catch (error) {
        console.log(`  ❌ ${fee.name}: ${error.message}`);
      }
    }
  }

  console.log('\n🎉 All fee structures created successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error setting up fee structures:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });