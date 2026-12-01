import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Assessment types per grading policy weights
const assessmentTypes = [
  { name: 'Classwork', weight: 10, description: 'In-class exercises and participation', color: '#4ECDC4', isDefault: true },
  { name: 'Homework', weight: 10, description: 'Take-home assignments', color: '#45B7D1', isDefault: true },
  { name: 'Quiz', weight: 10, description: 'Short quizzes and pop tests', color: '#FFBE0B', isDefault: true },
  { name: 'Midterm Exam', weight: 30, description: 'Mid-semester examination', color: '#FB5607', isDefault: true },
  { name: 'Final Exam', weight: 40, description: 'End-of-semester examination', color: '#8338EC', isDefault: true },
];

async function main() {
  console.log('🌱 Creating assessment types and sample assessments...\n');

  // Get academic year
  const academicYear = await prisma.academicYear.findFirst({
    where: { schoolId: 'school-marvel-asella' },
  });

  if (!academicYear) {
    console.error('❌ No academic year found');
    process.exit(1);
  }

  // 1. Create assessment types
  console.log('📝 Creating assessment types:');
  const typeMap = new Map<string, string>();
  for (const at of assessmentTypes) {
    try {
      // First try to find by name
      const existing = await prisma.assessmentType.findFirst({ where: { name: at.name } });
      let created;
      if (existing) {
        created = await prisma.assessmentType.update({
          where: { id: existing.id },
          data: { weight: at.weight, description: at.description, color: at.color, isDefault: at.isDefault },
        });
      } else {
        created = await prisma.assessmentType.create({ data: at });
      }
      typeMap.set(at.name, created.id);
      console.log(`  ✅ ${at.name} (${at.weight}%) - ${created.id}`);
    } catch (error) {
      console.log(`  ❌ ${at.name}: ${error.message}`);
    }
  }

  // 2. Get classes and class-subjects for creating assessments
  const classes = await prisma.class.findMany({
    where: { gradeLevel: { schoolId: 'school-marvel-asella' } },
    include: { gradeLevel: true, classSubjects: { include: { subject: true, teacher: { include: { user: true } } } } },
  });

  // Semester dates
  const semester1 = await prisma.semester.findFirst({ where: { academicYearId: academicYear.id, name: 'SEMESTER_1' } });
  const semester2 = await prisma.semester.findFirst({ where: { academicYearId: academicYear.id, name: 'SEMESTER_2' } });

  // 3. Create sample assessments for each class-subject
  console.log('\n📋 Creating sample assessments:');
  let assessmentCount = 0;

  for (const classObj of classes) {
    for (const classSubject of classObj.classSubjects) {
      if (!classSubject.teacherId || !classSubject.subject) continue;

      const subject = classSubject.subject;
      const teacherId = classSubject.teacherId;

      // Create assessments for Semester 1
      if (semester1) {
        const sem1Assessments = [
          { type: 'Classwork', date: new Date('2026-09-15'), maxScore: 20, weight: 10 },
          { type: 'Homework', date: new Date('2026-09-22'), maxScore: 20, weight: 10 },
          { type: 'Quiz', date: new Date('2026-10-01'), maxScore: 30, weight: 10 },
          { type: 'Classwork', date: new Date('2026-10-15'), maxScore: 20, weight: 10 },
          { type: 'Homework', date: new Date('2026-10-22'), maxScore: 20, weight: 10 },
          { type: 'Midterm Exam', date: new Date('2026-11-01'), maxScore: 100, weight: 30 },
        ];

        for (const a of sem1Assessments) {
          const typeId = typeMap.get(a.type);
          if (!typeId) continue;

          try {
            await prisma.assessment.create({
              data: {
                name: `${subject.code} ${a.type} ${semester1.name}`,
                typeId,
                classSubjectId: classSubject.id,
                subjectId: subject.id,
                date: a.date,
                maxScore: a.maxScore,
                weight: a.weight,
                description: `${a.type} for ${subject.name} in ${classObj.gradeLevel.name}${classObj.name}`,
                isPublished: true,
                publishedAt: a.date,
                createdById: teacherId,
              },
            });
            assessmentCount++;
          } catch (error) {
            // Might already exist
          }
        }
      }

      // Create assessments for Semester 2
      if (semester2) {
        const sem2Assessments = [
          { type: 'Classwork', date: new Date('2027-01-15'), maxScore: 20, weight: 10 },
          { type: 'Homework', date: new Date('2027-01-22'), maxScore: 20, weight: 10 },
          { type: 'Quiz', date: new Date('2027-02-01'), maxScore: 30, weight: 10 },
          { type: 'Classwork', date: new Date('2027-02-15'), maxScore: 20, weight: 10 },
          { type: 'Homework', date: new Date('2027-02-22'), maxScore: 20, weight: 10 },
          { type: 'Final Exam', date: new Date('2027-03-01'), maxScore: 100, weight: 40 },
        ];

        for (const a of sem2Assessments) {
          const typeId = typeMap.get(a.type);
          if (!typeId) continue;

          try {
            await prisma.assessment.create({
              data: {
                name: `${subject.code} ${a.type} ${semester2.name}`,
                typeId,
                classSubjectId: classSubject.id,
                subjectId: subject.id,
                date: a.date,
                maxScore: a.maxScore,
                weight: a.weight,
                description: `${a.type} for ${subject.name} in ${classObj.gradeLevel.name}${classObj.name}`,
                isPublished: true,
                publishedAt: a.date,
                createdById: teacherId,
              },
            });
            assessmentCount++;
          } catch (error) {
            // Might already exist
          }
        }
      }
    }
  }

  console.log(`\n✅ Created ${assessmentCount} sample assessments`);
  console.log('🎉 Assessment setup completed!');
}

main()
  .catch((e) => {
    console.error('❌ Error creating assessments:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });