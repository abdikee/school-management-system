import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Homeroom teacher assignments: className -> teacher email
const homeroomAssignments = {
  '9A': 'mulugeta.tadesse@marvelasella.edu.et',
  '9B': 'selam.awoke@marvelasella.edu.et',
  '9C': 'bereket.teshome@marvelasella.edu.et',
  '10A': 'abebe.kebede@marvelasella.edu.et',
  '10B': 'tigist.haile@marvelasella.edu.et',
  '10C': 'solomon.getachew@marvelasella.edu.et',
  '11A': 'tesfaye.kebede@marvelasella.edu.et',
  '11B': 'alemitu.bekele@marvelasella.edu.et',
  '11C': 'eden.mekonnen@marvelasella.edu.et',
  '12A': 'dawit.mengistu@marvelasella.edu.et',
  '12B': 'hirut.assefa@marvelasella.edu.et',
  '12C': 'yared.hailu@marvelasella.edu.et',
};

async function main() {
  console.log('🔧 Fixing homeroom teacher assignments...\n');

  // Get classes
  const classes = await prisma.class.findMany({
    where: { gradeLevel: { schoolId: 'school-marvel-asella' } },
  });
  const classMap = new Map(classes.map(c => [c.name, c.id]));

  // Get teachers by email
  const teachers = await prisma.teacher.findMany({
    where: { user: { schoolId: 'school-marvel-asella' } },
    include: { user: true },
  });
  const teacherMap = new Map(teachers.map(t => [t.user.email, t.id]));

  for (const [className, teacherEmail] of Object.entries(homeroomAssignments)) {
    const classId = classMap.get(className);
    const teacherId = teacherMap.get(teacherEmail);

    if (!classId) {
      console.log(`  ❌ Class ${className} not found`);
      continue;
    }

    if (!teacherId) {
      console.log(`  ❌ Teacher ${teacherEmail} not found`);
      continue;
    }

    try {
      await prisma.class.update({
        where: { id: classId },
        data: { homeroomTeacherId: teacherId },
      });
      console.log(`  ✅ ${className} -> ${teacherEmail}`);
    } catch (error) {
      console.log(`  ❌ ${className}: ${error.message}`);
    }
  }

  // Also activate the academic year
  const academicYear = await prisma.academicYear.findFirst({
    where: { schoolId: 'school-marvel-asella' },
  });

  if (academicYear && academicYear.status !== 'ACTIVE') {
    await prisma.academicYear.update({
      where: { id: academicYear.id },
      data: { status: 'ACTIVE', isCurrent: true },
    });
    console.log(`\n✅ Academic year ${academicYear.name} set to ACTIVE`);
  }

  console.log('\n🎉 Homeroom assignments fixed!');
}

main()
  .catch((e) => {
    console.error('❌ Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });