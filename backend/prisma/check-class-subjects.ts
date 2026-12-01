import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🔍 Checking ClassSubject entries...\n');

  // Get classes
  const classes = await prisma.class.findMany({
    where: { gradeLevel: { schoolId: 'school-marvel-asella' } },
    include: {
      gradeLevel: true,
      classSubjects: {
        include: {
          subject: true,
          teacher: { include: { user: true } }
        }
      }
    },
  });

  for (const classObj of classes) {
    console.log(`\n${classObj.gradeLevel.name}${classObj.name} (${classObj.classSubjects.length} subjects):`);
    for (const cs of classObj.classSubjects) {
      console.log(`  ${cs.subject?.code}: teacher=${cs.teacher?.user?.firstName} ${cs.teacher?.user?.lastName} (${cs.teacherId || 'none'})`);
    }
  }

  // Also check TeacherAssignment
  const academicYear = await prisma.academicYear.findFirst({ where: { schoolId: 'school-marvel-asella' } });
  if (academicYear) {
    const teacherAssignments = await prisma.teacherAssignment.findMany({
      where: { academicYearId: academicYear.id, subjectId: { not: null }, isActive: true },
      include: { teacher: { include: { user: true } }, subject: true },
    });
    console.log(`\n📋 TeacherAssignments with subjects: ${teacherAssignments.length}`);
    for (const ta of teacherAssignments.slice(0, 10)) {
      console.log(`  ${ta.teacher?.user?.firstName} ${ta.teacher?.user?.lastName} -> ${ta.subject?.code} (${ta.subject?.gradeLevelId})`);
    }
  }
}

main()
  .catch((e) => {
    console.error('❌ Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });