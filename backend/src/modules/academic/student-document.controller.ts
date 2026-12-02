import { Controller, Get, Post, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { StudentDocumentService, UploadDocumentDto } from './student-document.service';

@ApiTags('Student Documents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('students/:studentId/documents')
export class StudentDocumentController {
  constructor(private readonly service: StudentDocumentService) {}

  @Post()
  @Roles('ADMIN', 'REGISTRAR')
  @ApiOperation({ summary: 'Upload a student document' })
  upload(
    @Param('studentId') studentId: string,
    @Body() body: UploadDocumentDto,
    @CurrentUser() user: any,
  ) {
    return this.service.uploadDocument({ ...body, studentId }, user.id);
  }

  @Get()
  @Roles('ADMIN', 'REGISTRAR', 'PRINCIPAL', 'STUDENT')
  @ApiOperation({ summary: 'List documents for a student' })
  list(@Param('studentId') studentId: string, @CurrentUser() user: any) {
    return this.service.getStudentDocuments(studentId, user.id, user.role);
  }

  @Delete(':documentId')
  @Roles('ADMIN', 'REGISTRAR')
  @ApiOperation({ summary: 'Delete a student document' })
  remove(@Param('documentId') documentId: string, @CurrentUser() user: any) {
    return this.service.deleteDocument(documentId, user.id);
  }
}
