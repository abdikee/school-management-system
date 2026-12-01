import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  AcademicYearStatus,
  SemesterName,
  SemesterStatus,
} from '@prisma/client';
import { AcademicService } from './academic.service';

describe('AcademicService', () => {
  const prisma = {
    academicYear: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    semester: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    gradingPolicyVersion: { findFirst: jest.fn(), create: jest.fn() },
    promotionPolicyVersion: { findFirst: jest.fn(), create: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new AcademicService(prisma as never);

  const dates = {
    start: new Date('2026-09-01T00:00:00.000Z'),
    middle: new Date('2027-01-15T00:00:00.000Z'),
    end: new Date('2027-06-30T00:00:00.000Z'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates exactly two derived semesters for a new academic year', async () => {
    const transaction = {
      academicYear: {
        updateMany: jest.fn(),
        create: jest.fn().mockResolvedValue({ id: 'year-1', semesters: [] }),
      },
    };
    prisma.academicYear.findFirst.mockResolvedValue(null);
    prisma.$transaction.mockImplementation((callback: (tx: typeof transaction) => unknown) =>
      callback(transaction),
    );

    await service.createAcademicYear({
      name: '2026-2027',
      schoolId: 'school-1',
      startDate: dates.start,
      endDate: dates.end,
    });

    const createCall = transaction.academicYear.create.mock.calls[0][0];
    expect(createCall.data.semesters.create).toHaveLength(2);
    expect(createCall.data.semesters.create.map((semester: { name: SemesterName }) => semester.name))
      .toEqual([SemesterName.SEMESTER_1, SemesterName.SEMESTER_2]);
  });

  it('rejects overlapping semester dates and invalid year dates', async () => {
    await expect(
      service.createAcademicYear({
        name: 'invalid',
        schoolId: 'school-1',
        startDate: dates.end,
        endDate: dates.start,
        semesters: [
          { name: SemesterName.SEMESTER_1, startDate: dates.start, endDate: dates.middle },
          { name: SemesterName.SEMESTER_2, startDate: dates.middle, endDate: dates.end },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.createAcademicYear({
        name: 'overlap',
        schoolId: 'school-1',
        startDate: dates.start,
        endDate: dates.end,
        semesters: [
          { name: SemesterName.SEMESTER_1, startDate: dates.start, endDate: dates.end },
          { name: SemesterName.SEMESTER_2, startDate: dates.middle, endDate: dates.end },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a second active academic year with overlapping dates', async () => {
    prisma.academicYear.findFirst.mockResolvedValue({ id: 'existing' });

    await expect(
      service.createAcademicYear({
        name: '2026-2027',
        schoolId: 'school-1',
        startDate: dates.start,
        endDate: dates.end,
        status: AcademicYearStatus.ACTIVE,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('creates successive grading policy versions without changing history', async () => {
    prisma.academicYear.findUnique.mockResolvedValue({
      id: 'year-1',
      status: AcademicYearStatus.ACTIVE,
    });
    prisma.gradingPolicyVersion.findFirst.mockResolvedValue({ version: 2 });
    prisma.gradingPolicyVersion.create.mockResolvedValue({ version: 3 });

    await service.createGradingPolicy({
      academicYearId: 'year-1',
      name: 'Updated grading',
      assessmentWeights: { exam: 50 },
      gradingScale: [{ min: 50, grade: 'C' }],
      semesterWeights: { semester1: 0.5, semester2: 0.5 },
    });

    expect(prisma.gradingPolicyVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ version: 3 }) }),
    );
  });

  it('rejects updates to a closed academic year', async () => {
    prisma.academicYear.findUnique.mockResolvedValue({
      id: 'year-1',
      status: AcademicYearStatus.CLOSED,
      startDate: dates.start,
      endDate: dates.end,
      schoolId: 'school-1',
      semesters: [],
    });

    await expect(
      service.updateAcademicYear('year-1', { name: 'changed' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects ordinary updates to a closed semester', async () => {
    prisma.semester.findUnique.mockResolvedValue({
      id: 'semester-1',
      status: SemesterStatus.CLOSED,
      academicYearId: 'year-1',
      startDate: dates.start,
      endDate: dates.middle,
      academicYear: {
        status: AcademicYearStatus.ACTIVE,
        startDate: dates.start,
        endDate: dates.end,
      },
    });

    await expect(
      service.updateSemester('semester-1', { endDate: dates.end }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
