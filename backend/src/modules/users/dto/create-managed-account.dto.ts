import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export const MANAGED_ACCOUNT_ROLES = [
  'ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'ACADEMIC_DIRECTOR',
  'REGISTRAR',
  'EXAM_COORDINATOR',
  'DEPARTMENT_HEAD',
  'ACCOUNTANT',
  'HR_OFFICER',
  'LIBRARIAN',
  'GUIDANCE_COUNSELOR',
] as const;

export class CreateManagedAccountDto {
  @ApiProperty({ example: 'staff@school.edu.et' })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;

  @ApiProperty({ minLength: 1, maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName!: string;

  @ApiProperty({ minLength: 1, maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName!: string;

  @ApiProperty({ enum: MANAGED_ACCOUNT_ROLES })
  @IsIn(MANAGED_ACCOUNT_ROLES)
  role!: (typeof MANAGED_ACCOUNT_ROLES)[number];

  @ApiPropertyOptional({ maxLength: 30 })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  schoolId?: string;
}
