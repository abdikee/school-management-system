# Frontend Redesign Plan
## Ethiopian High School Management Information System

Based on SRS.md v1.0, SDD.md v1.0, task.md, and plan.md

---

## 1. Executive Summary

The current frontend implementation has significant gaps compared to the SRS and SDD requirements:

| Area | Current | Required (SRS/SDD) | Gap |
|------|---------|-------------------|-----|
| Roles | 5 roles | 16 roles | 11 missing |
| Admin screens | 8 | 25+ | 17+ missing |
| Teacher screens | 5 | 12+ | 7+ missing |
| Student screens | 4 | 10+ | 6+ missing |
| Parent screens | 5 | 10+ | 5+ missing |
| Specialized portals | 0 | 8+ | 8 missing |
| Module structure | Flat | Hierarchical per SDD | Complete restructure |

---

## 2. Role-Based Navigation Structure (per SDD Section 7.3, SRS Section 5.1)

### 2.1 Complete Role Matrix

| Role | Code | Portal Access | Key Responsibilities |
|------|------|---------------|---------------------|
| Super Administrator | SUPER_ADMIN | /super-admin/* | System config, backups, audit, integrations |
| Administrator | ADMIN | /admin/* | Users, roles, permissions, school settings |
| Principal | PRINCIPAL | /principal/* | Dashboard, approvals, oversight, reports |
| Vice Principal | VICE_PRINCIPAL | /vice-principal/* | Discipline, attendance monitoring, delegated approvals |
| Academic Director | ACADEMIC_DIRECTOR | /academic-director/* | Academic config, examinations, results, promotion |
| Registrar | REGISTRAR | /registrar/* | Admissions, enrollment, student records, guardians |
| Examination Coordinator | EXAM_COORDINATOR | /exam-coordinator/* | Exam schedules, marks submission monitoring |
| Department Head | DEPARTMENT_HEAD | /department-head/* | Department management, teacher assignments |
| Teacher | TEACHER | /teacher/* | Classes, attendance, marks, assignments |
| Homeroom Teacher | HOMEROOM_TEACHER | /homeroom-teacher/* | Class monitoring, attendance, parent communication |
| Accountant | ACCOUNTANT | /accountant/* | Fee config, invoices, discounts, refunds, reports |
| Cashier | CASHIER | /cashier/* | Payment recording, receipts |
| HR Officer | HR_OFFICER | /hr/* | Staff records, attendance, leave, payroll |
| Librarian | LIBRARIAN | /librarian/* | Books, loans, returns, fines |
| Guidance Counselor | GUIDANCE_COUNSELOR | /counselor/* | Counseling cases, referrals, follow-ups |
| Student | STUDENT | /student/* | Personal profile, timetable, results, assignments |
| Parent/Guardian | PARENT | /parent/* | Linked children, attendance, results, fees |

---

## 3. Required Screen Inventory (per SRS Section 12.3)

### 3.1 Authentication Screens
- [ ] Login
- [ ] Password Reset Request
- [ ] Password Reset
- [ ] Account Activation/Invitation Acceptance
- [ ] Student Self-Registration (public)

### 3.2 Super Admin Screens
- [ ] System Settings
- [ ] Backup & Restore Management
- [ ] Audit Log Viewer
- [ ] Integration Configuration (SMS, Email, Payment, Storage)
- [ ] System Health Monitoring

### 3.3 Admin Screens
- [ ] Admin Dashboard
- [ ] User Management (CRUD, roles, status)
- [ ] Role & Permission Management
- [ ] School Profile & Settings
- [ ] Academic Configuration (years, semesters, grades, sections, subjects, departments, streams)
- [ ] Timetable Management
- [ ] Teacher Assignments
- [ ] Attendance Oversight
- [ ] Grades Oversight
- [ ] Finance Oversight
- [ ] Communication Management
- [ ] Reports & Analytics
- [ ] Principal Oversight View
- [ ] Settings

### 3.4 Principal Screens
- [ ] Principal Dashboard (school metrics, alerts)
- [ ] Approval Queue (admissions, results, promotions, finance)
- [ ] School-wide Reports
- [ ] Staff & Student Performance Monitoring
- [ ] Financial Policy Approval
- [ ] Activity Oversight

### 3.5 Academic Director Screens
- [ ] Academic Director Dashboard
- [ ] Academic Year & Semester Configuration
- [ ] Grade, Section, Subject Management
- [ ] Department & Stream Configuration
- [ ] Examination Management
- [ ] Marks Submission Monitoring
- [ ] Results Review & Approval
- [ ] Promotion Preparation
- [ ] Grading & Promotion Policy Editor

### 3.6 Registrar Screens
- [ ] Registrar Dashboard
- [ ] Admission Applications List & Review
- [ ] Student Registration & Profile Management
- [ ] Enrollment Management
- [ ] Transfer & Withdrawal Processing
- [ ] Guardian Management & Verification
- [ ] Student Documents
- [ ] Admission Statistics

### 3.7 Examination Coordinator Screens
- [ ] Examination Dashboard
- [ ] Examination Creation & Scheduling
- [ ] Exam Attendance Monitoring
- [ ] Marks Submission Status
- [ ] Examination Completion Validation

### 3.8 Department Head Screens
- [ ] Department Dashboard
- [ ] Subject Management
- [ ] Teacher Assignment Review
- [ ] Teacher Performance Monitoring
- [ ] Subject Results Review
- [ ] Departmental Reports

### 3.9 Teacher Screens
- [ ] Teacher Dashboard (assigned classes, today's timetable)
- [ ] My Classes & Subjects
- [ ] Attendance Marking
- [ ] Assessment & Marks Entry (draft/submit)
- [ ] Assignments & Homework Management
- [ ] Student Progress View
- [ ] Teacher Reports
- [ ] Communication (announcements, messages)

### 3.10 Homeroom Teacher Screens
- [ ] Homeroom Dashboard
- [ ] Class Attendance Overview
- [ ] Student Overall Performance
- [ ] Student Comments
- [ ] Parent Communication
- [ ] Referral Management

### 3.11 Accountant Screens
- [ ] Accountant Dashboard
- [ ] Fee Structure Configuration
- [ ] Invoice Generation & Management
- [ ] Discount & Scholarship Approval
- [ ] Refund & Reversal Approval
- [ ] Financial Reports
- [ ] Reconciliation

### 3.12 Cashier Screens
- [ ] Cashier Dashboard
- [ ] Payment Recording
- [ ] Receipt Generation & Printing
- [ ] Invoice Balance Lookup
- [ ] Daily Collection Report

### 3.13 HR Officer Screens
- [ ] Employee Records
- [ ] Staff Attendance
- [ ] Leave Requests & Approval
- [ ] Payroll Records (if enabled)

### 3.14 Librarian Screens
- [ ] Library Dashboard
- [ ] Book & Copy Management
- [ ] Issue & Return Processing
- [ ] Reservations & Overdue Tracking
- [ ] Fine Management
- [ ] Borrowing Reports

### 3.15 Guidance Counselor Screens
- [ ] Counseling Dashboard
- [ ] Case Management
- [ ] Intervention Records
- [ ] Referral Workflow
- [ ] Follow-up Tracking

### 3.16 Student Screens
- [ ] Student Dashboard
- [ ] Profile (read-only mostly)
- [ ] Timetable
- [ ] Attendance History
- [ ] Assignments & Submissions
- [ ] Examination Schedule
- [ ] Published Results
- [ ] Report Cards
- [ ] Fee Balance & Payments
- [ ] Announcements & Notifications
- [ ] Communication

### 3.17 Parent Screens
- [ ] Parent Dashboard
- [ ] Children Selector (verified only)
- [ ] Child Attendance
- [ ] Child Results (published only)
- [ ] Child Assignments
- [ ] Child Fee Balance & Receipts
- [ ] Child Report Cards
- [ ] School Announcements
- [ ] Absence Explanation Submission
- [ ] Contact Information Update (pending verification)

---

## 4. Frontend Architecture Restructure (per SDD Section 6.1)

### 4.1 New Directory Structure

```
frontend/src/
├── main.tsx
├── App.tsx
├── index.css
├── styles/
│   └── globals.css
├── services/
│   └── api.ts              # All API calls, TanStack Query integration
├── context/
│   └── AuthContext.tsx     # Authentication state, tokens, user profile
├── hooks/
│   ├── useAuth.ts
│   ├── useAcademic.ts
│   ├── useUsers.ts
│   ├── useReports.ts
│   ├── useCommunication.ts
│   ├── useFinance.ts
│   ├── useAttendance.ts
│   ├── useGrades.ts
│   ├── useAdmissions.ts
│   ├── useTimetable.ts
│   ├── useLibrary.ts
│   ├── useHR.ts
│   ├── useDiscipline.ts
│   ├── useCounseling.ts
│   ├── useInventory.ts
│   ├── useCalendar.ts
│   ├── useNotifications.ts
│   └── useToast.ts
├── types/
│   └── api.ts              # All TypeScript interfaces (extend from current)
├── layouts/
│   ├── AuthLayout.tsx
│   ├── MainLayout.tsx
│   ├── admin/
│   │   └── AdminLayout.tsx
│   ├── principal/
│   │   └── PrincipalLayout.tsx
│   ├── academic-director/
│   │   └── AcademicDirectorLayout.tsx
│   ├── registrar/
│   │   └── RegistrarLayout.tsx
│   ├── exam-coordinator/
│   │   └── ExamCoordinatorLayout.tsx
│   ├── department-head/
│   │   └── DepartmentHeadLayout.tsx
│   ├── teacher/
│   │   └── TeacherLayout.tsx
│   ├── homeroom-teacher/
│   │   └── HomeroomTeacherLayout.tsx
│   ├── accountant/
│   │   └── AccountantLayout.tsx
│   ├── cashier/
│   │   └── CashierLayout.tsx
│   ├── hr/
│   │   └── HrLayout.tsx
│   ├── librarian/
│   │   └── LibrarianLayout.tsx
│   ├── counselor/
│   │   └── CounselorLayout.tsx
│   ├── student/
│   │   └── StudentLayout.tsx
│   └── parent/
│       └── ParentLayout.tsx
├── components/
│   ├── layout/
│   │   ├── Sidebar.tsx
│   │   ├── Header.tsx
│   │   ├── Breadcrumb.tsx
│   │   ├── PageHeader.tsx
│   │   └── RoleBadge.tsx
│   ├── ui/                 # shadcn/ui components (keep existing)
│   ├── forms/
│   │   ├── FormField.tsx
│   │   ├── FormSelect.tsx
│   │   ├── FormDatePicker.tsx
│   │   ├── FormFileUpload.tsx
│   │   ├── FormEditor.tsx
│   │   └── ValidationMessage.tsx
│   ├── tables/
│   │   ├── DataTable.tsx
│   │   ├── TableColumn.tsx
│   │   ├── TableActions.tsx
│   │   ├── TablePagination.tsx
│   │   └── TableFilters.tsx
│   ├── charts/
│   │   ├── BarChart.tsx
│   │   ├── LineChart.tsx
│   │   ├── PieChart.tsx
│   │   ├── StatCard.tsx
│   │   └── TrendChart.tsx
│   └── feedback/
│       ├── LoadingState.tsx
│       ├── EmptyState.tsx
│       ├── ErrorState.tsx
│       ├── SuccessToast.tsx
│       ├── ConfirmDialog.tsx
│       └── StatusBadge.tsx
├── pages/
│   ├── auth/
│   │   ├── Login.tsx
│   │   ├── ForgotPassword.tsx
│   │   ├── ResetPassword.tsx
│   │   ├── AcceptInvitation.tsx
│   │   └── StudentRegistration.tsx
│   ├── admin/
│   │   ├── Dashboard.tsx
│   │   ├── Users.tsx
│   │   ├── RolesPermissions.tsx
│   │   ├── SchoolSettings.tsx
│   │   ├── AcademicYears.tsx
│   │   ├── Semesters.tsx
│   │   ├── GradeLevels.tsx
│   │   ├── Sections.tsx
│   │   ├── Subjects.tsx
│   │   ├── Departments.tsx
│   │   ├── Streams.tsx
│   │   ├── Classes.tsx
│   │   ├── Timetable.tsx
│   │   ├── TeacherAssignments.tsx
│   │   ├── Attendance.tsx
│   │   ├── Grades.tsx
│   │   ├── Finance.tsx
│   │   ├── Communication.tsx
│   │   ├── Reports.tsx
│   │   ├── PrincipalOversight.tsx
│   │   └── Settings.tsx
│   ├── principal/
│   │   ├── Dashboard.tsx
│   │   ├── ApprovalQueue.tsx
│   │   ├── SchoolReports.tsx
│   │   ├── StaffMonitoring.tsx
│   │   ├── StudentMonitoring.tsx
│   │   ├── FinancialApprovals.tsx
│   │   └── ActivityOversight.tsx
│   ├── academic-director/
│   │   ├── Dashboard.tsx
│   │   ├── AcademicConfiguration.tsx
│   │   ├── Examinations.tsx
│   │   ├── MarksMonitoring.tsx
│   │   ├── ResultsApproval.tsx
│   │   ├── PromotionPreparation.tsx
│   │   ├── GradingPolicies.tsx
│   │   └── PromotionPolicies.tsx
│   ├── registrar/
│   │   ├── Dashboard.tsx
│   │   ├── Admissions.tsx
│   │   ├── Students.tsx
│   │   ├── Enrollment.tsx
│   │   ├── TransfersWithdrawals.tsx
│   │   ├── Guardians.tsx
│   │   ├── Documents.tsx
│   │   └── Statistics.tsx
│   ├── exam-coordinator/
│   │   ├── Dashboard.tsx
│   │   ├── Examinations.tsx
│   │   ├── Schedules.tsx
│   │   ├── Attendance.tsx
│   │   ├── MarksStatus.tsx
│   │   └── Validation.tsx
│   ├── department-head/
│   │   ├── Dashboard.tsx
│   │   ├── Subjects.tsx
│   │   ├── TeacherAssignments.tsx
│   │   ├── TeacherPerformance.tsx
│   │   ├── SubjectResults.tsx
│   │   └── Reports.tsx
│   ├── teacher/
│   │   ├── Dashboard.tsx
│   │   ├── Classes.tsx
│   │   ├── Attendance.tsx
│   │   ├── Assessments.tsx
│   │   ├── MarksEntry.tsx
│   │   ├── Assignments.tsx
│   │   ├── StudentProgress.tsx
│   │   ├── Reports.tsx
│   │   └── Communication.tsx
│   ├── homeroom-teacher/
│   │   ├── Dashboard.tsx
│   │   ├── ClassAttendance.tsx
│   │   ├── StudentPerformance.tsx
│   │   ├── StudentComments.tsx
│   │   ├── ParentCommunication.tsx
│   │   └── Referrals.tsx
│   ├── accountant/
│   │   ├── Dashboard.tsx
│   │   ├── FeeStructures.tsx
│   │   ├── Invoices.tsx
│   │   ├── DiscountsScholarships.tsx
│   │   ├── RefundsReversals.tsx
│   │   ├── Reconciliation.tsx
│   │   └── Reports.tsx
│   ├── cashier/
│   │   ├── Dashboard.tsx
│   │   ├── Payments.tsx
│   │   ├── Receipts.tsx
│   │   ├── InvoiceLookup.tsx
│   │   └── DailyReport.tsx
│   ├── hr/
│   │   ├── Dashboard.tsx
│   │   ├── Employees.tsx
│   │   ├── Attendance.tsx
│   │   ├── Leave.tsx
│   │   └── Payroll.tsx
│   ├── librarian/
│   │   ├── Dashboard.tsx
│   │   ├── Books.tsx
│   │   ├── Copies.tsx
│   │   ├── Loans.tsx
│   │   ├── Reservations.tsx
│   │   ├── Overdue.tsx
│   │   ├── Fines.tsx
│   │   └── Reports.tsx
│   ├── counselor/
│   │   ├── Dashboard.tsx
│   │   ├── Cases.tsx
│   │   ├── Interventions.tsx
│   │   ├── Referrals.tsx
│   │   └── FollowUps.tsx
│   ├── student/
│   │   ├── Dashboard.tsx
│   │   ├── Profile.tsx
│   │   ├── Timetable.tsx
│   │   ├── Attendance.tsx
│   │   ├── Assignments.tsx
│   │   ├── Examinations.tsx
│   │   ├── Results.tsx
│   │   ├── ReportCards.tsx
│   │   ├── Fees.tsx
│   │   ├── Announcements.tsx
│   │   └── Communication.tsx
│   └── parent/
│       ├── Dashboard.tsx
│       ├── Children.tsx
│       ├── Attendance.tsx
│       ├── Results.tsx
│       ├── Assignments.tsx
│       ├── ReportCards.tsx
│       ├── Fees.tsx
│       ├── Announcements.tsx
│       ├── AbsenceRequests.tsx
│       └── Profile.tsx
└── lib/
    └── utils.ts
```

---

## 5. Implementation Phases

### Phase 1: Foundation & Architecture (Week 1-2)
- [ ] Restructure directory layout per SDD
- [ ] Create base layout components (MainLayout, AuthLayout, role-specific layouts)
- [ ] Update routing in App.tsx with role-based route guards
- [ ] Create reusable UI components (DataTable, FormField, charts, feedback)
- [ ] Extend types/api.ts with all SRS entities
- [ ] Update services/api.ts with all required endpoints
- [ ] Create role-specific sidebar navigation

### Phase 2: Admin Portal (Week 2-3)
- [ ] Admin Dashboard with metrics
- [ ] User Management (CRUD, roles, permissions)
- [ ] School Settings
- [ ] Academic Configuration (years, semesters, grades, sections, subjects, departments, streams, classes)
- [ ] Timetable Editor
- [ ] Teacher Assignments
- [ ] Attendance Oversight
- [ ] Grades Oversight
- [ ] Finance Oversight
- [ ] Communication Management
- [ ] Reports & Analytics
- [ ] Principal Oversight
- [ ] Settings

### Phase 3: Principal Portal (Week 3)
- [ ] Principal Dashboard
- [ ] Approval Queue
- [ ] School Reports
- [ ] Staff/Student Monitoring
- [ ] Financial Approvals
- [ ] Activity Oversight

### Phase 4: Academic Director Portal (Week 3-4)
- [ ] Academic Director Dashboard
- [ ] Academic Configuration
- [ ] Examinations
- [ ] Marks Monitoring
- [ ] Results Approval
- [ ] Promotion Preparation
- [ ] Grading/Promotion Policies

### Phase 5: Registrar Portal (Week 4)
- [ ] Registrar Dashboard
- [ ] Admissions Workflow
- [ ] Student Management
- [ ] Enrollment
- [ ] Transfers/Withdrawals
- [ ] Guardians
- [ ] Documents
- [ ] Statistics

### Phase 6: Examination Coordinator Portal (Week 4)
- [ ] Dashboard
- [ ] Examinations & Schedules
- [ ] Attendance
- [ ] Marks Status
- [ ] Validation

### Phase 7: Department Head Portal (Week 4-5)
- [ ] Dashboard
- [ ] Subjects
- [ ] Teacher Assignments
- [ ] Teacher Performance
- [ ] Subject Results
- [ ] Reports

### Phase 8: Teacher Portal (Week 5)
- [ ] Dashboard
- [ ] Classes & Subjects
- [ ] Attendance
- [ ] Assessments & Marks Entry (draft/submit)
- [ ] Assignments
- [ ] Student Progress
- [ ] Reports
- [ ] Communication

### Phase 9: Homeroom Teacher Portal (Week 5)
- [ ] Dashboard
- [ ] Class Attendance
- [ ] Student Performance
- [ ] Student Comments
- [ ] Parent Communication
- [ ] Referrals

### Phase 10: Finance Portals (Week 5-6)
- [ ] Accountant Dashboard & Full Finance Workspace
- [ ] Cashier Dashboard & Payment/Receipt Flow

### Phase 11: HR, Library, Counseling (Week 6)
- [ ] HR Officer Portal
- [ ] Librarian Portal
- [ ] Guidance Counselor Portal

### Phase 12: Student & Parent Portals (Week 6-7)
- [ ] Student Portal (10 screens)
- [ ] Parent Portal (10 screens)

### Phase 13: Cross-Cutting Features (Week 7)
- [ ] Notifications Center (all roles)
- [ ] Global Search
- [ ] Announcements
- [ ] Messaging
- [ ] Calendar Integration
- [ ] Document Upload/Download
- [ ] Report Card PDF Generation
- [ ] Receipt PDF Generation
- [ ] Export Functionality (CSV, PDF, XLSX)

### Phase 14: Testing & Polish (Week 7-8)
- [ ] Unit tests for hooks and components
- [ ] Integration tests for critical workflows
- [ ] E2E tests for key user journeys
- [ ] Accessibility audit
- [ ] Responsive design verification
- [ ] Performance optimization
- [ ] Security review

---

## 6. Key Technical Decisions

### 6.1 State Management
- **Authentication**: AuthContext + localStorage (existing)
- **Server State**: TanStack Query (existing)
- **Form State**: React Hook Form + Zod (existing)
- **Local UI State**: React useState/useReducer

### 6.2 API Layer
- Single `services/api.ts` with all endpoints
- TanStack Query hooks in `hooks/use*.ts`
- Automatic query invalidation after mutations
- Consistent error handling with toast notifications

### 6.3 Routing & Guards
- PublicRoute for auth pages
- ProtectedRoute with RoleGuard for all protected routes
- Role-based redirect to appropriate dashboard
- Unauthorized page for forbidden access

### 6.4 Design System
- Green theme (primary: school green, secondary: emerald/sage)
- shadcn/ui components as base
- Glass surfaces, accessible labels
- Responsive: mobile-first, sidebar collapses < 1024px
- Loading, empty, error, success states on every page
- Confirmation dialogs for destructive actions

### 6.5 Data Scope Enforcement (Frontend)
- Frontend guards improve UX only
- **All authorization enforced by backend**
- Role-specific API hooks filter data appropriately
- Parent portal: child selector only shows verified links
- Teacher portal: only assigned classes/subjects
- Student portal: only own data

---

## 7. Migration Strategy

### 7.1 Incremental Approach
1. Create new directory structure alongside existing
2. Build new layouts and routing
3. Migrate one portal at a time (admin → principal → academic-director → registrar → teacher → student → parent → specialized)
4. Keep existing pages functional during migration
5. Switch over route by route
6. Remove old code after verification

### 7.2 Backward Compatibility
- Maintain existing API contracts
- Extend types/api.ts (don't break existing interfaces)
- Use feature flags for gradual rollout if needed

---

## 8. Acceptance Criteria (per SRS Section 17 & SDD Section 24)

Each screen must have:
- [ ] Loading state
- [ ] Empty state
- [ ] Error state with retry
- [ ] Success feedback after mutations
- [ ] Responsive design (mobile, tablet, desktop)
- [ ] Accessible labels and keyboard navigation
- [ ] Confirmation for destructive actions
- [ ] Proper role-based visibility
- [ ] Backend-enforced authorization (verified via integration tests)

---

## 9. Dependencies on Backend

The following backend work must be complete or in progress:
- [ ] All 16 roles implemented in User model
- [ ] Permission keys system (domain.action format)
- [ ] Parent-child relationship verification
- [ ] Teacher assignment scope checks
- [ ] Student self-scope enforcement
- [ ] Admission workflow endpoints
- [ ] Examination lifecycle endpoints
- [ ] Results approval/publication endpoints
- [ ] Promotion workflow endpoints
- [ ] Finance receipts, refunds, reversals
- [ ] Library, HR, Discipline, Counseling, Inventory, Calendar endpoints
- [ ] Notification preferences and delivery
- [ ] PDF generation for report cards and receipts
- [ ] Export endpoints (CSV, XLSX)

---

## 10. Success Metrics

| Metric | Target |
|--------|--------|
| All 16 roles have functional portals | 100% |
| All SRS Section 12.3 screens implemented | 100% |
| All AT-001 through AT-058 acceptance tests pass | 100% |
| Zero critical/high security defects | 0 |
| Page load time < 3s (NFR-001) | ✓ |
| Dashboard load time < 4s (NFR-003) | ✓ |
| Mobile responsive on all screens | 100% |
| Accessibility (WCAG 2.1 AA) | Compliant |

---

## 11. Next Steps

1. **Immediate**: Create new directory structure and base layouts
2. **Week 1**: Implement routing, role guards, and admin portal foundation
3. **Week 2**: Complete admin portal and start principal/academic-director
4. **Week 3**: Complete specialized admin portals (registrar, exam-coordinator, dept-head)
5. **Week 4**: Complete teacher portals
6. **Week 5**: Complete finance portals and HR/Library/Counseling
7. **Week 6**: Complete student and parent portals
8. **Week 7**: Cross-cutting features and integration
9. **Week 8**: Testing, polish, and documentation

---

*Document Version: 1.0*
*Created: 2026-11-19*
*Based on: SRS.md v1.0, SDD.md v1.0, task.md, plan.md*