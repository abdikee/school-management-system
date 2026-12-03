import { Type } from 'class-transformer';
import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateStudentAssignmentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  instructions?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  classSubjectId!: string;

  @IsDateString()
  dueAt!: string;

  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.01)
  @Max(100000)
  maxPoints!: number;
}

export class SubmitStudentAssignmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  content?: string;
}

export class GradeStudentAssignmentDto {
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100000)
  pointsAwarded!: number;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  feedback?: string;
}

export class ReturnStudentAssignmentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  feedback!: string;
}
