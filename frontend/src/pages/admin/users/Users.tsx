import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Plus, Search, Filter, MoreHorizontal, Edit, Trash2, Shield, Mail, Phone, User, Eye } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: string;
  status: "active" | "inactive" | "suspended";
  createdAt: string;
  lastLogin?: string;
}

const mockUsers: User[] = [
  {
    id: "1",
    firstName: "John",
    lastName: "Doe",
    email: "john.doe@school.edu.et",
    phone: "+251 911 123 456",
    role: "TEACHER",
    status: "active",
    createdAt: "2024-01-15",
    lastLogin: "2024-11-18",
  },
  {
    id: "2",
    firstName: "Jane",
    lastName: "Smith",
    email: "jane.smith@school.edu.et",
    phone: "+251 912 234 567",
    role: "STUDENT",
    status: "active",
    createdAt: "2024-02-20",
    lastLogin: "2024-11-19",
  },
  {
    id: "3",
    firstName: "Robert",
    lastName: "Johnson",
    email: "robert.j@school.edu.et",
    phone: "+251 913 345 678",
    role: "PARENT",
    status: "inactive",
    createdAt: "2024-03-10",
    lastLogin: "2024-10-15",
  },
];

const columns: Column<User>[] = [
  { key: "firstName", header: "First Name", sortable: true },
  { key: "lastName", header: "Last Name", sortable: true },
  { key: "email", header: "Email", sortable: true },
  { key: "phone", header: "Phone" },
  {
    key: "role",
    header: "Role",
    render: (value) => (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
        {value}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (value) => {
      const colors = {
        active: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
        inactive: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
        suspended: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
      };
      return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colors[value]}`}>
          {value.charAt(0).toUpperCase() + value.slice(1)}
        </span>
      );
    },
  },
  { key: "createdAt", header: "Created", sortable: true },
  { key: "lastLogin", header: "Last Login" },
];

export function AdminUsersPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    role: "TEACHER",
    status: "active",
  });

  const filteredUsers = mockUsers.filter((u) => {
    const matchesSearch =
      u.firstName.toLowerCase().includes(search.toLowerCase()) ||
      u.lastName.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || u.status === statusFilter;
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    return matchesSearch && matchesStatus && matchesRole;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingUser) {
      toast({ title: "User updated", description: `${formData.firstName} ${formData.lastName} has been updated.` });
    } else {
      toast({ title: "User created", description: `${formData.firstName} ${formData.lastName} has been added.` });
    }
    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({ firstName: "", lastName: "", email: "", phone: "", role: "TEACHER", status: "active" });
    setEditingUser(null);
  };

  const handleEdit = (user: User) => {
    setEditingUser(user);
    setFormData({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone || "",
      role: user.role,
      status: user.status,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (user: User) => {
    if (confirm(`Are you sure you want to delete ${user.firstName} ${user.lastName}?`)) {
      toast({ title: "User deleted", description: `${user.firstName} ${user.lastName} has been removed.` });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Manage system users, roles, and access permissions"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add User
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingUser ? "Edit User" : "Add New User"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="First Name"
                    name="firstName"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    required
                    icon={<User className="h-4 w-4" />}
                  />
                  <FormField
                    label="Last Name"
                    name="lastName"
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    required
                    icon={<User className="h-4 w-4" />}
                  />
                </div>
                <FormField
                  label="Email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  icon={<Mail className="h-4 w-4" />}
                />
                <FormField
                  label="Phone"
                  name="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  icon={<Phone className="h-4 w-4" />}
                />
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Role"
                    name="role"
                    as="select"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    required
                    options={[
                      { value: "ADMIN", label: "Administrator" },
                      { value: "PRINCIPAL", label: "Principal" },
                      { value: "ACADEMIC_DIRECTOR", label: "Academic Director" },
                      { value: "REGISTRAR", label: "Registrar" },
                      { value: "TEACHER", label: "Teacher" },
                      { value: "STUDENT", label: "Student" },
                      { value: "PARENT", label: "Parent" },
                      { value: "CASHIER", label: "Cashier" },
                      { value: "ACCOUNTANT", label: "Accountant" },
                      { value: "HR", label: "HR" },
                      { value: "LIBRARIAN", label: "Librarian" },
                      { value: "COUNSELOR", label: "Counselor" },
                      { value: "VICE_PRINCIPAL", label: "Vice Principal" },
                      { value: "EXAM_COORDINATOR", label: "Exam Coordinator" },
                      { value: "DEPARTMENT_HEAD", label: "Department Head" },
                      { value: "HOMEROOM_TEACHER", label: "Homeroom Teacher" },
                    ]}
                    icon={<Shield className="h-4 w-4" />}
                  />
                  <FormField
                    label="Status"
                    name="status"
                    as="select"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    required
                    options={[
                      { value: "active", label: "Active" },
                      { value: "inactive", label: "Inactive" },
                      { value: "suspended", label: "Suspended" },
                    ]}
                    icon={<User className="h-4 w-4" />}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                  <Button type="submit">{editingUser ? "Update" : "Create"}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
          <div className="flex gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search users..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="ADMIN">Administrator</SelectItem>
                <SelectItem value="PRINCIPAL">Principal</SelectItem>
                <SelectItem value="ACADEMIC_DIRECTOR">Academic Director</SelectItem>
                <SelectItem value="REGISTRAR">Registrar</SelectItem>
                <SelectItem value="TEACHER">Teacher</SelectItem>
                <SelectItem value="STUDENT">Student</SelectItem>
                <SelectItem value="PARENT">Parent</SelectItem>
                <SelectItem value="CASHIER">Cashier</SelectItem>
                <SelectItem value="ACCOUNTANT">Accountant</SelectItem>
                <SelectItem value="HR">HR</SelectItem>
                <SelectItem value="LIBRARIAN">Librarian</SelectItem>
                <SelectItem value="COUNSELOR">Counselor</SelectItem>
                <SelectItem value="VICE_PRINCIPAL">Vice Principal</SelectItem>
                <SelectItem value="EXAM_COORDINATOR">Exam Coordinator</SelectItem>
                <SelectItem value="DEPARTMENT_HEAD">Department Head</SelectItem>
                <SelectItem value="HOMEROOM_TEACHER">Homeroom Teacher</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DataTable
          data={filteredUsers}
          columns={columns}
          rowKey="id"
          actions={[
            { label: "View", icon: <Eye className="h-4 w-4" />, onClick: (u) => console.log("View", u) },
            { label: "Edit", icon: <Edit className="h-4 w-4" />, onClick: handleEdit },
            { label: "Delete", icon: <Trash2 className="h-4 w-4" />, onClick: handleDelete, variant: "destructive" },
          ]}
          pagination={{
            pageSize: 10,
            showPageSizeSelector: true,
          }}
          emptyState={
            <div className="py-12 text-center">
              <p className="text-gray-500 dark:text-gray-400">No users found</p>
            </div>
          }
        />
      </div>
    </div>
  );
}