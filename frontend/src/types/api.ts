// Enums
export type UserRole = "SUPER_ADMIN" | "ADMIN" | "PRINCIPAL" | "VICE_PRINCIPAL" | "ACADEMIC_DIRECTOR" | "REGISTRAR" | "EXAM_COORDINATOR" | "DEPARTMENT_HEAD" | "TEACHER" | "HOMEROOM_TEACHER" | "ACCOUNTANT" | "CASHIER" | "HR_OFFICER" | "LIBRARIAN" | "GUIDANCE_COUNSELOR" | "STUDENT" | "PARENT";
export type UserStatus = "ACTIVE" | "INACTIVE" | "PENDING" | "SUSPENDED" | "APPROVED" | "REJECTED";
export type Gender = "MALE" | "FEMALE" | "OTHER";
export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";
export type AttendanceSessionStatus = "OPEN" | "CLOSED" | "CANCELLED";
export type InvoiceStatus = "PENDING" | "PARTIAL" | "PAID" | "OVERDUE" | "CANCELLED";
export type PaymentMethod = "CASH" | "CARD" | "BANK_TRANSFER" | "MOBILE_MONEY" | "CHECK" | "OTHER";
export type FeeFrequency = "MONTHLY" | "QUARTERLY" | "SEMI_ANNUAL" | "ANNUAL" | "ONE_TIME";
export type Term = "TERM_1" | "TERM_2" | "TERM_3" | "SEMESTER_1" | "SEMESTER_2";
export type NotificationType = "ANNOUNCEMENT" | "ATTENDANCE_ALERT" | "GRADE_POSTED" | "FEE_DUE" | "FEE_OVERDUE" | "PAYMENT_RECEIVED" | "MESSAGE" | "SYSTEM";
export type NotificationChannel = "IN_APP" | "EMAIL" | "SMS" | "PUSH";

// Base types
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRole;
  avatar?: string;
  status: UserStatus;
  emailVerified: boolean;
  lastLoginAt?: string;
  schoolId?: string;
  createdAt: string;
  updatedAt: string;
  student?: Student;
  teacher?: Teacher;
  parent?: Parent;
  data?: {
    student?: Student;
    teacher?: Teacher;
    parent?: Parent;
  };
}

export interface School {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  logo?: string;
  academicYearStart: number;
  academicYearEnd: number;
  timezone: string;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

export interface Semester {
  id: string;
  academicYearId: string;
  name: "SEMESTER_1" | "SEMESTER_2";
  startDate: string;
  endDate: string;
  status: "DRAFT" | "ACTIVE" | "CLOSED" | "ARCHIVED";
  createdAt: string;
  updatedAt: string;
}

export interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  status: "DRAFT" | "ACTIVE" | "CLOSED" | "ARCHIVED";
  schoolId: string;
  createdAt: string;
  updatedAt: string;
  semesters?: Semester[];
  gradingPolicies?: GradingPolicyVersion[];
  promotionPolicies?: PromotionPolicyVersion[];
}

export interface GradeLevel {
  id: string;
  name: string;
  code?: string;
  description?: string;
  order: number;
  isActive?: boolean;
  schoolId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  description?: string;
  gradeLevelId: string;
  departmentId?: string;
  isCore: boolean;
  isActive?: boolean;
  category: "CORE" | "ELECTIVE";
  credits: number;
  color?: string;
  createdAt: string;
  updatedAt: string;
  subject?: Subject;
  class?: Class;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description?: string;
  schoolId: string;
  headId?: string;
  headName?: string;
  head?: Teacher;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    subjects: number;
    teacherAssigns: number;
  };
}

export interface Stream {
  id: string;
  name: string;
  code: string;
  type: "SCIENCE" | "SOCIAL_SCIENCE" | "BUSINESS" | "TECHNICAL" | "ARTS" | "CUSTOM";
  description?: string;
  gradeLevelId: string;
  schoolId: string;
  isActive: boolean;
  maxStudents?: number;
  createdAt: string;
  updatedAt: string;
  gradeLevel?: GradeLevel;
  school?: School;
  subjectCombinations?: SubjectCombination[];
  studentEnrollments?: StudentStream[];
}

export interface SubjectCombination {
  id: string;
  streamId: string;
  subjectId: string;
  isRequired: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
  subject?: Subject;
}

export interface StudentStream {
  id: string;
  studentId: string;
  streamId: string;
  academicYearId: string;
  enrolledAt: string;
  createdAt: string;
  updatedAt: string;
  student?: Student;
  stream?: Stream;
  academicYear?: AcademicYear;
}

export interface GradingPolicyVersion {
  id: string;
  academicYearId: string;
  gradeLevelId?: string;
  version: number;
  name: string;
  assessmentWeights: Record<string, any>;
  gradingScale: Record<string, any>;
  semesterWeights: Record<string, any>;
  createdAt: string;
}

export interface PromotionPolicyVersion {
  id: string;
  academicYearId: string;
  gradeLevelId?: string;
  version: number;
  name: string;
  rules: Record<string, any>;
  createdAt: string;
}

export type ResultStatus = "DRAFT" | "CALCULATED" | "UNDER_REVIEW" | "APPROVED" | "PUBLISHED" | "ARCHIVED";

export interface SemesterResultRecord {
  id: string;
  studentId: string;
  academicYearId: string;
  semesterId: string;
  gradeLevelId: string;
  classId?: string | null;
  gradingPolicyVersionId?: string | null;
  status: ResultStatus;
  subjectResults: Array<Record<string, unknown>>;
  overallScore?: number | null;
  overallGrade?: string | null;
  gpa?: number | null;
  passFailStatus?: string | null;
  calculatedAt?: string | null;
  publishedAt?: string | null;
  class?: Class | null;
  semester?: Semester;
  gradeLevel?: GradeLevel;
  calculatedBy?: Pick<User, "id" | "firstName" | "lastName"> | null;
}

export interface AnnualResultRecord {
  id: string;
  studentId: string;
  academicYearId: string;
  gradeLevelId: string;
  gradingPolicyVersionId?: string | null;
  promotionPolicyVersionId?: string | null;
  status: ResultStatus;
  subjectResults: Array<Record<string, unknown>>;
  semesterResults: Array<Record<string, unknown>>;
  overallScore?: number | null;
  overallGrade?: string | null;
  gpa?: number | null;
  passFailStatus?: string | null;
  publishedAt?: string | null;
}

export interface PromotionRecord {
  id: string;
  studentId: string;
  academicYearId: string;
  fromGradeLevelId: string;
  toGradeLevelId?: string | null;
  annualResultId?: string | null;
  promotionPolicyVersionId?: string | null;
  status: "PROPOSED" | "UNDER_REVIEW" | "REVIEW_REQUIRED" | "APPROVED" | "CANCELLED";
  decision: "PROMOTED" | "REPEATING" | "GRADUATED" | "REVIEW_REQUIRED";
  proposedById: string;
  proposedAt: string;
  reviewedById?: string | null;
  reviewedAt?: string | null;
  reviewNotes?: string | null;
  approvedById?: string | null;
  approvedAt?: string | null;
  approvalNotes?: string | null;
  nextEnrollmentCreated: boolean;
  effectiveDate?: string | null;
  student?: {
    id: string;
    studentId: string;
    user: Pick<User, "id" | "firstName" | "lastName" | "email">;
    class?: { id: string; name: string; gradeLevel?: { name: string } } | null;
  };
  fromGradeLevel?: GradeLevel;
  toGradeLevel?: GradeLevel | null;
  annualResult?: AnnualResultRecord | null;
  promotionPolicyVersion?: { id: string; name: string } | null;
  proposedBy?: Pick<User, "id" | "firstName" | "lastName">;
  reviewedBy?: Pick<User, "id" | "firstName" | "lastName"> | null;
  approvedBy?: Pick<User, "id" | "firstName" | "lastName"> | null;
}

export interface Grade12Eligibility {
  id: string;
  studentId: string;
  academicYearId: string;
  hasCompletedGrade11: boolean;
  requiredSubjectsMet: boolean;
  attendanceMet: boolean;
  feesCleared: boolean;
  externalExamRegistered: boolean;
  externalExamDetails?: Record<string, unknown> | null;
  eligibilityStatus: "ELIGIBLE" | "CONDITIONAL" | "NOT_ELIGIBLE";
  notes?: string | null;
  verifiedById?: string | null;
  verifiedAt?: string | null;
  student?: { id: string; user: Pick<User, "id" | "firstName" | "lastName"> };
  verifiedBy?: Pick<User, "id" | "firstName" | "lastName"> | null;
}

export interface ReportCardRecord {
  id: string;
  studentId: string;
  academicYearId: string;
  term: string;
  resultSnapshot?: Record<string, unknown> | null;
  teacherComment?: string | null;
  principalComment?: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  pdfUrl?: string | null;
  publishedAt?: string | null;
}

export type AssignmentWorkflowStatus = "DRAFT" | "PROPOSED" | "APPROVED" | "REJECTED" | "PUBLISHED";

export interface TeacherAssignmentHistory {
  id: string;
  assignmentId: string;
  previousStatus?: AssignmentWorkflowStatus;
  newStatus: AssignmentWorkflowStatus;
  changedById?: string;
  reason?: string;
  snapshot?: Record<string, any>;
  createdAt: string;
}

export interface TeacherAssignment {
  id: string;
  teacherId: string;
  departmentId: string;
  subjectId?: string;
  classId?: string;
  semesterId?: string;
  academicYearId: string;
  isActive: boolean;
  status?: AssignmentWorkflowStatus;
  proposedById?: string;
  proposedAt?: string;
  approvedById?: string;
  approvedAt?: string;
  rejectedById?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  publishedById?: string;
  publishedAt?: string;
  notes?: string;
  isHomeroom?: boolean;
  hoursPerWeek?: number;
  assignedAt: string;
  createdAt: string;
  updatedAt: string;
  teacher?: Teacher;
  department?: Department;
  subject?: Subject;
  academicYear?: AcademicYear;
  history?: TeacherAssignmentHistory[];
}

export interface Class {
  id: string;
  name: string;
  gradeLevelId: string;
  academicYearId: string;
  homeroomTeacherId?: string;
  capacity: number;
  room?: string;
  streamId?: string;
  streamName?: string;
  isActive?: boolean;
  createdAt: string;
  updatedAt: string;
  gradeLevel?: GradeLevel;
  academicYear?: AcademicYear;
  homeroomTeacher?: Teacher;
  _count?: {
    students: number;
    classSubjects: number;
    timetableEntries: number;
    subjects?: number;
  };
}

export type EmployeeStatus = "ACTIVE" | "ON_LEAVE" | "SUSPENDED" | "TERMINATED" | "RETIRED";
export type EmploymentType = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "VOLUNTEER" | "SUBSTITUTE";

export interface Teacher {
  id: string;
  userId: string;
  user: User;
  employeeId: string;
  hireDate: string;
  qualification?: string;
  specialization?: string;
  employmentStatus?: EmployeeStatus;
  employmentType?: EmploymentType;
  bio?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  userId: string;
  user: User;
  studentId: string;
  dateOfBirth: string;
  gender: Gender;
  address?: string;
  bloodGroup?: string;
  medicalNotes?: string;
  parentId?: string;
  classId?: string;
  gradeLevelId?: string;
  enrollmentDate: string;
  status: UserStatus;
  previousSchool?: string;
  createdAt: string;
  updatedAt: string;
  class?: Class;
  gradeLevel?: GradeLevel;
  documents?: any[];
}

export interface Parent {
  id: string;
  userId: string;
  user: User;
  occupation?: string;
  phone?: string;
  address?: string;
  createdAt: string;
  updatedAt: string;
  students?: Student[];
  children?: Student[];
}

export interface Attendance {
  id: string;
  studentId: string;
  classId: string;
  subjectId?: string;
  sessionId?: string;
  date: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  notes?: string;
  recordedById: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceSession {
  id: string;
  classId: string;
  subjectId?: string;
  classSubjectId?: string;
  date: string;
  startTime: string;
  endTime: string;
  teacherId: string;
  status: AttendanceSessionStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  subject?: Subject;
  class?: Class;
}

export interface AssessmentType {
  id: string;
  name: string;
  weight: number;
  description?: string;
  color?: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Assessment {
  id: string;
  name: string;
  title?: string;
  typeId: string;
  type: AssessmentType;
  classSubjectId: string;
  subjectId?: string;
  date: string;
  maxScore: number;
  weight?: number;
  description?: string;
  instructions?: string;
  attachmentUrl?: string;
  isPublished: boolean;
  publishedAt?: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  subject?: Subject;
}

export interface Grade {
  id: string;
  studentId: string;
  assessmentId: string;
  classSubjectId: string;
  score: number;
  gradedById?: string;
  gradedAt?: string;
  feedback?: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  assessment?: Assessment;
  percentage?: number;
  letterGrade?: string;
}

export interface FeeStructure {
  id: string;
  name: string;
  description?: string;
  amount: number;
  frequency: FeeFrequency;
  gradeLevelId?: string;
  gradeLevel?: GradeLevel;
  academicYearId: string;
  academicYear?: AcademicYear;
  schoolId: string;
  dueDay: number;
  isActive: boolean;
  isOptional: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  studentId: string;
  student?: Student;
  parentId?: string;
  parent?: Parent;
  feeStructureId: string;
  feeStructure?: FeeStructure;
  academicYearId: string;
  academicYear?: AcademicYear;
  amount: number;
  discount: number;
  tax: number;
  totalAmount: number;
  dueDate: string;
  status: InvoiceStatus;
  description?: string;
  generatedAt: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
  paidAmount?: number;
  balance?: number;
}

export interface Payment {
  id: string;
  invoiceId: string;
  invoice?: Invoice;
  amount: number;
  method: PaymentMethod;
  transactionId?: string;
  reference?: string;
  paidAt: string;
  recordedById: string;
  recordedBy?: User;
  notes?: string;
  receiptUrl?: string;
  receipt?: { receiptNumber: string; status: string } | null;
  createdAt: string;
  updatedAt: string;
  paymentDate?: string;
  paymentMethod?: PaymentMethod;
  referenceNumber?: string;
  status?: string;
}

export type ClassroomType = "CLASSROOM" | "LAB" | "COMPUTER_LAB" | "LIBRARY" | "HALL" | "GYM" | "OTHER";
export type TimetableStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface SchoolDayConfig {
  id: string;
  schoolId: string;
  dayOfWeek: number;
  name: string;
  isActive: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Period {
  id: string;
  schoolId: string;
  name: string;
  startTime: string;
  endTime: string;
  order: number;
  isBreak: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Classroom {
  id: string;
  schoolId: string;
  name: string;
  code: string;
  building?: string;
  floor?: string;
  capacity?: number;
  type: ClassroomType;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Timetable {
  id: string;
  schoolId: string;
  academicYearId: string;
  semesterId?: string;
  version: number;
  name: string;
  status: TimetableStatus;
  publishedAt?: string;
  publishedById?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  academicYear?: AcademicYear;
  semester?: Semester;
  entries?: TimetableEntry[];
  _count?: { entries: number };
}

export interface TimetableEntry {
  id: string;
  timetableId?: string;
  classId: string;
  subjectId: string;
  teacherId?: string;
  periodId?: string;
  classroomId?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room?: string;
  semesterId?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  subject?: Subject;
  teacher?: Teacher;
  class?: Class;
  period?: Period;
  classroom?: Classroom;
  timetable?: Timetable;
}

export interface Message {
  id: string;
  senderId: string;
  recipientId: string;
  subject?: string;
  body: string;
  isRead: boolean;
  readAt?: string;
  parentId?: string;
  attachments?: any[];
  createdAt: string;
  updatedAt: string;
  sender?: User;
  recipient?: User;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  authorId: string;
  author?: User;
  targetRoles: UserRole[];
  targetClassId?: string;
  targetClass?: Class;
  targetGradeLevelId?: string;
  targetGradeLevel?: GradeLevel;
  isPublished: boolean;
  publishedAt?: string;
  expiresAt?: string;
  attachments?: any[];
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  user?: User;
  type: NotificationType;
  title: string;
  body: string;
  data?: any;
  channels: NotificationChannel[];
  isRead: boolean;
  readAt?: string;
  sentAt?: string;
  createdAt: string;
}

export interface NotificationPreferences {
  inApp: boolean;
  email: boolean;
  sms: boolean;
}

export type SearchResultType = "user" | "class" | "subject" | "message" | "announcement";

export interface SearchResult {
  type: SearchResultType;
  id: string;
  title: string;
  description: string;
  href: string;
}

export interface SearchResponse {
  query: string;
  total: number;
  results: SearchResult[];
}

// Auth types
export interface LoginDto {
  email: string;
  password: string;
}

export interface RegisterDto {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  schoolId?: string;
}

export interface StudentRegistrationDto {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone?: string;
  dateOfBirth: string;
  gender: Gender;
}

export interface StudentRegistrationResponse {
  message: string;
  studentId: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}

export interface ForgotPasswordDto {
  email: string;
}

export interface ResetPasswordDto {
  token: string;
  newPassword: string;
}

export interface AcceptInvitationDto {
  token: string;
  newPassword: string;
}

// Pagination
export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// Query params
export interface QueryParams {
  skip?: number;
  take?: number;
  search?: string;
  [key: string]: any;
}

// Dashboard types
export interface DashboardOverview {
  counts?: {
    students?: number;
    teachers?: number;
    classes?: number;
    subjects?: number;
    schools?: number;
    revenue?: number;
  };
  attendance?: {
    rate?: number;
    records?: number;
  };
  finance?: {
    totalRevenue?: number;
    pendingAmount?: number;
    overdueAmount?: number;
    collectedAmount?: number;
    monthCollectedAmount?: number;
    currency?: string | null;
  };
  recentEnrollments?: any[];
  unreadNotifications?: number;
}

export interface DashboardTrends {
  users: Array<{ date: string; value: number }>;
  students: Array<{ date: string; value: number }>;
  teachers: Array<{ date: string; value: number }>;
  revenue: Array<{ date: string; value: number }>;
  attendance: Array<{ date: string; value: number }>;
  pendingInvoices: Array<{ date: string; value: number }>;
}

export interface AcademicDirectorDashboard {
  school: Pick<School, "id" | "name" | "currency"> & { timezone: string };
  academicYear: Pick<AcademicYear, "id" | "name" | "status" | "startDate" | "endDate"> | null;
  semester: Pick<Semester, "id" | "name" | "status" | "startDate" | "endDate"> | null;
  counts: {
    activeStudents: number;
    teachers: number;
    classes: number;
    subjects: number;
    classSubjects: number;
  };
  marks: {
    total: number;
    byStatus: Record<string, number>;
    submitted: number;
    pendingReview: number;
  };
  results: {
    finalizedSemesterCount: number;
    averageSemesterScore: number | null;
    incompleteSemesterCount: number;
    incompleteAnnualCount: number;
    atRiskSemesterCount: number;
    atRiskAnnualCount: number;
  };
  classAverages: Array<{
    classId: string | null;
    className: string | null;
    average: number | null;
    resultCount: number;
  }>;
  subjectAverages: Array<{
    subjectId: string;
    subjectName: string;
    average: number;
    resultCount: number;
  }>;
  upcomingExams: Array<{
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    room: string | null;
    examination: { id: string; name: string; status: string };
    subject: { id: string; name: string };
    classSubject: { class: { id: string; name: string } };
  }>;
  promotionReadiness: Array<{ status: string; count: number }>;
  checkedAt: string;
}

export interface RegistrarDashboard {
  school: Pick<School, "id" | "name" | "currency"> & { timezone: string };
  academicYear: Pick<AcademicYear, "id" | "name" | "status" | "startDate" | "endDate"> | null;
  admissions: {
    total: number;
    byStatus: Record<string, number>;
    awaitingReview: number;
    recent: Array<{
      id: string;
      applicationNo: string;
      firstName: string;
      lastName: string;
      status: string;
      createdAt: string;
      gradeLevel: { name: string };
    }>;
  };
  enrollment: {
    activeStudents: number;
    byGrade: Array<{ gradeLevelId: string | null; gradeLevelName: string; count: number }>;
    byClass: Array<{ classId: string | null; className: string; gradeLevelName: string | null; count: number }>;
    recent: Array<{
      id: string;
      studentId: string;
      enrollmentDate: string;
      user: { firstName: string; lastName: string };
      class: { id: string; name: string } | null;
      gradeLevel: { id: string; name: string } | null;
    }>;
  };
  transfers: Array<{
    id: string;
    status: string;
    createdAt: string;
    student: { studentId: string; user: { firstName: string; lastName: string } };
    fromClass: { name: string };
    toClass: { name: string };
  }>;
  withdrawals: Array<{
    id: string;
    status: string;
    createdAt: string;
    effectiveDate: string;
    student: { studentId: string; user: { firstName: string; lastName: string } };
  }>;
  pendingRequests: number;
  checkedAt: string;
}

export interface PrincipalDashboard {
  school: {
    id: string;
    name: string;
  };
  academicYear: {
    id: string;
    name: string;
    status: string;
  } | null;
  semester: {
    id: string;
    name: string;
    status: string;
  } | null;
  counts: {
    activeStudents: number;
    activeTeachers: number;
    activeUsers: number;
    activeEmployees: number;
    classes: number;
  };
  studentsByGrade: Array<{
    gradeLevelId: string;
    gradeLevelName: string;
    count: number;
  }>;
  attendance: {
    student: {
      total: number;
      present: number;
      absent: number;
      late: number;
      excused: number;
    };
    staff: {
      recorded: number;
      present: number;
      absent: number;
      late: number;
      excused: number;
    };
  };
  academic: {
    semesterPerformance: {
      averageScore: number | null;
      resultCount: number;
    };
    annualPerformance: {
      averageScore: number | null;
      resultCount: number;
    };
    studentsRequiringSupport: number;
  };
  admissions: {
    total: number;
    awaitingReview: number;
    byStatus: Array<{ status: string; count: number }>;
  };
  finance: {
    totalBilled: number;
    collected: number;
    outstanding: number;
    overdue: number;
  };
  pendingApprovals: {
    total: number;
    admissions: number;
    semesterResults: number;
    annualResults: number;
    promotions: number;
    transfers: number;
    withdrawals: number;
    refunds: number;
    attendanceCorrections: number;
    leaveRequests: number;
    teacherAssignments: number;
  };
  recentActivity: Array<{
    id: string;
    action: string;
    entity: string;
    createdAt: string;
    actor: {
      name: string;
      role: string;
    } | null;
  }>;
  unreadNotifications: number;
}

export interface TeacherDashboard {
  counts?: {
    students?: number;
    classes?: number;
    subjects?: number;
    todayAttendanceSessions?: number;
    openAttendanceSessions?: number;
    pendingMarks?: number;
  };
  attendance?: {
    rate?: number;
    records?: number;
    periodDays?: number;
  };
  assignedClasses?: Array<{ id: string; name: string; gradeLevel: { name: string } }>;
  assignedSubjects?: Array<{ id: string; name: string; code: string }>;
  classSubjects?: Array<{
    id: string;
    class: { id: string; name: string; gradeLevel: { name: string } };
    subject: { id: string; name: string; code: string };
  }>;
  todayTimetable?: Array<{
    id: string;
    startTime: string;
    endTime: string;
    room?: string | null;
    class: { id: string; name: string };
    subject: { id: string; name: string };
  }>;
  todaySessions?: Array<{
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    status: AttendanceSessionStatus;
    class: { id: string; name: string };
    subject?: { id: string; name: string } | null;
  }>;
  upcomingAssessments?: Array<{
    id: string;
    name: string;
    date: string;
    maxScore: number;
    isPublished: boolean;
    type: { name: string };
    classSubject: { class: { name: string }; subject: { name: string } };
  }>;
  upcomingExaminations?: Array<{
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    room?: string | null;
    examination: { id: string; name: string };
    classSubject: { class: { name: string } };
    subject: { name: string };
  }>;
  upcomingAssignments?: Array<{
    id: string;
    title: string;
    dueAt: string;
    status: "DRAFT" | "PUBLISHED";
    classSubject: {
      class: { id: string; name: string };
      subject: { id: string; name: string; code: string };
    };
    _count: { submissions: number };
  }>;
  progress?: {
    studentsWithPublishedMarks: number;
    students: number;
    coverageRate: number;
  };
  unreadNotifications?: number;
  checkedAt?: string;
}

export interface StudentDashboard {
  student: {
    id: string;
    studentId: string;
    status: UserStatus;
    firstName: string;
    lastName: string;
    email: string;
  };
  academicYear: { id: string; name: string; isCurrent: boolean } | null;
  gradeLevel: Pick<GradeLevel, "id" | "name"> | null;
  class: Pick<Class, "id" | "name"> | null;
  attendance: {
    total: number;
    present: number;
    absent: number;
    late: number;
    excused: number;
    attendanceRate: number;
    rate?: number;
    records?: number;
    studentId?: string;
  };
  grades?: {
    overall?: number;
    subjects?: number;
    studentId?: string;
  };
  fees?: {
    pendingInvoices?: number;
    outstandingAmount?: number;
    currency?: string | null;
  };
  recentPayments?: Payment[];
  notifications?: number;
  results: {
    semesters: Array<{
      id: string;
      semesterId: string;
      semester: { name: string };
      subjectResults: unknown;
      overallScore: number | null;
      overallGrade: string | null;
      gpa: number | null;
      passFailStatus: string | null;
      publishedAt: string | null;
    }>;
    annual: {
      id: string;
      subjectResults: unknown;
      overallScore: number | null;
      overallGrade: string | null;
      gpa: number | null;
      passFailStatus: string | null;
      publishedAt: string | null;
    } | null;
  };
  reportCards: Array<{
    id: string;
    term: Term;
    publishedAt: string | null;
    academicYear: { name: string };
  }>;
  assignments: StudentAssignmentRecord[];
  examSchedules: StudentExamSchedule[];
  announcements: Array<{
    id: string;
    title: string;
    body: string;
    publishedAt: string | null;
    expiresAt: string | null;
  }>;
  pendingInvoices: number;
  unreadNotifications: number;
  checkedAt: string;
}

export interface StudentAssignmentAttachment {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

export interface StudentAssignmentSubmission {
  id: string;
  content: string | null;
  submittedAt: string;
  isLate: boolean;
  status: "SUBMITTED" | "RETURNED" | "GRADED";
  pointsAwarded: number | null;
  feedback: string | null;
  student?: {
    id: string;
    studentId: string;
    user: { firstName: string; lastName: string };
  };
  attachments: StudentAssignmentAttachment[];
}

export interface StudentAssignmentRecord {
  id: string;
  title: string;
  instructions: string | null;
  dueAt: string;
  maxPoints: number;
  status: "DRAFT" | "PUBLISHED" | "CLOSED";
  publishedAt?: string | null;
  classSubject: {
    id?: string;
    class?: { id?: string; name: string; gradeLevel?: { name: string }; academicYear?: { name: string } };
    subject: { id: string; name: string; code: string };
  };
  attachments: StudentAssignmentAttachment[];
  submissions?: StudentAssignmentSubmission[];
  _count?: { submissions: number };
}

export interface StudentExamSchedule {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  room: string | null;
  examination: { id: string; name: string };
  subject: { id: string; name: string; code: string };
}

export interface TeachingSubjectRecord {
  id: string;
  class: { id: string; name: string; gradeLevel: { id: string; name: string }; academicYear: { id: string; name: string } };
  subject: { id: string; name: string; code: string };
}

export interface CreateStudentAssignmentInput {
  title: string;
  instructions?: string;
  classSubjectId: string;
  dueAt: string;
  maxPoints: number;
}

export interface ParentDashboard {
  children?: Array<{
    student: Pick<Student, "id" | "studentId"> & { firstName: string; lastName: string; class: Pick<Class, "id" | "name"> | null; gradeLevel: Pick<GradeLevel, "id" | "name"> | null };
    academicYear?: StudentDashboard["academicYear"];
    attendance: StudentDashboard["attendance"];
    grades?: StudentDashboard["grades"];
    fees?: StudentDashboard["fees"];
    recentPayments?: StudentDashboard["recentPayments"];
    results: StudentDashboard["results"];
    reportCards: StudentDashboard["reportCards"];
    assignments: StudentAssignmentRecord[];
    examSchedules: StudentExamSchedule[];
  }>;
  announcements: StudentDashboard["announcements"];
  unreadNotifications: number;
  checkedAt: string;
}

// Report types
export interface AttendanceSummary {
  totalRecords: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  attendanceRate: number;
  total?: number;
  PRESENT?: number;
  ABSENT?: number;
  LATE?: number;
  presentCount?: number;
  absentCount?: number;
  lateCount?: number;
}

export interface StudentAttendanceReport {
  summary: AttendanceSummary;
  records: Attendance[];
}

export interface ClassAttendanceReport {
  class: Class;
  studentSummaries: Array<{
    student: Student;
    present: number;
    absent: number;
    late: number;
    excused: number;
    total: number;
    attendanceRate: number;
  }>;
  overallStats: AttendanceSummary;
}

export interface AttendanceTrends {
  data?: Array<{
    date: string;
    present: number;
    absent: number;
    late: number;
    excused: number;
    rate: number;
    attendanceRate?: number;
  }>;
  labels: string[];
  trends: Array<{
    date: string;
    present: number;
    absent: number;
    late: number;
    excused: number;
    rate: number;
    attendanceRate?: number;
  }>;
  totalRecords: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  attendanceRate: number;
}

export interface GradeSummary {
  totalAssessments: number;
  totalGrades: number;
  averageScore: number;
  passRate: number;
  bySubject: Array<{
    subject: Subject;
    average: number;
    count: number;
  }>;
  data?: GradeSummary;
  distribution?: Array<{ label: string; count: number }>;
  count?: number;
  average?: number;
  averagePercentage?: number;
  passedCount?: number;
  failedCount?: number;
  subjectBreakdown?: Array<Record<string, any>>;
}

export interface StudentGradeReport {
  overall: {
    average: number;
    totalAssessments: number;
    totalScore: number;
    maxPossibleScore: number;
  };
  subjectReports: Array<{
    subject: Subject;
    assessments: Array<{
      assessment: Assessment;
      grade: Grade | null;
      percentage: number;
    }>;
    average: number;
  }>;
}

export interface ClassGradeReport {
  class: Class;
  studentReports: Array<{
    student: Student;
    gradeCount: number;
    average: number;
  }>;
  subjectAverages: Array<{
    subject: Subject;
    average: number;
  }>;
  assessmentReports?: Array<Record<string, any>>;
}

export interface FinanceDashboard {
  currency: string | null;
  totalRevenue: number;
  pendingAmount: number;
  overdueAmount: number;
  collectedAmount: number;
  todayCollectedAmount: number;
  monthCollectedAmount: number;
  pendingRefunds: number;
  recentReceipts: Array<{
    id: string;
    receiptNumber: string;
    amount: number;
    paymentMethod: PaymentMethod;
    receivedAt: string;
    status: string;
    student: { studentId: string; user: { firstName: string; lastName: string } };
  }>;
  invoices: { total: number; pending: number; overdue: number; paid: number; partial: number };
  byFeeStructure: Array<{
    feeStructure?: FeeStructure;
    count?: number;
    totalAmount?: number;
    total: number;
    collected: number;
    pending: number;
    overdue: number;
  }>;
  recentPayments: Payment[];
  monthlyRevenue?: Array<{
    month: string;
    amount: number;
  }>;
}

export interface FeeCollectionReport {
  invoices: Array<{
    invoice: Invoice;
    student: Student;
    parent?: Parent;
    feeStructure: FeeStructure;
    amount: number;
    paidAmount: number;
    outstanding: number;
    lastPaymentDate?: string;
  }>;
  summary: {
    totalInvoices: number;
    totalAmount: number;
    collectedAmount: number;
    outstandingAmount: number;
    overdueAmount: number;
  };
}

export interface EnrollmentReport {
  totalStudents: number;
  newEnrollmentsThisYear: number;
  withdrawnStudents: number;
  byClass: Array<{
    class: Class;
    count: number;
    capacity: number;
    utilization: number;
  }>;
  byGradeLevel: Array<{
    gradeLevel: GradeLevel;
    count: number;
  }>;
  byGender: Array<{
    gender: string;
    count: number;
  }>;
}

export interface TeacherWorkloadReport {
  totalTeachers: number;
  teachers: Array<{
    teacher: Teacher;
    classesCount: number;
    subjectsCount: number;
    studentsCount: number;
  }>;
}
// ============================================
// ADMISSION TYPES
// ============================================
export type AdmissionStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "CORRECTION_REQUESTED"
  | "APPROVED"
  | "REJECTED"
  | "WAITLISTED"
  | "CANCELLED";

export interface AdmissionParent {
  id: string;
  applicationId: string;
  firstName: string;
  lastName: string;
  relationship: string;
  phone: string;
  email?: string;
  occupation?: string;
  address?: string;
  isPrimary: boolean;
  isVerified: boolean;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdmissionDocument {
  id: string;
  applicationId: string;
  documentType: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  isVerified: boolean;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdmissionEmergencyContact {
  id: string;
  applicationId: string;
  firstName: string;
  lastName: string;
  relationship: string;
  phone: string;
  email?: string;
  address?: string;
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdmissionApplication {
  id: string;
  applicationNo: string;
  academicYearId: string;
  gradeLevelId: string;
  studentId?: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: Gender;
  previousSchool?: string;
  previousGrade?: string;
  address?: string;
  phone?: string;
  email?: string;
  status: AdmissionStatus;
  submittedAt?: string;
  reviewedAt?: string;
  reviewedById?: string;
  reviewNotes?: string;
  rejectionReason?: string;
  waitlistPosition?: number;
  createdAt: string;
  updatedAt: string;
  gradeLevel?: GradeLevel;
  academicYear?: AcademicYear;
  parentRelations?: AdmissionParent[];
  documents?: AdmissionDocument[];
  emergencyContacts?: AdmissionEmergencyContact[];
  reviewedBy?: { id: string; firstName: string; lastName: string };
}

// ============================================
// ENROLLMENT HISTORY TYPES
// ============================================
export type EnrollmentStatus = "ACTIVE" | "TRANSFERRED" | "WITHDRAWN" | "GRADUATED" | "REPEATING" | "COMPLETED";

export interface EnrollmentHistory {
  id: string;
  studentId: string;
  academicYearId: string;
  gradeLevelId: string;
  classId?: string;
  streamId?: string;
  status: EnrollmentStatus;
  enrolledAt: string;
  exitedAt?: string;
  exitReason?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  student?: Student;
  academicYear?: AcademicYear;
  gradeLevel?: GradeLevel;
  class?: Class;
}

// ============================================
// TRANSFER & WITHDRAWAL TYPES
// ============================================
export type TransferStatus = "REQUESTED" | "APPROVED" | "REJECTED" | "COMPLETED" | "CANCELLED";
export type WithdrawalStatus = "REQUESTED" | "APPROVED" | "REJECTED" | "COMPLETED" | "CANCELLED";

export interface TransferRequest {
  id: string;
  studentId: string;
  fromClassId: string;
  toClassId: string;
  academicYearId: string;
  reason: string;
  requestedById: string;
  status: TransferStatus;
  approvedById?: string;
  approvedAt?: string;
  completedAt?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  student?: Student;
  fromClass?: Class;
  toClass?: Class;
  academicYear?: AcademicYear;
  requestedBy?: { id: string; firstName: string; lastName: string };
  approvedBy?: { id: string; firstName: string; lastName: string };
}

export interface WithdrawalRequest {
  id: string;
  studentId: string;
  academicYearId: string;
  reason: string;
  requestedById: string;
  status: WithdrawalStatus;
  approvedById?: string;
  approvedAt?: string;
  completedAt?: string;
  effectiveDate: string;
  refundRequired: boolean;
  refundAmount?: number;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  student?: Student;
  academicYear?: AcademicYear;
  requestedBy?: { id: string; firstName: string; lastName: string };
  approvedBy?: { id: string; firstName: string; lastName: string };
}

// ============================================
// GUARDIAN LINK TYPE
// ============================================
export interface GuardianLink {
  id: string;
  parentId: string;
  studentId: string;
  relationship: string;
  isPrimary: boolean;
  isVerified: boolean;
  verifiedAt?: string;
  verifiedById?: string;
  verificationNotes?: string;
  createdAt: string;
  updatedAt: string;
  parent?: Parent;
  student?: Student;
}

// ============================================
// EXAMINATION TYPES
// ============================================
export type ExaminationStatus = "DRAFT" | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "ARCHIVED";
export type ExaminationType = "MIDTERM" | "FINAL" | "PRACTICAL" | "MAKEUP" | "EXTERNAL";
// Exam attendance status (matches backend MarkEntryStatus)
export const ExamAttendanceStatus = {
  PRESENT: "PRESENT",
  ABSENT: "ABSENT",
  EXEMPT: "EXEMPT",
  INCOMPLETE: "INCOMPLETE",
} as const;
export type ExamAttendanceStatus = (typeof ExamAttendanceStatus)[keyof typeof ExamAttendanceStatus];
// Mark workflow status (matches backend MarkStatus)
export type MarkStatus = "DRAFT" | "SUBMITTED" | "RETURNED" | "APPROVED" | "PUBLISHED" | "CORRECTED";

export interface Examination {
  id: string;
  name: string;
  code: string;
  type: ExaminationType;
  academicYearId: string;
  semesterId: string;
  gradeLevelId?: string;
  streamId?: string;
  startDate: string;
  endDate: string;
  description?: string;
  instructions?: string;
  status: ExaminationStatus;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  academicYear?: AcademicYear;
  semester?: Semester;
  gradeLevel?: GradeLevel;
  stream?: Stream;
  createdBy?: User;
  schedules?: ExamSchedule[];
  attendances?: ExamAttendance[];
}

export interface ExamSchedule {
  id: string;
  examinationId: string;
  classSubjectId: string;
  date: string;
  startTime: string;
  endTime: string;
  room?: string;
  invigilatorId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  examination?: Examination;
  classSubject?: ClassSubject;
  invigilator?: User;
}

export interface ClassSubject {
  id: string;
  classId: string;
  subjectId: string;
  teacherId?: string;
  academicYearId: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  class?: Class;
  subject?: Subject;
  teacher?: Teacher;
}

export interface ExamAttendance {
  id: string;
  examinationId: string;
  studentId: string;
  classSubjectId: string;
  scheduleId: string;
  status: ExamAttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  recordedById: string;
  createdAt: string;
  updatedAt: string;
  examination?: Examination;
  student?: Student;
  classSubject?: ClassSubject;
  recordedBy?: User;
}

export interface MarkHistory {
  id: string;
  examinationId: string;
  studentId: string;
  scheduleId: string;
  previousScore?: number;
  previousStatus?: string;
  newScore?: number;
  newStatus?: string;
  changedById: string;
  reason?: string;
  createdAt: string;
  examination?: Examination;
  student?: Student;
  schedule?: ExamSchedule;
  changedBy?: User;
}

// Mark entry types
export interface ExamMark {
  id: string;
  studentId: string;
  classSubjectId: string;
  assessmentId: string;
  score: number;
  status: ExamAttendanceStatus;
  gradedById: string;
  gradedAt?: string;
  feedback?: string;
  isPublished: boolean;
  markStatus: MarkStatus;
  createdAt: string;
  updatedAt: string;
  student?: Student;
  classSubject?: ClassSubject;
  gradedBy?: Teacher;
}

export interface MarkEntryRequest {
  studentId: string;
  score?: number;
  status: ExamAttendanceStatus;
  feedback?: string;
  isDraft?: boolean;
}

export interface BulkMarkEntryRequest {
  marks: MarkEntryRequest[];
}

// Review queue types
export interface ReviewQueueItem {
  id: string;
  studentId: string;
  examinationId: string;
  scheduleId: string;
  examination?: { id: string; name: string; code: string };
  schedule?: { id: string; subject: string };
  classSubjectId: string;
  assessmentId: string;
  score: number;
  gradedById: string;
  gradedAt?: string;
  feedback?: string;
  isPublished: boolean;
  markStatus: MarkStatus;
  createdAt: string;
  student?: Student;
  classSubject?: ClassSubject;
  gradedBy?: Teacher;
}

// Correction workflow types
export interface MarkCorrectionRequest {
  newScore: number;
  reason: string;
}

export interface MarkCorrectionProcess {
  action: "APPROVE" | "REJECT";
  newScore: number;
  reason?: string;
}

// Progress types
export interface MarkEntryProgress {
  examination: { id: string; name: string };
  progress: Array<{
    schedule: { id: string; subject: string; class: string };
    totalStudents: number;
    marksEntered: number;
    marksPublished: number;
    progress: number;
    publishProgress: number;
  }>;
}

export interface ExamScheduleStatistics {
  schedule: {
    id: string;
    maxMark: number;
    weight: number;
  };
  totalStudents: number;
  attended: number;
  absent: number;
  exempt: number;
  incomplete: number;
  attendanceRate: number;
}
