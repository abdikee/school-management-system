import { useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { ChevronRight, Home } from "lucide-react";

const routeLabels: Record<string, string> = {
  "/": "Dashboard",
  "/super-admin": "Super Admin",
  "/super-admin/settings": "System Settings",
  "/super-admin/backups": "Backup & Restore",
  "/super-admin/audit": "Audit Logs",
  "/super-admin/integrations": "Integrations",
  "/super-admin/health": "System Health",
  "/admin": "Admin",
  "/admin/users": "User Management",
  "/admin/roles-permissions": "Roles & Permissions",
  "/admin/school": "School Settings",
  "/admin/academic": "Academic Configuration",
  "/admin/academic/years": "Academic Years",
  "/admin/academic/semesters": "Semesters",
  "/admin/academic/grade-levels": "Grade Levels",
  "/admin/academic/sections": "Sections",
  "/admin/academic/subjects": "Subjects",
  "/admin/academic/departments": "Departments",
  "/admin/academic/streams": "Streams",
  "/admin/academic/classes": "Classes",
  "/admin/timetable": "Timetable",
  "/admin/teacher-assignments": "Teacher Assignments",
  "/admin/attendance": "Attendance",
  "/admin/grades": "Grades",
  "/admin/finance": "Finance",
  "/admin/communication": "Communication",
  "/admin/reports": "Reports",
  "/admin/principal-oversight": "Principal Oversight",
  "/admin/settings": "Settings",
  "/principal": "Principal",
  "/principal/approvals": "Approval Queue",
  "/principal/reports": "School Reports",
  "/principal/staff": "Staff Monitoring",
  "/principal/students": "Student Monitoring",
  "/principal/finance": "Financial Approvals",
  "/principal/activity": "Activity Oversight",
  "/vice-principal": "Vice Principal",
  "/vice-principal/discipline": "Discipline",
  "/vice-principal/attendance": "Attendance Monitoring",
  "/vice-principal/approvals": "Delegated Approvals",
  "/academic-director": "Academic Director",
  "/academic-director/config": "Academic Configuration",
  "/academic-director/examinations": "Examinations",
  "/academic-director/marks": "Marks Monitoring",
  "/academic-director/results": "Results Approval",
  "/academic-director/promotion": "Promotion Preparation",
  "/academic-director/grading-policies": "Grading Policies",
  "/academic-director/promotion-policies": "Promotion Policies",
  "/registrar": "Registrar",
  "/registrar/admissions": "Admissions",
  "/registrar/students": "Students",
  "/registrar/enrollment": "Enrollment",
  "/registrar/transfers": "Transfers & Withdrawals",
  "/registrar/guardians": "Guardians",
  "/registrar/documents": "Documents",
  "/registrar/statistics": "Statistics",
  "/exam-coordinator": "Examination Coordinator",
  "/exam-coordinator/examinations": "Examinations",
  "/exam-coordinator/schedules": "Schedules",
  "/exam-coordinator/attendance": "Attendance",
  "/exam-coordinator/marks-status": "Marks Status",
  "/exam-coordinator/validation": "Validation",
  "/department-head": "Department Head",
  "/department-head/subjects": "Subjects",
  "/department-head/assignments": "Teacher Assignments",
  "/department-head/performance": "Teacher Performance",
  "/department-head/results": "Subject Results",
  "/department-head/reports": "Reports",
  "/teacher": "Teacher",
  "/teacher/classes": "My Classes",
  "/teacher/attendance": "Attendance",
  "/teacher/assessments": "Assessments",
  "/teacher/marks": "Marks Entry",
  "/teacher/assignments": "Assignments",
  "/teacher/progress": "Student Progress",
  "/teacher/reports": "Reports",
  "/teacher/communication": "Communication",
  "/homeroom-teacher": "Homeroom Teacher",
  "/homeroom-teacher/attendance": "Class Attendance",
  "/homeroom-teacher/performance": "Student Performance",
  "/homeroom-teacher/comments": "Student Comments",
  "/homeroom-teacher/parents": "Parent Communication",
  "/homeroom-teacher/referrals": "Referrals",
  "/accountant": "Accountant",
  "/accountant/fee-structures": "Fee Structures",
  "/accountant/invoices": "Invoices",
  "/accountant/discounts": "Discounts & Scholarships",
  "/accountant/refunds": "Refunds & Reversals",
  "/accountant/reconciliation": "Reconciliation",
  "/accountant/reports": "Reports",
  "/cashier": "Cashier",
  "/cashier/payments": "Payments",
  "/cashier/receipts": "Receipts",
  "/cashier/lookup": "Invoice Lookup",
  "/cashier/daily-report": "Daily Report",
  "/hr": "HR",
  "/hr/employees": "Employees",
  "/hr/attendance": "Attendance",
  "/hr/leave": "Leave",
  "/hr/payroll": "Payroll",
  "/librarian": "Librarian",
  "/librarian/books": "Books",
  "/librarian/copies": "Copies",
  "/librarian/loans": "Loans",
  "/librarian/reservations": "Reservations",
  "/librarian/overdue": "Overdue",
  "/librarian/fines": "Fines",
  "/librarian/reports": "Reports",
  "/counselor": "Guidance Counselor",
  "/counselor/cases": "Cases",
  "/counselor/interventions": "Interventions",
  "/counselor/referrals": "Referrals",
  "/counselor/followups": "Follow-ups",
  "/student": "Student",
  "/student/profile": "Profile",
  "/student/timetable": "Timetable",
  "/student/attendance": "Attendance",
  "/student/assignments": "Assignments",
  "/student/examinations": "Examinations",
  "/student/results": "Results",
  "/student/report-cards": "Report Cards",
  "/student/fees": "Fees",
  "/student/announcements": "Announcements",
  "/student/communication": "Communication",
  "/parent": "Parent",
  "/parent/children": "Children",
  "/parent/attendance": "Attendance",
  "/parent/results": "Results",
  "/parent/assignments": "Assignments",
  "/parent/report-cards": "Report Cards",
  "/parent/fees": "Fees",
  "/parent/announcements": "Announcements",
  "/parent/absence-requests": "Absence Requests",
  "/parent/profile": "Profile",
  "/login": "Login",
  "/forgot-password": "Forgot Password",
  "/reset-password": "Reset Password",
  "/accept-invitation": "Accept Invitation",
  "/register": "Register",
  "/profile": "Profile",
  "/settings": "Settings",
  "/notifications": "Notifications",
};

export function Breadcrumb() {
  const location = useLocation();

  const getBreadcrumbs = () => {
    const pathnames = location.pathname.split("/").filter(Boolean);
    const breadcrumbs = [{ label: "Home", href: "/" }];

    let currentPath = "";
    for (const segment of pathnames) {
      currentPath += `/${segment}`;
      const label = routeLabels[currentPath] || segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, " ");
      breadcrumbs.push({ label, href: currentPath });
    }

    return breadcrumbs;
  };

  const breadcrumbs = getBreadcrumbs();

  if (breadcrumbs.length <= 1) return null;

  return (
    <nav className="mb-4" aria-label="Breadcrumb">
      <ol className="flex items-center gap-2 text-sm">
        {breadcrumbs.map((crumb, index) => (
          <li key={crumb.href} className="flex items-center gap-2">
            {index > 0 && (
              <ChevronRight className="h-4 w-4 text-gray-400 flex-shrink-0" aria-hidden="true" />
            )}
            {index === breadcrumbs.length - 1 ? (
              <span className="font-medium text-gray-900 dark:text-white" aria-current="page">
                {crumb.label}
              </span>
            ) : (
              <a
                href={crumb.href}
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
              >
                {crumb.label}
              </a>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}