import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class StudentIdService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Generate next sequential student ID: STU-{YYYY}-{NNNN}
   * Uses a DB query to find the highest existing sequence for the year.
   */
  async generateStudentId(academicYearId: string): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `STU-${year}-`;

    // Find the highest sequence for this year using raw query
    const result = await this.prisma.$queryRaw<{ maxSeq: bigint | null }[]>`
      SELECT MAX(CAST(SUBSTRING("student_id" FROM ${prefix.length + 1}) AS INTEGER)) as "maxSeq"
      FROM students
      WHERE "student_id" LIKE ${prefix + '%'}
    `;

    const maxSeq = result[0]?.maxSeq ? Number(result[0].maxSeq) : 0;
    const nextSeq = maxSeq + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }
}
