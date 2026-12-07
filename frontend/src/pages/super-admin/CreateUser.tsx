import axios from "axios";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CircleCheck, Info, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CreateUserForm, createUserAccount, type CreateUserFormData } from "@/pages/admin/Users";

function getCreateErrorMessage(error: unknown) {
  if (axios.isAxiosError<{ message?: string | string[] }>(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join("; ");
    if (message) return message;
  }
  return error instanceof Error ? error.message : "Could not create user account";
}

export function SuperAdminCreateUser() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createMutation = useMutation({
    mutationFn: (data: CreateUserFormData) => createUserAccount(data, true),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["super-admin-users"] }),
        queryClient.invalidateQueries({ queryKey: ["super-admin-users-metrics"] }),
      ]);
      toast.success("User account created");
      navigate("/super-admin/users");
    },
    onError: (error) => toast.error(getCreateErrorMessage(error)),
  });

  return (
    <div className="space-y-6">
      <header>
        <Link to="/super-admin/users" className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-emerald-700 hover:text-emerald-800">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to user directory
        </Link>
        <p className="text-sm font-semibold text-emerald-700">Users &amp; Accounts / Create account</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Create user account</h1>
        <p className="mt-2 text-sm text-slate-500">Add a system user and assign the appropriate access role.</p>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,0.8fr)]">
        <section className="rounded-xl border border-[#e7eee9] bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-center gap-3">
            <span className="rounded-lg bg-emerald-50 px-2.5 py-2 text-xs font-bold text-emerald-800">01</span>
            <div>
              <h2 className="font-semibold text-slate-900">Account information</h2>
              <p className="mt-0.5 text-xs text-slate-500">Enter user details and the role-specific information required for this account.</p>
            </div>
          </div>
          <CreateUserForm
            onSubmit={createMutation.mutate}
            isLoading={createMutation.isPending}
            onClose={() => navigate("/super-admin/users")}
            canCreateManagedAccounts
          />
        </section>

        <aside className="space-y-4">
          <section className="rounded-xl border border-[#e7eee9] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700"><Info className="h-5 w-5" /></span>
              <h2 className="font-semibold text-slate-900">Before you create</h2>
            </div>
            <p className="mt-3 text-sm text-slate-500">Check these details to avoid account duplication and incorrect access.</p>
            <ul className="mt-5 space-y-4">
              {[
                ["Unique email address", "The account email must not already exist."],
                ["Correct role", "Grant only the access required for the user’s responsibilities."],
                ["Verified identity", "Follow the school’s approved identity process."],
              ].map(([title, detail]) => (
                <li key={title} className="flex gap-3">
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  <span><span className="block text-sm font-medium text-slate-800">{title}</span><span className="mt-1 block text-xs text-slate-500">{detail}</span></span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-5">
            <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-emerald-700" aria-hidden="true" /><h2 className="font-semibold text-emerald-950">Security &amp; audit</h2></div>
            <ul className="mt-3 space-y-2 text-xs leading-5 text-emerald-950/75">
              <li>• Account creation is recorded in audit history.</li>
              <li>• Passwords are never displayed after creation.</li>
              <li>• Disabled accounts cannot access protected services.</li>
            </ul>
            <p className="mt-4 border-t border-emerald-200 pt-3 text-xs text-emerald-900/70">Permissions are enforced by the backend API.</p>
          </section>

          <section className="rounded-xl border border-[#e7eee9] bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Role catalog</h2>
            <p className="mt-2 text-sm text-slate-500">Role options and role-specific requirements follow the existing account workflows; the backend validates every protected action.</p>
          </section>

          <div className="flex justify-end"><Button variant="link" asChild className="h-auto p-0 text-emerald-700"><Link to="/super-admin/roles-permissions">Review role permissions</Link></Button></div>
        </aside>
      </div>
    </div>
  );
}
