import { CircleHelp, CreditCard, Mail, MessageSquare, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";

const providers = [
  { title: "Email delivery", detail: "No SMTP or email delivery adapter is configured.", icon: Mail },
  { title: "SMS delivery", detail: "No SMS provider adapter is configured.", icon: MessageSquare },
  { title: "Payment gateway", detail: "No external payment gateway adapter is configured.", icon: CreditCard },
];

export function SuperAdminIntegrations() {
  return (
    <div className="space-y-6">
      <PageHeader title="Integrations" description="Provider configuration and connection status" />
      <section className="flex max-w-4xl gap-3 rounded-lg border bg-muted/40 p-5">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div><h2 className="font-semibold">No runtime integration settings are available</h2><p className="mt-1 text-sm text-muted-foreground">The previous form only stored values in the browser and did not configure providers. It has been removed. Provider credentials must be supplied through a secured deployment secret store and connected to a tested backend adapter before delivery can be enabled.</p></div>
      </section>
      <div className="grid gap-4 md:grid-cols-3">
        {providers.map(({ title, detail, icon: Icon }) => (
          <section key={title} className="space-y-3 rounded-lg border bg-card p-5">
            <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Icon className="h-5 w-5 text-muted-foreground" /><h2 className="font-semibold">{title}</h2></div><CircleHelp aria-label="Not configured" className="h-4 w-4 text-amber-600" /></div>
            <p className="text-sm text-muted-foreground">Not configured</p><p className="text-xs text-muted-foreground">{detail}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
