import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { usersApi } from "@/services/api";
import { UserRole } from "@/types/api";

type Permission = {
  key: string;
  description?: string;
  rolePermissions: Array<{ role: UserRole }>;
};

const roles: UserRole[] = [
  "ADMIN", "PRINCIPAL", "VICE_PRINCIPAL", "ACADEMIC_DIRECTOR", "REGISTRAR",
  "EXAM_COORDINATOR", "DEPARTMENT_HEAD", "TEACHER", "HOMEROOM_TEACHER",
  "ACCOUNTANT", "CASHIER", "HR_OFFICER", "LIBRARIAN", "GUIDANCE_COUNSELOR",
  "STUDENT", "PARENT",
];

export function AdminPermissions() {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<UserRole>("ADMIN");
  const [selected, setSelected] = useState<string[]>([]);
  const query = useQuery({ queryKey: ["role-permissions"], queryFn: usersApi.getPermissions });
  const permissions: Permission[] = query.data ?? [];
  const saveMutation = useMutation({
    mutationFn: () => usersApi.updatePermissions(role, selected),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["role-permissions"] });
      toast.success(`Permissions updated for ${role.replaceAll("_", " ")}`);
    },
    onError: () => toast.error("Could not update role permissions"),
  });

  useEffect(() => {
    setSelected(permissions.filter((permission) =>
      permission.rolePermissions.some((assignment) => assignment.role === role),
    ).map((permission) => permission.key));
  }, [query.data, role]);

  const permissionMap = useMemo(() => new Set(selected), [selected]);

  if (query.isLoading) return <LoadingState message="Loading permissions..." />;
  if (query.error) return <ErrorState message="Could not load role permissions" onRetry={() => void query.refetch()} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Permissions</h1>
        <p className="text-muted-foreground">Manage database-backed permissions for the system’s configured roles. Role definitions are fixed by the application.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Role permissions</CardTitle>
          <div className="flex flex-wrap gap-2">
            {roles.map((item) => (
              <Button key={item} variant={role === item ? "default" : "outline"} onClick={() => setRole(item)}>
                {item}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {permissions.map((permission) => (
            <label key={permission.key} className="flex items-start gap-3 rounded-lg border p-3">
              <input
                type="checkbox"
                checked={permissionMap.has(permission.key)}
                onChange={(event) => setSelected((current) =>
                  event.target.checked
                    ? [...current, permission.key]
                    : current.filter((key) => key !== permission.key),
                )}
              />
              <span>
                <span className="block font-medium">{permission.key}</span>
                <span className="text-sm text-muted-foreground">{permission.description}</span>
              </span>
            </label>
          ))}
          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? "Saving..." : "Save permissions"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
