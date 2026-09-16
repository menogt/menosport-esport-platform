import { Link } from "wouter";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { formatCents } from "@shared/arena";
import { StatusPill } from "@/components/StatusPill";
import { ErrorNotice, SkeletonBlock, Stat } from "@/components/site/Primitives";
import { trpc } from "@/lib/trpc";
import { AdminSection, AdminTable, BarSeries, formatDateTime } from "./AdminPrimitives";
import { rowsOf, type AdminDisputeRow, type AdminPaymentRow } from "./adminTypes";

const DIRECTION_ICON = { up: ArrowUpRight, down: ArrowDownRight, flat: Minus } as const;
const DIRECTION_TONE = { up: "text-lime-300", down: "text-red-300", flat: "text-white/40" } as const;

export function AdminOverviewTab() {
  const overview = trpc.admin.overview.useQuery();
  const analytics = trpc.analytics.overview.useQuery();
  const counts = overview.data?.counts;

  return (
    <div className="space-y-10">
      <AdminSection title="Platform at a glance" description="Live row counts from every core table.">
        {overview.isError ? <ErrorNotice message={overview.error.message} /> : overview.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 9 }).map((_, i) => <SkeletonBlock key={i} className="h-24" />)}</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Stat label="Users" value={counts?.users ?? 0} />
            <Stat label="Teams" value={counts?.teams ?? 0} />
            <Stat label="Clans" value={counts?.clans ?? 0} />
            <Stat label="Tournaments" value={counts?.tournaments ?? 0} hint={`${counts?.liveTournaments ?? 0} live now`} />
            <Stat label="Registrations" value={counts?.registrations ?? 0} />
            <Stat label="Open disputes" value={counts?.openDisputes ?? 0} className={counts?.openDisputes ? "border-red-400/30" : undefined} />
            <Stat label="Succeeded payments" value={counts?.payments ?? 0} />
            <Stat label="Media assets" value={counts?.media ?? 0} />
          </div>
        )}
      </AdminSection>

      <AdminSection title="30-day analytics" description={analytics.data?.generatedAt ? `Computed ${formatDateTime(analytics.data.generatedAt)}` : undefined}>
        {analytics.isError ? <ErrorNotice message={analytics.error.message} /> : analytics.isLoading ? (
          <div className="grid gap-3 md:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <SkeletonBlock key={i} className="h-28" />)}</div>
        ) : analytics.data ? (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-3">
              {analytics.data.metrics.map(metric => {
                const Icon = DIRECTION_ICON[metric.direction];
                return (
                  <div key={metric.key} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">{metric.label}</p>
                    <div className="mt-2 flex items-baseline gap-2">
                      <p className="font-display text-2xl font-semibold tracking-[-0.04em] text-white">{metric.value}</p>
                      {metric.delta && <span className={`inline-flex items-center gap-0.5 font-mono text-[11px] ${DIRECTION_TONE[metric.direction]}`}><Icon className="h-3 w-3" />{metric.delta}</span>}
                    </div>
                    <p className="mt-1 text-[11px] text-white/40">{metric.detail}</p>
                  </div>
                );
              })}
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              <BarSeries title="Registrations per day" points={analytics.data.series.registrationsPerDay} />
              <BarSeries title="Matches completed per day" points={analytics.data.series.matchesPerDay} />
              <BarSeries title="Revenue per day" points={analytics.data.series.revenuePerDay} format={cents => formatCents(cents)} />
            </div>
            <div className="flex flex-wrap gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">
              {Object.entries(analytics.data.totals.tournamentsByStatus).map(([status, total]) => <span key={status} className="rounded-full border border-white/10 px-3 py-1">{status.replace(/_/g, " ")}: <span className="text-white">{total}</span></span>)}
            </div>
          </div>
        ) : null}
      </AdminSection>

      <div className="grid gap-8 xl:grid-cols-2">
        <AdminSection title="Latest registrations">
          <AdminTable columns={["Tournament", "Team", "Status", "Registered by", "When"]} loading={overview.isLoading} error={overview.error?.message} empty={!overview.data?.latestRegistrations.length} minWidth={640}>
            {overview.data?.latestRegistrations.map(reg => (
              <tr key={reg.id}>
                <td>{reg.tournament ? <Link href={`/tournaments/${reg.tournament.id}`} className="text-white hover:text-lime-300">{reg.tournament.name}</Link> : `#${reg.tournamentId}`}</td>
                <td>{reg.team ? `${reg.team.tag} ${reg.team.name}` : `#${reg.teamId}`}</td>
                <td><StatusPill status={reg.status} /></td>
                <td>{reg.registeredByUser.name}</td>
                <td className="whitespace-nowrap">{formatDateTime(reg.createdAt)}</td>
              </tr>
            ))}
          </AdminTable>
        </AdminSection>
        <AdminSection title="Latest payments">
          <AdminTable columns={["User", "Kind", "Amount", "Status", "When"]} loading={overview.isLoading} error={overview.error?.message} empty={!overview.data?.latestPayments.length} minWidth={560}>
            {rowsOf<AdminPaymentRow>(overview.data?.latestPayments).map(payment => (
              <tr key={payment.id}>
                <td>{payment.user.name}</td>
                <td>{payment.kind === "order" ? payment.orderRef ?? "Order" : payment.tournament?.name ?? "Entry fee"}</td>
                <td className="font-mono">{formatCents(Number(payment.amountCents ?? 0), payment.currency ?? "USD")}</td>
                <td><StatusPill status={payment.status} /></td>
                <td className="whitespace-nowrap">{formatDateTime(payment.createdAt)}</td>
              </tr>
            ))}
          </AdminTable>
        </AdminSection>
      </div>

      <AdminSection title="Latest disputes">
        <AdminTable columns={["Match", "Tournament", "Opened by", "Status", "When"]} loading={overview.isLoading} error={overview.error?.message} empty={!overview.data?.latestDisputes.length} minWidth={640}>
          {rowsOf<AdminDisputeRow>(overview.data?.latestDisputes).map(dispute => (
            <tr key={dispute.id}>
              <td>{dispute.match ? <Link href={`/matches/${dispute.match.id}`} className="text-white hover:text-lime-300">{dispute.match.homeTeam?.name ?? "TBD"} vs {dispute.match.awayTeam?.name ?? "TBD"}</Link> : `#${dispute.matchId}`}</td>
              <td>{dispute.match?.tournament?.name ?? "—"}</td>
              <td>{dispute.openedByUser.name}</td>
              <td><StatusPill status={dispute.status} /></td>
              <td className="whitespace-nowrap">{formatDateTime(dispute.createdAt)}</td>
            </tr>
          ))}
        </AdminTable>
      </AdminSection>
    </div>
  );
}
