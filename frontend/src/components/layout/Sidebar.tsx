import { ReactNode, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Users,
  Settings,
  GraduationCap,
  Calendar,
  BookOpen,
  UserPlus,
  FileText,
  BarChart3,
  Bell,
  MessageSquare,
  CreditCard,
  Receipt,
  Building2,
  Award,
  ClipboardList,
  UserCheck,
  Archive,
  Shield,
  Library,
  HeartPulse,
  Briefcase,
  UserCog,
  HelpCircle,
  Menu,
  X,
  ChevronRight,
  ChevronDown,
  Home,
  User,
  Users as UsersIcon,
  Book,
  DollarSign,
  Clipboard,
  AlertTriangle,
  TrendingUp,
  Mail,
  Search,
  Grid,
  MoreHorizontal,
} from "lucide-react";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  role: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: ReactNode;
  roles: string[];
  children?: NavItem[];
  badge?: string;
}

function renderNavItem(
  item: NavItem,
  isChild: boolean,
  isActive: (href: string) => boolean,
  hasActiveChild: (item: NavItem) => boolean,
  onClose: () => void
) {
  const active = isActive(item.href);
  const activeChild = hasActiveChild(item);

  return (
    <NavLink
      key={item.href}
      to={item.href}
      onClick={onClose}
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
        isChild ? "pl-8" : "",
        active || activeChild
          ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
          : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
      )}
      aria-current={active ? "page" : undefined}
    >
      <span className="flex-shrink-0" aria-hidden="true">{item.icon}</span>
      <span className="flex-1 truncate">{item.label}</span>
      {item.badge && (
        <span className="flex-shrink-0 px-2 py-0.5 text-xs font-medium bg-green-100 text-green-700 rounded-full dark:bg-green-900/30 dark:text-green-300">
          {item.badge}
        </span>
      )}
      {item.children && !isChild && (
        <ChevronRight
          className={cn(
            "flex-shrink-0 h-4 w-4 transition-transform",
            activeChild ? "rotate-90" : ""
          )}
          aria-hidden="true"
        />
      )}
    </NavLink>
  );
}

const navigationConfig: Record<string, NavItem[]> = {
  SUPER_ADMIN: [
    { label: "Dashboard", href: "/super-admin", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["SUPER_ADMIN"] },
    { label: "User Management", href: "/super-admin/users", icon: <UsersIcon className="h-5 w-5" />, roles: ["SUPER_ADMIN"] },
    { label: "Roles & Permissions", href: "/super-admin/roles-permissions", icon: <Shield className="h-5 w-5" />, roles: ["SUPER_ADMIN"] },
    { label: "System Settings", href: "/super-admin/settings", icon: <Settings className="h-5 w-5" />, roles: ["SUPER_ADMIN"] },
    { label: "Backup & Restore", href: "/super-admin/backups", icon: <Archive className="h-5 w-5" />, roles: ["SUPER_ADMIN"] },
    { label: "Audit Logs", href: "/super-admin/audit", icon: <Shield className="h-5 w-5" />, roles: ["SUPER_ADMIN"] },
    { label: "Integrations", href: "/super-admin/integrations", icon: <MoreHorizontal className="h-5 w-5" />, roles: ["SUPER_ADMIN"] },
    { label: "System Health", href: "/super-admin/health", icon: <HeartPulse className="h-5 w-5" />, roles: ["SUPER_ADMIN"] },
  ],
  ADMIN: [
    { label: "Dashboard", href: "/admin", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "User Management", href: "/admin/users", icon: <UsersIcon className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Roles & Permissions", href: "/admin/roles-permissions", icon: <Shield className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "School Settings", href: "/admin/school", icon: <Building2 className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Academic Years", href: "/admin/academic-years", icon: <Calendar className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Semesters", href: "/admin/semesters", icon: <Calendar className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Grade Levels", href: "/admin/grade-levels", icon: <Award className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Sections", href: "/admin/sections", icon: <ClipboardList className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Subjects", href: "/admin/subjects", icon: <BookOpen className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Departments", href: "/admin/departments", icon: <Building2 className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Streams", href: "/admin/streams", icon: <UserCheck className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Classes", href: "/admin/classes", icon: <UsersIcon className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Timetable", href: "/admin/timetable", icon: <Calendar className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Teacher Assignments", href: "/admin/teacher-assignments", icon: <UserPlus className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Attendance", href: "/admin/attendance", icon: <ClipboardList className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Grades", href: "/admin/grades", icon: <Award className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Finance", href: "/admin/finance", icon: <DollarSign className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Communication", href: "/admin/communication", icon: <MessageSquare className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Reports", href: "/admin/reports", icon: <BarChart3 className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Principal Oversight", href: "/admin/principal-oversight", icon: <UserCog className="h-5 w-5" />, roles: ["ADMIN"] },
    { label: "Settings", href: "/admin/settings", icon: <Settings className="h-5 w-5" />, roles: ["ADMIN"] },
  ],
  PRINCIPAL: [
    { label: "Dashboard", href: "/principal", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["PRINCIPAL"] },
    { label: "Approval Queue", href: "/principal/approvals", icon: <ClipboardList className="h-5 w-5" />, roles: ["PRINCIPAL"] },
    { label: "School Reports", href: "/principal/reports", icon: <BarChart3 className="h-5 w-5" />, roles: ["PRINCIPAL"] },
    { label: "Staff Monitoring", href: "/principal/staff", icon: <UsersIcon className="h-5 w-5" />, roles: ["PRINCIPAL"] },
    { label: "Student Monitoring", href: "/principal/students", icon: <GraduationCap className="h-5 w-5" />, roles: ["PRINCIPAL"] },
    { label: "Financial Approvals", href: "/principal/finance", icon: <DollarSign className="h-5 w-5" />, roles: ["PRINCIPAL"] },
    { label: "Activity Oversight", href: "/principal/activity", icon: <TrendingUp className="h-5 w-5" />, roles: ["PRINCIPAL"] },
  ],
  VICE_PRINCIPAL: [
    { label: "Dashboard", href: "/vice-principal", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["VICE_PRINCIPAL"] },
    { label: "Discipline", href: "/vice-principal/discipline", icon: <AlertTriangle className="h-5 w-5" />, roles: ["VICE_PRINCIPAL"] },
    { label: "Attendance Monitoring", href: "/vice-principal/attendance", icon: <ClipboardList className="h-5 w-5" />, roles: ["VICE_PRINCIPAL"] },
    { label: "Delegated Approvals", href: "/vice-principal/approvals", icon: <UserCheck className="h-5 w-5" />, roles: ["VICE_PRINCIPAL"] },
  ],
  ACADEMIC_DIRECTOR: [
    { label: "Dashboard", href: "/academic-director", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["ACADEMIC_DIRECTOR"] },
    { label: "Academic Configuration", href: "/academic-director/config", icon: <GraduationCap className="h-5 w-5" />, roles: ["ACADEMIC_DIRECTOR"] },
    { label: "Examinations", href: "/academic-director/examinations", icon: <ClipboardList className="h-5 w-5" />, roles: ["ACADEMIC_DIRECTOR"] },
    { label: "Marks Monitoring", href: "/academic-director/marks", icon: <Award className="h-5 w-5" />, roles: ["ACADEMIC_DIRECTOR"] },
    { label: "Results Approval", href: "/academic-director/results", icon: <FileText className="h-5 w-5" />, roles: ["ACADEMIC_DIRECTOR"] },
    { label: "Promotion Preparation", href: "/academic-director/promotion", icon: <UserCheck className="h-5 w-5" />, roles: ["ACADEMIC_DIRECTOR"] },
    { label: "Grading Policies", href: "/academic-director/grading-policies", icon: <Settings className="h-5 w-5" />, roles: ["ACADEMIC_DIRECTOR"] },
    { label: "Promotion Policies", href: "/academic-director/promotion-policies", icon: <Settings className="h-5 w-5" />, roles: ["ACADEMIC_DIRECTOR"] },
  ],
  REGISTRAR: [
    { label: "Dashboard", href: "/registrar", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["REGISTRAR"] },
    { label: "Admissions", href: "/registrar/admissions", icon: <UserPlus className="h-5 w-5" />, roles: ["REGISTRAR"] },
    { label: "Students", href: "/registrar/students", icon: <GraduationCap className="h-5 w-5" />, roles: ["REGISTRAR"] },
    { label: "Enrollment", href: "/registrar/enrollment", icon: <UserCheck className="h-5 w-5" />, roles: ["REGISTRAR"] },
    { label: "Transfers & Withdrawals", href: "/registrar/transfers", icon: <Archive className="h-5 w-5" />, roles: ["REGISTRAR"] },
    { label: "Guardians", href: "/registrar/guardians", icon: <UsersIcon className="h-5 w-5" />, roles: ["REGISTRAR"] },
    { label: "Documents", href: "/registrar/documents", icon: <FileText className="h-5 w-5" />, roles: ["REGISTRAR"] },
    { label: "Statistics", href: "/registrar/statistics", icon: <BarChart3 className="h-5 w-5" />, roles: ["REGISTRAR"] },
  ],
  EXAM_COORDINATOR: [
    { label: "Dashboard", href: "/exam-coordinator", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["EXAM_COORDINATOR"] },
    { label: "Examinations", href: "/exam-coordinator/examinations", icon: <ClipboardList className="h-5 w-5" />, roles: ["EXAM_COORDINATOR"] },
    { label: "Schedules", href: "/exam-coordinator/schedules", icon: <Calendar className="h-5 w-5" />, roles: ["EXAM_COORDINATOR"] },
    { label: "Attendance", href: "/exam-coordinator/attendance", icon: <UserCheck className="h-5 w-5" />, roles: ["EXAM_COORDINATOR"] },
    { label: "Marks Status", href: "/exam-coordinator/marks-status", icon: <Award className="h-5 w-5" />, roles: ["EXAM_COORDINATOR"] },
    { label: "Validation", href: "/exam-coordinator/validation", icon: <Shield className="h-5 w-5" />, roles: ["EXAM_COORDINATOR"] },
  ],
  DEPARTMENT_HEAD: [
    { label: "Dashboard", href: "/department-head", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["DEPARTMENT_HEAD"] },
    { label: "Subjects", href: "/department-head/subjects", icon: <BookOpen className="h-5 w-5" />, roles: ["DEPARTMENT_HEAD"] },
    { label: "Teacher Assignments", href: "/department-head/assignments", icon: <UserPlus className="h-5 w-5" />, roles: ["DEPARTMENT_HEAD"] },
    { label: "Teacher Performance", href: "/department-head/performance", icon: <TrendingUp className="h-5 w-5" />, roles: ["DEPARTMENT_HEAD"] },
    { label: "Subject Results", href: "/department-head/results", icon: <Award className="h-5 w-5" />, roles: ["DEPARTMENT_HEAD"] },
    { label: "Reports", href: "/department-head/reports", icon: <BarChart3 className="h-5 w-5" />, roles: ["DEPARTMENT_HEAD"] },
  ],
  TEACHER: [
    { label: "Dashboard", href: "/teacher", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["TEACHER"] },
    { label: "My Classes", href: "/teacher/classes", icon: <UsersIcon className="h-5 w-5" />, roles: ["TEACHER"] },
    { label: "Attendance", href: "/teacher/attendance", icon: <ClipboardList className="h-5 w-5" />, roles: ["TEACHER"] },
    { label: "Assessments", href: "/teacher/assessments", icon: <ClipboardList className="h-5 w-5" />, roles: ["TEACHER"] },
    { label: "Marks Entry", href: "/teacher/marks", icon: <Award className="h-5 w-5" />, roles: ["TEACHER"] },
    { label: "Assignments", href: "/teacher/assignments", icon: <FileText className="h-5 w-5" />, roles: ["TEACHER"] },
    { label: "Student Progress", href: "/teacher/progress", icon: <TrendingUp className="h-5 w-5" />, roles: ["TEACHER"] },
    { label: "Reports", href: "/teacher/reports", icon: <BarChart3 className="h-5 w-5" />, roles: ["TEACHER"] },
    { label: "Communication", href: "/teacher/communication", icon: <MessageSquare className="h-5 w-5" />, roles: ["TEACHER"] },
  ],
  HOMEROOM_TEACHER: [
    { label: "Dashboard", href: "/homeroom-teacher", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["HOMEROOM_TEACHER"] },
    { label: "Class Attendance", href: "/homeroom-teacher/attendance", icon: <ClipboardList className="h-5 w-5" />, roles: ["HOMEROOM_TEACHER"] },
    { label: "Student Performance", href: "/homeroom-teacher/performance", icon: <TrendingUp className="h-5 w-5" />, roles: ["HOMEROOM_TEACHER"] },
    { label: "Student Comments", href: "/homeroom-teacher/comments", icon: <MessageSquare className="h-5 w-5" />, roles: ["HOMEROOM_TEACHER"] },
    { label: "Parent Communication", href: "/homeroom-teacher/parents", icon: <Mail className="h-5 w-5" />, roles: ["HOMEROOM_TEACHER"] },
    { label: "Referrals", href: "/homeroom-teacher/referrals", icon: <AlertTriangle className="h-5 w-5" />, roles: ["HOMEROOM_TEACHER"] },
  ],
  ACCOUNTANT: [
    { label: "Dashboard", href: "/accountant", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["ACCOUNTANT"] },
    { label: "Fee Structures", href: "/accountant/fee-structures", icon: <CreditCard className="h-5 w-5" />, roles: ["ACCOUNTANT"] },
    { label: "Invoices", href: "/accountant/invoices", icon: <FileText className="h-5 w-5" />, roles: ["ACCOUNTANT"] },
    { label: "Discounts & Scholarships", href: "/accountant/discounts", icon: <Award className="h-5 w-5" />, roles: ["ACCOUNTANT"] },
    { label: "Refunds & Reversals", href: "/accountant/refunds", icon: <Receipt className="h-5 w-5" />, roles: ["ACCOUNTANT"] },
    { label: "Reconciliation", href: "/accountant/reconciliation", icon: <Shield className="h-5 w-5" />, roles: ["ACCOUNTANT"] },
    { label: "Reports", href: "/accountant/reports", icon: <BarChart3 className="h-5 w-5" />, roles: ["ACCOUNTANT"] },
  ],
  CASHIER: [
    { label: "Dashboard", href: "/cashier", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["CASHIER"] },
    { label: "Payments", href: "/cashier/payments", icon: <CreditCard className="h-5 w-5" />, roles: ["CASHIER"] },
    { label: "Receipts", href: "/cashier/receipts", icon: <Receipt className="h-5 w-5" />, roles: ["CASHIER"] },
    { label: "Invoice Lookup", href: "/cashier/lookup", icon: <Search className="h-5 w-5" />, roles: ["CASHIER"] },
    { label: "Daily Report", href: "/cashier/daily-report", icon: <BarChart3 className="h-5 w-5" />, roles: ["CASHIER"] },
  ],
  HR_OFFICER: [
    { label: "Dashboard", href: "/hr", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["HR_OFFICER"] },
    { label: "Employees", href: "/hr/employees", icon: <UsersIcon className="h-5 w-5" />, roles: ["HR_OFFICER"] },
    { label: "Attendance", href: "/hr/attendance", icon: <ClipboardList className="h-5 w-5" />, roles: ["HR_OFFICER"] },
    { label: "Leave", href: "/hr/leave", icon: <Calendar className="h-5 w-5" />, roles: ["HR_OFFICER"] },
    { label: "Payroll", href: "/hr/payroll", icon: <DollarSign className="h-5 w-5" />, roles: ["HR_OFFICER"] },
  ],
  LIBRARIAN: [
    { label: "Dashboard", href: "/librarian", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["LIBRARIAN"] },
    { label: "Books", href: "/librarian/books", icon: <Book className="h-5 w-5" />, roles: ["LIBRARIAN"] },
    { label: "Copies", href: "/librarian/copies", icon: <FileText className="h-5 w-5" />, roles: ["LIBRARIAN"] },
    { label: "Loans", href: "/librarian/loans", icon: <UserCheck className="h-5 w-5" />, roles: ["LIBRARIAN"] },
    { label: "Reservations", href: "/librarian/reservations", icon: <Calendar className="h-5 w-5" />, roles: ["LIBRARIAN"] },
    { label: "Overdue", href: "/librarian/overdue", icon: <AlertTriangle className="h-5 w-5" />, roles: ["LIBRARIAN"] },
    { label: "Fines", href: "/librarian/fines", icon: <DollarSign className="h-5 w-5" />, roles: ["LIBRARIAN"] },
    { label: "Reports", href: "/librarian/reports", icon: <BarChart3 className="h-5 w-5" />, roles: ["LIBRARIAN"] },
  ],
  GUIDANCE_COUNSELOR: [
    { label: "Dashboard", href: "/counselor", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["GUIDANCE_COUNSELOR"] },
    { label: "Cases", href: "/counselor/cases", icon: <FileText className="h-5 w-5" />, roles: ["GUIDANCE_COUNSELOR"] },
    { label: "Interventions", href: "/counselor/interventions", icon: <HeartPulse className="h-5 w-5" />, roles: ["GUIDANCE_COUNSELOR"] },
    { label: "Referrals", href: "/counselor/referrals", icon: <AlertTriangle className="h-5 w-5" />, roles: ["GUIDANCE_COUNSELOR"] },
    { label: "Follow-ups", href: "/counselor/followups", icon: <Calendar className="h-5 w-5" />, roles: ["GUIDANCE_COUNSELOR"] },
  ],
  STUDENT: [
    { label: "Dashboard", href: "/student", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["STUDENT"] },
    { label: "Profile", href: "/student/profile", icon: <User className="h-5 w-5" />, roles: ["STUDENT"] },
    { label: "Timetable", href: "/student/timetable", icon: <Calendar className="h-5 w-5" />, roles: ["STUDENT"] },
    { label: "Attendance", href: "/student/attendance", icon: <ClipboardList className="h-5 w-5" />, roles: ["STUDENT"] },
    { label: "Assignments", href: "/student/assignments", icon: <FileText className="h-5 w-5" />, roles: ["STUDENT"] },
    { label: "Examinations", href: "/student/examinations", icon: <ClipboardList className="h-5 w-5" />, roles: ["STUDENT"] },
    { label: "Results", href: "/student/results", icon: <Award className="h-5 w-5" />, roles: ["STUDENT"] },
    { label: "Report Cards", href: "/student/report-cards", icon: <FileText className="h-5 w-5" />, roles: ["STUDENT"] },
    { label: "Fees", href: "/student/fees", icon: <CreditCard className="h-5 w-5" />, roles: ["STUDENT"] },
    { label: "Announcements", href: "/student/announcements", icon: <Bell className="h-5 w-5" />, roles: ["STUDENT"] },
    { label: "Communication", href: "/student/communication", icon: <MessageSquare className="h-5 w-5" />, roles: ["STUDENT"] },
  ],
  PARENT: [
    { label: "Dashboard", href: "/parent", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["PARENT"] },
    { label: "Children", href: "/parent/children", icon: <UsersIcon className="h-5 w-5" />, roles: ["PARENT"] },
    { label: "Attendance", href: "/parent/attendance", icon: <ClipboardList className="h-5 w-5" />, roles: ["PARENT"] },
    { label: "Results", href: "/parent/results", icon: <Award className="h-5 w-5" />, roles: ["PARENT"] },
    { label: "Assignments", href: "/parent/assignments", icon: <FileText className="h-5 w-5" />, roles: ["PARENT"] },
    { label: "Report Cards", href: "/parent/report-cards", icon: <FileText className="h-5 w-5" />, roles: ["PARENT"] },
    { label: "Fees", href: "/parent/fees", icon: <CreditCard className="h-5 w-5" />, roles: ["PARENT"] },
    { label: "Announcements", href: "/parent/announcements", icon: <Bell className="h-5 w-5" />, roles: ["PARENT"] },
    { label: "Absence Requests", href: "/parent/absence-requests", icon: <AlertTriangle className="h-5 w-5" />, roles: ["PARENT"] },
    { label: "Profile", href: "/parent/profile", icon: <User className="h-5 w-5" />, roles: ["PARENT"] },
  ],
};

export function Sidebar({ isOpen, onClose, role }: SidebarProps) {
  const location = useLocation();
  const navItems = navigationConfig[role] || navigationConfig.STUDENT;

  const isActive = (href: string) => {
    if (href === "/") return location.pathname === "/";
    return location.pathname.startsWith(href);
  };

  const hasActiveChild = (item: NavItem) => {
    if (!item.children) return false;
    return item.children.some(child => isActive(child.href));
  };

  return (
    <aside
      className={cn(
        "fixed lg:static z-50 h-full w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 flex flex-col transition-transform duration-300 ease-in-out",
        isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}
      aria-label="Main navigation"
    >
      {/* Logo */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-green-600 flex items-center justify-center">
            <GraduationCap className="h-5 w-5 text-white" />
          </div>
          <span className="font-semibold text-lg text-gray-900 dark:text-white hidden lg:block">
            HSMIS
          </span>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1" role="navigation" aria-label="Sidebar navigation">
        {navItems.map((item) => (
          <div key={item.href}>
            {item.children ? (
              <CollapsibleNavItem
                item={item}
                isActive={isActive(item.href)}
                hasActiveChild={hasActiveChild(item)}
                onClose={onClose}
                isActiveFn={isActive}
                hasActiveChildFn={hasActiveChild}
              />
            ) : (
              renderNavItem(item, false, isActive, hasActiveChild, onClose)
            )}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-gray-200 dark:border-gray-700">
        <div className="text-xs text-gray-500 dark:text-gray-400 text-center">
          Ethiopian HSMIS v1.0
        </div>
      </div>
    </aside>
  );
}

interface CollapsibleNavItemProps {
  item: NavItem;
  isActive: boolean;
  hasActiveChild: boolean;
  onClose: () => void;
  isActiveFn: (href: string) => boolean;
  hasActiveChildFn: (item: NavItem) => boolean;
}

function CollapsibleNavItem({ item, isActive, hasActiveChild, onClose, isActiveFn, hasActiveChildFn }: CollapsibleNavItemProps) {
  const [isOpen, setIsOpen] = useState(hasActiveChild);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsOpen(!isOpen);
  };

  return (
    <div>
      <button
        onClick={handleClick}
        className={cn(
          "w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
          isActive || hasActiveChild
            ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
            : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
        )}
        aria-expanded={isOpen}
        aria-controls={`${item.href}-submenu`}
      >
        <span className="flex items-center gap-3 flex-1">
          <span className="flex-shrink-0" aria-hidden="true">{item.icon}</span>
          <span className="truncate">{item.label}</span>
        </span>
        <ChevronRight
          className={cn(
            "flex-shrink-0 h-4 w-4 transition-transform",
            isOpen ? "rotate-90" : ""
          )}
          aria-hidden="true"
        />
      </button>
      {isOpen && (
        <div
          id={`${item.href}-submenu`}
          className="mt-1 space-y-0.5 animate-slide-down"
          role="region"
          aria-label={`${item.label} submenu`}
        >
          {item.children?.map((child) => renderNavItem(child, true, isActiveFn, hasActiveChildFn, onClose))}
        </div>
      )}
    </div>
  );
}
