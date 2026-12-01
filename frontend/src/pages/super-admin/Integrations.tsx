import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Mail, MessageSquare, CreditCard, Save } from "lucide-react";

interface IntegrationCard {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  enabled: boolean;
  fields: { label: string; placeholder: string; key: string; type?: string }[];
}

type IntegrationState = {
  smtp_host: string;
  smtp_port: string;
  smtp_user: string;
  smtp_pass: string;
  sms_provider: string;
  sms_api_key: string;
  payment_gateway: string;
  payment_key: string;
  email_enabled: boolean;
  sms_enabled: boolean;
  payment_enabled: boolean;
};

export function SuperAdminIntegrations() {
  const [state, setState] = useState<IntegrationState>({
    smtp_host: "",
    smtp_port: "587",
    smtp_user: "",
    smtp_pass: "",
    sms_provider: "",
    sms_api_key: "",
    payment_gateway: "",
    payment_key: "",
    email_enabled: false,
    sms_enabled: false,
    payment_enabled: false,
  });

  const saveMutation = useMutation({
    mutationFn: async (_data: Partial<IntegrationState>) => {
      await new Promise((r) => setTimeout(r, 300));
    },
    onSuccess: () => toast.success("Integration settings saved"),
    onError: () => toast.error("Failed to save"),
  });

  const setField = (key: keyof IntegrationState, value: string | boolean) => {
    setState((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        description="Configure email, SMS, and payment integrations"
      />

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {/* Email */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                <Mail className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 dark:text-white">Email (SMTP)</p>
                <p className="text-xs text-gray-500">Outgoing email configuration</p>
              </div>
            </div>
            <Switch checked={state.email_enabled} onCheckedChange={(v) => setField("email_enabled", v)} />
          </div>
          <div className="space-y-2">
            <Label>SMTP Host</Label>
            <Input value={state.smtp_host} onChange={(e) => setField("smtp_host", e.target.value)} placeholder="smtp.example.com" />
          </div>
          <div className="space-y-2">
            <Label>SMTP Port</Label>
            <Input value={state.smtp_port} onChange={(e) => setField("smtp_port", e.target.value)} placeholder="587" />
          </div>
          <div className="space-y-2">
            <Label>Username</Label>
            <Input value={state.smtp_user} onChange={(e) => setField("smtp_user", e.target.value)} placeholder="user@example.com" />
          </div>
          <div className="space-y-2">
            <Label>Password</Label>
            <Input type="password" value={state.smtp_pass} onChange={(e) => setField("smtp_pass", e.target.value)} placeholder="••••••••" />
          </div>
          <Button size="sm" onClick={() => saveMutation.mutate({ smtp_host: state.smtp_host })}>
            <Save className="h-4 w-4 mr-2" /> Save
          </Button>
        </div>

        {/* SMS */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                <MessageSquare className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 dark:text-white">SMS</p>
                <p className="text-xs text-gray-500">SMS provider configuration</p>
              </div>
            </div>
            <Switch checked={state.sms_enabled} onCheckedChange={(v) => setField("sms_enabled", v)} />
          </div>
          <div className="space-y-2">
            <Label>Provider</Label>
            <Input value={state.sms_provider} onChange={(e) => setField("sms_provider", e.target.value)} placeholder="e.g. Twilio, AfricasTalking" />
          </div>
          <div className="space-y-2">
            <Label>API Key</Label>
            <Input type="password" value={state.sms_api_key} onChange={(e) => setField("sms_api_key", e.target.value)} placeholder="••••••••" />
          </div>
          <Button size="sm" onClick={() => saveMutation.mutate({ sms_provider: state.sms_provider })}>
            <Save className="h-4 w-4 mr-2" /> Save
          </Button>
        </div>

        {/* Payment */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 dark:bg-amber-900/30 rounded-lg">
                <CreditCard className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 dark:text-white">Payment</p>
                <p className="text-xs text-gray-500">Payment gateway configuration</p>
              </div>
            </div>
            <Switch checked={state.payment_enabled} onCheckedChange={(v) => setField("payment_enabled", v)} />
          </div>
          <div className="space-y-2">
            <Label>Gateway</Label>
            <Input value={state.payment_gateway} onChange={(e) => setField("payment_gateway", e.target.value)} placeholder="e.g. Chapa, Telebirr" />
          </div>
          <div className="space-y-2">
            <Label>API Key</Label>
            <Input type="password" value={state.payment_key} onChange={(e) => setField("payment_key", e.target.value)} placeholder="••••••••" />
          </div>
          <Button size="sm" onClick={() => saveMutation.mutate({ payment_gateway: state.payment_gateway })}>
            <Save className="h-4 w-4 mr-2" /> Save
          </Button>
        </div>
      </div>
    </div>
  );
}
