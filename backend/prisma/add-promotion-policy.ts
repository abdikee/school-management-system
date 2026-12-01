import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Promotion policy per SRS:
// - Pass all subjects (>= 50% in each) → PROMOTED
// - Fail 1-2 subjects → CONDITIONAL_PROMOTION (with summer school/retake)
// - Fail 3+ subjects → REPEAT_GRADE
// - Attendance requirement: >= 80% attendance

const promotionPolicy = {
  name: 'Ethiopian Standard Promotion Policy 2026-2027',
  version: 1,
  rules: {
    // Core promotion rules
    passThreshold: 50, // Minimum percentage to pass a subject
    attendanceThreshold: 80, // Minimum attendance percentage

    // Subject failure handling
    maxFailedForPromotion: 0, // Must pass ALL subjects for automatic promotion
    maxFailedForConditional: 2, // 1-2 failures = conditional promotion
    // 3+ failures = repeat grade

    // Conditional promotion requirements
    conditionalPromotion: {
      requiresSummerSchool: true,
      requiresRetakeExams: true,
      retakePassThreshold: 50,
      maxRetakeAttempts: 2,
    },

    // Grade-specific rules
    gradeSpecificRules: {
      'Grade 9': {
        passThreshold: 50,
        maxFailedForPromotion: 0,
        maxFailedForConditional: 2,
      },
      'Grade 10': {
        passThreshold: 50,
        maxFailedForPromotion: 0,
        maxFailedForConditional: 2,
        // Grade 10 has national exam - additional requirements
        nationalExamWeight: 30, // National exam counts 30% of final
      },
      'Grade 11': {
        passThreshold: 50,
        maxFailedForPromotion: 0,
        maxFailedForConditional: 2,
        // Stream-specific requirements
        streamRequirements: {
          'Natural Science': { requiredSubjects: ['Physics', 'Chemistry', 'Biology', 'Mathematics'] },
          'Social Science': { requiredSubjects: ['History', 'Geography', 'Civics'] },
          'Business': { requiredSubjects: ['Business Education', 'Mathematics', 'Economics'] },
          'Technical': { requiredSubjects: ['Technical Drawing', 'Physics', 'Mathematics'] },
        },
      },
      'Grade 12': {
        passThreshold: 50,
        maxFailedForPromotion: 0,
        maxFailedForConditional: 2,
        // Grade 12 has university entrance exam
        universityEntranceExamWeight: 40,
        graduationRequirements: {
          passAllSubjects: true,
          minimumGPA: 2.0,
          attendanceRequirement: 80,
          communityServiceHours: 40,
        },
      },
    },

    // Appeal process
    appealProcess: {
      allowed: true,
      deadlineDays: 14,
      committee: ['Principal', 'Academic Director', 'Department Head', 'Homeroom Teacher'],
    },
  },
};

async function main() {
  console.log('🌱 Configuring promotion policy...\n');

  // Get academic year
  const academicYear = await prisma.academicYear.findFirst({
    where: { schoolId: 'school-marvel-asella' },
  });

  if (!academicYear) {
    console.error('❌ No academic year found for school-marvel-asella');
    process.exit(1);
  }

  console.log(`📅 Using academic year: ${academicYear.name} (${academicYear.id})`);

  // Create promotion policy version for the academic year (school-wide)
  try {
    const created = await prisma.promotionPolicyVersion.upsert({
      where: { academicYearId_gradeLevelId_version: { academicYearId: academicYear.id, gradeLevelId: '', version: promotionPolicy.version } },
      update: {
        name: promotionPolicy.name,
        rules: promotionPolicy.rules,
      },
      create: {
        academicYearId: academicYear.id,
        gradeLevelId: null, // School-wide policy
        version: promotionPolicy.version,
        name: promotionPolicy.name,
        rules: promotionPolicy.rules,
      },
    });
    console.log('✅ Promotion policy created/updated successfully');
    console.log('   Name:', created.name);
    console.log('   Version:', created.version);
    console.log('   Rules:', JSON.stringify(created.rules, null, 2));
  } catch (error) {
    console.error('❌ Error creating promotion policy:', error.message);
  }

  console.log('\n🎉 Promotion policy configuration completed!');
}

main()
  .catch((e) => {
    console.error('❌ Error configuring promotion policy:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });