import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Subjects for Ethiopian Grades 9-12 (common curriculum)
const subjectsByGrade = {
  'Grade 9': [
    { name: 'Amharic', code: 'AMH', description: 'Amharic Language', isCore: true, color: '#FF6B6B' },
    { name: 'English', code: 'ENG', description: 'English Language', isCore: true, color: '#4ECDC4' },
    { name: 'Mathematics', code: 'MAT', description: 'Mathematics', isCore: true, color: '#45B7D1' },
    { name: 'Physics', code: 'PHY', description: 'Physics', isCore: true, color: '#FFBE0B' },
    { name: 'Chemistry', code: 'CHM', description: 'Chemistry', isCore: true, color: '#FB5607' },
    { name: 'Biology', code: 'BIO', description: 'Biology', isCore: true, color: '#8338EC' },
    { name: 'Geography', code: 'GEO', description: 'Geography', isCore: true, color: '#3A86FF' },
    { name: 'History', code: 'HIS', description: 'History', isCore: true, color: '#FF006E' },
    { name: 'Civics', code: 'CIV', description: 'Civics and Ethical Education', isCore: true, color: '#06D6A0' },
    { name: 'Physical Education', code: 'PE', description: 'Physical Education', isCore: false, color: '#118AB2' },
    { name: 'ICT', code: 'ICT', description: 'Information and Communication Technology', isCore: false, color: '#073B4C' },
  ],
  'Grade 10': [
    { name: 'Amharic', code: 'AMH', description: 'Amharic Language', isCore: true, color: '#FF6B6B' },
    { name: 'English', code: 'ENG', description: 'English Language', isCore: true, color: '#4ECDC4' },
    { name: 'Mathematics', code: 'MAT', description: 'Mathematics', isCore: true, color: '#45B7D1' },
    { name: 'Physics', code: 'PHY', description: 'Physics', isCore: true, color: '#FFBE0B' },
    { name: 'Chemistry', code: 'CHM', description: 'Chemistry', isCore: true, color: '#FB5607' },
    { name: 'Biology', code: 'BIO', description: 'Biology', isCore: true, color: '#8338EC' },
    { name: 'Geography', code: 'GEO', description: 'Geography', isCore: true, color: '#3A86FF' },
    { name: 'History', code: 'HIS', description: 'History', isCore: true, color: '#FF006E' },
    { name: 'Civics', code: 'CIV', description: 'Civics and Ethical Education', isCore: true, color: '#06D6A0' },
    { name: 'Physical Education', code: 'PE', description: 'Physical Education', isCore: false, color: '#118AB2' },
    { name: 'ICT', code: 'ICT', description: 'Information and Communication Technology', isCore: false, color: '#073B4C' },
  ],
  'Grade 11': [
    { name: 'Amharic', code: 'AMH', description: 'Amharic Language', isCore: true, color: '#FF6B6B' },
    { name: 'English', code: 'ENG', description: 'English Language', isCore: true, color: '#4ECDC4' },
    { name: 'Mathematics', code: 'MAT', description: 'Mathematics', isCore: true, color: '#45B7D1' },
    { name: 'Physics', code: 'PHY', description: 'Physics', isCore: true, color: '#FFBE0B' },
    { name: 'Chemistry', code: 'CHM', description: 'Chemistry', isCore: true, color: '#FB5607' },
    { name: 'Biology', code: 'BIO', description: 'Biology', isCore: true, color: '#8338EC' },
    { name: 'Technical Drawing', code: 'TD', description: 'Technical Drawing', isCore: false, color: '#3A86FF' },
    { name: 'Business Education', code: 'BUS', description: 'Business Education', isCore: false, color: '#FF006E' },
    { name: 'Civics', code: 'CIV', description: 'Civics and Ethical Education', isCore: true, color: '#06D6A0' },
    { name: 'Physical Education', code: 'PE', description: 'Physical Education', isCore: false, color: '#118AB2' },
    { name: 'ICT', code: 'ICT', description: 'Information and Communication Technology', isCore: false, color: '#073B4C' },
  ],
  'Grade 12': [
    { name: 'Amharic', code: 'AMH', description: 'Amharic Language', isCore: true, color: '#FF6B6B' },
    { name: 'English', code: 'ENG', description: 'English Language', isCore: true, color: '#4ECDC4' },
    { name: 'Mathematics', code: 'MAT', description: 'Mathematics', isCore: true, color: '#45B7D1' },
    { name: 'Physics', code: 'PHY', description: 'Physics', isCore: true, color: '#FFBE0B' },
    { name: 'Chemistry', code: 'CHM', description: 'Chemistry', isCore: true, color: '#FB5607' },
    { name: 'Biology', code: 'BIO', description: 'Biology', isCore: true, color: '#8338EC' },
    { name: 'Technical Drawing', code: 'TD', description: 'Technical Drawing', isCore: false, color: '#3A86FF' },
    { name: 'Business Education', code: 'BUS', description: 'Business Education', isCore: false, color: '#FF006E' },
    { name: 'Civics', code: 'CIV', description: 'Civics and Ethical Education', isCore: true, color: '#06D6A0' },
    { name: 'Physical Education', code: 'PE', description: 'Physical Education', isCore: false, color: '#118AB2' },
    { name: 'ICT', code: 'ICT', description: 'Information and Communication Technology', isCore: false, color: '#073B4C' },
  ],
};

async function main() {
  console.log('🌱 Adding subjects for all grade levels...\n');

  // Get grade levels
  const gradeLevels = await prisma.gradeLevel.findMany({
    where: { schoolId: 'school-marvel-asella' },
    orderBy: { order: 'asc' },
  });

  for (const gradeLevel of gradeLevels) {
    const subjects = subjectsByGrade[gradeLevel.name as keyof typeof subjectsByGrade];
    if (!subjects) {
      console.log(`⚠️  No subjects defined for ${gradeLevel.name}`);
      continue;
    }

    console.log(`\n📚 Adding subjects for ${gradeLevel.name}:`);

    for (const subject of subjects) {
      try {
        const created = await prisma.subject.upsert({
          where: { gradeLevelId_code: { gradeLevelId: gradeLevel.id, code: subject.code } },
          update: subject,
          create: { ...subject, gradeLevelId: gradeLevel.id },
        });
        console.log(`  ✅ ${subject.name} (${subject.code})`);
      } catch (error) {
        console.log(`  ❌ ${subject.name}: ${error.message}`);
      }
    }
  }

  console.log('\n🎉 All subjects added successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error adding subjects:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });