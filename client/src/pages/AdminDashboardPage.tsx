import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { AdminOverviewTab } from "@/components/admin/AdminOverviewTab";
import { AdminClansTab, AdminTeamsTab, AdminUsersTab } from "@/components/admin/AdminPeopleTabs";
import { AdminDisputesTab, AdminMatchesTab, AdminPayoutsTab, AdminRegistrationsTab, AdminTournamentsTab } from "@/components/admin/AdminCompetitionTabs";
import { AdminOrdersTab, AdminPaymentsTab, AdminProductsTab, AdminSponsorsTab } from "@/components/admin/AdminCommerceTabs";
import { AdminAnnouncementsTab, AdminMediaTab } from "@/components/admin/AdminContentTabs";
import { EmptyState, PageHeading } from "@/components/site/Primitives";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TABS = [
  { value: "overview", label: "Overview", component: AdminOverviewTab },
  { value: "users", label: "Users", component: AdminUsersTab },
  { value: "teams", label: "Teams", component: AdminTeamsTab },
  { value: "clans", label: "Clans", component: AdminClansTab },
  { value: "tournaments", label: "Tournaments", component: AdminTournamentsTab },
  { value: "matches", label: "Matches", component: AdminMatchesTab },
  { value: "registrations", label: "Registrations", component: AdminRegistrationsTab },
  { value: "disputes", label: "Disputes", component: AdminDisputesTab },
  { value: "payouts", label: "Prize payouts", component: AdminPayoutsTab },
  { value: "payments", label: "Payments", component: AdminPaymentsTab },
  { value: "sponsors", label: "Sponsors", component: AdminSponsorsTab },
  { value: "products", label: "Products", component: AdminProductsTab },
  { value: "orders", label: "Orders", component: AdminOrdersTab },
  { value: "media", label: "Media", component: AdminMediaTab },
  { value: "announcements", label: "Announcements", component: AdminAnnouncementsTab },
] as const;

type TabValue = (typeof TABS)[number]["value"];

function tabFromHash(): TabValue {
  const hash = typeof window !== "undefined" ? window.location.hash.replace(/^#/, "") : "";
  return (TABS.some(tab => tab.value === hash) ? hash : "overview") as TabValue;
}

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<TabValue>(tabFromHash);

  useEffect(() => {
    const sync = () => setTab(tabFromHash());
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const selectTab = (value: string) => {
    setTab(value as TabValue);
    if (typeof window !== "undefined") window.history.replaceState(null, "", `#${value}`);
  };

  return (
    <DashboardLayout>
      <div className="px-5 py-8 text-white sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1400px] space-y-8">
          <PageHeading eyebrow="Admin console" title="Platform operations" description="Users, competition, commerce, and content across the whole arena. Every action here writes straight to production data." />
          {user && user.role !== "admin" ? (
            <EmptyState
              icon={ShieldAlert}
              title="Admin access is required"
              description={`You are signed in as ${user.email ?? user.name ?? "a player"} with the ${user.role} role. The platform owner promotes an account by running UPDATE public.users SET role = 'admin' WHERE email = '<your email>'; in the Supabase SQL editor. Sign out and back in afterwards.`}
              action={<Link href="/dashboard/player"><Button variant="outline" className="border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]">Back to your dashboard</Button></Link>}
            />
          ) : (
            <Tabs value={tab} onValueChange={selectTab} className="gap-6">
              <div className="overflow-x-auto pb-1">
                <TabsList className="h-auto w-max gap-1 rounded-2xl border border-white/10 bg-white/[0.03] p-1">
                  {TABS.map(item => <TabsTrigger key={item.value} value={item.value} className="rounded-xl px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white/55 data-[state=active]:bg-lime-300 data-[state=active]:text-black data-[state=active]:shadow-none">{item.label}</TabsTrigger>)}
                </TabsList>
              </div>
              {TABS.map(item => <TabsContent key={item.value} value={item.value}><item.component /></TabsContent>)}
            </Tabs>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
