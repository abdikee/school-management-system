import { Module } from '@nestjs/common';
import { GradesService } from './grades.service';
import { GradesController } from './grades.controller';
import { ResultService } from './result.service';
import { ResultController } from './result.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [GradesController, ResultController],
  providers: [GradesService, ResultService],
  exports: [GradesService, ResultService],
})
export class GradesModule {}