import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from "axios";
import type { AuthTokens, LoginDto, RegisterDto, StudentRegistrationDto, StudentRegistrationResponse, ChangePasswordDto, ForgotPasswordDto, ResetPasswordDto, AcceptInvitationDto } from "@/types/api";
import type { User, UserRole, UserStatus, Student, Teacher, Parent, School, AcademicYear, Semester, GradeLevel, Subject, Class, TimetableEntry, Message, Announcement, Notification, FeeStructure, Invoice, Payment, AssessmentType, Assessment, Grade, SearchResponse, Department, Stream, SubjectCombination, GradingPolicyVersion, PromotionPolicyVersion, TeacherAssignment, TeacherAssignmentHistory, SchoolDayConfig, Period, Classroom, Timetable, StudentStream, AdmissionApplication, EnrollmentHistory, TransferRequest, WithdrawalRequest, GuardianLink, Examination, ExaminationStatus, ExaminationType, ExamSchedule, ExamAttendance, MarkHistory, ClassSubject, ExamAttendanceStatus, PaginatedResponse, MarkStatus, ExamMark, MarkEntryRequest, BulkMarkEntryRequest, ReviewQueueItem, MarkCorrectionRequest, MarkCorrectionProcess, MarkEntryProgress, ExamScheduleStatistics } from "@/types/api";
import type { DashboardOverview, DashboardTrends, AcademicDirectorDashboard, RegistrarDashboard, PrincipalDashboard, TeacherDashboard, StudentDashboard, ParentDashboard, NotificationPreferences } from "@/types/api";
import type { CreateStudentAssignmentInput, StudentAssignmentRecord, StudentAssignmentSubmission, TeachingSubjectRecord } from "@/types/api";
import type { AttendanceSummary, StudentAttendanceReport, ClassAttendanceReport, AttendanceTrends } from "@/types/api";
import type { GradeSummary, StudentGradeReport, ClassGradeReport } from "@/types/api";
import { clearStoredAuth, readStoredAuth, storeRefreshedAccessToken } from "@/lib/auth-storage";
import type { SemesterResultRecord, AnnualResultRecord } from "@/types/api";
import type { ReportCardRecord } from "@/types/api";
import type { PromotionRecord, Grade12Eligibility } from "@/types/api";
import type { FinanceDashboard, FeeCollectionReport, EnrollmentReport, TeacherWorkloadReport } from "@/types/api";

// API Base URL - in production this should come from environment variables
const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

// Create axios instance
const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true, // Important for cookies (refresh token)
});

type RawPaginatedResponse<T> =
  | PaginatedResponse<T>
  | {
      data: T[];
      total: number;
      page?: number;
      pageSize?: number;
      skip?: number;
      take?: number;
    };

const getPaginatedResponse = <T, P extends { skip?: number; take?: number }>(
  url: string,
  params?: P,
): Promise<PaginatedResponse<T>> =>
  (api.get(url, { params }) as unknown as Promise<RawPaginatedResponse<T>>).then((response) => {
    if ("meta" in response) return response;

    const limit = response.pageSize ?? params?.take ?? 10;
    const safeLimit = limit > 0 ? limit : 10;
    const skip = response.skip ?? params?.skip ?? 0;
    return {
      data: response.data,
      meta: {
        total: response.total,
        page: response.page ?? Math.floor(skip / safeLimit) + 1,
        limit: safeLimit,
        totalPages: Math.ceil(response.total / safeLimit),
      },
    };
  });

// Request interceptor - add access token to requests
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const { accessToken } = readStoredAuth();
    if (accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Response interceptor - extract data from response and handle token refresh
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => {
    // Backend wraps responses in {success: true, data: {...}}
    if (response.data && typeof response.data === 'object' && 'data' in response.data) {
      return response.data.data;
    }
    return response.data;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // If error is 401 and we haven't retried yet
    if (error.response?.status === 401 && !originalRequest._retry) {
      // Skip refresh for auth endpoints to avoid infinite loops
      const authEndpoints = ['/auth/login', '/auth/refresh', '/auth/forgot-password', '/auth/reset-password', '/auth/register', '/auth/verify-email', '/auth/accept-invitation'];
      const isAuthEndpoint = authEndpoints.some((endpoint) => originalRequest.url?.includes(endpoint));

      if (isAuthEndpoint) {
        // Clear auth and redirect to login
        clearStoredAuth();
        window.location.href = "/login";
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      if (isRefreshing) {
        // If already refreshing, queue this request
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      isRefreshing = true;

      try {
        // Try to refresh the token using the httpOnly cookie
        const response = await api.post<AuthTokens>("/auth/refresh", {});
        const { accessToken } = response.data;

        if (accessToken) {
          storeRefreshedAccessToken(accessToken);
          processQueue(null, accessToken);

          // Retry original request with new token
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          }
          return api(originalRequest);
        }
        throw new Error("No access token in refresh response");
      } catch (refreshError) {
        processQueue(refreshError, null);
        // Clear auth and redirect to login
        clearStoredAuth();
        window.location.href = "/login";
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  login: (data: LoginDto): Promise<AuthTokens> => api.post<AuthTokens>("/auth/login", data) as unknown as Promise<AuthTokens>,
  register: (data: RegisterDto): Promise<AuthTokens> => api.post<AuthTokens>("/auth/register", data) as unknown as Promise<AuthTokens>,
  registerStudent: (data: StudentRegistrationDto): Promise<StudentRegistrationResponse> =>
    api.post<StudentRegistrationResponse>("/auth/register/student", data) as unknown as Promise<StudentRegistrationResponse>,
  refresh: (refreshToken?: string): Promise<AuthTokens> => api.post<AuthTokens>("/auth/refresh", { refreshToken }) as unknown as Promise<AuthTokens>,
  logout: (): Promise<void> => api.post("/auth/logout") as unknown as Promise<void>,
  getProfile: (): Promise<User> => api.get("/auth/profile") as unknown as Promise<User>,
  changePassword: (data: ChangePasswordDto): Promise<void> => api.post("/auth/change-password", data) as unknown as Promise<void>,
  forgotPassword: (data: ForgotPasswordDto): Promise<void> => api.post("/auth/forgot-password", data) as unknown as Promise<void>,
  resetPassword: (data: ResetPasswordDto): Promise<void> => api.post("/auth/reset-password", data) as unknown as Promise<void>,
  verifyEmail: (token: string): Promise<void> => api.get(`/auth/verify-email?token=${token}`) as unknown as Promise<void>,
  acceptInvitation: (data: AcceptInvitationDto): Promise<{ message: string }> =>
    api.post("/auth/accept-invitation", data) as unknown as Promise<{ message: string }>,
};

export const searchApi = {
  search: (query: string): Promise<SearchResponse> =>
    api.get("/search", { params: { q: query } }) as unknown as Promise<SearchResponse>,
};

export interface HealthStatus {
  status: "ok" | "degraded";
  database: "ok" | "unavailable";
  checkedAt: string;
}

export const healthApi = {
  check: (): Promise<HealthStatus> => api.get("/health") as unknown as Promise<HealthStatus>,
};

// Users API
export const usersApi = {
  // General
  getAll: (params?: {
    skip?: number;
    take?: number;
    role?: UserRole;
    status?: UserStatus;
    classId?: string;
    search?: string;
    createdAtFrom?: string;
    createdAtTo?: string;
    lastLoginAtFrom?: string;
    lastLoginAtTo?: string;
    hasProfile?: 'student' | 'teacher' | 'parent' | 'none';
  }): Promise<PaginatedResponse<User>> =>
    getPaginatedResponse<User, typeof params>("/users", params),
  getUsers: (params?: {
    skip?: number;
    take?: number;
    role?: UserRole;
    status?: UserStatus;
    classId?: string;
    search?: string;
    createdAtFrom?: string;
    createdAtTo?: string;
    lastLoginAtFrom?: string;
    lastLoginAtTo?: string;
    hasProfile?: 'student' | 'teacher' | 'parent' | 'none';
  }): Promise<PaginatedResponse<User>> =>
    getPaginatedResponse<User, typeof params>("/users", params),
  getProfile: (): Promise<User> => api.get("/users/profile") as unknown as Promise<User>,
  updateProfile: (data: Partial<User>): Promise<User> => api.put("/users/profile", data) as unknown as Promise<User>,
  getById: (id: string): Promise<User> => api.get(`/users/${id}`) as unknown as Promise<User>,
  updateStatus: (id: string, status: UserStatus): Promise<User> => api.put(`/users/${id}/status`, { status }) as unknown as Promise<User>,
  resetPassword: (id: string, newPassword: string): Promise<void> =>
    api.post(`/users/${id}/reset-password`, { newPassword }) as unknown as Promise<void>,
  createManagedAccount: (data: { email: string; password: string; firstName: string; lastName: string; phone?: string; schoolId?: string; role: Exclude<UserRole, "SUPER_ADMIN" | "TEACHER" | "HOMEROOM_TEACHER" | "STUDENT" | "PARENT" | "CASHIER"> }): Promise<User> =>
    api.post("/users/accounts", data) as unknown as Promise<User>,
  getActivity: (params?: { skip?: number; take?: number; dateFrom?: string; dateTo?: string; actor?: string }): Promise<{ data: Array<{
    id: string;
    action: string;
    entity: string;
    createdAt: string;
    statusCode?: number;
    ipAddress?: string | null;
    entityId?: string | null;
    user?: { id: string; firstName: string; lastName: string; email: string; role: UserRole };
  }>; total: number }> =>
    api.get("/users/activity", { params }) as unknown as Promise<{ data: Array<{
      id: string;
      action: string;
      entity: string;
      createdAt: string;
      statusCode?: number;
      ipAddress?: string | null;
      entityId?: string | null;
      user?: { id: string; firstName: string; lastName: string; email: string; role: UserRole };
    }>; total: number }>,
  getPermissions: (): Promise<Array<{ key: string; description?: string; rolePermissions: Array<{ role: UserRole }> }>> =>
    api.get("/users/permissions") as unknown as Promise<Array<{ key: string; description?: string; rolePermissions: Array<{ role: UserRole }> }>>,
  updatePermissions: (role: UserRole, permissionKeys: string[]) =>
    api.put(`/users/permissions/${role}`, { permissionKeys }) as unknown as Promise<unknown>,
  delete: (id: string): Promise<void> => api.delete(`/users/${id}`) as unknown as Promise<void>,

  // Export
  exportUsers: (params?: { role?: UserRole; status?: UserStatus; search?: string }): Promise<Blob> =>
    api.get("/users/export", { params, responseType: "blob" }) as unknown as Promise<Blob>,
  exportActivity: (params?: { dateFrom?: string; dateTo?: string; actor?: string }): Promise<Blob> =>
    api.get("/users/activity/export", { params, responseType: "blob" }) as unknown as Promise<Blob>,

  // Students
  createStudent: (data: any): Promise<Student> => api.post("/users/students", data) as unknown as Promise<Student>,
  getStudents: (params?: { skip?: number; take?: number; classId?: string; gradeLevelId?: string; search?: string; role?: string; status?: string }): Promise<PaginatedResponse<Student>> =>
    api.get("/users/students", { params }) as unknown as Promise<PaginatedResponse<Student>>,
  getStudentById: (id: string): Promise<Student> => api.get(`/users/students/${id}`) as unknown as Promise<Student>,
  updateStudent: (id: string, data: Partial<Student>): Promise<Student> => api.put(`/users/students/${id}`, data) as unknown as Promise<Student>,
  enrollStudent: (studentId: string, classId: string): Promise<Student> => api.post(`/users/students/${studentId}/enroll`, { classId }) as unknown as Promise<Student>,
  transferStudent: (studentId: string, classId: string): Promise<Student> => api.post(`/users/students/${studentId}/transfer`, { classId }) as unknown as Promise<Student>,

  // Teachers
  createTeacher: (data: any): Promise<Teacher> => api.post("/users/teachers", data) as unknown as Promise<Teacher>,
  getTeachers: (params?: { skip?: number; take?: number; search?: string }): Promise<PaginatedResponse<Teacher>> =>
    api.get("/users/teachers", { params }) as unknown as Promise<PaginatedResponse<Teacher>>,
  getTeacherById: (id: string): Promise<Teacher> => api.get(`/users/teachers/${id}`) as unknown as Promise<Teacher>,
  updateTeacher: (id: string, data: Partial<Teacher>): Promise<Teacher> => api.put(`/users/teachers/${id}`, data) as unknown as Promise<Teacher>,

  // Parents
  createParent: (data: any): Promise<Parent> => api.post("/users/parents", data) as unknown as Promise<Parent>,
  createCashier: (data: { email: string; password: string; firstName: string; lastName: string; phone?: string; schoolId?: string }): Promise<User> =>
    api.post("/users/cashiers", data) as unknown as Promise<User>,
  getParents: (params?: { skip?: number; take?: number; search?: string }): Promise<PaginatedResponse<Parent>> =>
    api.get("/users/parents", { params }) as unknown as Promise<PaginatedResponse<Parent>>,
  getParentById: (id: string): Promise<Parent> => api.get(`/users/parents/${id}`) as unknown as Promise<Parent>,
  updateParent: (id: string, data: Partial<Parent>): Promise<Parent> => api.put(`/users/parents/${id}`, data) as unknown as Promise<Parent>,
  linkParentToStudent: (parentId: string, data: { studentId: string; relationship: string; isPrimary?: boolean }): Promise<void> =>
    api.post(`/users/parents/${parentId}/students`, data) as unknown as Promise<void>,
  unlinkParentFromStudent: (parentId: string, studentId: string): Promise<void> =>
    api.delete(`/users/parents/${parentId}/students/${studentId}`) as unknown as Promise<void>,

  // Bulk
  bulkCreateUsers: (users: any[]): Promise<void> => api.post("/users/bulk", users) as unknown as Promise<void>,
  bulkUpdateStatus: (data: { userIds: string[]; status: UserStatus }): Promise<{ updatedCount: number }> =>
    api.post("/users/bulk/status", data) as unknown as Promise<{ updatedCount: number }>,
  bulkAssignRole: (data: { userIds: string[]; role: UserRole }): Promise<{ updatedCount: number }> =>
    api.post("/users/bulk/role", data) as unknown as Promise<{ updatedCount: number }>,
  bulkDelete: (userIds: string[]): Promise<{ deletedCount: number }> =>
    api.delete("/users/bulk", { data: { userIds } }) as unknown as Promise<{ deletedCount: number }>,

  // Guardian links
  verifyGuardianLink: (id: string, notes?: string): Promise<GuardianLink> =>
    api.post(`/users/guardian-links/${id}/verify`, { notes }) as unknown as Promise<GuardianLink>,
  revokeGuardianLink: (id: string, reason: string): Promise<GuardianLink> =>
    api.post(`/users/guardian-links/${id}/revoke`, { reason }) as unknown as Promise<GuardianLink>,
  getGuardianLinks: (studentId: string): Promise<GuardianLink[]> =>
    api.get(`/users/students/${studentId}/guardians`) as unknown as Promise<GuardianLink[]>,

  // Admissions
  createAdmission: (data: any): Promise<AdmissionApplication> =>
    api.post("/users/admissions", data) as unknown as Promise<AdmissionApplication>,
  getAdmissions: (params?: { skip?: number; take?: number; status?: string; academicYearId?: string; gradeLevelId?: string; search?: string }): Promise<{ data: AdmissionApplication[]; total: number }> =>
    api.get("/users/admissions", { params }) as unknown as Promise<{ data: AdmissionApplication[]; total: number }>,
  getAdmissionById: (id: string): Promise<AdmissionApplication> =>
    api.get(`/users/admissions/${id}`) as unknown as Promise<AdmissionApplication>,
  updateAdmission: (id: string, data: any): Promise<AdmissionApplication> =>
    api.put(`/users/admissions/${id}`, data) as unknown as Promise<AdmissionApplication>,
  submitAdmission: (id: string): Promise<AdmissionApplication> =>
    api.post(`/users/admissions/${id}/submit`, {}) as unknown as Promise<AdmissionApplication>,
  reviewAdmission: (id: string, action: string, notes?: string, rejectionReason?: string): Promise<AdmissionApplication> =>
    api.post(`/users/admissions/${id}/review`, { action, notes, rejectionReason }) as unknown as Promise<AdmissionApplication>,
  deleteAdmission: (id: string): Promise<void> =>
    api.delete(`/users/admissions/${id}`) as unknown as Promise<void>,

  // Enrollment history
  getEnrollmentHistory: (params?: { studentId?: string; academicYearId?: string; skip?: number; take?: number }): Promise<{ data: EnrollmentHistory[]; total: number }> =>
    api.get("/users/enrollment-history", { params }) as unknown as Promise<{ data: EnrollmentHistory[]; total: number }>,
  createEnrollmentHistory: (data: { studentId: string; academicYearId: string; gradeLevelId: string; classId?: string; streamId?: string }): Promise<EnrollmentHistory> =>
    api.post("/users/enrollment-history", data) as unknown as Promise<EnrollmentHistory>,

  // Transfer requests
  getTransferRequests: (params?: { status?: string; academicYearId?: string; skip?: number; take?: number }): Promise<{ data: TransferRequest[]; total: number }> =>
    api.get("/users/transfer-requests", { params }) as unknown as Promise<{ data: TransferRequest[]; total: number }>,
  createTransferRequest: (data: { studentId: string; fromClassId: string; toClassId: string; academicYearId: string; reason: string }): Promise<TransferRequest> =>
    api.post("/users/transfer-requests", data) as unknown as Promise<TransferRequest>,
  approveTransferRequest: (id: string): Promise<TransferRequest> =>
    api.post(`/users/transfer-requests/${id}/approve`, {}) as unknown as Promise<TransferRequest>,
  rejectTransferRequest: (id: string, reason: string): Promise<TransferRequest> =>
    api.post(`/users/transfer-requests/${id}/reject`, { reason }) as unknown as Promise<TransferRequest>,

  // Withdrawal requests
  getWithdrawalRequests: (params?: { status?: string; academicYearId?: string; skip?: number; take?: number }): Promise<{ data: WithdrawalRequest[]; total: number }> =>
    api.get("/users/withdrawal-requests", { params }) as unknown as Promise<{ data: WithdrawalRequest[]; total: number }>,
  createWithdrawalRequest: (data: { studentId: string; academicYearId: string; reason: string; effectiveDate: string; refundRequired?: boolean; refundAmount?: number }): Promise<WithdrawalRequest> =>
    api.post("/users/withdrawal-requests", data) as unknown as Promise<WithdrawalRequest>,
  approveWithdrawalRequest: (id: string): Promise<WithdrawalRequest> =>
    api.post(`/users/withdrawal-requests/${id}/approve`, {}) as unknown as Promise<WithdrawalRequest>,
  rejectWithdrawalRequest: (id: string, reason: string): Promise<WithdrawalRequest> =>
    api.post(`/users/withdrawal-requests/${id}/reject`, { reason }) as unknown as Promise<WithdrawalRequest>,
};

// Academic API
export const academicApi = {
  // Schools
  createSchool: (data: any): Promise<School> => api.post("/academic/schools", data) as unknown as Promise<School>,
  getSchools: (params?: { skip?: number; take?: number; search?: string }): Promise<PaginatedResponse<School>> =>
    getPaginatedResponse<School, typeof params>("/academic/schools", params),
  getSchoolById: (id: string): Promise<School> => api.get(`/academic/schools/${id}`) as unknown as Promise<School>,
  updateSchool: (id: string, data: Partial<School>): Promise<School> => api.put(`/academic/schools/${id}`, data) as unknown as Promise<School>,
  deleteSchool: (id: string): Promise<void> => api.delete(`/academic/schools/${id}`) as unknown as Promise<void>,

  // Academic Years
  createAcademicYear: (schoolId: string, data: any): Promise<AcademicYear> => api.post(`/academic/schools/${schoolId}/academic-years`, data) as unknown as Promise<AcademicYear>,
  getAcademicYears: (schoolId: string, params?: { skip?: number; take?: number }): Promise<PaginatedResponse<AcademicYear>> =>
    api.get(`/academic/schools/${schoolId}/academic-years`, { params }) as unknown as Promise<PaginatedResponse<AcademicYear>>,
  getCurrentAcademicYear: (schoolId: string): Promise<AcademicYear> => api.get(`/academic/schools/${schoolId}/academic-years/current`) as unknown as Promise<AcademicYear>,
  getAcademicYearById: (id: string): Promise<AcademicYear> => api.get(`/academic/academic-years/${id}`) as unknown as Promise<AcademicYear>,
  updateAcademicYear: (id: string, data: Partial<AcademicYear>): Promise<AcademicYear> => api.put(`/academic/academic-years/${id}`, data) as unknown as Promise<AcademicYear>,
  deleteAcademicYear: (id: string): Promise<void> => api.delete(`/academic/academic-years/${id}`) as unknown as Promise<void>,

  // Semesters
  getSemesters: (academicYearId: string): Promise<Semester[]> => api.get(`/academic/academic-years/${academicYearId}/semesters`) as unknown as Promise<Semester[]>,
  updateSemester: (id: string, data: Partial<Semester>): Promise<Semester> => api.put(`/academic/semesters/${id}`, data) as unknown as Promise<Semester>,
  createSemester: (academicYearId: string, data: any): Promise<Semester> => api.post(`/academic/academic-years/${academicYearId}/semesters`, data) as unknown as Promise<Semester>,
  deleteSemester: (id: string): Promise<void> => api.delete(`/academic/semesters/${id}`) as unknown as Promise<void>,

  // Grade Levels
  createGradeLevel: (schoolId: string, data: any): Promise<GradeLevel> => api.post(`/academic/schools/${schoolId}/grade-levels`, data) as unknown as Promise<GradeLevel>,
  getGradeLevels: (schoolId: string, params?: { skip?: number; take?: number }): Promise<PaginatedResponse<GradeLevel>> =>
    api.get(`/academic/schools/${schoolId}/grade-levels`, { params }) as unknown as Promise<PaginatedResponse<GradeLevel>>,
  getGradeLevelById: (id: string): Promise<GradeLevel> => api.get(`/academic/grade-levels/${id}`) as unknown as Promise<GradeLevel>,
  updateGradeLevel: (id: string, data: Partial<GradeLevel>): Promise<GradeLevel> => api.put(`/academic/grade-levels/${id}`, data) as unknown as Promise<GradeLevel>,
  deleteGradeLevel: (id: string): Promise<void> => api.delete(`/academic/grade-levels/${id}`) as unknown as Promise<void>,

  // Subjects
  createSubject: (gradeLevelId: string, data: any): Promise<Subject> => api.post(`/academic/grade-levels/${gradeLevelId}/subjects`, data) as unknown as Promise<Subject>,
  getSubjects: (gradeLevelId: string, params?: { skip?: number; take?: number }): Promise<PaginatedResponse<Subject>> =>
    api.get(`/academic/grade-levels/${gradeLevelId}/subjects`, { params }) as unknown as Promise<PaginatedResponse<Subject>>,
  getSubjectById: (id: string): Promise<Subject> => api.get(`/academic/subjects/${id}`) as unknown as Promise<Subject>,
  updateSubject: (id: string, data: Partial<Subject>): Promise<Subject> => api.put(`/academic/subjects/${id}`, data) as unknown as Promise<Subject>,
  deleteSubject: (id: string): Promise<void> => api.delete(`/academic/subjects/${id}`) as unknown as Promise<void>,

  // Classes
  createClass: (data: any): Promise<Class> => api.post("/academic/classes", data) as unknown as Promise<Class>,
  getClasses: (params?: { skip?: number; take?: number; gradeLevelId?: string; academicYearId?: string; search?: string; studentId?: string }): Promise<PaginatedResponse<Class>> =>
    api.get("/academic/classes", { params }) as unknown as Promise<PaginatedResponse<Class>>,
  getMyClasses: (params?: { skip?: number; take?: number; search?: string }): Promise<PaginatedResponse<Class>> =>
    api.get("/academic/classes/my", { params }) as unknown as Promise<PaginatedResponse<Class>>,
  getClassById: (id: string): Promise<Class> => api.get(`/academic/classes/${id}`) as unknown as Promise<Class>,
  updateClass: (id: string, data: Partial<Class>): Promise<Class> => api.put(`/academic/classes/${id}`, data) as unknown as Promise<Class>,
  deleteClass: (id: string): Promise<void> => api.delete(`/academic/classes/${id}`) as unknown as Promise<void>,

  // Class Subjects
  assignSubjectToClass: (classId: string, data: { subjectId: string; teacherId?: string }): Promise<void> =>
    api.post(`/academic/classes/${classId}/subjects`, data) as unknown as Promise<void>,
  getClassSubjects: (classId: string): Promise<any[]> => api.get(`/academic/classes/${classId}/subjects`) as unknown as Promise<any[]>,
  getSubjectsByClass: (classId: string): Promise<any[]> => api.get(`/academic/classes/${classId}/subjects`) as unknown as Promise<any[]>,
  updateClassSubject: (id: string, data: any): Promise<void> => api.put(`/academic/class-subjects/${id}`, data) as unknown as Promise<void>,
  removeSubjectFromClass: (classId: string, subjectId: string): Promise<void> =>
    api.delete(`/academic/classes/${classId}/subjects/${subjectId}`) as unknown as Promise<void>,

  // Timetable
  createTimetableEntry: (classId: string, data: any): Promise<TimetableEntry> => api.post(`/academic/classes/${classId}/timetable`, data) as unknown as Promise<TimetableEntry>,
  getTimetable: (classIdOrParams: string | { classId?: string; timetableId?: string; weekStart?: string; weekEnd?: string }): Promise<TimetableEntry[] & { data?: TimetableEntry[] }> => {
    const classId = typeof classIdOrParams === "string" ? classIdOrParams : classIdOrParams.classId;
    return api.get(`/academic/classes/${classId}/timetable`, {
      params: typeof classIdOrParams === "string" ? undefined : classIdOrParams,
    }) as unknown as Promise<TimetableEntry[] & { data?: TimetableEntry[] }>;
  },
  getTeacherTimetable: (teacherId: string, timetableId?: string): Promise<TimetableEntry[]> =>
    api.get(`/academic/teachers/${teacherId}/timetable`, { params: timetableId ? { timetableId } : undefined }) as unknown as Promise<TimetableEntry[]>,
  updateTimetableEntry: (id: string, data: Partial<TimetableEntry>): Promise<TimetableEntry> => api.put(`/academic/timetable/${id}`, data) as unknown as Promise<TimetableEntry>,
  deleteTimetableEntry: (id: string): Promise<void> => api.delete(`/academic/timetable/${id}`) as unknown as Promise<void>,

  // Timetable Configuration & Versions
  getSchoolDays: (schoolId: string): Promise<SchoolDayConfig[]> =>
    api.get(`/academic/schools/${schoolId}/school-days`) as unknown as Promise<SchoolDayConfig[]>,
  upsertSchoolDays: (schoolId: string, days: Array<{ dayOfWeek: number; name: string; isActive: boolean; order?: number }>): Promise<SchoolDayConfig[]> =>
    api.put(`/academic/schools/${schoolId}/school-days`, { days }) as unknown as Promise<SchoolDayConfig[]>,
  getPeriods: (schoolId: string): Promise<Period[]> =>
    api.get(`/academic/schools/${schoolId}/periods`) as unknown as Promise<Period[]>,
  createPeriod: (schoolId: string, data: Partial<Period>): Promise<Period> =>
    api.post(`/academic/schools/${schoolId}/periods`, data) as unknown as Promise<Period>,
  updatePeriod: (id: string, data: Partial<Period>): Promise<Period> =>
    api.put(`/academic/periods/${id}`, data) as unknown as Promise<Period>,
  deletePeriod: (id: string): Promise<void> =>
    api.delete(`/academic/periods/${id}`) as unknown as Promise<void>,
  getClassrooms: (schoolId: string): Promise<Classroom[]> =>
    api.get(`/academic/schools/${schoolId}/classrooms`) as unknown as Promise<Classroom[]>,
  createClassroom: (schoolId: string, data: Partial<Classroom>): Promise<Classroom> =>
    api.post(`/academic/schools/${schoolId}/classrooms`, data) as unknown as Promise<Classroom>,
  updateClassroom: (id: string, data: Partial<Classroom>): Promise<Classroom> =>
    api.put(`/academic/classrooms/${id}`, data) as unknown as Promise<Classroom>,
  deleteClassroom: (id: string): Promise<void> =>
    api.delete(`/academic/classrooms/${id}`) as unknown as Promise<void>,
  getTimetables: (params?: { schoolId?: string; academicYearId?: string; semesterId?: string; status?: string }): Promise<Timetable[]> =>
    api.get("/academic/timetables", { params }) as unknown as Promise<Timetable[]>,
  getTimetableById: (id: string): Promise<Timetable> =>
    api.get(`/academic/timetables/${id}`) as unknown as Promise<Timetable>,
  createTimetable: (data: { schoolId: string; academicYearId: string; semesterId?: string; name: string; notes?: string; cloneFromTimetableId?: string }): Promise<Timetable> =>
    api.post("/academic/timetables", data) as unknown as Promise<Timetable>,
  publishTimetable: (id: string): Promise<Timetable> =>
    api.post(`/academic/timetables/${id}/publish`) as unknown as Promise<Timetable>,

  // Departments
  createDepartment: (schoolId: string, data: any): Promise<Department> => api.post(`/academic/schools/${schoolId}/departments`, data) as unknown as Promise<Department>,
  getDepartments: (schoolId: string, params?: { skip?: number; take?: number }): Promise<PaginatedResponse<Department>> =>
    api.get(`/academic/schools/${schoolId}/departments`, { params }) as unknown as Promise<PaginatedResponse<Department>>,
  getDepartmentById: (id: string): Promise<Department> => api.get(`/academic/departments/${id}`) as unknown as Promise<Department>,
  updateDepartment: (id: string, data: Partial<Department>): Promise<Department> => api.put(`/academic/departments/${id}`, data) as unknown as Promise<Department>,
  deleteDepartment: (id: string): Promise<void> => api.delete(`/academic/departments/${id}`) as unknown as Promise<void>,

  // Streams (Grade 11-12)
  createStream: (schoolId: string, gradeLevelId: string, data: any): Promise<Stream> => api.post(`/academic/schools/${schoolId}/grade-levels/${gradeLevelId}/streams`, data) as unknown as Promise<Stream>,
  getStreams: (gradeLevelId: string, params?: { skip?: number; take?: number }): Promise<PaginatedResponse<Stream>> =>
    api.get(`/academic/grade-levels/${gradeLevelId}/streams`, { params }) as unknown as Promise<PaginatedResponse<Stream>>,
  getStreamById: (id: string): Promise<Stream> => api.get(`/academic/streams/${id}`) as unknown as Promise<Stream>,
  updateStream: (id: string, data: Partial<Stream>): Promise<Stream> => api.put(`/academic/streams/${id}`, data) as unknown as Promise<Stream>,
  deleteStream: (id: string): Promise<void> => api.delete(`/academic/streams/${id}`) as unknown as Promise<void>,

  // Subject Combinations (Stream Subjects)
  addSubjectToStream: (streamId: string, data: { subjectId: string; isRequired?: boolean; order?: number }): Promise<SubjectCombination> =>
    api.post(`/academic/streams/${streamId}/subjects`, data) as unknown as Promise<SubjectCombination>,
  getStreamSubjects: (streamId: string): Promise<SubjectCombination[]> => api.get(`/academic/streams/${streamId}/subjects`) as unknown as Promise<SubjectCombination[]>,
  updateSubjectCombination: (id: string, data: Partial<SubjectCombination>): Promise<SubjectCombination> => api.put(`/academic/subject-combinations/${id}`, data) as unknown as Promise<SubjectCombination>,
  removeSubjectFromStream: (streamId: string, subjectId: string): Promise<void> => api.delete(`/academic/streams/${streamId}/subjects/${subjectId}`) as unknown as Promise<void>,

  // Grading Policies
  createGradingPolicy: (academicYearId: string, data: any): Promise<GradingPolicyVersion> => api.post(`/academic/academic-years/${academicYearId}/grading-policies`, data) as unknown as Promise<GradingPolicyVersion>,
  updateGradingPolicy: (id: string, data: Partial<GradingPolicyVersion>): Promise<GradingPolicyVersion> => api.put(`/academic/grading-policies/${id}`, data) as unknown as Promise<GradingPolicyVersion>,
  deleteGradingPolicy: (id: string): Promise<void> => api.delete(`/academic/grading-policies/${id}`) as unknown as Promise<void>,

  // Promotion Policies
  createPromotionPolicy: (academicYearId: string, data: any): Promise<PromotionPolicyVersion> => api.post(`/academic/academic-years/${academicYearId}/promotion-policies`, data) as unknown as Promise<PromotionPolicyVersion>,
  updatePromotionPolicy: (id: string, data: Partial<PromotionPolicyVersion>): Promise<PromotionPolicyVersion> => api.put(`/academic/promotion-policies/${id}`, data) as unknown as Promise<PromotionPolicyVersion>,
  deletePromotionPolicy: (id: string): Promise<void> => api.delete(`/academic/promotion-policies/${id}`) as unknown as Promise<void>,

  // Teacher Assignments
  createTeacherAssignment: (data: any): Promise<TeacherAssignment> => api.post("/academic/teacher-assignments", data) as unknown as Promise<TeacherAssignment>,
  getTeacherAssignments: (params?: { skip?: number; take?: number; teacherId?: string; departmentId?: string; academicYearId?: string; status?: string }): Promise<PaginatedResponse<TeacherAssignment>> =>
    api.get("/academic/teacher-assignments", { params }) as unknown as Promise<PaginatedResponse<TeacherAssignment>>,
  getTeacherAssignmentById: (id: string): Promise<TeacherAssignment> => api.get(`/academic/teacher-assignments/${id}`) as unknown as Promise<TeacherAssignment>,
  updateTeacherAssignment: (id: string, data: Partial<TeacherAssignment>): Promise<TeacherAssignment> => api.put(`/academic/teacher-assignments/${id}`, data) as unknown as Promise<TeacherAssignment>,
  deleteTeacherAssignment: (id: string): Promise<void> => api.delete(`/academic/teacher-assignments/${id}`) as unknown as Promise<void>,
  proposeTeacherAssignment: (id: string, notes?: string): Promise<TeacherAssignment> =>
    api.post(`/academic/teacher-assignments/${id}/propose`, { notes }) as unknown as Promise<TeacherAssignment>,
  approveTeacherAssignment: (id: string, notes?: string): Promise<TeacherAssignment> =>
    api.post(`/academic/teacher-assignments/${id}/approve`, { notes }) as unknown as Promise<TeacherAssignment>,
  rejectTeacherAssignment: (id: string, reason: string): Promise<TeacherAssignment> =>
    api.post(`/academic/teacher-assignments/${id}/reject`, { reason }) as unknown as Promise<TeacherAssignment>,
  publishTeacherAssignment: (id: string, notes?: string): Promise<TeacherAssignment> =>
    api.post(`/academic/teacher-assignments/${id}/publish`, { notes }) as unknown as Promise<TeacherAssignment>,
  getTeacherAssignmentHistory: (id: string): Promise<TeacherAssignmentHistory[]> =>
    api.get(`/academic/teacher-assignments/${id}/history`) as unknown as Promise<TeacherAssignmentHistory[]>,

  // Student Stream Enrollments
  enrollStudentInStream: (data: { studentId: string; streamId: string; academicYearId: string }): Promise<StudentStream> => api.post("/academic/student-streams", data) as unknown as Promise<StudentStream>,
  getStudentStreamEnrollments: (params?: { skip?: number; take?: number; studentId?: string; streamId?: string; academicYearId?: string }): Promise<PaginatedResponse<StudentStream>> =>
    api.get("/academic/student-streams", { params }) as unknown as Promise<PaginatedResponse<StudentStream>>,
  updateStudentStreamEnrollment: (id: string, data: Partial<StudentStream>): Promise<StudentStream> => api.put(`/academic/student-streams/${id}`, data) as unknown as Promise<StudentStream>,
  deleteStudentStreamEnrollment: (id: string): Promise<void> => api.delete(`/academic/student-streams/${id}`) as unknown as Promise<void>,

  // Bulk
  bulkCreateClasses: (classes: any[]): Promise<void> => api.post("/academic/classes/bulk", classes) as unknown as Promise<void>,
  promoteStudents: (data: { currentAcademicYearId: string; nextAcademicYearId: string }): Promise<void> =>
    api.post("/academic/promote-students", data) as unknown as Promise<void>,

  // Maintenance Mode
  getMaintenanceMode: (): Promise<{ enabled: boolean; message?: string }> =>
    api.get("/academic/maintenance") as unknown as Promise<{ enabled: boolean; message?: string }>,
  setMaintenanceMode: (data: { enabled: boolean; message?: string }): Promise<unknown> =>
    api.put("/academic/maintenance", data) as unknown as Promise<unknown>,

  // Grading Policies
  getGradingPolicies: (academicYearId?: string): Promise<GradingPolicyVersion[]> =>
    api.get("/academic/grading-policies", { params: { academicYearId } }) as unknown as Promise<GradingPolicyVersion[]>,
  getGradingPolicyById: (id: string): Promise<GradingPolicyVersion> =>
    api.get(`/academic/grading-policies/${id}`) as unknown as Promise<GradingPolicyVersion>,

  // Promotion Policies
  getPromotionPolicies: (academicYearId?: string): Promise<PromotionPolicyVersion[]> =>
    api.get("/academic/promotion-policies", { params: { academicYearId } }) as unknown as Promise<PromotionPolicyVersion[]>,
  getPromotionPolicyById: (id: string): Promise<PromotionPolicyVersion> =>
    api.get(`/academic/promotion-policies/${id}`) as unknown as Promise<PromotionPolicyVersion>,

  // Assessment Types
  getAssessmentTypes: (): Promise<AssessmentType[]> =>
    api.get("/grades/assessment-types") as unknown as Promise<AssessmentType[]>,
};

// Communication API
export const communicationApi = {
  // Messages
  sendMessage: (data: { recipientId: string; subject?: string; body: string; parentId?: string; attachments?: any[] }): Promise<Message> =>
    api.post("/communication/messages", data) as unknown as Promise<Message>,
  getMessages: (params?: { skip?: number; take?: number; role?: "sent" | "received" | "all"; isRead?: boolean; status?: string; classId?: string; search?: string }): Promise<PaginatedResponse<Message>> =>
    api.get("/communication/messages", { params }) as unknown as Promise<PaginatedResponse<Message>>,
  getUnreadMessageCount: (): Promise<number> => api.get("/communication/messages/unread-count") as unknown as Promise<number>,
  getMessageById: (id: string): Promise<Message> => api.get(`/communication/messages/${id}`) as unknown as Promise<Message>,
  getMessageThread: (id: string): Promise<Message[]> => api.get(`/communication/messages/${id}/thread`) as unknown as Promise<Message[]>,
  markMessageAsRead: (id: string): Promise<void> => api.put(`/communication/messages/${id}/read`) as unknown as Promise<void>,
  markMessageAsUnread: (id: string): Promise<void> => api.put(`/communication/messages/${id}/unread`) as unknown as Promise<void>,
  deleteMessage: (id: string): Promise<void> => api.delete(`/communication/messages/${id}`) as unknown as Promise<void>,
  createMessage: (data: { recipientId: string; subject?: string; body: string }): Promise<Message> => api.post("/communication/messages", data) as unknown as Promise<Message>,
  updateMessage: (id: string, data: Partial<Message>): Promise<Message> => api.put(`/communication/messages/${id}`, data) as unknown as Promise<Message>,
  markMessageRead: (id: string): Promise<void> => api.put(`/communication/messages/${id}/read`) as unknown as Promise<void>,

  // Announcements
  createAnnouncement: (data: { title: string; body: string; targetRoles: UserRole[]; targetClassId?: string; targetGradeLevelId?: string; expiresAt?: string; attachments?: any[] }): Promise<Announcement> =>
    api.post("/communication/announcements", data) as unknown as Promise<Announcement>,
  getAnnouncements: (params?: { skip?: number; take?: number; targetRoles?: UserRole[]; targetClassId?: string; targetGradeLevelId?: string; isPublished?: boolean; authorId?: string; search?: string; includeExpired?: boolean }): Promise<PaginatedResponse<Announcement>> =>
    api.get("/communication/announcements", { params }) as unknown as Promise<PaginatedResponse<Announcement>>,
  getAnnouncementsForUser: (params?: { skip?: number; take?: number; includeExpired?: boolean }): Promise<PaginatedResponse<Announcement>> =>
    api.get("/communication/announcements/my", { params }) as unknown as Promise<PaginatedResponse<Announcement>>,
  getAnnouncementById: (id: string): Promise<Announcement> => api.get(`/communication/announcements/${id}`) as unknown as Promise<Announcement>,
  updateAnnouncement: (id: string, data: Partial<Announcement>): Promise<Announcement> => api.put(`/communication/announcements/${id}`, data) as unknown as Promise<Announcement>,
  publishAnnouncement: (id: string): Promise<void> => api.put(`/communication/announcements/${id}/publish`) as unknown as Promise<void>,
  unpublishAnnouncement: (id: string): Promise<void> => api.put(`/communication/announcements/${id}/unpublish`) as unknown as Promise<void>,
  deleteAnnouncement: (id: string): Promise<void> => api.delete(`/communication/announcements/${id}`) as unknown as Promise<void>,

  // Notifications
  createNotification: (data: { userId: string; type: string; title: string; body: string; data?: any; channels?: string[] }): Promise<Notification> =>
    api.post("/communication/notifications", data) as unknown as Promise<Notification>,
  sendNotification: (data: { userId: string; type: string; title: string; body: string; data?: any; channels?: string[]; sendEmail?: boolean; sendSms?: boolean; sendPush?: boolean }): Promise<void> =>
    api.post("/communication/notifications/send", data) as unknown as Promise<void>,
  getNotifications: (params?: { skip?: number; take?: number; isRead?: boolean; type?: string; search?: string; dateFrom?: string; dateTo?: string }): Promise<PaginatedResponse<Notification>> =>
    api.get("/communication/notifications", { params }) as unknown as Promise<PaginatedResponse<Notification>>,
  getUnreadNotificationCount: (): Promise<number> => api.get("/communication/notifications/unread-count") as unknown as Promise<number>,
  getNotificationById: (id: string): Promise<Notification> => api.get(`/communication/notifications/${id}`) as unknown as Promise<Notification>,
  markNotificationAsRead: (id: string): Promise<void> => api.put(`/communication/notifications/${id}/read`) as unknown as Promise<void>,
  markNotificationRead: (id: string): Promise<void> => api.put(`/communication/notifications/${id}/read`) as unknown as Promise<void>,
  markAllNotificationsAsRead: (): Promise<void> => api.put("/communication/notifications/read-all") as unknown as Promise<void>,
  markAllNotificationsRead: (): Promise<void> => api.put("/communication/notifications/read-all") as unknown as Promise<void>,
  deleteNotification: (id: string): Promise<void> => api.delete(`/communication/notifications/${id}`) as unknown as Promise<void>,
  getNotificationPreferences: (): Promise<NotificationPreferences> =>
    api.get("/communication/notifications/preferences") as unknown as Promise<NotificationPreferences>,
  updateNotificationPreferences: (preferences: NotificationPreferences): Promise<NotificationPreferences> =>
    api.patch("/communication/notifications/preferences", preferences) as unknown as Promise<NotificationPreferences>,
};

// Reports API
export const reportsApi = {
  // Dashboard
  getDashboardOverview: (params?: { schoolId?: string; academicYearId?: string }): Promise<DashboardOverview> =>
    api.get("/reports/dashboard", { params }) as unknown as Promise<DashboardOverview>,
  getDashboardTrends: (params?: { schoolId?: string; academicYearId?: string; days?: number }): Promise<DashboardTrends> =>
    api.get("/reports/dashboard/trends", { params }) as unknown as Promise<DashboardTrends>,
  getAcademicDirectorDashboard: (): Promise<AcademicDirectorDashboard> =>
    api.get("/reports/dashboard/academic-director") as unknown as Promise<AcademicDirectorDashboard>,
  getRegistrarDashboard: (): Promise<RegistrarDashboard> =>
    api.get("/reports/dashboard/registrar") as unknown as Promise<RegistrarDashboard>,
  getPrincipalDashboard: (): Promise<PrincipalDashboard> =>
    api.get("/reports/dashboard/principal") as unknown as Promise<PrincipalDashboard>,
  getTeacherDashboard: (): Promise<TeacherDashboard> =>
    api.get("/reports/dashboard/teacher") as unknown as Promise<TeacherDashboard>,
  getStudentDashboard: (): Promise<StudentDashboard> => api.get("/reports/dashboard/student") as unknown as Promise<StudentDashboard>,
  getParentDashboard: (): Promise<ParentDashboard> => api.get("/reports/dashboard/parent") as unknown as Promise<ParentDashboard>,

  // Attendance Reports
  getAttendanceSummary: (params?: { schoolId?: string; academicYearId?: string; classId?: string; studentId?: string; dateFrom?: string; dateTo?: string }): Promise<AttendanceSummary> =>
    api.get("/reports/attendance/summary", { params }) as unknown as Promise<AttendanceSummary>,
  getStudentAttendanceReport: (studentId: string, params?: { academicYearId?: string; dateFrom?: string; dateTo?: string }): Promise<StudentAttendanceReport> =>
    api.get(`/reports/attendance/student/${studentId}`, { params }) as unknown as Promise<StudentAttendanceReport>,
  getClassAttendanceReport: (classId: string, params?: { dateFrom?: string; dateTo?: string; subjectId?: string }): Promise<ClassAttendanceReport> =>
    api.get(`/reports/attendance/class/${classId}`, { params }) as unknown as Promise<ClassAttendanceReport>,
  getAttendanceTrends: (params?: { schoolId?: string; academicYearId?: string; classId?: string; studentId?: string; dateFrom?: string; dateTo?: string; groupBy?: "day" | "week" | "month" }): Promise<AttendanceTrends> =>
    api.get("/reports/attendance/trends", { params }) as unknown as Promise<AttendanceTrends>,

  // Grade Reports
  getGradeSummary: (params?: { schoolId?: string; academicYearId?: string; classId?: string; subjectId?: string; term?: string }): Promise<GradeSummary> =>
    api.get("/reports/grades/summary", { params }) as unknown as Promise<GradeSummary>,
  getStudentGradeReport: (studentId: string, params?: { academicYearId?: string; classSubjectId?: string; term?: string }): Promise<StudentGradeReport> =>
    api.get(`/reports/grades/student/${studentId}`, { params }) as unknown as Promise<StudentGradeReport>,
  getClassGradeReport: (classId: string, params?: { subjectId?: string; academicYearId?: string; term?: string }): Promise<ClassGradeReport> =>
    api.get(`/reports/grades/class/${classId}`, { params }) as unknown as Promise<ClassGradeReport>,

  // Finance Reports
  getFinanceDashboard: (params?: { schoolId?: string; academicYearId?: string; dateFrom?: string; dateTo?: string }): Promise<FinanceDashboard> =>
    api.get("/reports/finance/dashboard", { params }) as unknown as Promise<FinanceDashboard>,
  getFeeCollectionReport: (params?: { schoolId?: string; academicYearId?: string; feeStructureId?: string; dateFrom?: string; dateTo?: string }): Promise<FeeCollectionReport> =>
    api.get("/reports/finance/fee-collection", { params }) as unknown as Promise<FeeCollectionReport>,

  // Enrollment Reports
  getEnrollmentReport: (params?: { schoolId?: string; academicYearId?: string; gradeLevelId?: string }): Promise<EnrollmentReport> =>
    api.get("/reports/enrollment", { params }) as unknown as Promise<EnrollmentReport>,
  getTeacherWorkloadReport: (params?: { schoolId?: string; academicYearId?: string }): Promise<TeacherWorkloadReport> =>
    api.get("/reports/teachers/workload", { params }) as unknown as Promise<TeacherWorkloadReport>,

  // Exports
  exportAttendance: (params: { classId: string; dateFrom?: string; dateTo?: string; subjectId?: string }): Promise<Blob> =>
    api.get("/reports/export/attendance", { params, responseType: "blob" }) as unknown as Promise<Blob>,
  exportGrades: (params: { classId: string; subjectId?: string; academicYearId?: string; term?: string }): Promise<Blob> =>
    api.get("/reports/export/grades", { params, responseType: "blob" }) as unknown as Promise<Blob>,
  exportFinance: (params?: { schoolId?: string; academicYearId?: string; feeStructureId?: string; dateFrom?: string; dateTo?: string }): Promise<Blob> =>
    api.get("/reports/export/finance", { params, responseType: "blob" }) as unknown as Promise<Blob>,
  exportEnrollment: (params?: { schoolId?: string; academicYearId?: string; gradeLevelId?: string }): Promise<Blob> =>
    api.get("/reports/export/enrollment", { params, responseType: "blob" }) as unknown as Promise<Blob>,
};

// Attendance API - Fixed to match backend endpoints
export const attendanceApi = {
  // Sessions
  createAttendanceSession: (data: any): Promise<any> => api.post("/attendance/sessions", data) as unknown as Promise<any>,
  getAttendanceSessions: (params?: { skip?: number; take?: number; classId?: string; teacherId?: string; subjectId?: string; date?: string; dateFrom?: string; dateTo?: string; status?: string }): Promise<any> =>
    api.get("/attendance/sessions", { params }) as unknown as Promise<any>,
  getSessions: (params?: { skip?: number; take?: number; classId?: string; teacherId?: string; subjectId?: string; date?: string; dateFrom?: string; dateTo?: string; status?: string }): Promise<any> =>
    api.get("/attendance/sessions", { params }) as unknown as Promise<any>,
  createSession: (data: any): Promise<any> => api.post("/attendance/sessions", data) as unknown as Promise<any>,
  getMyAttendanceSessions: (params?: { date?: string; dateFrom?: string; dateTo?: string; status?: string }): Promise<any> =>
    api.get("/attendance/sessions/my", { params }) as unknown as Promise<any>,
  getMyTodaysSessions: (): Promise<any> => api.get("/attendance/sessions/today") as unknown as Promise<any>,
  getAttendanceSessionById: (id: string): Promise<any> => api.get(`/attendance/sessions/${id}`) as unknown as Promise<any>,
  updateAttendanceSession: (id: string, data: any): Promise<any> => api.put(`/attendance/sessions/${id}`, data) as unknown as Promise<any>,
  updateSession: (id: string, data: any): Promise<any> => api.put(`/attendance/sessions/${id}`, data) as unknown as Promise<any>,
  closeAttendanceSession: (id: string): Promise<any> => api.put(`/attendance/sessions/${id}/close`) as unknown as Promise<any>,
  cancelAttendanceSession: (id: string): Promise<any> => api.put(`/attendance/sessions/${id}/cancel`) as unknown as Promise<any>,
  deleteAttendanceSession: (id: string): Promise<void> => api.delete(`/attendance/sessions/${id}`) as unknown as Promise<void>,
  deleteSession: (id: string): Promise<void> => api.delete(`/attendance/sessions/${id}`) as unknown as Promise<void>,

  // Session Lock/Reopen
  lockAttendanceSession: (id: string): Promise<any> => api.put(`/attendance/sessions/${id}/lock`) as unknown as Promise<any>,
  reopenAttendanceSession: (id: string, reason: string): Promise<any> => api.put(`/attendance/sessions/${id}/reopen`, { reason }) as unknown as Promise<any>,

  // Records
  recordAttendance: (data: any): Promise<any> => api.post("/attendance/records", data) as unknown as Promise<any>,
  bulkRecordAttendance: (data: any): Promise<any> => api.post("/attendance/records/bulk", data) as unknown as Promise<any>,
  bulkCreate: (data: any): Promise<any> => api.post("/attendance/records/bulk", data) as unknown as Promise<any>,
  getAttendances: (params?: { skip?: number; take?: number; studentId?: string; classId?: string; subjectId?: string; sessionId?: string; date?: string; dateFrom?: string; dateTo?: string; status?: string }): Promise<any> =>
    api.get("/attendance/records", { params }) as unknown as Promise<any>,
  getAttendanceById: (id: string): Promise<any> => api.get(`/attendance/records/${id}`) as unknown as Promise<any>,
  updateAttendance: (id: string, data: any): Promise<any> => api.put(`/attendance/records/${id}`, data) as unknown as Promise<any>,
  deleteAttendance: (id: string): Promise<void> => api.delete(`/attendance/records/${id}`) as unknown as Promise<void>,

  // Class today
  getTodaysAttendance: (classId: string, subjectId?: string): Promise<any> => api.get(`/attendance/classes/${classId}/today`, { params: { subjectId } }) as unknown as Promise<any>,
  getByDate: (params?: { classId?: string; subjectId?: string; date?: string } | string, dateOrParams?: string | { classId?: string; subjectId?: string }): Promise<any> => {
    const query = typeof params === "string"
      ? { ...(typeof dateOrParams === "object" ? dateOrParams : {}), date: params }
      : params;
    return api.get("/attendance/records", { params: query }) as unknown as Promise<any>;
  },

  // Corrections
  requestCorrection: (attendanceId: string, data: { requestedStatus: string; reason: string }): Promise<any> =>
    api.post(`/attendance/corrections`, data, { params: { attendanceId } }) as unknown as Promise<any>,
  getCorrections: (params?: { skip?: number; take?: number; status?: string; classId?: string; studentId?: string; dateFrom?: string; dateTo?: string }): Promise<any> =>
    api.get("/attendance/corrections", { params }) as unknown as Promise<any>,
  reviewCorrection: (id: string, status: 'APPROVED' | 'REJECTED', reviewNotes?: string): Promise<any> =>
    api.put(`/attendance/corrections/${id}/review`, { reviewNotes }, { params: { status } }) as unknown as Promise<any>,

  // Staff Attendance
  recordStaffAttendance: (data: { employeeId: string; date: string; status: string; checkIn?: string; checkOut?: string; notes?: string; overrideLeave?: boolean }): Promise<any> =>
    api.post("/attendance/staff", data) as unknown as Promise<any>,
  getStaffAttendances: (params?: { skip?: number; take?: number; employeeId?: string; date?: string; dateFrom?: string; dateTo?: string; status?: string }): Promise<any> =>
    api.get("/attendance/staff", { params }) as unknown as Promise<any>,
  getStaffEmployees: (): Promise<any> => api.get("/attendance/staff/employees") as unknown as Promise<any>,
  getStaffAttendanceById: (id: string): Promise<any> => api.get(`/attendance/staff/${id}`) as unknown as Promise<any>,
  updateStaffAttendance: (id: string, data: { status?: string; checkIn?: string; checkOut?: string; notes?: string }): Promise<any> =>
    api.put(`/attendance/staff/${id}`, data) as unknown as Promise<any>,
  deleteStaffAttendance: (id: string): Promise<void> => api.delete(`/attendance/staff/${id}`) as unknown as Promise<void>,

  // Leave Requests
  createLeaveRequest: (data: { employeeId?: string; type: string; startDate: string; endDate: string; reason: string }): Promise<any> =>
    api.post("/attendance/leave", data) as unknown as Promise<any>,
  getLeaveRequests: (params?: { skip?: number; take?: number; employeeId?: string; status?: string; type?: string; dateFrom?: string; dateTo?: string }): Promise<any> =>
    api.get("/attendance/leave", { params }) as unknown as Promise<any>,
  getMyLeaveRequests: (params?: { skip?: number; take?: number; status?: string }): Promise<any> =>
    api.get("/attendance/leave/my", { params }) as unknown as Promise<any>,
  getLeaveRequestById: (id: string): Promise<any> => api.get(`/attendance/leave/${id}`) as unknown as Promise<any>,
  reviewLeaveRequest: (id: string, status: 'APPROVED' | 'REJECTED', rejectionReason?: string): Promise<any> =>
    api.put(`/attendance/leave/${id}/review`, { rejectionReason }, { params: { status } }) as unknown as Promise<any>,

  // Attendance Settings
  getAttendanceSettings: (schoolId: string): Promise<any> => api.get(`/attendance/settings/${schoolId}`) as unknown as Promise<any>,
  updateAttendanceSettings: (schoolId: string, data: { subjectAttendanceEnabled?: boolean; notifyParentOnAbsence?: boolean; notifyParentOnLate?: boolean; lowAttendanceThreshold?: number; autoLockOnClose?: boolean }): Promise<any> =>
    api.put(`/attendance/settings/${schoolId}`, data) as unknown as Promise<any>,

  // Reports
  getClassAttendanceReport: (classId: string, params?: { dateFrom?: string; dateTo?: string; subjectId?: string }): Promise<any> =>
    api.get(`/attendance/reports/class/${classId}`, { params }) as unknown as Promise<any>,
  getStudentAttendanceReport: (studentId: string, params?: { dateFrom?: string; dateTo?: string; classId?: string; subjectId?: string }): Promise<any> =>
    api.get(`/attendance/reports/student/${studentId}`, { params }) as unknown as Promise<any>,
  getAttendanceStats: (params?: { dateFrom?: string; dateTo?: string; classId?: string }): Promise<any> =>
    api.get("/attendance/reports/stats", { params }) as unknown as Promise<any>,
  getLowAttendanceAlerts: (params?: { threshold?: number; dateFrom?: string; dateTo?: string; classId?: string }): Promise<any> =>
    api.get("/attendance/reports/low-attendance", { params }) as unknown as Promise<any>,
};

// Grades API
export const assignmentsApi = {
  getStudentAssignments: (): Promise<StudentAssignmentRecord[]> =>
    api.get("/assignments/student") as unknown as Promise<StudentAssignmentRecord[]>,
  getTeachingSubjects: (): Promise<TeachingSubjectRecord[]> =>
    api.get("/assignments/teaching-subjects") as unknown as Promise<TeachingSubjectRecord[]>,
  getTeachingAssignments: (): Promise<StudentAssignmentRecord[]> =>
    api.get("/assignments/teaching") as unknown as Promise<StudentAssignmentRecord[]>,
  create: (input: CreateStudentAssignmentInput): Promise<StudentAssignmentRecord> =>
    api.post("/assignments", input) as unknown as Promise<StudentAssignmentRecord>,
  publish: (assignmentId: string): Promise<StudentAssignmentRecord> =>
    api.post(`/assignments/${encodeURIComponent(assignmentId)}/publish`) as unknown as Promise<StudentAssignmentRecord>,
  uploadAssignmentFile: (assignmentId: string, file: File): Promise<unknown> => {
    const form = new FormData();
    form.append("file", file);
    return api.post(`/assignments/${encodeURIComponent(assignmentId)}/attachments`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    }) as unknown as Promise<unknown>;
  },
  getSubmissions: (assignmentId: string): Promise<StudentAssignmentSubmission[]> =>
    api.get(`/assignments/${encodeURIComponent(assignmentId)}/submissions`) as unknown as Promise<StudentAssignmentSubmission[]>,
  submit: (assignmentId: string, content: string, file?: File): Promise<StudentAssignmentSubmission> => {
    const form = new FormData();
    if (content.trim()) form.append("content", content.trim());
    if (file) form.append("file", file);
    return api.post(`/assignments/${encodeURIComponent(assignmentId)}/submission`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    }) as unknown as Promise<StudentAssignmentSubmission>;
  },
  gradeSubmission: (
    assignmentId: string,
    submissionId: string,
    pointsAwarded: number,
    feedback: string,
  ): Promise<StudentAssignmentSubmission> =>
    api.post(`/assignments/${encodeURIComponent(assignmentId)}/submissions/${encodeURIComponent(submissionId)}/grade`, {
      pointsAwarded,
      feedback,
    }) as unknown as Promise<StudentAssignmentSubmission>,
  returnSubmission: (
    assignmentId: string,
    submissionId: string,
    feedback: string,
  ): Promise<StudentAssignmentSubmission> =>
    api.post(`/assignments/${encodeURIComponent(assignmentId)}/submissions/${encodeURIComponent(submissionId)}/return`, {
      feedback,
    }) as unknown as Promise<StudentAssignmentSubmission>,
  downloadAssignmentFile: (assignmentId: string, attachmentId: string): Promise<Blob> =>
    api.get(`/assignments/${encodeURIComponent(assignmentId)}/attachments/${encodeURIComponent(attachmentId)}`, {
      responseType: "blob",
    }) as unknown as Promise<Blob>,
  downloadSubmissionFile: (assignmentId: string, submissionId: string, attachmentId: string): Promise<Blob> =>
    api.get(`/assignments/${encodeURIComponent(assignmentId)}/submissions/${encodeURIComponent(submissionId)}/attachments/${encodeURIComponent(attachmentId)}`, {
      responseType: "blob",
    }) as unknown as Promise<Blob>,
};

export const gradesApi = {
  getReportCards: (params?: { studentId?: string; academicYearId?: string; term?: string; status?: string; skip?: number; take?: number }): Promise<{ data: ReportCardRecord[]; total: number }> =>
    api.get("/grades/report-cards", { params }) as unknown as Promise<{ data: ReportCardRecord[]; total: number }>,
  getReportCardById: (id: string): Promise<ReportCardRecord> =>
    api.get(`/grades/report-cards/${id}`) as unknown as Promise<ReportCardRecord>,
  generateReportCard: (data: { studentId: string; academicYearId: string; term: string }): Promise<ReportCardRecord> =>
    api.post("/grades/report-cards/generate", data) as unknown as Promise<ReportCardRecord>,
  publishReportCard: (id: string): Promise<ReportCardRecord> =>
    api.put(`/grades/report-cards/${id}/publish`) as unknown as Promise<ReportCardRecord>,
  updateReportCardComment: (id: string, comment: string, role: 'teacher' | 'principal'): Promise<ReportCardRecord> =>
    api.patch(`/grades/report-cards/${id}/comments`, { comment }) as unknown as Promise<ReportCardRecord>,
  // Assessment Types
  getAssessmentTypes: (params?: { skip?: number; take?: number }): Promise<PaginatedResponse<AssessmentType>> =>
    api.get("/grades/assessment-types", { params }) as unknown as Promise<PaginatedResponse<AssessmentType>>,
  getAssessmentTypeById: (id: string): Promise<AssessmentType> => api.get(`/grades/assessment-types/${id}`) as unknown as Promise<AssessmentType>,
  createAssessmentType: (data: any): Promise<AssessmentType> => api.post("/grades/assessment-types", data) as unknown as Promise<AssessmentType>,
  updateAssessmentType: (id: string, data: Partial<AssessmentType>): Promise<AssessmentType> => api.put(`/grades/assessment-types/${id}`, data) as unknown as Promise<AssessmentType>,
  deleteAssessmentType: (id: string): Promise<void> => api.delete(`/grades/assessment-types/${id}`) as unknown as Promise<void>,

  // Assessments
  getAssessments: (params?: { skip?: number; take?: number; classSubjectId?: string; classId?: string; subjectId?: string; typeId?: string; isPublished?: boolean }): Promise<PaginatedResponse<Assessment>> =>
    api.get("/grades/assessments", { params }) as unknown as Promise<PaginatedResponse<Assessment>>,
  getAssessmentById: (id: string): Promise<Assessment> => api.get(`/grades/assessments/${id}`) as unknown as Promise<Assessment>,
  createAssessment: (data: any): Promise<Assessment> => api.post("/grades/assessments", data) as unknown as Promise<Assessment>,
  updateAssessment: (id: string, data: Partial<Assessment>): Promise<Assessment> => api.put(`/grades/assessments/${id}`, data) as unknown as Promise<Assessment>,
  deleteAssessment: (id: string): Promise<void> => api.delete(`/grades/assessments/${id}`) as unknown as Promise<void>,
  publishAssessment: (id: string): Promise<void> => api.put(`/grades/assessments/${id}/publish`) as unknown as Promise<void>,

  // Grades
  getGradesByAssessment: (assessmentId: string, params?: { skip?: number; take?: number }): Promise<PaginatedResponse<Grade>> =>
    api.get(`/grades/assessments/${assessmentId}/grades`, { params }) as unknown as Promise<PaginatedResponse<Grade>>,
  getGrades: (params?: { studentId?: string; assessmentId?: string; assessmentType?: string; classSubjectId?: string; subjectId?: string; search?: string; skip?: number; take?: number }): Promise<PaginatedResponse<Grade>> =>
    api.get("/grades/grades", { params }) as unknown as Promise<PaginatedResponse<Grade>>,
  getGradeSummary: (params?: { studentId?: string; classId?: string; subjectId?: string; academicYearId?: string }): Promise<GradeSummary> =>
    api.get("/reports/grades/summary", { params }) as unknown as Promise<GradeSummary>,
  getSubjectsForStudent: (studentId: string): Promise<Subject[] & { data?: Subject[] }> =>
    api.get(`/grades/students/${studentId}/subjects`) as unknown as Promise<Subject[] & { data?: Subject[] }>,
  createGrade: (data: any): Promise<Grade> => api.post("/grades/grades", data) as unknown as Promise<Grade>,
  bulkCreateGrades: (data: { assessmentId: string; classSubjectId: string; grades: Array<{ studentId: string; score: number; feedback?: string; isPublished?: boolean }>; submit?: boolean }): Promise<void> => api.post("/grades/grades/bulk", data) as unknown as Promise<void>,
  updateGrade: (id: string, data: Partial<Grade>): Promise<Grade> => api.put(`/grades/grades/${id}`, data) as unknown as Promise<Grade>,
  deleteGrade: (id: string): Promise<void> => api.delete(`/grades/grades/${id}`) as unknown as Promise<void>,
  publishGrade: (id: string): Promise<void> => api.put(`/grades/grades/${id}/publish`) as unknown as Promise<void>,
};

export const resultsApi = {
  getSemesterResults: (params?: { studentId?: string; academicYearId?: string; semesterId?: string; classId?: string; status?: string; page?: number; limit?: number }): Promise<{ data: SemesterResultRecord[]; total: number; page: number; limit: number }> =>
    api.get('/results/semester', { params }) as unknown as Promise<{ data: SemesterResultRecord[]; total: number; page: number; limit: number }>,
  getSemesterResultById: (id: string): Promise<SemesterResultRecord> =>
    api.get(`/results/semester/${id}`) as unknown as Promise<SemesterResultRecord>,
  calculateSemesterResult: (dto: { studentId: string; academicYearId: string; semesterId: string; gradeLevelId: string; classId?: string; gradingPolicyVersionId: string }): Promise<SemesterResultRecord> =>
    api.post('/results/semester/calculate', dto) as unknown as Promise<SemesterResultRecord>,
  approveSemesterResult: (id: string): Promise<unknown> => api.patch(`/results/semester/${id}/approve`) as unknown as Promise<unknown>,
  reviewSemesterResult: (id: string, action: 'APPROVE' | 'REJECT'): Promise<unknown> =>
    api.patch(`/results/semester/${id}/review`, { action }) as unknown as Promise<unknown>,
  publishSemesterResult: (id: string): Promise<unknown> => api.patch(`/results/semester/${id}/publish`) as unknown as Promise<unknown>,
  getSemesterResultStatistics: (params?: { academicYearId?: string; semesterId?: string; classId?: string; gradeLevelId?: string }): Promise<any> =>
    api.get('/results/semester/statistics', { params }) as unknown as Promise<any>,

  getAnnualResults: (params?: { studentId?: string; academicYearId?: string; classId?: string; status?: string; page?: number; limit?: number }): Promise<{ data: AnnualResultRecord[]; total: number; page: number; limit: number }> =>
    api.get('/results/annual', { params }) as unknown as Promise<{ data: AnnualResultRecord[]; total: number; page: number; limit: number }>,
  getAnnualResultById: (id: string): Promise<AnnualResultRecord> =>
    api.get(`/results/annual/${id}`) as unknown as Promise<AnnualResultRecord>,
  calculateAnnualResult: (dto: { studentId: string; academicYearId: string; gradeLevelId: string; classId?: string; streamId?: string; gradingPolicyVersionId: string; promotionPolicyVersionId?: string }): Promise<AnnualResultRecord> =>
    api.post('/results/annual/calculate', dto) as unknown as Promise<AnnualResultRecord>,
  approveAnnualResult: (id: string): Promise<unknown> => api.patch(`/results/annual/${id}/approve`) as unknown as Promise<unknown>,
  reviewAnnualResult: (id: string, action: 'APPROVE' | 'REJECT'): Promise<unknown> =>
    api.patch(`/results/annual/${id}/review`, { action }) as unknown as Promise<unknown>,
  publishAnnualResult: (id: string): Promise<unknown> => api.patch(`/results/annual/${id}/publish`) as unknown as Promise<unknown>,
  getAnnualResultStatistics: (academicYearId?: string): Promise<any> =>
    api.get('/results/annual/statistics', { params: { academicYearId } }) as unknown as Promise<any>,
  getTranscript: (studentId: string): Promise<any> => api.get(`/results/transcript/${studentId}`) as unknown as Promise<any>,
};

// Promotion Records API
export const promotionRecordsApi = {
  getPromotionRecords: (params?: { studentId?: string; academicYearId?: string; fromGradeLevelId?: string; status?: string; decision?: string; page?: number; limit?: number }): Promise<{ data: PromotionRecord[]; total: number; page: number; limit: number }> =>
    api.get('/promotion-records', { params }) as unknown as Promise<{ data: PromotionRecord[]; total: number; page: number; limit: number }>,
  getPromotionRecordById: (id: string): Promise<PromotionRecord> =>
    api.get(`/promotion-records/${id}`) as unknown as Promise<PromotionRecord>,
  createPromotionRecord: (dto: { studentId: string; academicYearId: string; fromGradeLevelId: string; toGradeLevelId?: string; annualResultId: string; promotionPolicyVersionId: string }): Promise<PromotionRecord> =>
    api.post('/promotion-records', dto) as unknown as Promise<PromotionRecord>,
  reviewPromotionRecord: (id: string, action: 'APPROVE' | 'REJECT' | 'REVIEW_REQUIRED', reviewNotes?: string): Promise<PromotionRecord> =>
    api.patch(`/promotion-records/${id}/review`, { action, reviewNotes }) as unknown as Promise<PromotionRecord>,
  approvePromotionRecord: (id: string, decision: 'PROMOTED' | 'REPEATING' | 'GRADUATED', approvalNotes?: string): Promise<PromotionRecord> =>
    api.patch(`/promotion-records/${id}/approve`, { decision, approvalNotes }) as unknown as Promise<PromotionRecord>,
  executePromotion: (id: string): Promise<{ promotionRecord: PromotionRecord; enrollmentHistory?: any }> =>
    api.post(`/promotion-records/${id}/execute`) as unknown as Promise<{ promotionRecord: PromotionRecord; enrollmentHistory?: any }>,
  getPromotionStatistics: (academicYearId?: string): Promise<any> =>
    api.get('/promotion-records/statistics', { params: { academicYearId } }) as unknown as Promise<any>,
  bulkProposePromotions: (dto: { academicYearId: string; gradeLevelId: string; promotionPolicyVersionId: string }): Promise<{ created: number; skipped: number; errors: string[] }> =>
    api.post('/promotion-records/bulk-propose', dto) as unknown as Promise<{ created: number; skipped: number; errors: string[] }>,
};

// Grade 12 Eligibility API
export const grade12EligibilityApi = {
  getEligibility: (studentId: string, academicYearId: string): Promise<any> =>
    api.get(`/promotion-records/grade12-eligibility/${studentId}/${academicYearId}`) as unknown as Promise<any>,
  updateEligibility: (input: { studentId: string; academicYearId: string; requiredSubjectsMet: boolean; attendanceMet: boolean; feesCleared: boolean; externalExamRegistered: boolean; externalExamDetails?: object; notes?: string }): Promise<any> =>
    api.put('/promotion-records/grade12-eligibility', input) as unknown as Promise<any>,
};

// Examination API
export const examinationApi = {
  // Examinations
  getExaminations: (params?: { skip?: number; take?: number; academicYearId?: string; semesterId?: string; gradeLevelId?: string; streamId?: string; status?: ExaminationStatus; type?: ExaminationType; search?: string }): Promise<PaginatedResponse<Examination>> =>
    api.get("/examinations", { params }) as unknown as Promise<PaginatedResponse<Examination>>,
  getExaminationById: (id: string): Promise<Examination> => api.get(`/examinations/${id}`) as unknown as Promise<Examination>,
  createExamination: (data: { name: string; code: string; type: ExaminationType; academicYearId: string; semesterId: string; gradeLevelId?: string; streamId?: string; startDate: string; endDate: string; description?: string; instructions?: string }): Promise<Examination> =>
    api.post("/examinations", data) as unknown as Promise<Examination>,
  updateExamination: (id: string, data: Partial<{ name: string; code: string; type: ExaminationType; academicYearId: string; semesterId: string; gradeLevelId?: string; streamId?: string; startDate: string; endDate: string; description?: string; instructions?: string }>): Promise<Examination> =>
    api.put(`/examinations/${id}`, data) as unknown as Promise<Examination>,
  deleteExamination: (id: string): Promise<void> => api.delete(`/examinations/${id}`) as unknown as Promise<void>,
  scheduleExamination: (id: string): Promise<Examination> => api.patch(`/examinations/${id}/schedule`) as unknown as Promise<Examination>,
  startExamination: (id: string): Promise<Examination> => api.patch(`/examinations/${id}/start`) as unknown as Promise<Examination>,
  completeExamination: (id: string): Promise<Examination> => api.patch(`/examinations/${id}/complete`) as unknown as Promise<Examination>,
  cancelExamination: (id: string): Promise<Examination> => api.patch(`/examinations/${id}/cancel`) as unknown as Promise<Examination>,
  archiveExamination: (id: string): Promise<Examination> => api.patch(`/examinations/${id}/archive`) as unknown as Promise<Examination>,

  // Exam Schedules
  getExamSchedules: (params?: { skip?: number; take?: number; examinationId?: string; classSubjectId?: string; date?: string }): Promise<PaginatedResponse<ExamSchedule>> =>
    api.get("/examinations/schedules", { params }) as unknown as Promise<PaginatedResponse<ExamSchedule>>,
  getExamScheduleById: (id: string): Promise<ExamSchedule> => api.get(`/examinations/schedules/${id}`) as unknown as Promise<ExamSchedule>,
  createExamSchedule: (data: { examinationId: string; classSubjectId: string; date: string; startTime: string; endTime: string; room?: string; invigilatorId?: string; notes?: string }): Promise<ExamSchedule> =>
    api.post("/examinations/schedules", data) as unknown as Promise<ExamSchedule>,
  updateExamSchedule: (id: string, data: Partial<{ date: string; startTime: string; endTime: string; room?: string; invigilatorId?: string; notes?: string }>): Promise<ExamSchedule> =>
    api.put(`/examinations/schedules/${id}`, data) as unknown as Promise<ExamSchedule>,
  deleteExamSchedule: (id: string): Promise<void> => api.delete(`/examinations/schedules/${id}`) as unknown as Promise<void>,
  bulkCreateExamSchedules: (data: { examinationId: string; schedules: Array<{ classSubjectId: string; date: string; startTime: string; endTime: string; room?: string; invigilatorId?: string; notes?: string }> }): Promise<ExamSchedule[]> =>
    api.post("/examinations/schedules/bulk", data) as unknown as Promise<ExamSchedule[]>,

  // Exam Attendance (per schedule)
  getExamAttendances: (examinationId: string, params?: { skip?: number; take?: number; scheduleId?: string; studentId?: string; classId?: string; status?: string }): Promise<PaginatedResponse<ExamAttendance>> =>
    api.get(`/examinations/${examinationId}/attendance`, { params }) as unknown as Promise<PaginatedResponse<ExamAttendance>>,
  recordExamAttendance: (examinationId: string, scheduleId: string, data: { studentId: string; classId: string; status: string; checkInTime?: string; checkOutTime?: string }): Promise<ExamAttendance> =>
    api.post(`/examinations/${examinationId}/schedules/${scheduleId}/attendance`, data) as unknown as Promise<ExamAttendance>,
  bulkRecordExamAttendance: (examinationId: string, scheduleId: string, data: { attendances: Array<{ studentId: string; classId: string; status: string; checkInTime?: string; checkOutTime?: string }> }): Promise<ExamAttendance[]> =>
    api.post(`/examinations/${examinationId}/schedules/${scheduleId}/attendance/bulk`, data) as unknown as Promise<ExamAttendance[]>,

  // Mark Entry
  enterMark: (examinationId: string, scheduleId: string, data: MarkEntryRequest): Promise<ExamMark> =>
    api.post(`/examinations/${examinationId}/schedules/${scheduleId}/marks`, data) as unknown as Promise<ExamMark>,
  bulkEnterMarks: (examinationId: string, scheduleId: string, data: BulkMarkEntryRequest): Promise<{ count: number }> =>
    api.post(`/examinations/${examinationId}/schedules/${scheduleId}/marks/bulk`, data) as unknown as Promise<{ count: number }>,
  getExamMarks: (examinationId: string, scheduleId: string, params?: { skip?: number; take?: number; studentId?: string; status?: MarkStatus }): Promise<PaginatedResponse<ExamMark>> =>
    api.get(`/examinations/${examinationId}/schedules/${scheduleId}/marks`, { params }) as unknown as Promise<PaginatedResponse<ExamMark>>,
  getMarkEntryProgress: (examinationId: string): Promise<MarkEntryProgress> =>
    api.get(`/examinations/${examinationId}/mark-progress`) as unknown as Promise<MarkEntryProgress>,

  // Review & Approval Workflow
  submitMarksForReview: (examinationId: string, scheduleId: string): Promise<{ message: string; count: number }> =>
    api.post(`/examinations/${examinationId}/schedules/${scheduleId}/marks/submit`) as unknown as Promise<{ message: string; count: number }>,
  reviewMarks: (examinationId: string, scheduleId: string, data: { action: "APPROVE" | "RETURN"; studentId?: string; reason?: string }): Promise<{ message: string; count: number }> =>
    api.post(`/examinations/${examinationId}/schedules/${scheduleId}/marks/review`, data) as unknown as Promise<{ message: string; count: number }>,
  publishMarks: (examinationId: string, scheduleId: string): Promise<{ message: string; count: number }> =>
    api.patch(`/examinations/${examinationId}/schedules/${scheduleId}/marks/publish`) as unknown as Promise<{ message: string; count: number }>,
  getReviewerQueue: (params?: { examinationId?: string; teacherId?: string; status?: 'pending' | 'reviewed'; skip?: number; take?: number }): Promise<PaginatedResponse<ReviewQueueItem>> =>
    api.get(`/examinations/reviewer-queue`, { params }) as unknown as Promise<PaginatedResponse<ReviewQueueItem>>,

  // Mark History
  getMarkHistory: (examinationId: string, params?: { skip?: number; take?: number; studentId?: string; scheduleId?: string; changedById?: string }): Promise<PaginatedResponse<MarkHistory>> =>
    api.get(`/examinations/${examinationId}/mark-history`, { params }) as unknown as Promise<PaginatedResponse<MarkHistory>>,
  recordMarkChange: (examinationId: string, data: { studentId: string; scheduleId: string; previousScore?: number; previousStatus?: string; newScore?: number; newStatus?: string; reason?: string }): Promise<MarkHistory> =>
    api.post(`/examinations/${examinationId}/mark-history`, data) as unknown as Promise<MarkHistory>,

  // Correction Workflow
  requestMarkCorrection: (examinationId: string, scheduleId: string, studentId: string, data: MarkCorrectionRequest): Promise<{ message: string; previousScore: number; newScore: number }> =>
    api.post(`/examinations/${examinationId}/schedules/${scheduleId}/marks/${studentId}/correction`, data) as unknown as Promise<{ message: string; previousScore: number; newScore: number }>,
  processMarkCorrection: (examinationId: string, scheduleId: string, studentId: string, data: MarkCorrectionProcess): Promise<{ message: string }> =>
    api.post(`/examinations/${examinationId}/schedules/${scheduleId}/marks/${studentId}/correction/process`, data) as unknown as Promise<{ message: string }>,
  getCorrectionHistory: (examinationId: string): Promise<{ data: MarkHistory[]; total: number }> =>
    api.get(`/examinations/${examinationId}/correction-history`) as unknown as Promise<{ data: MarkHistory[]; total: number }>,

  // Statistics
  getExaminationStats: (examinationId: string): Promise<{ totalStudents: number; present: number; absent: number; late: number; exempt: number; markEntryProgress: { draft: number; submitted: number; reviewed: number; approved: number; returned: number } }> =>
    api.get(`/examinations/${examinationId}/stats`) as unknown as Promise<{ totalStudents: number; present: number; absent: number; late: number; exempt: number; markEntryProgress: { draft: number; submitted: number; reviewed: number; approved: number; returned: number } }>,
  getExamScheduleStatistics: (scheduleId: string): Promise<ExamScheduleStatistics> =>
    api.get(`/examinations/schedules/statistics/${scheduleId}`) as unknown as Promise<ExamScheduleStatistics>,
};

// Finance API
export const financeApi = {
  // Fee Structures
  getFeeStructures: (params?: { skip?: number; take?: number; academicYearId?: string; gradeLevelId?: string; isActive?: boolean; search?: string }): Promise<PaginatedResponse<FeeStructure>> =>
    api.get("/finance/fee-structures", { params }) as unknown as Promise<PaginatedResponse<FeeStructure>>,
  getFeeStructureById: (id: string): Promise<FeeStructure> => api.get(`/finance/fee-structures/${id}`) as unknown as Promise<FeeStructure>,
  createFeeStructure: (data: any): Promise<FeeStructure> => api.post("/finance/fee-structures", data) as unknown as Promise<FeeStructure>,
  updateFeeStructure: (id: string, data: Partial<FeeStructure>): Promise<FeeStructure> => api.put(`/finance/fee-structures/${id}`, data) as unknown as Promise<FeeStructure>,
  deleteFeeStructure: (id: string): Promise<void> => api.delete(`/finance/fee-structures/${id}`) as unknown as Promise<void>,

  // Invoices
  getInvoices: (params?: { skip?: number; take?: number; studentId?: string; feeStructureId?: string; academicYearId?: string; status?: string; search?: string }): Promise<PaginatedResponse<Invoice>> =>
    api.get("/finance/invoices", { params }) as unknown as Promise<PaginatedResponse<Invoice>>,
  getInvoiceById: (id: string): Promise<Invoice> => api.get(`/finance/invoices/${id}`) as unknown as Promise<Invoice>,
  generateInvoices: (data: { academicYearId: string; feeStructureId?: string; classId?: string; studentIds?: string[] }): Promise<void> =>
    api.post("/finance/invoices/generate", data) as unknown as Promise<void>,
  updateInvoice: (id: string, data: Partial<Invoice>): Promise<Invoice> => api.put(`/finance/invoices/${id}`, data) as unknown as Promise<Invoice>,
  deleteInvoice: (id: string): Promise<void> => api.delete(`/finance/invoices/${id}`) as unknown as Promise<void>,
  sendInvoiceReminder: (id: string): Promise<void> => api.post(`/finance/invoices/${id}/remind`) as unknown as Promise<void>,

  // Payments
  getPayments: (params?: { skip?: number; take?: number; invoiceId?: string; studentId?: string; paidAtFrom?: string; paidAtTo?: string; method?: string; search?: string }): Promise<PaginatedResponse<Payment>> =>
    api.get("/finance/payments", { params }) as unknown as Promise<PaginatedResponse<Payment>>,
  getPaymentById: (id: string): Promise<Payment> => api.get(`/finance/payments/${id}`) as unknown as Promise<Payment>,
  createPayment: (data: { invoiceId: string; amount: number; method: string; reference?: string; notes?: string; idempotencyKey?: string }): Promise<Payment> => {
    const { idempotencyKey, ...payment } = data;
    return api.post("/finance/payments", payment, {
      headers: { "Idempotency-Key": idempotencyKey ?? crypto.randomUUID() },
    }) as unknown as Promise<Payment>;
  },
  updatePayment: (id: string, data: Partial<Payment>): Promise<Payment> => api.put(`/finance/payments/${id}`, data) as unknown as Promise<Payment>,
  generateReceipt: async (id: string): Promise<Blob> => {
    const payment = await financeApi.getPaymentById(id);
    if (!payment.receipt?.receiptNumber || payment.receipt.status !== "ISSUED") {
      throw new Error("An issued receipt is not available for this payment");
    }

    const escapeHtml = (value: string) =>
      value.replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character);
    const student = payment.invoice?.student?.user;
    const studentName = [student?.firstName, student?.lastName].filter(Boolean).join(" ") || "Student";
    const invoiceNumber = payment.invoice?.invoiceNumber ?? payment.invoiceId;
    const amount = payment.amount.toLocaleString();
    const paidAt = new Date(payment.paidAt).toLocaleString();
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${escapeHtml(payment.receipt.receiptNumber)}</title><style>body{font:16px Arial,sans-serif;max-width:680px;margin:48px auto;padding:24px;color:#17211b}h1{color:#176b45}dl{display:grid;grid-template-columns:180px 1fr;gap:14px}dt{font-weight:bold}footer{margin-top:48px;border-top:1px solid #ccc;padding-top:16px;color:#555}@media print{body{margin:0}}</style></head><body><h1>School payment receipt</h1><p>Receipt number: <strong>${escapeHtml(payment.receipt.receiptNumber)}</strong></p><dl><dt>Student</dt><dd>${escapeHtml(studentName)}</dd><dt>Invoice</dt><dd>${escapeHtml(invoiceNumber)}</dd><dt>Amount</dt><dd>${escapeHtml(amount)}</dd><dt>Payment method</dt><dd>${escapeHtml(payment.method.replaceAll("_", " "))}</dd><dt>Reference</dt><dd>${escapeHtml(payment.reference ?? "—")}</dd><dt>Received</dt><dd>${escapeHtml(paidAt)}</dd></dl><footer>Official payment record</footer><script>window.addEventListener("load",()=>window.print())</script></body></html>`;
    return new Blob([html], { type: "text/html;charset=utf-8" });
  },
};

export default api;
