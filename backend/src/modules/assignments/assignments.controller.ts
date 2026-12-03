import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  CreateStudentAssignmentDto,
  GradeStudentAssignmentDto,
  ReturnStudentAssignmentDto,
  SubmitStudentAssignmentDto,
} from './dto/assignment.dto';
import { AssignmentsService, UploadedAssignmentFile } from './assignments.service';

const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;
const ASSIGNMENT_ROLES = [UserRole.TEACHER, UserRole.HOMEROOM_TEACHER];

@ApiTags('assignments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('assignments')
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Get('student')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'List assignments and submissions for the authenticated student' })
  getStudentAssignments(@CurrentUser('id') userId: string) {
    return this.assignmentsService.getStudentAssignments(userId);
  }

  @Get('teaching-subjects')
  @Roles(...ASSIGNMENT_ROLES)
  @ApiOperation({ summary: 'List class subjects assigned to the authenticated teacher' })
  getTeachingSubjects(@CurrentUser('id') userId: string) {
    return this.assignmentsService.getTeachingSubjects(userId);
  }

  @Get('teaching')
  @Roles(...ASSIGNMENT_ROLES)
  @ApiOperation({ summary: 'List assignments created by the authenticated teacher' })
  getTeachingAssignments(@CurrentUser('id') userId: string) {
    return this.assignmentsService.getTeachingAssignments(userId);
  }

  @Post()
  @Roles(...ASSIGNMENT_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a draft assignment for an assigned class subject' })
  createAssignment(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateStudentAssignmentDto,
  ) {
    return this.assignmentsService.createAssignment(userId, dto);
  }

  @Post(':assignmentId/publish')
  @Roles(...ASSIGNMENT_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a draft assignment to its class' })
  publishAssignment(
    @CurrentUser('id') userId: string,
    @Param('assignmentId') assignmentId: string,
  ) {
    return this.assignmentsService.publishAssignment(userId, assignmentId);
  }

  @Post(':assignmentId/attachments')
  @Roles(...ASSIGNMENT_ROLES)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_SIZE } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @ApiOperation({ summary: 'Upload a private attachment to a draft assignment' })
  addAssignmentAttachment(
    @CurrentUser('id') userId: string,
    @Param('assignmentId') assignmentId: string,
    @UploadedFile() file: UploadedAssignmentFile | undefined,
  ) {
    return this.assignmentsService.addAssignmentAttachment(userId, assignmentId, file);
  }

  @Get(':assignmentId/submissions')
  @Roles(...ASSIGNMENT_ROLES)
  @ApiOperation({ summary: 'List submissions for an assignment created by the authenticated teacher' })
  getSubmissions(
    @CurrentUser('id') userId: string,
    @Param('assignmentId') assignmentId: string,
  ) {
    return this.assignmentsService.getTeacherSubmissions(userId, assignmentId);
  }

  @Post(':assignmentId/submission')
  @Roles(UserRole.STUDENT)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_SIZE } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        content: { type: 'string', maxLength: 10000 },
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({ summary: 'Submit or resubmit work to a published assignment' })
  submitAssignment(
    @CurrentUser('id') userId: string,
    @Param('assignmentId') assignmentId: string,
    @Body() dto: SubmitStudentAssignmentDto,
    @UploadedFile() file: UploadedAssignmentFile | undefined,
  ) {
    return this.assignmentsService.submitAssignment(userId, assignmentId, dto, file);
  }

  @Post(':assignmentId/submissions/:submissionId/grade')
  @Roles(...ASSIGNMENT_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Award formative points and feedback to a submission' })
  gradeSubmission(
    @CurrentUser('id') userId: string,
    @Param('assignmentId') assignmentId: string,
    @Param('submissionId') submissionId: string,
    @Body() dto: GradeStudentAssignmentDto,
  ) {
    return this.assignmentsService.gradeSubmission(userId, assignmentId, submissionId, dto);
  }

  @Post(':assignmentId/submissions/:submissionId/return')
  @Roles(...ASSIGNMENT_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Return submitted work for revision with feedback' })
  returnSubmission(
    @CurrentUser('id') userId: string,
    @Param('assignmentId') assignmentId: string,
    @Param('submissionId') submissionId: string,
    @Body() dto: ReturnStudentAssignmentDto,
  ) {
    return this.assignmentsService.returnSubmissionForRevision(
      userId,
      assignmentId,
      submissionId,
      dto,
    );
  }

  @Get(':assignmentId/attachments/:attachmentId')
  @Roles(...ASSIGNMENT_ROLES, UserRole.STUDENT)
  @ApiOperation({ summary: 'Download an assignment attachment after authorization' })
  async downloadAssignmentAttachment(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @Param('assignmentId') assignmentId: string,
    @Param('attachmentId') attachmentId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const file = await this.assignmentsService.getAssignmentAttachment(
      userId,
      role,
      assignmentId,
      attachmentId,
    );
    return this.streamPrivateFile(file, response);
  }

  @Get(':assignmentId/submissions/:submissionId/attachments/:attachmentId')
  @Roles(...ASSIGNMENT_ROLES, UserRole.STUDENT)
  @ApiOperation({ summary: 'Download a submission attachment after authorization' })
  async downloadSubmissionAttachment(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @Param('assignmentId') assignmentId: string,
    @Param('submissionId') submissionId: string,
    @Param('attachmentId') attachmentId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const file = await this.assignmentsService.getSubmissionAttachment(
      userId,
      role,
      assignmentId,
      submissionId,
      attachmentId,
    );
    return this.streamPrivateFile(file, response);
  }

  private streamPrivateFile(
    file: { content: Buffer; originalName: string; mimeType: string; size: number },
    response: Response,
  ) {
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('Content-Length', file.size);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(file.content);
  }
}
