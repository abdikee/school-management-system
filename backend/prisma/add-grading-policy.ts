import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Ethiopian grading scale (0-100)
// Passing grade: 50% (typically)
// Grading weights per SRS: Classwork 10%, Homework 10%, Quiz 10%, Midterm 30%, Final 50%
// Semester weights: Semester 1: 50%, Semester 2: 50%

const gradingPolicy = {
  name: 'Ethiopian Standard Grading Policy 2026-2027',
  version: 1,
  assessmentWeights: {
    classwork: 10,
    homework: 10,
    quiz: 10,
    midterm: 30,
    final: 40,
  },
  gradingScale: [
    { min: 90, max: 100, grade: 'A', label: 'Excellent', points: 4.0 },
    { min: 80, max: 89, grade: 'B', label: 'Very Good', points: 3.0 },
    { min: 70, max: 79, grade: 'C', label: 'Good', points: 2.0 },
    { min: 60, max: 69, grade: 'D', label: 'Satisfactory', points: 1.0 },
    { min: 50, max: 59, grade: 'E', label: 'Pass', points: 0.5 },
    { min: 0, max: 49, grade: 'F', label: 'Fail', points: 0.0 },
  ],
  semesterWeights: {
    semester1: 50,
    semester2: 50,
  },
};

async function main() {
  console.log('🌱 Configuring grading policy...\n');

  // Get academic year
  const academicYear = await prisma.academicYear.findFirst({
    where: { schoolId: 'school-marvel-asella' },
  });

  if (!academicYear) {
    console.error('❌ No academic year found for school-marvel-asella');
    process.exit(1);
  }

  console.log(`📅 Using academic year: ${academicYear.name} (${academicYear.id})`);

  // Create grading policy version for the academic year (school-wide)
  try {
    const created = await prisma.gradingPolicyVersion.upsert({
      where: { academicYearId_gradeLevelId_version: { academicYearId: academicYear.id, gradeLevelId: '', version: gradingPolicy.version } },
      update: {
        name: gradingPolicy.name,
        assessmentWeights: gradingPolicy.assessmentWeights,
        gradingScale: gradingPolicy.gradingScale,
        semesterWeights: gradingPolicy.semesterWeights,
      },
      create: {
        academicYearId: academicYear.id,
        gradeLevelId: null, // School-wide policy
        version: gradingPolicy.version,
        name: gradingPolicy.name,
        assessmentWeights: gradingPolicy.assessmentWeights,
        gradingScale: gradingPolicy.gradingScale,
        semesterWeights: gradingPolicy.semesterWeights,
      },
    });
    console.log('✅ Grading policy created/updated successfully');
    console.log('   Name:', created.name);
    console.log('   Version:', created.version);
    console.log('   Assessment Weights:', JSON.stringify(created.assessmentWeights, null, 2));
    console.log('   Grading Scale:', JSON.stringify(created.gradingScale, null, 2));
    console.log('   Semester Weights:', JSON.stringify(created.semesterWeights, null, 2));
  } catch (error) {
    console.error('❌ Error creating grading policy:', error.message);
  }

  console.log('\n🎉 Grading policy configuration completed!');
}

main()
  .catch((e) => {
    console.error('❌ Error configuring grading policy:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });