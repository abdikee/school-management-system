"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usersApi } from "@/services/api";
import { useMutation } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  useForm,
} from "@/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Users,
  GraduationCap,
  UserPlus,
  Search,
  Filter,
  MoreHorizontal,
  Edit,
  Trash2,
  Mail,
  Phone,
  Building2,
  Calendar,
  Eye,
  Loader2,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  KeyRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { UserRole, UserStatus, Gender, Student, Teacher, Parent } from "@/types/api";
import { academicApi } from "@/services/api";

// User types for the tabs
const userTypes = [
  { id: "all", label: "All Users", icon: Users },
  { id: "students", label: "Students", icon: GraduationCap },
  { id: "teachers", label: "Teachers", icon: UserPlus },
  { id: "parents", label: "Parents", icon: Users },
] as const;

type UserType = (typeof userTypes)[number]["id"];

// Form schemas
const createUserSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  phone: z.string().optional(),
  role: z.enum([
    "SUPER_ADMIN",
    "ADMIN",
    "PRINCIPAL",
    "VICE_PRINCIPAL",
    "ACADEMIC_DIRECTOR",
    "REGISTRAR",
    "EXAM_COORDINATOR",
    "DEPARTMENT_HEAD",
    "TEACHER",
    "HOMEROOM_TEACHER",
    "ACCOUNTANT",
    "CASHIER",
    "HR_OFFICER",
    "LIBRARIAN",
    "GUIDANCE_COUNSELOR",
    "STUDENT",
    "PARENT"
  ]),
  schoolId: z.string().optional(),
  // Student specific
  studentId: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
  address: z.string().optional(),
  parentId: z.string().optional(),
  classId: z.string().optional(),
  gradeLevelId: z.string().optional(),
  // Teacher specific
  employeeId: z.string().optional(),
  hireDate: z.string().optional(),
  qualification: z.string().optional(),
  // Parent specific
  occupation: z.string().optional(),
  childStudentId: z.string().optional(),
  relationship: z.string().optional(),
}).superRefine((data, context) => {
  if (data.role === "STUDENT") {
    if (!data.studentId) context.addIssue({ code: z.ZodIssueCode.custom, path: ["studentId"], message: "Student ID is required" });
    if (!data.dateOfBirth) context.addIssue({ code: z.ZodIssueCode.custom, path: ["dateOfBirth"], message: "Date of birth is required" });
    if (!data.gender) context.addIssue({ code: z.ZodIssueCode.custom, path: ["gender"], message: "Gender is required" });
  }
  if (data.role === "TEACHER") {
    if (!data.employeeId) context.addIssue({ code: z.ZodIssueCode.custom, path: ["employeeId"], message: "Employee ID is required" });
    if (!data.hireDate) context.addIssue({ code: z.ZodIssueCode.custom, path: ["hireDate"], message: "Hire date is required" });
  }
  if (data.role === "PARENT") {
    if (!data.childStudentId) context.addIssue({ code: z.ZodIssueCode.custom, path: ["childStudentId"], message: "Select the parent’s child" });
    if (!data.relationship) context.addIssue({ code: z.ZodIssueCode.custom, path: ["relationship"], message: "Relationship is required" });
  }
});

export type CreateUserFormData = z.infer<typeof createUserSchema>;

const updateUserSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  phone: z.string().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "PENDING", "SUSPENDED", "APPROVED", "REJECTED"]),
});

type UpdateUserFormData = z.infer<typeof updateUserSchema>;

interface UserRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  avatar?: string;
  createdAt: string;
  student?: {
    studentId: string;
    class?: { name: string };
    gradeLevel?: { name: string };
  };
  teacher?: {
    employeeId: string;
    qualification?: string;
  };
  parent?: {
    occupation?: string;
  };
}

export async function createUserAccount(data: CreateUserFormData, canCreateManagedAccounts: boolean) {
  const optionalId = (value?: string) => value?.trim() || undefined;
  switch (data.role) {
    case "STUDENT":
      return usersApi.createStudent({
        email: data.email,
        password: data.password,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        studentId: data.studentId!,
        dateOfBirth: data.dateOfBirth!,
        gender: data.gender!,
        address: data.address,
        parentId: optionalId(data.parentId),
        classId: optionalId(data.classId),
        gradeLevelId: optionalId(data.gradeLevelId),
        schoolId: optionalId(data.schoolId),
      });
    case "TEACHER":
      return usersApi.createTeacher({
        email: data.email,
        password: data.password,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        employeeId: data.employeeId!,
        hireDate: data.hireDate!,
        qualification: data.qualification,
        schoolId: optionalId(data.schoolId),
      });
    case "PARENT":
      return usersApi.createParent({
        email: data.email,
        password: data.password,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        occupation: data.occupation,
        address: data.address,
        schoolId: optionalId(data.schoolId),
        studentId: data.childStudentId!,
        relationship: data.relationship!,
        isPrimary: true,
      });
    case "CASHIER":
      return usersApi.createCashier({
        email: data.email,
        password: data.password,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        schoolId: optionalId(data.schoolId),
      });
    default:
      if (!canCreateManagedAccounts) throw new Error(`Unsupported role: ${data.role}`);
      return usersApi.createManagedAccount({
        email: data.email,
        password: data.password,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        schoolId: optionalId(data.schoolId),
        role: data.role as Exclude<UserRole, "SUPER_ADMIN" | "TEACHER" | "HOMEROOM_TEACHER" | "STUDENT" | "PARENT" | "CASHIER">,
      });
  }
}

export function AdminUsers({ allowDelete = true, canCreateManagedAccounts = false, protectSuperAdmins = false }: { allowDelete?: boolean; canCreateManagedAccounts?: boolean; protectSuperAdmins?: boolean }) {
  const [activeTab, setActiveTab] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<UserStatus | "">("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<keyof UserRow>("createdAt");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserRow | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<string | null>(null);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [resetPasswordUser, setResetPasswordUser] = useState<UserRow | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const queryClient = useQueryClient();

  // Build query parameters based on active tab
  const getQueryParams = () => {
    const params: Record<string, any> = {
      skip: (page - 1) * pageSize,
      take: pageSize,
      search: search || undefined,
      status: statusFilter || undefined,
    };

    if (activeTab !== "all") {
      params.role = activeTab.toUpperCase().slice(0, -1) as UserRole; // students -> STUDENT
    }

    return params;
  };

  // Fetch users
  const { data: usersData, isLoading, error } = useQuery({
    queryKey: ["admin-users", getQueryParams(), sortField, sortDirection],
    queryFn: async () => {
      const params = getQueryParams();
      const response = await usersApi.getAll(params);
      return response;
    },
    placeholderData: (previousData) => previousData,
  });

  // Create user mutation
  const createUserMutation = useMutation<any, Error, CreateUserFormData>({
    mutationFn: (data: CreateUserFormData) => createUserAccount(data, canCreateManagedAccounts),
    onSuccess: () => {
      toast.success("User created successfully");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setCreateDialogOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to create user");
    },
  });

  // Update user mutation
  const updateUserMutation = useMutation<any, Error, { id: string; data: UpdateUserFormData; role: UserRole }>({
    mutationFn: async ({ id, data, role }: { id: string; data: UpdateUserFormData; role: UserRole }) => {
      // Use the appropriate update method based on role
      // Remove status from data since updateStudent/updateTeacher/updateParent don't accept it
      const { status, ...updateData } = data;
      switch (role) {
        case "STUDENT":
          return await usersApi.updateStudent(id, updateData as Partial<Student>);
        case "TEACHER":
          return await usersApi.updateTeacher(id, updateData as Partial<Teacher>);
        case "PARENT":
          return await usersApi.updateParent(id, updateData as Partial<Parent>);
        default:
          return await usersApi.updateProfile(updateData); // For admin or fallback
      }
    },
    onSuccess: () => {
      toast.success("User updated successfully");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setEditDialogOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to update user");
    },
  });

  // Update user status mutation
  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: UserStatus }) =>
      usersApi.updateStatus(id, status),
    onSuccess: () => {
      toast.success("Status updated");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to update status");
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: (id: string) => usersApi.delete(id),
    onSuccess: () => {
      toast.success("User deleted");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setDeleteConfirmOpen(false);
      setUserToDelete(null);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to delete user");
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      usersApi.resetPassword(id, password),
    onSuccess: () => {
      toast.success("Password reset successfully");
      setResetPasswordOpen(false);
      setResetPasswordUser(null);
      setNewPassword("");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to reset password");
    },
  });

  const handleSort = (field: keyof UserRow) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const handleEdit = (user: UserRow) => {
    setSelectedUser(user);
    setEditDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    setUserToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const handleStatusChange = (user: UserRow, newStatus: UserStatus) => {
    updateStatusMutation.mutate({ id: user.id, status: newStatus });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getRoleBadgeColor = (role: UserRole) => {
    switch (role) {
      case "ADMIN":
        return "bg-purple-100 text-purple-800";
      case "TEACHER":
        return "bg-blue-100 text-blue-800";
      case "STUDENT":
        return "bg-green-100 text-green-800";
      case "PARENT":
        return "bg-orange-100 text-orange-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getRoleLabel = (role: UserRole) => {
    if (role === "SUPER_ADMIN") return "Super Admin";
    if (role === "ADMIN") return "Admin";
    return role;
  };

  const getStatusBadgeColor = (status: UserStatus) => {
    switch (status) {
      case "ACTIVE":
        return "bg-green-100 text-green-800";
      case "INACTIVE":
        return "bg-gray-100 text-gray-800";
      case "PENDING":
        return "bg-yellow-100 text-yellow-800";
      case "SUSPENDED":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const users = usersData?.data || [];
  const totalUsers = usersData?.meta?.total || 0;
  const totalPages = Math.ceil(totalUsers / pageSize);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
          <p className="text-muted-foreground mt-1">
            Manage students, teachers, parents, and administrators
          </p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)}>
          <UserPlus className="mr-2 h-4 w-4" />
          Add User
        </Button>
      </div>

      {/* Tabs for user types */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          {userTypes.map((type) => (
            <TabsTrigger key={type.id} value={type.id} className="flex items-center justify-center gap-2">
              <type.icon className="h-4 w-4" />
              {type.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search users..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="pl-10"
                />
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="status-filter" className="text-sm font-medium">
                  Status:
                </Label>
                <Select
                  value={statusFilter}
                  onValueChange={(value) => {
                    setStatusFilter(value as UserStatus);
                    setPage(1);
                  }}
                >
                  <SelectTrigger id="status-filter" className="w-[180px]">
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All Statuses</SelectItem>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="INACTIVE">Inactive</SelectItem>
                    <SelectItem value="PENDING">Pending</SelectItem>
                    <SelectItem value="SUSPENDED">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <Label htmlFor="page-size" className="text-sm font-medium">
                  Per page:
                </Label>
                <Select value={String(pageSize)} onValueChange={(value) => { setPageSize(Number(value)); setPage(1); }}>
                  <SelectTrigger id="page-size" className="w-[100px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Users Table */}
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-8 text-center">
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                <p className="mt-2 text-muted-foreground">Loading users...</p>
              </div>
            ) : error ? (
              <div className="p-8 text-center text-destructive">
                <p>Failed to load users</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="cursor-pointer" onClick={() => handleSort("firstName")}>
                          <div className="flex items-center gap-1">
                            Name
                            {sortField === "firstName" && (
                              sortDirection === "asc" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead className="cursor-pointer" onClick={() => handleSort("email")}>
                          <div className="flex items-center gap-1">
                            Email
                            {sortField === "email" && (
                              sortDirection === "asc" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead className="cursor-pointer" onClick={() => handleSort("role")}>
                          <div className="flex items-center gap-1">
                            Role
                            {sortField === "role" && (
                              sortDirection === "asc" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Details</TableHead>
                        <TableHead className="cursor-pointer" onClick={() => handleSort("status")}>
                          <div className="flex items-center gap-1">
                            Status
                            {sortField === "status" && (
                              sortDirection === "asc" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead className="cursor-pointer" onClick={() => handleSort("createdAt")}>
                          <div className="flex items-center gap-1">
                            Created
                            {sortField === "createdAt" && (
                              sortDirection === "asc" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                            No users found
                          </TableCell>
                        </TableRow>
                      ) : (
                        users.map((user: UserRow) => (
                          <TableRow key={user.id}>
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                                  {user.avatar ? (
                                    <img src={user.avatar} alt="" className="h-10 w-10 rounded-full" />
                                  ) : (
                                    <span className="text-primary font-medium">
                                      {user.firstName[0]}{user.lastName[0]}
                                    </span>
                                  )}
                                </div>
                                <div>
                                  <p className="font-medium">{user.firstName} {user.lastName}</p>
                                  {user.student && (
                                    <p className="text-xs text-muted-foreground">
                                      Student ID: {user.student.studentId}
                                    </p>
                                  )}
                                  {user.teacher && (
                                    <p className="text-xs text-muted-foreground">
                                      Employee ID: {user.teacher.employeeId}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Mail className="h-4 w-4 text-muted-foreground" />
                                <span>{user.email}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <span className={cn("inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium", getRoleBadgeColor(user.role))}>
                                {getRoleLabel(user.role)}
                              </span>
                            </TableCell>
                            <TableCell>
                              {user.phone ? (
                                <div className="flex items-center gap-1">
                                  <Phone className="h-4 w-4 text-muted-foreground" />
                                  <span>{user.phone}</span>
                                </div>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {user.student && (
                                <div className="text-sm text-muted-foreground">
                                  <p>Class: {user.student.class?.name || "Not assigned"}</p>
                                  <p>Grade: {user.student.gradeLevel?.name || "Not assigned"}</p>
                                </div>
                              )}
                              {user.teacher && (
                                <div className="text-sm text-muted-foreground">
                                  <p>Qualification: {user.teacher.qualification || "Not specified"}</p>
                                </div>
                              )}
                              {user.parent && (
                                <div className="text-sm text-muted-foreground">
                                  <p>Occupation: {user.parent.occupation || "Not specified"}</p>
                                </div>
                              )}
                              {!user.student && !user.teacher && !user.parent && (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <span className={cn("inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium", getStatusBadgeColor(user.status))}>
                                {user.status}
                              </span>
                            </TableCell>
                            <TableCell>{formatDate(user.createdAt)}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                {(!protectSuperAdmins || user.role !== "SUPER_ADMIN") ? <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleEdit(user)}
                                  aria-label="Edit user"
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleStatusChange(user, user.status === "ACTIVE" ? "INACTIVE" : "ACTIVE")}
                                  aria-label={user.status === "ACTIVE" ? "Deactivate" : "Activate"}
                                  disabled={updateStatusMutation.isPending}
                                >
                                  {user.status === "ACTIVE" ? (
                                    <span className="text-red-600">Deactivate</span>
                                  ) : (
                                    <span className="text-green-600">Activate</span>
                                  )}
                                </Button>
                                {allowDelete && <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDelete(user.id)}
                                  aria-label="Delete user"
                                  disabled={deleteUserMutation.isPending}
                                >
                                  <Trash2 className="h-4 w-4 text-red-600" />
                                </Button>}
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    setResetPasswordUser(user);
                                    setResetPasswordOpen(true);
                                  }}
                                  aria-label="Reset password"
                                >
                                  <KeyRound className="h-4 w-4 text-emerald-700" />
                                </Button>
                                </> : <span className="text-xs text-muted-foreground">Protected</span>}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between p-4 border-t">
                    <div className="text-sm text-muted-foreground">
                      Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, totalUsers)} of {totalUsers} users
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(page - 1)}
                        disabled={page === 1}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(page + 1)}
                        disabled={page === totalPages}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </Tabs>

      {/* Create User Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New User</DialogTitle>
            <DialogDescription>
              Fill in the details below to create a new user account.
            </DialogDescription>
          </DialogHeader>
          <CreateUserForm
            onSubmit={createUserMutation.mutate}
            isLoading={createUserMutation.isPending}
            onClose={() => setCreateDialogOpen(false)}
            canCreateManagedAccounts={canCreateManagedAccounts}
          />
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update user information and status.
            </DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <EditUserForm
              user={selectedUser}
              onSubmit={(data) => updateUserMutation.mutate({ id: selectedUser.id, data, role: selectedUser.role })}
              isLoading={updateUserMutation.isPending}
              onClose={() => setEditDialogOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      {allowDelete && <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete User</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this user? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => userToDelete && deleteUserMutation.mutate(userToDelete)}
              disabled={deleteUserMutation.isPending}
            >
              {deleteUserMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>}

      <Dialog open={resetPasswordOpen} onOpenChange={setResetPasswordOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reset user password</DialogTitle>
            <DialogDescription>
              Set a new password for {resetPasswordUser?.firstName} {resetPasswordUser?.lastName}. Active sessions will be revoked.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="admin-reset-password">New password</Label>
            <Input
              id="admin-reset-password"
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="At least 8 characters"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetPasswordOpen(false)}>Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700"
              disabled={!resetPasswordUser || newPassword.length < 8 || resetPasswordMutation.isPending}
              onClick={() => resetPasswordUser && resetPasswordMutation.mutate({ id: resetPasswordUser.id, password: newPassword })}
            >
              {resetPasswordMutation.isPending ? "Resetting..." : "Reset password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Create User Form Component
export function CreateUserForm({ onSubmit, isLoading, onClose, canCreateManagedAccounts }: { onSubmit: (data: CreateUserFormData) => void; isLoading: boolean; onClose: () => void; canCreateManagedAccounts: boolean }) {
  const [role, setRole] = useState<UserRole>("STUDENT");
  const form = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      email: "",
      password: "",
      firstName: "",
      lastName: "",
      phone: "",
      role: "STUDENT",
      schoolId: "",
      studentId: "",
      dateOfBirth: "",
      gender: "MALE",
      address: "",
      parentId: "",
      classId: "",
      gradeLevelId: "",
      employeeId: "",
      hireDate: "",
      qualification: "",
      occupation: "",
      childStudentId: "",
      relationship: "",
    },
  });
  const { data: studentsData, isLoading: studentsLoading } = useQuery({
    queryKey: ["admin-user-form-students"],
    queryFn: () => usersApi.getStudents({ skip: 0, take: 100 }),
    enabled: role === "PARENT",
  });
  const { data: parentsData, isLoading: parentsLoading } = useQuery({
    queryKey: ["admin-user-form-parents"],
    queryFn: () => usersApi.getParents({ skip: 0, take: 100 }),
    enabled: role === "STUDENT",
  });
  const schoolsQuery = useQuery({
    queryKey: ["admin-user-form-schools"],
    queryFn: () => academicApi.getSchools({ skip: 0, take: 100 }),
  });

  const handleSubmit = form.handleSubmit((data) => {
    onSubmit({ ...data, role });
  });

  const roleSpecificFields = () => {
    switch (role) {
      case "STUDENT":
        return (
          <div className="space-y-4 border-t pt-4">
            <FormField
              control={form.control}
              name="studentId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Student ID *</FormLabel>
                  <FormControl>
                    <Input placeholder="STU001" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="dateOfBirth"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date of Birth *</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="gender"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Gender *</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="MALE">Male</SelectItem>
                      <SelectItem value="FEMALE">Female</SelectItem>
                      <SelectItem value="OTHER">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Home address</FormLabel>
                  <FormControl>
                    <Input placeholder="Student home address" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="classId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Class ID</FormLabel>
                  <FormControl>
                    <Input placeholder="Class ID (optional)" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="gradeLevelId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Grade level ID</FormLabel>
                  <FormControl>
                    <Input placeholder="Grade level ID (optional)" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="parentId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Parent (Optional)</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={parentsLoading ? "Loading parents..." : "Select a parent"} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {parentsData?.data?.map((parent: any) => (
                        <SelectItem key={parent.id} value={parent.id}>
                          {parent.user?.firstName || parent.firstName} {parent.user?.lastName || parent.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        );
      case "TEACHER":
        return (
          <div className="space-y-4 border-t pt-4">
            <FormField
              control={form.control}
              name="employeeId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Employee ID *</FormLabel>
                  <FormControl>
                    <Input placeholder="EMP001" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="hireDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hire Date *</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="qualification"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Qualification</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., M.Ed Mathematics" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        );
      case "PARENT":
        return (
          <div className="space-y-4 border-t pt-4">
            <FormField
              control={form.control}
              name="occupation"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Occupation</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Software Engineer" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address</FormLabel>
                  <FormControl>
                    <Input placeholder="Home address" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="childStudentId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Child *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={studentsLoading ? "Loading students..." : "Select the child this parent can access"} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {studentsData?.data?.map((student: any) => (
                        <SelectItem key={student.id} value={student.id}>
                          {student.user?.firstName} {student.user?.lastName} ({student.studentId})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="relationship"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Relationship *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder="Select relationship" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Father">Father</SelectItem>
                      <SelectItem value="Mother">Mother</SelectItem>
                      <SelectItem value="Guardian">Guardian</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>First Name *</FormLabel>
                <FormControl>
                  <Input placeholder="John" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Last Name *</FormLabel>
                <FormControl>
                  <Input placeholder="Doe" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email *</FormLabel>
                <FormControl>
                  <Input type="email" placeholder="john@example.com" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone</FormLabel>
                <FormControl>
                  <Input placeholder="+1 (555) 000-0000" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password *</FormLabel>
                <FormControl>
                  <Input type="password" placeholder="••••••••" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="role"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Role *</FormLabel>
                <Select onValueChange={(value) => { field.onChange(value); setRole(value as UserRole); }} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="TEACHER">Teacher</SelectItem>
                    <SelectItem value="STUDENT">Student</SelectItem>
                    <SelectItem value="PARENT">Parent</SelectItem>
                    <SelectItem value="CASHIER">Cashier</SelectItem>
                    {canCreateManagedAccounts && <>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="PRINCIPAL">Principal</SelectItem>
                      <SelectItem value="VICE_PRINCIPAL">Vice Principal</SelectItem>
                      <SelectItem value="ACADEMIC_DIRECTOR">Academic Director</SelectItem>
                      <SelectItem value="REGISTRAR">Registrar</SelectItem>
                      <SelectItem value="EXAM_COORDINATOR">Exam Coordinator</SelectItem>
                      <SelectItem value="DEPARTMENT_HEAD">Department Head</SelectItem>
                      <SelectItem value="ACCOUNTANT">Accountant</SelectItem>
                      <SelectItem value="HR_OFFICER">HR Officer</SelectItem>
                      <SelectItem value="LIBRARIAN">Librarian</SelectItem>
                      <SelectItem value="GUIDANCE_COUNSELOR">Guidance Counselor</SelectItem>
                    </>}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="schoolId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>School</FormLabel>
                <Select
                  value={field.value || "none"}
                  onValueChange={(value) => field.onChange(value === "none" ? "" : value)}
                  disabled={schoolsQuery.isLoading || Boolean(schoolsQuery.error)}
                >
                  <FormControl>
                    <SelectTrigger aria-label="School">
                      <SelectValue placeholder={schoolsQuery.isLoading ? "Loading schools..." : "Select a school"} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="none">No school association</SelectItem>
                    {schoolsQuery.data?.data.map((school) => (
                      <SelectItem key={school.id} value={school.id}>{school.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {schoolsQuery.error && (
                  <p role="alert" className="text-sm text-destructive">
                    Could not load schools. <button type="button" className="underline" onClick={() => void schoolsQuery.refetch()}>Retry</button>
                  </p>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {roleSpecificFields()}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              "Create User"
            )}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

// Edit User Form Component
function EditUserForm({ user, onSubmit, isLoading, onClose }: { user: UserRow; onSubmit: (data: UpdateUserFormData) => void; isLoading: boolean; onClose: () => void }) {
  const form = useForm<UpdateUserFormData>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: {
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone || "",
      status: user.status,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>First Name</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Last Name</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="INACTIVE">Inactive</SelectItem>
                    <SelectItem value="PENDING">Pending</SelectItem>
                    <SelectItem value="SUSPENDED">Suspended</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Role: <span className="font-medium capitalize">{user.role.toLowerCase()}</span> • Email: {user.email}
        </p>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
