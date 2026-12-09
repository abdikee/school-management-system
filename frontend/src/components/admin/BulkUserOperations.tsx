import { useState, useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload, X, CheckCircle2, AlertCircle, FileText, UserCheck, UserX, Shield, Trash2, Eye, RotateCcw, Download, Minus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableCell, TableHead } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { usersApi } from "@/services/api";
import type { UserRole, UserStatus, User } from "@/types/api";

const roleLabels: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Administrator",
  ADMIN: "School Administrator",
  PRINCIPAL: "Principal",
  VICE_PRINCIPAL: "Vice Principal",
  ACADEMIC_DIRECTOR: "Academic Director",
  REGISTRAR: "Registrar",
  EXAM_COORDINATOR: "Examination Coordinator",
  DEPARTMENT_HEAD: "Department Head",
  TEACHER: "Teacher",
  HOMEROOM_TEACHER: "Homeroom Teacher",
  ACCOUNTANT: "Accountant",
  CASHIER: "Cashier",
  HR_OFFICER: "HR Officer",
  LIBRARIAN: "Librarian",
  GUIDANCE_COUNSELOR: "Guidance Counselor",
  STUDENT: "Student",
  PARENT: "Parent / Guardian",
};

const statusLabels: Record<UserStatus, string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  PENDING: "Pending",
  SUSPENDED: "Suspended",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

type OperationType = "status" | "role" | "delete";

type PreviewRow = {
  id: string;
  name: string;
  email: string;
  currentRole: UserRole;
  currentStatus: UserStatus;
  newRole?: UserRole;
  newStatus?: UserStatus;
  action: "update" | "delete" | "skip";
  warning?: string;
};

type ParsedCSV = {
  headers: string[];
  rows: Record<string, string>[];
  errors: string[];
};

export function BulkUserOperations({ onClose, onSuccess }: { onClose?: () => void; onSuccess?: () => void }) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<OperationType>("status");
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ParsedCSV | null>(null);
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [statusValue, setStatusValue] = useState<UserStatus>("ACTIVE");
  const [roleValue, setRoleValue] = useState<UserRole>("TEACHER");
  const [showPreview, setShowPreview] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [executeProgress, setExecuteProgress] = useState(0);

  const parseCSV = useCallback((file: File): Promise<ParsedCSV> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        const lines = text.trim().split("\n");
        if (lines.length < 2) {
          resolve({ headers: [], rows: [], errors: ["CSV must have at least a header row and one data row"] });
          return;
        }
        const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
        const rows = lines.slice(1).map((line, idx) => {
          const values = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
          const row: Record<string, string> = {};
          headers.forEach((h, i) => (row[h] = values[i] ?? ""));
          return row;
        });
        resolve({ headers, rows, errors: [] });
      };
      reader.readAsText(file);
    });
  }, []);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith(".csv")) {
      toast.error("Please select a CSV file");
      return;
    }
    setCsvFile(file);
    const parsed = await parseCSV(file);
    setParsedData(parsed);
    if (parsed.errors.length) {
      toast.error(parsed.errors[0]);
      return;
    }
    // Generate preview
    const users = await fetchUsersForPreview(parsed.rows);
    const rows = generatePreviewRows(users, parsed.rows);
    setPreviewRows(rows);
    setSelectedIds(new Set(rows.filter((r) => r.action !== "skip").map((r) => r.id)));
    setShowPreview(true);
  };

  const fetchUsersForPreview = async (csvRows: Record<string, string>[]): Promise<User[]> => {
    // We need to fetch users by email from CSV
    const emails = csvRows.map((r) => r.email).filter(Boolean);
    if (!emails.length) return [];
    // Fetch in batches to avoid URL length limits
    const users: User[] = [];
    for (const email of emails) {
      try {
        const result = await usersApi.getAll({ search: email, take: 1 });
        if (result.data.length) users.push(result.data[0]);
      } catch {
        // ignore
      }
    }
    return users;
  };

  const generatePreviewRows = (existingUsers: User[], csvRows: Record<string, string>[]): PreviewRow[] => {
    const userMap = new Map(existingUsers.map((u) => [u.email.toLowerCase(), u]));
    return csvRows.map((row) => {
      const email = row.email?.toLowerCase().trim();
      const user = email ? userMap.get(email) : null;
      const id = user?.id ?? `new-${email}`;
      const name = user ? `${user.firstName} ${user.lastName}` : row.name?.trim() || "Unknown";
      const currentRole = user?.role ?? "TEACHER";
      const currentStatus = user?.status ?? "PENDING";

      let action: PreviewRow["action"] = "update";
      let warning: string | undefined;
      let newRole: UserRole | undefined;
      let newStatus: UserStatus | undefined;

      if (activeTab === "status") {
        newStatus = statusValue as UserStatus;
        if (user?.role === "SUPER_ADMIN") {
          action = "skip";
          warning = "Super Admin accounts cannot be modified";
        } else if (user?.status === newStatus) {
          action = "skip";
          warning = `Already ${statusLabels[newStatus]}`;
        }
      } else if (activeTab === "role") {
        newRole = roleValue as UserRole;
        if (user?.role === "SUPER_ADMIN") {
          action = "skip";
          warning = "Super Admin role cannot be changed";
        } else if (roleValue === "SUPER_ADMIN") {
          action = "skip";
          warning = "Cannot assign Super Admin role via bulk operation";
        } else if (user?.role === newRole) {
          action = "skip";
          warning = `Already has ${roleLabels[newRole]} role`;
        }
      } else if (activeTab === "delete") {
        action = "delete";
        if (user?.role === "SUPER_ADMIN") {
          action = "skip";
          warning = "Super Admin accounts cannot be deleted";
        }
      }

      return { id, name, email: email ?? "", currentRole, currentStatus, newRole, newStatus, action, warning };
    });
  };

  const handleTabChange = (tab: OperationType) => {
    setActiveTab(tab);
    if (parsedData) {
      const rows = generatePreviewRows([], parsedData.rows); // Will be refreshed with actual users
      setPreviewRows(rows);
      setSelectedIds(new Set(rows.filter((r) => r.action !== "skip").map((r) => r.id)));
    }
  };

  const toggleSelectAll = () => {
    const validIds = previewRows.filter((r) => r.action !== "skip").map((r) => r.id);
    if (selectedIds.size === validIds.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(validIds));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const executeBulkOperation = async () => {
    const selectedRows = previewRows.filter((r) => selectedIds.has(r.id) && r.action !== "skip");
    if (!selectedRows.length) {
      toast.error("No valid rows selected");
      return;
    }

    setIsExecuting(true);
    setExecuteProgress(0);

    try {
      const userIds = selectedRows.map((r) => r.id).filter((id) => !id.startsWith("new-"));
      let result: { updatedCount?: number; deletedCount?: number } = {};

      if (activeTab === "status") {
        result = await usersApi.bulkUpdateStatus({ userIds, status: statusValue as UserStatus });
      } else if (activeTab === "role") {
        result = await usersApi.bulkAssignRole({ userIds, role: roleValue as UserRole });
      } else if (activeTab === "delete") {
        result = await usersApi.bulkDelete(userIds);
      }

      setExecuteProgress(100);
      toast.success(`Operation completed: ${result.updatedCount ?? result.deletedCount ?? 0} users affected`);
      queryClient.invalidateQueries({ queryKey: ["super-admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["super-admin-users-metrics"] });
      onSuccess?.();
      setTimeout(() => onClose?.(), 1500);
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "Bulk operation failed");
    } finally {
      setIsExecuting(false);
      setExecuteProgress(0);
    }
  };

  const downloadTemplate = () => {
    let headers = "email";
    if (activeTab === "status") headers += ",status";
    if (activeTab === "role") headers += ",role";
    const content = `${headers}\nuser@example.com\n`;
    const blob = new Blob([content], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bulk-${activeTab}-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const validPreviewRows = previewRows.filter((r) => r.action !== "skip");
  const selectedCount = Array.from(selectedIds).filter((id) => previewRows.find((r) => r.id === id)?.action !== "skip").length;

  return (
    <Dialog open={true} onOpenChange={onClose ? (open) => { if (!open) onClose(); } : undefined}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Bulk User Operations</span>
            <Button variant="ghost" size="icon" onClick={onClose}><X className="h-4 w-4" /></Button>
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col h-[calc(100%-80px)] overflow-hidden">
          {/* Tab Selection */}
          <Tabs value={activeTab} onValueChange={handleTabChange} className="border-b border-slate-200">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="status"><UserCheck className="mr-2 h-4 w-4" />Status</TabsTrigger>
              <TabsTrigger value="role"><Shield className="mr-2 h-4 w-4" />Role</TabsTrigger>
              <TabsTrigger value="delete"><Trash2 className="mr-2 h-4 w-4" />Delete</TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Upload Step */}
          {!showPreview && (
            <div className="flex-1 flex flex-col items-center justify-center p-8 border-t border-slate-200 bg-slate-50/50">
              <div className="w-full max-w-md space-y-4">
                <div className="text-center">
                  <Upload className="mx-auto h-12 w-12 text-slate-400" />
                  <h3 className="mt-4 text-lg font-semibold text-slate-900">Upload CSV File</h3>
                  <p className="mt-2 text-sm text-slate-500">
                    {activeTab === "status" && "CSV must contain an 'email' column. Optional: 'status' column."}
                    {activeTab === "role" && "CSV must contain an 'email' column. Optional: 'role' column."}
                    {activeTab === "delete" && "CSV must contain an 'email' column."}
                  </p>
                </div>
                <div className="relative">
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    id="csv-upload"
                  />
                  <Label htmlFor="csv-upload" className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-white p-6 hover:border-emerald-400 hover:bg-emerald-50 transition">
                    <Upload className="h-5 w-5 text-slate-400" />
                    <span className="text-sm font-medium text-slate-700">Choose CSV file or drag here</span>
                  </Label>
                </div>
                <Button variant="outline" size="sm" onClick={downloadTemplate}>
                  <Download className="mr-2 h-4 w-4" />Download Template
                </Button>
              </div>
            </div>
          )}

          {/* Preview Step */}
          {showPreview && (
            <div className="flex-1 flex flex-col overflow-hidden border-t border-slate-200">
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 bg-slate-50/50">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-emerald-700" />
                  <div>
                    <p className="font-semibold text-slate-900">{csvFile?.name}</p>
                    <p className="text-xs text-slate-500">{previewRows.length} rows • {validPreviewRows.length} valid • {selectedCount} selected</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => { setShowPreview(false); setCsvFile(null); setParsedData(null); setPreviewRows([]); }}>
                    <RotateCcw className="mr-2 h-4 w-4" />Change File
                  </Button>
                  <Button variant="outline" size="sm" onClick={downloadTemplate}>
                    <Download className="mr-2 h-4 w-4" />Template
                  </Button>
                </div>
              </div>

              {/* Operation Config */}
              <div className="flex flex-wrap items-center gap-4 border-b border-slate-200 p-4 bg-white">
                {activeTab === "status" && (
                  <>
                    <Label className="text-sm font-medium text-slate-700">New Status:</Label>
                    <Select value={statusValue} onValueChange={(v) => { setStatusValue(v as UserStatus); handleTabChange(activeTab); }}>
                      <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ACTIVE">Activate</SelectItem>
                        <SelectItem value="INACTIVE">Deactivate</SelectItem>
                        <SelectItem value="SUSPENDED">Suspend</SelectItem>
                      </SelectContent>
                    </Select>
                  </>
                )}
                {activeTab === "role" && (
                  <>
                    <Label className="text-sm font-medium text-slate-700">New Role:</Label>
                    <Select value={roleValue} onValueChange={(v) => { setRoleValue(v as UserRole); handleTabChange(activeTab); }}>
                      <SelectTrigger className="w-[220px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(roleLabels)
                          .filter(([k]) => k !== "SUPER_ADMIN" && k !== "STUDENT" && k !== "PARENT")
                          .map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </>
                )}
                {activeTab === "delete" && (
                  <Badge variant="destructive" className="gap-1"><AlertCircle className="h-3 w-3" />This action cannot be undone</Badge>
                )}
                <div className="flex-1" />
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={selectedCount === validPreviewRows.length && validPreviewRows.length > 0}
                    onCheckedChange={toggleSelectAll}
                    aria-label="Select all valid rows"
                    className={selectedCount > 0 && selectedCount < validPreviewRows.length ? "data-[state=unchecked]:bg-slate-200" : ""}
                  >
                    {selectedCount > 0 && selectedCount < validPreviewRows.length && (
                      <span className="absolute inset-0 flex items-center justify-center"><Minus className="h-2.5 w-2.5 text-white" /></span>
                    )}
                  </Checkbox>
                  <span className="text-sm text-slate-600">Select all ({validPreviewRows.length})</span>
                </div>
              </div>

              {/* Preview Table */}
              <div className="flex-1 overflow-auto p-4">
                {previewRows.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-slate-500">No data to preview</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10"><Checkbox checked={false} /></TableHead>
                        <TableHead>User</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Current Role</TableHead>
                        <TableHead>Current Status</TableHead>
                        {activeTab === "status" && <TableHead>New Status</TableHead>}
                        {activeTab === "role" && <TableHead>New Role</TableHead>}
                        <TableHead className="w-40">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {previewRows.map((row) => (
                        <TableRow key={row.id} className={row.action === "skip" ? "opacity-50" : ""}>
                          <TableCell>
                            <Checkbox
                              checked={selectedIds.has(row.id)}
                              onCheckedChange={() => toggleSelect(row.id)}
                              disabled={row.action === "skip"}
                            />
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-slate-900">{row.name}</div>
                            {row.id.startsWith("new-") && <Badge variant="outline" className="mt-1 text-xs">New user</Badge>}
                          </TableCell>
                          <TableCell className="text-slate-600">{row.email}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{roleLabels[row.currentRole]}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={row.currentStatus === "ACTIVE" ? "default" : row.currentStatus === "SUSPENDED" ? "destructive" : "secondary"}>
                              {statusLabels[row.currentStatus]}
                            </Badge>
                          </TableCell>
                          {activeTab === "status" && (
                            <TableCell>
                              {row.newStatus && (
                                <Badge variant={row.newStatus === "ACTIVE" ? "default" : row.newStatus === "SUSPENDED" ? "destructive" : "secondary"}>
                                  {statusLabels[row.newStatus]}
                                </Badge>
                              )}
                            </TableCell>
                          )}
                          {activeTab === "role" && (
                            <TableCell>
                              {row.newRole && <Badge variant="outline">{roleLabels[row.newRole]}</Badge>}
                            </TableCell>
                          )}
                          <TableCell>
                            {row.action === "skip" && row.warning && (
                              <Badge variant="secondary" className="gap-1"><AlertCircle className="h-3 w-3" />{row.warning}</Badge>
                            )}
                            {row.action === "update" && <Badge variant="default" className="gap-1"><CheckCircle2 className="h-3 w-3" />Will update</Badge>}
                            {row.action === "delete" && <Badge variant="destructive" className="gap-1"><Trash2 className="h-3 w-3" />Will delete</Badge>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>

              {/* Execute Button */}
              <DialogFooter className="border-t border-slate-200 p-4">
                <div className="flex w-full items-center justify-between">
                  <div className="text-sm text-slate-500">
                    {selectedCount} of {validPreviewRows.length} valid rows will be processed
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" onClick={onClose} disabled={isExecuting}>Cancel</Button>
                    <Button
                      onClick={executeBulkOperation}
                      disabled={isExecuting || selectedCount === 0}
                      variant={activeTab === "delete" ? "destructive" : "default"}
                    >
                      {isExecuting ? (
                        <>
                          <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          Processing... {executeProgress}%
                        </>
                      ) : activeTab === "delete" ? (
                        <>Delete {selectedCount} users</>
                      ) : (
                        <>Apply to {selectedCount} users</>
                      )}
                    </Button>
                  </div>
                </div>
                {isExecuting && (
                  <div className="mt-2 h-1 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-600 transition-all duration-300" style={{ width: `${executeProgress}%` }} />
                  </div>
                )}
              </DialogFooter>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}