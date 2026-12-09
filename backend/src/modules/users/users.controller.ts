import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Res,
  BadRequestException,
  ForbiddenException,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { Response } from 'express';

import { UsersService } from './users.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole, UserStatus, Gender, EmployeeStatus, EmploymentType } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { CreateManagedAccountDto } from './dto/create-managed-account.dto';

@ApiTags('users')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class UsersController {
  constructor(private usersService: UsersService) {}

  // ============================================
  // GENERAL USER OPERATIONS (Admin only)
  // ============================================

  @Get()
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Get all users with pagination and advanced filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'role', required: false, enum: UserRole })
  @ApiQuery({ name: 'status', required: false, enum: UserStatus })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'createdAtFrom', required: false, type: String, description: 'ISO date string' })
  @ApiQuery({ name: 'createdAtTo', required: false, type: String, description: 'ISO date string' })
  @ApiQuery({ name: 'lastLoginAtFrom', required: false, type: String, description: 'ISO date string' })
  @ApiQuery({ name: 'lastLoginAtTo', required: false, type: String, description: 'ISO date string' })
  @ApiQuery({ name: 'hasProfile', required: false, enum: ['student', 'teacher', 'parent', 'none'] })
  async findAll(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('role') role?: UserRole,
    @Query('status') status?: UserStatus,
    @Query('search') search?: string,
    @Query('createdAtFrom') createdAtFrom?: string,
    @Query('createdAtTo') createdAtTo?: string,
    @Query('lastLoginAtFrom') lastLoginAtFrom?: string,
    @Query('lastLoginAtTo') lastLoginAtTo?: string,
    @Query('hasProfile') hasProfile?: 'student' | 'teacher' | 'parent' | 'none',
  ) {
    return this.usersService.findAll({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      role,
      status,
      search,
      createdAtFrom: createdAtFrom ? new Date(createdAtFrom) : undefined,
      createdAtTo: createdAtTo ? new Date(createdAtTo) : undefined,
      lastLoginAtFrom: lastLoginAtFrom ? new Date(lastLoginAtFrom) : undefined,
      lastLoginAtTo: lastLoginAtTo ? new Date(lastLoginAtTo) : undefined,
      hasProfile,
    });
  }

  @Get('activity')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @Permissions('audit.read')
  @ApiOperation({ summary: 'Get recent platform activity' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'actor', required: false, type: String })
  async getActivity(
    @Query('skip') skipValue?: string,
    @Query('take') takeValue?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('actor') actor?: string,
  ) {
    const parseInteger = (value: string | undefined, name: string, fallback: number) => {
      if (value === undefined) return fallback;
      if (!/^\d+$/.test(value)) throw new BadRequestException(`${name} must be a non-negative integer`);
      const parsed = Number(value);
      if (!Number.isSafeInteger(parsed)) throw new BadRequestException(`${name} is out of range`);
      return parsed;
    };
    const skip = parseInteger(skipValue, 'skip', 0);
    const take = parseInteger(takeValue, 'take', 50);
    const from = dateFrom ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateFrom) ? `${dateFrom}T00:00:00.000Z` : dateFrom) : undefined;
    const to = dateTo ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateTo) ? `${dateTo}T23:59:59.999Z` : dateTo) : undefined;
    if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) {
      throw new BadRequestException('dateFrom and dateTo must be valid dates');
    }
    if (from && to && from > to) throw new BadRequestException('dateFrom must be before dateTo');
    if (actor && actor.length > 120) throw new BadRequestException('actor filter is too long');
    return this.usersService.getActivity({
      skip,
      take,
      dateFrom: from,
      dateTo: to,
      actor: actor?.trim(),
    });
  }

  @Get('export')
  @Roles(UserRole.SUPER_ADMIN)
  @Permissions('user.manage')
  @ApiOperation({ summary: 'Export users to CSV with applied filters' })
  @ApiQuery({ name: 'role', required: false, enum: UserRole })
  @ApiQuery({ name: 'status', required: false, enum: UserStatus })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiResponse({ status: 200, description: 'CSV file download', content: { 'text/csv': { schema: { type: 'string' } } } })
  async exportUsers(
    @Res() res: Response,
    @Query('role') role?: UserRole,
    @Query('status') status?: UserStatus,
    @Query('search') search?: string,
  ) {
    const csv = await this.usersService.exportUsers({ role, status, search });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="users-export-${new Date().toISOString().split('T')[0]}.csv"`);
    return res.send(csv);
  }

  @Get('activity/export')
  @Roles(UserRole.SUPER_ADMIN)
  @Permissions('audit.read')
  @ApiOperation({ summary: 'Export audit activity logs to CSV with applied filters' })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'actor', required: false, type: String })
  @ApiResponse({ status: 200, description: 'CSV file download', content: { 'text/csv': { schema: { type: 'string' } } } })
  async exportActivity(
    @Res() res: Response,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('actor') actor?: string,
  ) {
    const from = dateFrom ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateFrom) ? `${dateFrom}T00:00:00.000Z` : dateFrom) : undefined;
    const to = dateTo ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateTo) ? `${dateTo}T23:59:59.999Z` : dateTo) : undefined;
    if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) {
      throw new BadRequestException('dateFrom and dateTo must be valid dates');
    }
    if (from && to && from > to) throw new BadRequestException('dateFrom must be before dateTo');
    const csv = await this.usersService.exportActivity({ dateFrom: from, dateTo: to, actor: actor?.trim() });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="activity-export-${new Date().toISOString().split('T')[0]}.csv"`);
    return res.send(csv);
  }

  @Get('permissions')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @Permissions('user.manage')
  @ApiOperation({ summary: 'List permissions and role assignments' })
  async getPermissions() {
    return this.usersService.getPermissions();
  }

  @Put('permissions/:role')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @Permissions('user.manage')
  @ApiOperation({ summary: 'Replace permissions assigned to a role' })
  async updatePermissions(
    @Param('role') role: UserRole,
    @Body('permissionKeys') permissionKeys: string[],
  ) {
    if (!Object.values(UserRole).includes(role) || !Array.isArray(permissionKeys)) {
      throw new BadRequestException('A valid role and permissionKeys array are required');
    }
    if (role === UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Super Administrator permissions cannot be changed through the role permissions interface');
    }
    return this.usersService.updatePermissions(role, permissionKeys);
  }

  @Post('cashiers')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @Permissions('user.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a cashier account' })
  async createCashier(@Body() data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    schoolId?: string;
  }) {
    return this.usersService.createCashier(data);
  }

  @Post('accounts')
  @Roles(UserRole.SUPER_ADMIN)
  @Permissions('user.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a managed staff account' })
  async createManagedAccount(
    @CurrentUser('id') actorId: string,
    @Body() data: CreateManagedAccountDto,
  ) {
    return this.usersService.createManagedAccount(actorId, data);
  }

  @Get('profile')
  @ApiOperation({ summary: 'Get current user profile' })
  async getProfile(@CurrentUser('id') userId: string) {
    return this.usersService.findById(userId);
  }

  @Put('profile')
  @ApiOperation({ summary: 'Update current user profile' })
  async updateProfile(
    @CurrentUser('id') userId: string,
    @Body() data: Prisma.UserUpdateInput,
  ) {
    return this.usersService.update(userId, data);
  }

  @Get(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Get user by ID' })
  async findById(@Param('id') id: string) {
    return this.usersService.findById(id);
  }

  @Put(':id/status')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @Permissions('user.manage')
  @ApiOperation({ summary: 'Update user status' })
  async updateStatus(
    @Param('id') id: string,
    @Body('status') status: UserStatus,
  ) {
    return this.usersService.updateStatus(id, status);
  }

  @Post(':id/activate')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @Permissions('user.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activate a pending user account' })
  async activate(@Param('id') id: string) {
    return this.usersService.activate(id);
  }

  @Post(':id/invite')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @Permissions('user.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create an account invitation for a user' })
  async invite(@Param('id') id: string) {
    return this.usersService.createInvitation(id);
  }

  @Post(':id/reset-password')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @Permissions('user.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset a user password as an administrator' })
  async resetPassword(
    @Param('id') id: string,
    @Body('newPassword') newPassword: string,
  ) {
    if (!newPassword || newPassword.length < 8) {
      throw new BadRequestException('New password must be at least 8 characters');
    }

    await this.usersService.resetPassword(id, newPassword);
    return { message: 'Password reset successfully' };
  }

  @Delete(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete user' })
  async delete(@Param('id') id: string) {
    return this.usersService.delete(id);
  }

  // ============================================
  // STUDENT OPERATIONS
  // ============================================

  @Post('students')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create new student' })
  async createStudent(@Body() data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    studentId: string;
    dateOfBirth: string;
    gender: Gender;
    address?: string;
    parentId?: string;
    classId?: string;
    gradeLevelId?: string;
    schoolId?: string;
  }) {
    return this.usersService.createStudent({
      ...data,
      role: UserRole.STUDENT,
      dateOfBirth: new Date(data.dateOfBirth),
    });
  }

  @Get('students')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Get all students with filters' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'classId', required: false, type: String })
  @ApiQuery({ name: 'gradeLevelId', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getStudents(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('classId') classId?: string,
    @Query('gradeLevelId') gradeLevelId?: string,
    @Query('search') search?: string,
  ) {
    return this.usersService.getStudents({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      classId,
      gradeLevelId,
      search,
    });
  }

  @Get('students/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get student by ID' })
  async getStudentById(@Param('id') id: string) {
    return this.usersService.getStudentById(id);
  }

  @Put('students/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Update student' })
  async updateStudent(
    @Param('id') id: string,
    @Body() data: Prisma.StudentUpdateInput,
  ) {
    return this.usersService.updateStudent(id, data);
  }

  @Post('students/:id/enroll')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Enroll student in class' })
  async enrollStudent(
    @Param('id') studentId: string,
    @Body('classId') classId: string,
  ) {
    return this.usersService.enrollStudent(studentId, classId);
  }

  @Post('students/:id/transfer')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Transfer student to another class' })
  async transferStudent(
    @Param('id') studentId: string,
    @Body('classId') classId: string,
  ) {
    return this.usersService.transferStudent(studentId, classId);
  }

  // ============================================
  // TEACHER OPERATIONS
  // ============================================

  @Post('teachers')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create new teacher' })
  async createTeacher(@Body() data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    employeeId: string;
    hireDate: string;
    qualification?: string;
    specialization?: string;
    employmentStatus?: EmployeeStatus;
    employmentType?: EmploymentType;
    subjects?: string[];
    schoolId?: string;
  }) {
    return this.usersService.createTeacher({
      ...data,
      role: UserRole.TEACHER,
      hireDate: new Date(data.hireDate),
    });
  }

  @Get('teachers')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Get all teachers' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getTeachers(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('search') search?: string,
  ) {
    return this.usersService.getTeachers({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      search,
    });
  }

  @Get('teachers/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.DEPARTMENT_HEAD, UserRole.TEACHER, UserRole.HOMEROOM_TEACHER)
  @ApiOperation({ summary: 'Get teacher by ID' })
  async getTeacherById(@Param('id') id: string) {
    return this.usersService.getTeacherById(id);
  }

  @Put('teachers/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Update teacher' })
  async updateTeacher(
    @Param('id') id: string,
    @Body() data: Prisma.TeacherUpdateInput,
  ) {
    return this.usersService.updateTeacher(id, data);
  }

  // ============================================
  // PARENT OPERATIONS
  // ============================================

  @Post('parents')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create new parent' })
  async createParent(@Body() data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    occupation?: string;
    address?: string;
    schoolId?: string;
    studentId?: string;
    relationship?: string;
    isPrimary?: boolean;
  }) {
    return this.usersService.createParent({
      ...data,
      role: UserRole.PARENT,
    });
  }

  @Get('parents')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Get all parents' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getParents(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('search') search?: string,
  ) {
    return this.usersService.getParents({
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 10,
      search,
    });
  }

  @Get('parents/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.DEPARTMENT_HEAD, UserRole.PARENT)
  @ApiOperation({ summary: 'Get parent by ID with children' })
  async getParentById(@Param('id') id: string) {
    return this.usersService.getParentById(id);
  }

  @Put('parents/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Update parent' })
  async updateParent(
    @Param('id') id: string,
    @Body() data: Prisma.ParentUpdateInput,
  ) {
    return this.usersService.updateParent(id, data);
  }

  @Post('parents/:parentId/students')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Link parent to student' })
  async linkParentToStudent(
    @Param('parentId') parentId: string,
    @Body() data: { studentId: string; relationship: string; isPrimary?: boolean },
  ) {
    return this.usersService.linkParentToStudent(
      parentId,
      data.studentId,
      data.relationship,
      data.isPrimary,
    );
  }

  @Delete('parents/:parentId/students/:studentId')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unlink parent from student' })
  async unlinkParentFromStudent(
    @Param('parentId') parentId: string,
    @Param('studentId') studentId: string,
  ) {
    return this.usersService.unlinkParentFromStudent(parentId, studentId);
  }

  // ============================================
  // BULK OPERATIONS
  // ============================================

  @Post('bulk')
  @Roles(UserRole.SUPER_ADMIN, UserRole.PRINCIPAL, UserRole.ACADEMIC_DIRECTOR, UserRole.REGISTRAR, UserRole.HR_OFFICER, UserRole.DEPARTMENT_HEAD)
  @ApiOperation({ summary: 'Bulk create users' })
  async bulkCreateUsers(
    @Body() users: Array<{
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      phone?: string;
      role: UserRole;
      schoolId?: string;
    }>,
  ) {
    return this.usersService.bulkCreateUsers(users);
  }

  @Post('bulk/status')
  @Roles(UserRole.SUPER_ADMIN)
  @Permissions('user.manage')
  @ApiOperation({ summary: 'Bulk update user status (activate/deactivate/suspend)' })
  async bulkUpdateStatus(
    @CurrentUser('id') actorId: string,
    @Body() body: { userIds: string[]; status: UserStatus },
  ) {
    if (!body.userIds || !Array.isArray(body.userIds) || !body.userIds.length) {
      throw new BadRequestException('userIds array is required');
    }
    if (!Object.values(UserStatus).includes(body.status)) {
      throw new BadRequestException('Invalid status');
    }
    return this.usersService.bulkUpdateStatus(actorId, body.userIds, body.status);
  }

  @Post('bulk/role')
  @Roles(UserRole.SUPER_ADMIN)
  @Permissions('user.manage')
  @ApiOperation({ summary: 'Bulk assign role to users' })
  async bulkAssignRole(
    @CurrentUser('id') actorId: string,
    @Body() body: { userIds: string[]; role: UserRole },
  ) {
    if (!body.userIds || !Array.isArray(body.userIds) || !body.userIds.length) {
      throw new BadRequestException('userIds array is required');
    }
    if (!Object.values(UserRole).includes(body.role)) {
      throw new BadRequestException('Invalid role');
    }
    return this.usersService.bulkAssignRole(actorId, body.userIds, body.role);
  }

  @Delete('bulk')
  @Roles(UserRole.SUPER_ADMIN)
  @Permissions('user.manage')
  @ApiOperation({ summary: 'Bulk delete users' })
  async bulkDelete(
    @CurrentUser('id') actorId: string,
    @Body() body: { userIds: string[] },
  ) {
    if (!body.userIds || !Array.isArray(body.userIds) || !body.userIds.length) {
      throw new BadRequestException('userIds array is required');
    }
    return this.usersService.bulkDelete(actorId, body.userIds);
  }

  // ============================================
  // GUARDIAN VERIFICATION ROUTES
  // ============================================

  @Post('guardian-links/:id/verify')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify a guardian-student link' })
  async verifyGuardianLink(
    @Param('id') id: string,
    @Body('notes') notes: string | undefined,
    @CurrentUser('id') userId: string,
  ) {
    return this.usersService.verifyGuardianLink(id, userId, notes);
  }

  @Post('guardian-links/:id/revoke')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke a guardian-student link verification' })
  async revokeGuardianVerification(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.usersService.revokeGuardianVerification(id, userId, reason);
  }

  @Get('students/:studentId/guardians')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get all guardian links for a student' })
  async getGuardianLinks(@Param('studentId') studentId: string) {
    return this.usersService.getGuardianLinks(studentId);
  }

  // ============================================
  // ADMISSION ENDPOINTS
  // ============================================
  @Post('admissions')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Create admission application' })
  async createAdmission(@Body() body: any) {
    return this.usersService.createAdmission(body);
  }

  @Get('admissions')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List admission applications' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'gradeLevelId', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getAdmissions(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('status') status?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('gradeLevelId') gradeLevelId?: string,
    @Query('search') search?: string,
  ) {
    return this.usersService.getAdmissions({ skip: skip ? +skip : 0, take: take ? +take : 50, status, academicYearId, gradeLevelId, search });
  }

  @Get('admissions/:id')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get admission application by ID' })
  async getAdmissionById(@Param('id') id: string) {
    return this.usersService.getAdmissionById(id);
  }

  @Put('admissions/:id')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Update admission application' })
  async updateAdmission(@Param('id') id: string, @Body() body: any) {
    return this.usersService.updateAdmission(id, body);
  }

  @Post('admissions/:id/submit')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit admission application for review' })
  async submitAdmission(@Param('id') id: string) {
    return this.usersService.submitAdmission(id);
  }

  @Post('admissions/:id/review')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Review admission application (approve/reject/waitlist/correction)' })
  async reviewAdmission(
    @Param('id') id: string,
    @Body() body: { action: 'APPROVED' | 'REJECTED' | 'WAITLISTED' | 'CORRECTION_REQUESTED'; notes?: string; rejectionReason?: string },
    @CurrentUser('id') userId: string,
  ) {
    return this.usersService.reviewAdmission(id, userId, body.action, body.notes, body.rejectionReason);
  }

  @Delete('admissions/:id')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete draft or rejected admission application' })
  async deleteAdmission(@Param('id') id: string) {
    return this.usersService.deleteAdmission(id);
  }

  // ============================================
  // ENROLLMENT HISTORY ENDPOINTS
  // ============================================
  @Get('enrollment-history')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get enrollment history records' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'academicYearId', required: false })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  async getEnrollmentHistory(
    @Query('studentId') studentId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.usersService.getEnrollmentHistory({ studentId, academicYearId, skip: skip ? +skip : 0, take: take ? +take : 50 });
  }

  @Post('enrollment-history')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Create enrollment history record' })
  async createEnrollmentHistory(@Body() body: { studentId: string; academicYearId: string; gradeLevelId: string; classId?: string; streamId?: string }) {
    return this.usersService.createEnrollmentHistory(body);
  }

  // ============================================
  // TRANSFER REQUEST ENDPOINTS
  // ============================================
  @Get('transfer-requests')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List transfer requests' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'academicYearId', required: false })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  async getTransferRequests(
    @Query('status') status?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.usersService.getTransferRequests({ status, academicYearId, skip: skip ? +skip : 0, take: take ? +take : 50 });
  }

  @Post('transfer-requests')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Create a transfer request' })
  async createTransferRequest(
    @Body() body: { studentId: string; fromClassId: string; toClassId: string; academicYearId: string; reason: string },
    @CurrentUser('id') userId: string,
  ) {
    return this.usersService.createTransferRequest({ ...body, requestedById: userId });
  }

  @Post('transfer-requests/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR, UserRole.PRINCIPAL)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a transfer request' })
  async approveTransferRequest(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.usersService.approveTransferRequest(id, userId);
  }

  @Post('transfer-requests/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR, UserRole.PRINCIPAL)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a transfer request' })
  async rejectTransferRequest(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.usersService.rejectTransferRequest(id, userId, reason);
  }

  // ============================================
  // WITHDRAWAL REQUEST ENDPOINTS
  // ============================================
  @Get('withdrawal-requests')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List withdrawal requests' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'academicYearId', required: false })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  async getWithdrawalRequests(
    @Query('status') status?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.usersService.getWithdrawalRequests({ status, academicYearId, skip: skip ? +skip : 0, take: take ? +take : 50 });
  }

  @Post('withdrawal-requests')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Create a withdrawal request' })
  async createWithdrawalRequest(
    @Body() body: { studentId: string; academicYearId: string; reason: string; effectiveDate: string; refundRequired?: boolean; refundAmount?: number },
    @CurrentUser('id') userId: string,
  ) {
    return this.usersService.createWithdrawalRequest({ ...body, requestedById: userId });
  }

  @Post('withdrawal-requests/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR, UserRole.PRINCIPAL)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a withdrawal request' })
  async approveWithdrawalRequest(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.usersService.approveWithdrawalRequest(id, userId);
  }

  @Post('withdrawal-requests/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR, UserRole.PRINCIPAL)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a withdrawal request' })
  async rejectWithdrawalRequest(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.usersService.rejectWithdrawalRequest(id, userId, reason);
  }
}
