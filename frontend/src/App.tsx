import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { Toaster } from "sonner";
import { useEffect } from "react";
import { AuthInitializer } from "@/components/auth/AuthInitializer";
import { ProtectedRoute } from "@/components/layout/RoleGuard";
import { PublicRoute } from "@/components/layout/RoleGuard";
import { RoleBasedRedirect } from "@/components/layout/RoleGuard";
import { MainLayout } from "@/layouts/MainLayout";
import { AuthLayout } from "@/layouts/AuthLayout";
import { Login } from "@/pages/auth/Login";
import { StudentRegistrationPage } from "@/pages/auth/StudentRegistrationPage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "@/pages/auth/ResetPasswordPage";
import { AcceptInvitationPage } from "@/pages/auth/AcceptInvitationPage";
import { PortalDashboard } from "@/pages/PortalDashboard";
import { Settings } from "@/pages/Settings";
import { Notifications } from "@/pages/Notifications";
import { Search } from "@/pages/Search";
import { Unauthorized } from "@/pages/auth/Unauthorized";
import { NotFound } from "@/pages/auth/NotFound";

// Teacher pages (placeholder - will be created)
// import { TeacherDashboard } from "@/pages/teacher/Dashboard";
// import { TeacherClasses } from "@/pages/teacher/Classes";
// import { TeacherAttendance } from "@/pages/teacher/Attendance";
// import { TeacherAssessments } from "@/pages/teacher/Assessments";
// import { TeacherMarksEntry } from "@/pages/teacher/MarksEntry";
// import { TeacherAssignments } from "@/pages/teacher/Assignments";
// import { TeacherStudentProgress } from "@/pages/teacher/StudentProgress";
// import { TeacherReports } from "@/pages/teacher/Reports";
// import { TeacherCommunication } from "@/pages/teacher/Communication";

// Student pages (placeholder - will be created)
// import { StudentDashboard } from "@/pages/student/Dashboard";
// import { StudentProfile } from "@/pages/student/Profile";
// import { StudentTimetable } from "@/pages/student/Timetable";
// import { StudentAttendance } from "@/pages/student/Attendance";
// import { StudentAssignments } from "@/pages/student/Assignments";
// import { StudentExaminations } from "@/pages/student/Examinations";
// import { StudentResults } from "@/pages/student/Results";
// import { StudentReportCards } from "@/pages/student/ReportCards";
// import { StudentFees } from "@/pages/student/Fees";
// import { StudentAnnouncements } from "@/pages/student/Announcements";
// import { StudentCommunication } from "@/pages/student/Communication";

// Parent pages (placeholder - will be created)
// import { ParentDashboard } from "@/pages/parent/Dashboard";
// import { ParentChildren } from "@/pages/parent/Children";
// import { ParentAttendance } from "@/pages/parent/Attendance";
import { ParentResults } from "@/pages/parent/Results";
import { ParentAssignments } from "@/pages/parent/Assignments";
import { ParentReportCards } from "@/pages/parent/ReportCards";
// import { ParentFees } from "@/pages/parent/Fees";
import { ParentAnnouncements } from "@/pages/parent/Announcements";
import { ParentAbsenceRequests } from "@/pages/parent/AbsenceRequests";
import { ParentProfile } from "@/pages/parent/Profile";

// Cashier pages
import { CashierDashboard } from "@/pages/cashier/Dashboard";
import { CashierPayments } from "@/pages/cashier/Payments";
import { CashierReceipts } from "@/pages/cashier/Receipts";
import { CashierInvoiceLookup } from "@/pages/cashier/InvoiceLookup";
import { CashierDailyReport } from "@/pages/cashier/DailyReport";
// Accountant pages
import { AccountantDashboard } from "@/pages/accountant/Dashboard";
import { AccountantFeeStructures } from "@/pages/accountant/FeeStructures";
import { AccountantInvoices } from "@/pages/accountant/Invoices";
import { AccountantDiscountsScholarships } from "@/pages/accountant/DiscountsScholarships";
import { AccountantRefundsReversals } from "@/pages/accountant/RefundsReversals";
import { AccountantReconciliation } from "@/pages/accountant/Reconciliation";
import { AccountantReports } from "@/pages/accountant/AccountantReports";

// Teacher pages
import { TeacherDashboard } from "@/pages/teacher/Dashboard";
import { TeacherClasses } from "@/pages/teacher/Classes";
import { TeacherAttendance } from "@/pages/teacher/Attendance";
import { TeacherGrades } from "@/pages/teacher/Grades";
import { TeacherReports } from "@/pages/teacher/Reports";
import { TeacherCommunication } from "@/pages/teacher/Communication";
import { TeacherAssessments } from "@/pages/teacher/Assessments";
import { TeacherMarksEntry } from "@/pages/teacher/MarksEntry";
import { TeacherAssignments } from "@/pages/teacher/Assignments";
import { TeacherStudentProgress } from "@/pages/teacher/StudentProgress";

// Student pages
import { StudentDashboard } from "@/pages/student/Dashboard";
import { StudentReports } from "@/pages/student/Reports";
import { StudentSchedule } from "@/pages/student/Schedule";
import { StudentFees } from "@/pages/student/Fees";
import { StudentCommunication } from "@/pages/student/Communication";
import { StudentProfile } from "@/pages/student/Profile";
import { StudentTimetable } from "@/pages/student/Timetable";
import { StudentAttendance } from "@/pages/student/Attendance";
import { StudentAssignments } from "@/pages/student/Assignments";
import { StudentExaminations } from "@/pages/student/Examinations";
import { StudentResults } from "@/pages/student/Results";
import { StudentReportCards } from "@/pages/student/ReportCards";
import { StudentAnnouncements } from "@/pages/student/Announcements";
import { StudentTranscript } from "@/pages/student/Transcript";

// Parent pages
import { ParentDashboard } from "@/pages/parent/Dashboard";
import { ParentChildren } from "@/pages/parent/Children";
import { ParentAttendance } from "@/pages/parent/Attendance";
import { ParentGrades } from "@/pages/parent/Grades";
import { ParentFees } from "@/pages/parent/Fees";
import { ParentReports } from "@/pages/parent/Reports";
import { ParentCommunication } from "@/pages/parent/Communication";

// Principal pages
import { PrincipalDashboard } from "@/pages/principal/Dashboard";
import { PrincipalApprovals } from "@/pages/principal/Approvals";
import { PrincipalSchoolReports } from "@/pages/principal/SchoolReports";
import { PrincipalStaffMonitoring } from "@/pages/principal/StaffMonitoring";
import { PrincipalStudentMonitoring } from "@/pages/principal/StudentMonitoring";
import { PrincipalFinancialApprovals } from "@/pages/principal/FinancialApprovals";
import { PrincipalActivityOversight } from "@/pages/principal/ActivityOversight";

// Academic Director pages
import { AcademicDirectorDashboard } from "@/pages/academic-director/Dashboard";
import { AcademicDirectorConfig } from "@/pages/academic-director/AcademicConfiguration";
import { AcademicDirectorExaminations } from "@/pages/academic-director/Examinations";
import { AcademicDirectorMarksMonitoring } from "@/pages/academic-director/MarksMonitoring";
import { AcademicDirectorResultsApproval } from "@/pages/academic-director/ResultsApproval";
import { AcademicDirectorResultsCalculation } from "@/pages/academic-director/ResultsCalculation";
import { AcademicDirectorPromotionPreparation } from "@/pages/academic-director/PromotionPreparation";
import { AcademicDirectorPromotionRecords } from "@/pages/academic-director/PromotionRecords";
import { AcademicDirectorGrade12Eligibility } from "@/pages/academic-director/Grade12Eligibility";
import { AcademicDirectorGradingPolicies } from "@/pages/academic-director/GradingPolicies";
import { AcademicDirectorPromotionPolicies } from "@/pages/academic-director/PromotionPolicies";
import { AcademicDirectorReportCards } from "@/pages/academic-director/ReportCards";

// Registrar pages
import { RegistrarDashboard } from "@/pages/registrar/Dashboard";
import { RegistrarAdmissions } from "@/pages/registrar/Admissions";
import { RegistrarStudents } from "@/pages/registrar/Students";
import { RegistrarEnrollment } from "@/pages/registrar/Enrollment";
import { RegistrarTransfersWithdrawals } from "@/pages/registrar/TransfersWithdrawals";
import { RegistrarGuardians } from "@/pages/registrar/Guardians";
import { RegistrarDocuments } from "@/pages/registrar/Documents";
import { RegistrarStatistics } from "@/pages/registrar/Statistics";
import { RegistrarPromotionRecords } from "@/pages/registrar/PromotionRecords";

// Exam Coordinator pages
import { ExamCoordinatorDashboard } from "@/pages/exam-coordinator/Dashboard";
import { ExamCoordinatorExaminations } from "@/pages/exam-coordinator/Examinations";
import { ExamCoordinatorSchedules } from "@/pages/exam-coordinator/Schedules";
import { ExamCoordinatorExamAttendance } from "@/pages/exam-coordinator/ExamAttendance";
import { ExamCoordinatorMarksEntry } from "@/pages/exam-coordinator/MarksEntry";
import { ExamCoordinatorReviewerQueue } from "@/pages/exam-coordinator/ReviewerQueue";
import { ExamCoordinatorMarksStatus } from "@/pages/exam-coordinator/MarksStatus";
import { ExamCoordinatorValidation } from "@/pages/exam-coordinator/Validation";

// Department Head pages
import { DepartmentHeadDashboard } from "@/pages/department-head/Dashboard";
import { DepartmentHeadSubjects } from "@/pages/department-head/Subjects";
import { DepartmentHeadTeacherAssignments } from "@/pages/department-head/TeacherAssignments";
import { DepartmentHeadTeacherPerformance } from "@/pages/department-head/TeacherPerformance";
import { DepartmentHeadSubjectResults } from "@/pages/department-head/SubjectResults";
import { DepartmentHeadDeptReports } from "@/pages/department-head/DeptReports";

// Homeroom Teacher pages
import { HomeroomTeacherDashboard } from "@/pages/homeroom-teacher/Dashboard";
import { HomeroomClassAttendance } from "@/pages/homeroom-teacher/ClassAttendance";
import { HomeroomStudentPerformance } from "@/pages/homeroom-teacher/StudentPerformance";
import { HomeroomStudentComments } from "@/pages/homeroom-teacher/StudentComments";
import { HomeroomParentCommunication } from "@/pages/homeroom-teacher/ParentCommunication";
import { HomeroomReferrals } from "@/pages/homeroom-teacher/Referrals";

// HR pages
import { HRDashboard } from "@/pages/hr/Dashboard";
import { HREmployees } from "@/pages/hr/Employees";
import { HRAttendance } from "@/pages/hr/HRAttendance";
import { HRLeave } from "@/pages/hr/Leave";
import { HRPayroll } from "@/pages/hr/Payroll";

// Librarian pages
import { LibrarianDashboard } from "@/pages/librarian/Dashboard";
import { LibrarianBooks } from "@/pages/librarian/Books";
import { LibrarianCopies } from "@/pages/librarian/Copies";
import { LibrarianLoans } from "@/pages/librarian/Loans";
import { LibrarianReservations } from "@/pages/librarian/Reservations";
import { LibrarianOverdue } from "@/pages/librarian/Overdue";
import { LibrarianFines } from "@/pages/librarian/Fines";
import { LibrarianLibraryReports } from "@/pages/librarian/LibraryReports";

// Counselor pages
import { CounselorDashboard } from "@/pages/counselor/Dashboard";
import { CounselorCases } from "@/pages/counselor/Cases";
import { CounselorInterventions } from "@/pages/counselor/Interventions";
import { CounselorReferrals } from "@/pages/counselor/CounselorReferrals";
import { CounselorFollowUps } from "@/pages/counselor/FollowUps";

// Vice Principal pages (placeholder - will be created)
import { VicePrincipalDashboard } from "@/pages/vice-principal/Dashboard";
// import { VicePrincipalDiscipline } from "@/pages/vice-principal/Discipline";
// import { VicePrincipalAttendance } from "@/pages/vice-principal/Attendance";
// import { VicePrincipalApprovals } from "@/pages/vice-principal/Approvals";

// Super Admin pages
import { SuperAdminDashboard } from "@/pages/super-admin/Dashboard";
import { AdminDashboard } from "@/pages/admin/Dashboard";
import { AdminUsersPage } from "@/pages/admin/users/Users";
import { AdminClassesPage } from "@/pages/admin/classes/Classes";
import { AdminSubjectsPage } from "@/pages/admin/subjects/Subjects";
import { AdminTimetablePage } from "@/pages/admin/timetable/Timetable";
import { AdminAttendancePage } from "@/pages/admin/attendance/Attendance";
import { AdminFinancePage } from "@/pages/admin/finance/Finance";
import { AdminReportsPage } from "@/pages/admin/reports/Reports";
import { AdminSettingsPage } from "@/pages/admin/settings/Settings";
import { SuperAdminSystemSettings } from "@/pages/super-admin/SystemSettings";
import { SuperAdminBackups } from "@/pages/super-admin/Backups";
import { SuperAdminAuditLog } from "@/pages/super-admin/AuditLog";
import { SuperAdminIntegrations } from "@/pages/super-admin/Integrations";
import { SuperAdminHealthCheck } from "@/pages/super-admin/HealthCheck";
import { SuperAdminUsers } from "@/pages/super-admin/Users";
import { SuperAdminCreateUser } from "@/pages/super-admin/CreateUser";
import { AdminPermissions } from "@/pages/admin/Permissions";

import "@/styles/globals.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Main app routes
function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route element={<PublicRoute><Outlet /></PublicRoute>}>
        <Route path="/login" element={<AuthLayout><Login /></AuthLayout>} />
        <Route path="/register" element={<StudentRegistrationPage />} />
        <Route path="/student/register" element={<StudentRegistrationPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
      </Route>

      {/* Protected routes with MainLayout */}
      <Route element={<ProtectedRoute><Outlet /></ProtectedRoute>}>
        <Route element={<MainLayout />}>
          {/* ========== SUPER ADMIN ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["SUPER_ADMIN"]}><Outlet /></ProtectedRoute>}>
            <Route path="/super-admin" element={<SuperAdminDashboard />} />
            <Route path="/super-admin/dashboard" element={<SuperAdminDashboard />} />
            <Route path="/super-admin/users" element={<SuperAdminUsers />} />
            <Route path="/super-admin/users/create" element={<SuperAdminCreateUser />} />
            <Route path="/super-admin/roles-permissions" element={<AdminPermissions />} />
            <Route path="/super-admin/settings" element={<SuperAdminSystemSettings />} />
            <Route path="/super-admin/backups" element={<SuperAdminBackups />} />
            <Route path="/super-admin/audit" element={<SuperAdminAuditLog />} />
            <Route path="/super-admin/integrations" element={<SuperAdminIntegrations />} />
            <Route path="/super-admin/health" element={<SuperAdminHealthCheck />} />
          </Route>

          {/* ========== ADMIN ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["ADMIN"]}><Outlet /></ProtectedRoute>}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/classes" element={<AdminClassesPage />} />
            <Route path="/admin/subjects" element={<AdminSubjectsPage />} />
            <Route path="/admin/timetable" element={<AdminTimetablePage />} />
            <Route path="/admin/attendance" element={<AdminAttendancePage />} />
            <Route path="/admin/finance" element={<AdminFinancePage />} />
            <Route path="/admin/reports" element={<AdminReportsPage />} />
            <Route path="/admin/settings" element={<AdminSettingsPage />} />
          </Route>

          {/* ========== PRINCIPAL ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["PRINCIPAL"]} />}>
            <Route path="/principal" element={<PrincipalDashboard />} />
            <Route path="/principal/dashboard" element={<PrincipalDashboard />} />
            {/* <Route path="/principal/approvals" element={<PrincipalApprovals />} />
            <Route path="/principal/reports" element={<PrincipalReports />} />
            <Route path="/principal/staff" element={<PrincipalStaffMonitoring />} />
            <Route path="/principal/students" element={<PrincipalStudentMonitoring />} />
            <Route path="/principal/finance" element={<PrincipalFinancialApprovals />} />
            <Route path="/principal/activity" element={<PrincipalActivityOversight />} /> */}
          </Route>

          {/* ========== VICE PRINCIPAL ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["VICE_PRINCIPAL"]} />}>
            <Route path="/vice-principal" element={<VicePrincipalDashboard />} />
            <Route path="/vice-principal/dashboard" element={<VicePrincipalDashboard />} />
            {/* <Route path="/vice-principal/discipline" element={<VicePrincipalDiscipline />} />
            <Route path="/vice-principal/attendance" element={<VicePrincipalAttendance />} />
            <Route path="/vice-principal/approvals" element={<VicePrincipalApprovals />} /> */}
          </Route>

          {/* ========== ACADEMIC DIRECTOR ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["ACADEMIC_DIRECTOR"]} />}>
            <Route path="/academic-director" element={<AcademicDirectorDashboard />} />
            <Route path="/academic-director/dashboard" element={<AcademicDirectorDashboard />} />
            <Route path="/academic-director/config" element={<AcademicDirectorConfig />} />
            <Route path="/academic-director/examinations" element={<AcademicDirectorExaminations />} />
            <Route path="/academic-director/marks" element={<AcademicDirectorMarksMonitoring />} />
            <Route path="/academic-director/results" element={<AcademicDirectorResultsApproval />} />
            <Route path="/academic-director/results/calculation" element={<AcademicDirectorResultsCalculation />} />
            <Route path="/academic-director/report-cards" element={<AcademicDirectorReportCards />} />
            <Route path="/academic-director/promotion" element={<AcademicDirectorPromotionPreparation />} />
            <Route path="/academic-director/promotion/records" element={<AcademicDirectorPromotionRecords />} />
            <Route path="/academic-director/promotion/grade12-eligibility" element={<AcademicDirectorGrade12Eligibility />} />
            <Route path="/academic-director/grading-policies" element={<AcademicDirectorGradingPolicies />} />
            <Route path="/academic-director/promotion-policies" element={<AcademicDirectorPromotionPolicies />} />
          </Route>

          {/* ========== REGISTRAR ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["REGISTRAR"]} />}>
            <Route path="/registrar" element={<RegistrarDashboard />} />
            <Route path="/registrar/dashboard" element={<RegistrarDashboard />} />
            <Route path="/registrar/admissions" element={<RegistrarAdmissions />} />
            <Route path="/registrar/students" element={<RegistrarStudents />} />
            <Route path="/registrar/enrollment" element={<RegistrarEnrollment />} />
            <Route path="/registrar/transfers" element={<RegistrarTransfersWithdrawals />} />
            <Route path="/registrar/guardians" element={<RegistrarGuardians />} />
            <Route path="/registrar/documents" element={<RegistrarDocuments />} />
            <Route path="/registrar/statistics" element={<RegistrarStatistics />} />
            <Route path="/registrar/promotion/records" element={<RegistrarPromotionRecords />} />
          </Route>

          {/* ========== EXAM COORDINATOR ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["EXAM_COORDINATOR"]} />}>
            <Route path="/exam-coordinator" element={<ExamCoordinatorDashboard />} />
            <Route path="/exam-coordinator/dashboard" element={<ExamCoordinatorDashboard />} />
            <Route path="/exam-coordinator/examinations" element={<ExamCoordinatorExaminations />} />
            <Route path="/exam-coordinator/schedules" element={<ExamCoordinatorSchedules />} />
            <Route path="/exam-coordinator/marks-entry" element={<ExamCoordinatorMarksEntry />} />
            <Route path="/exam-coordinator/reviewer-queue" element={<ExamCoordinatorReviewerQueue />} />
            <Route path="/exam-coordinator/exam-attendance" element={<ExamCoordinatorExamAttendance />} />
            <Route path="/exam-coordinator/marks-status" element={<ExamCoordinatorMarksStatus />} />
            <Route path="/exam-coordinator/validation" element={<ExamCoordinatorValidation />} />
          </Route>

          {/* ========== DEPARTMENT HEAD ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["DEPARTMENT_HEAD"]} />}>
            <Route path="/department-head" element={<DepartmentHeadDashboard />} />
            <Route path="/department-head/dashboard" element={<DepartmentHeadDashboard />} />
            {/* <Route path="/department-head/subjects" element={<DepartmentHeadSubjects />} />
            <Route path="/department-head/assignments" element={<DepartmentHeadTeacherAssignments />} />
            <Route path="/department-head/performance" element={<DepartmentHeadTeacherPerformance />} />
            <Route path="/department-head/results" element={<DepartmentHeadSubjectResults />} />
            <Route path="/department-head/reports" element={<DepartmentHeadReports />} /> */}
          </Route>

          {/* ========== TEACHER ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["TEACHER", "ADMIN", "ACADEMIC_DIRECTOR", "DEPARTMENT_HEAD", "EXAM_COORDINATOR", "PRINCIPAL"]} />}>
            <Route path="/teacher" element={<TeacherDashboard />} />
            <Route path="/teacher/dashboard" element={<TeacherDashboard />} />
            <Route path="/teacher/classes" element={<TeacherClasses />} />
            <Route path="/teacher/attendance" element={<TeacherAttendance />} />
            <Route path="/teacher/grades" element={<TeacherGrades />} />
            <Route path="/teacher/reports" element={<TeacherReports />} />
            <Route path="/teacher/communication" element={<TeacherCommunication />} />
            <Route path="/teacher/assessments" element={<TeacherAssessments />} />
            <Route path="/teacher/marks" element={<TeacherMarksEntry />} />
            <Route path="/teacher/assignments" element={<TeacherAssignments />} />
            <Route path="/teacher/progress" element={<TeacherStudentProgress />} />
          </Route>

          {/* ========== HOMEROOM TEACHER ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["HOMEROOM_TEACHER", "TEACHER", "ADMIN", "PRINCIPAL", "VICE_PRINCIPAL"]} />}>
            <Route path="/homeroom-teacher" element={<HomeroomTeacherDashboard />} />
            <Route path="/homeroom-teacher/dashboard" element={<HomeroomTeacherDashboard />} />
            {/* <Route path="/homeroom-teacher/attendance" element={<HomeroomTeacherAttendance />} />
            <Route path="/homeroom-teacher/performance" element={<HomeroomTeacherStudentPerformance />} />
            <Route path="/homeroom-teacher/comments" element={<HomeroomTeacherStudentComments />} />
            <Route path="/homeroom-teacher/parents" element={<HomeroomTeacherParentCommunication />} />
            <Route path="/homeroom-teacher/referrals" element={<HomeroomTeacherReferrals />} /> */}
          </Route>

          {/* ========== ACCOUNTANT ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["ACCOUNTANT", "ADMIN", "PRINCIPAL"]} />}>
            <Route path="/accountant" element={<AccountantDashboard />} />
            <Route path="/accountant/dashboard" element={<AccountantDashboard />} />
            <Route path="/accountant/fee-structures" element={<AccountantFeeStructures />} />
            <Route path="/accountant/invoices" element={<AccountantInvoices />} />
            <Route path="/accountant/discounts" element={<AccountantDiscountsScholarships />} />
            <Route path="/accountant/refunds" element={<AccountantRefundsReversals />} />
            <Route path="/accountant/reconciliation" element={<AccountantReconciliation />} />
            <Route path="/accountant/reports" element={<AccountantReports />} />
          </Route>

          {/* ========== CASHIER ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["CASHIER", "ADMIN", "ACCOUNTANT"]} />}>
            <Route path="/cashier" element={<CashierDashboard />} />
            <Route path="/cashier/dashboard" element={<CashierDashboard />} />
            <Route path="/cashier/payments" element={<CashierPayments />} />
            <Route path="/cashier/receipts" element={<CashierReceipts />} />
            <Route path="/cashier/lookup" element={<CashierInvoiceLookup />} />
            <Route path="/cashier/daily-report" element={<CashierDailyReport />} />
          </Route>

          {/* ========== HR ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["HR_OFFICER", "ADMIN", "PRINCIPAL"]} />}>
            <Route path="/hr" element={<HRDashboard />} />
            <Route path="/hr/dashboard" element={<HRDashboard />} />
            <Route path="/hr/attendance" element={<HRAttendance />} />
            {/* <Route path="/hr/employees" element={<HREmployees />} />
            <Route path="/hr/leave" element={<HRLeave />} />
            <Route path="/hr/payroll" element={<HRPayroll />} /> */}
          </Route>

          {/* ========== LIBRARIAN ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["LIBRARIAN", "ADMIN"]} />}>
            <Route path="/librarian" element={<LibrarianDashboard />} />
            <Route path="/librarian/dashboard" element={<LibrarianDashboard />} />
            {/* <Route path="/librarian/books" element={<LibrarianBooks />} />
            <Route path="/librarian/copies" element={<LibrarianCopies />} />
            <Route path="/librarian/loans" element={<LibrarianLoans />} />
            <Route path="/librarian/reservations" element={<LibrarianReservations />} />
            <Route path="/librarian/overdue" element={<LibrarianOverdue />} />
            <Route path="/librarian/fines" element={<LibrarianFines />} />
            <Route path="/librarian/reports" element={<LibrarianReports />} /> */}
          </Route>

          {/* ========== COUNSELOR ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["GUIDANCE_COUNSELOR", "ADMIN", "PRINCIPAL", "VICE_PRINCIPAL", "HOMEROOM_TEACHER"]} />}>
            <Route path="/counselor" element={<CounselorDashboard />} />
            <Route path="/counselor/dashboard" element={<CounselorDashboard />} />
            {/* <Route path="/counselor/cases" element={<CounselorCases />} />
            <Route path="/counselor/interventions" element={<CounselorInterventions />} />
            <Route path="/counselor/referrals" element={<CounselorReferrals />} />
            <Route path="/counselor/followups" element={<CounselorFollowups />} /> */}
          </Route>

          {/* ========== STUDENT ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["STUDENT"]} />}>
            <Route path="/student" element={<StudentDashboard />} />
            <Route path="/student/dashboard" element={<StudentDashboard />} />
            <Route path="/student/reports" element={<StudentReports />} />
            <Route path="/student/schedule" element={<StudentSchedule />} />
            <Route path="/student/fees" element={<StudentFees />} />
            <Route path="/student/communication" element={<StudentCommunication />} />
            <Route path="/student/profile" element={<StudentProfile />} />
            <Route path="/student/timetable" element={<StudentTimetable />} />
            <Route path="/student/attendance" element={<StudentAttendance />} />
            <Route path="/student/assignments" element={<StudentAssignments />} />
            <Route path="/student/examinations" element={<StudentExaminations />} />
            <Route path="/student/results" element={<StudentResults />} />
            <Route path="/student/report-cards" element={<StudentReportCards />} />
            <Route path="/student/transcript" element={<StudentTranscript />} />
            <Route path="/student/announcements" element={<StudentAnnouncements />} />
          </Route>

          {/* ========== PARENT ROUTES ========== */}
          <Route element={<ProtectedRoute allowedRoles={["PARENT"]} />}>
            <Route path="/parent" element={<ParentDashboard />} />
            <Route path="/parent/dashboard" element={<ParentDashboard />} />
            <Route path="/parent/children" element={<ParentChildren />} />
            <Route path="/parent/attendance" element={<ParentAttendance />} />
            <Route path="/parent/grades" element={<ParentGrades />} />
            <Route path="/parent/fees" element={<ParentFees />} />
            <Route path="/parent/reports" element={<ParentReports />} />
            <Route path="/parent/communication" element={<ParentCommunication />} />
            <Route path="/parent/results" element={<ParentResults />} />
            <Route path="/parent/assignments" element={<ParentAssignments />} />
            <Route path="/parent/report-cards" element={<ParentReportCards />} />
            <Route path="/parent/announcements" element={<ParentAnnouncements />} />
            <Route path="/parent/absence-requests" element={<ParentAbsenceRequests />} />
            <Route path="/parent/profile" element={<ParentProfile />} />
          </Route>

          {/* ========== COMMON ROUTES ========== */}
          <Route path="/profile" element={<Settings />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/search" element={<Search />} />

          {/* Role-based redirect for root dashboard */}
          <Route path="/dashboard" element={<RoleBasedRedirect />} />
          <Route path="/" element={<RoleBasedRedirect />} />
        </Route>
      </Route>

      {/* Unauthorized page */}
      <Route path="/unauthorized" element={<Unauthorized />} />

      {/* 404 page */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthInitializer>
          <AppRoutes />
        </AuthInitializer>
        <Toaster position="top-right" />
        <ReactQueryDevtools initialIsOpen={false} />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
