import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🔍 Verifying School of Marvel Asella setup...\n');

  // School
  const school = await prisma.school.findUnique({ where: { id: 'school-marvel-asella' } });
  console.log('🏫 School:', school?.name);

  // Academic Year
  const academicYear = await prisma.academicYear.findFirst({ where: { schoolId: school?.id } });
  console.log('📅 Academic Year:', academicYear?.name, 'Status:', academicYear?.status);

  // Semesters
  const semesters = await prisma.semester.findMany({ where: { academicYearId: academicYear?.id } });
  console.log('📚 Semesters:', semesters.map(s => `${s.name} (${s.status})`).join(', '));

  // Grade Levels
  const gradeLevels = await prisma.gradeLevel.findMany({ where: { schoolId: school?.id }, orderBy: { order: 'asc' } });
  console.log('🎓 Grade Levels:', gradeLevels.map(g => g.name).join(', '));

  // Classes with homeroom teacher
  const classes = await prisma.class.findMany({
    where: { gradeLevel: { schoolId: school?.id } },
    include: { gradeLevel: true, homeroomTeacher: { include: { user: true } } },
  });
  console.log('\n🏫 Classes:');
  for (const c of classes) {
    const homeroom = c.homeroomTeacher ? `${c.homeroomTeacher.user.firstName} ${c.homeroomTeacher.user.lastName}` : 'None';
    console.log(`  ${c.gradeLevel.name}${c.name}: Homeroom - ${homeroom}`);
  }

  // Subjects
  const subjects = await prisma.subject.findMany({ where: { gradeLevel: { schoolId: school?.id } } });
  console.log('\n📖 Subjects by Grade:');
  for (const gl of gradeLevels) {
    const gradeSubjects = subjects.filter(s => s.gradeLevelId === gl.id).map(s => s.code);
    console.log(`  ${gl.name}: ${gradeSubjects.join(', ')}`);
  }

  // Teachers - simple query
  const teachers = await prisma.teacher.findMany({
    where: { user: { schoolId: school?.id } },
    include: { user: true },
  });
  console.log('\n👨‍🏫 Teachers:');
  for (const t of teachers) {
    console.log(`  ${t.user.firstName} ${t.user.lastName} (${t.employeeId})`);
  }

  // Students
  const students = await prisma.student.findMany({
    where: { gradeLevel: { schoolId: school?.id } },
    include: { class: { include: { gradeLevel: true } }, user: true },
  });
  console.log('\n👨‍🎓 Students:');
  for (const gl of gradeLevels) {
    const gradeStudents = students.filter(s => s.gradeLevelId === gl.id);
    console.log(`  ${gl.name}: ${gradeStudents.length} students`);
  }

  // Parents
  const parents = await prisma.parent.findMany({ where: { user: { schoolId: school?.id } }, include: { user: true } });
  console.log(`\n👨‍👩‍👧 Parents: ${parents.length}`);

  // Departments
  const departments = await prisma.department.findMany({ where: { schoolId: school?.id } });
  console.log('\n🏢 Departments:', departments.map(d => `${d.name} (${d.code})`).join(', '));

  // Streams
  const streams = await prisma.stream.findMany({ where: { schoolId: school?.id, isActive: true }, include: { gradeLevel: true } });
  console.log('\n🌊 Streams:');
  for (const s of streams) {
    console.log(`  ${s.gradeLevel.name} - ${s.name} (${s.code}) - Max: ${s.maxStudents}`);
  }

  // Fee Structures
  const feeStructures = await prisma.feeStructure.findMany({ where: { schoolId: school?.id, academicYearId: academicYear?.id } });
  console.log(`\n💰 Fee Structures: ${feeStructures.length}`);
  for (const gl of gradeLevels) {
    const fees = feeStructures.filter(f => f.gradeLevelId === gl.id);
    const total = fees.reduce((sum, f) => sum + f.amount, 0);
    console.log(`  ${gl.name}: ${fees.length} fees, Total: ${total.toLocaleString()} ETB`);
  }

  // Grading Policy
  const gradingPolicy = await prisma.gradingPolicyVersion.findFirst({ where: { academicYearId: academicYear?.id } });
  console.log('\n📊 Grading Policy:', gradingPolicy?.name, 'v' + gradingPolicy?.version);

  // Promotion Policy
  const promotionPolicy = await prisma.promotionPolicyVersion.findFirst({ where: { academicYearId: academicYear?.id } });
  console.log('📈 Promotion Policy:', promotionPolicy?.name, 'v' + promotionPolicy?.version);

  // Timetable Entries
  const timetableEntries = await prisma.timetableEntry.count({ where: { class: { gradeLevel: { schoolId: school?.id } } } });
  console.log(`\n📅 Timetable Entries: ${timetableEntries}`);

  console.log('\n✅ Verification complete!');
}

main()
  .catch((e) => {
    console.error('❌ Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });