import { BadRequestException } from '@nestjs/common';
import { GradesService } from './grades.service';

describe('GradesService assessment validation', () => {
  const service = new GradesService({} as any);

  it('rejects a non-positive or excessive maximum mark before persistence', async () => {
    await expect(service.createAssessment({
      name: 'Quiz', typeId: 'type-1', classSubjectId: 'class-subject-1', date: new Date(), maxScore: 0, createdById: 'user-1',
    })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.createAssessment({
      name: 'Quiz', typeId: 'type-1', classSubjectId: 'class-subject-1', date: new Date(), maxScore: 1001, createdById: 'user-1',
    })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects assessment category weights outside the supported percentage range', async () => {
    await expect(service.createAssessmentType({ name: 'Quiz', weight: 101 })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.createAssessmentType({ name: 'Quiz', weight: Number.NaN })).rejects.toBeInstanceOf(BadRequestException);
  });
});
