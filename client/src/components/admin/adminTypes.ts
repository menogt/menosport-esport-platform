/**
 * Row shapes for admin lists whose server output spreads a loosely typed
 * database row (`{ ...camelRow, extras }`), which erases the row's own columns
 * from the inferred tRPC type. Fields mirror `server/domain/admin.ts` and the
 * Supabase migrations; keep them in sync when columns change.
 */
import type { DisputeStatus, MatchStatus, PaymentStatus, TournamentFormat, TournamentStatus } from "@shared/arena";

type Stamp = Date | string;
export type UserRef = { id: number; name: string; email: string | null };
export type NamedRef = { id: number; name: string };
export type TeamRef = { id: number; name: string; tag: string; logoUrl?: string | null };

export type AdminTeamRow = { id: number; name: string; tag: string; game: string; region: string | null; logoUrl: string | null; wins: number | null; losses: number | null; createdAt: Stamp; owner: UserRef };
export type AdminClanRow = { id: number; name: string; tag: string; region: string | null; verified: boolean | null; logoUrl: string | null; createdAt: Stamp; owner: UserRef };
export type AdminTournamentRow = { id: number; name: string; game: string; format: TournamentFormat; status: TournamentStatus; startsAt: Stamp; prizePoolCents: number; entryFeeCents: number; maxTeams: number; registeredCount: number; creator: NamedRef };
export type AdminPaymentRow = { id: number; userId: number; kind: "entry_fee" | "order"; amountCents: number; currency: string | null; status: PaymentStatus; provider: string; reference: string | null; createdAt: Stamp; user: UserRef; tournament: NamedRef | null; team: TeamRef | null; orderRef: string | null };
export type AdminCampaignRow = { id: number; sponsorId: number; tournamentId: number | null; clanId: number | null; placement: string; headline: string; body: string | null; ctaLabel: string | null; ctaUrl: string | null; startsAt: Stamp | null; endsAt: Stamp | null; active: boolean | null };
export type AdminSponsorRow = { id: number; name: string; mark: string; logoUrl: string | null; websiteUrl: string | null; tier: string; tone: string | null; clanId: number | null; active: boolean | null; clan: TeamRef | null; campaigns: AdminCampaignRow[] };
export type AdminProductRow = { id: number; sku: string; name: string; description: string | null; category: string; priceCents: number; currency: string | null; imageUrl: string | null; inventoryLabel: string | null; badge: string | null; color: string | null; orgLabel: string | null; clanId: number | null; active: boolean | null; createdAt: Stamp; clan: TeamRef | null };
export type AdminOrderItemRow = { orderId: number; productId: number; quantity: number; unitPriceCents: number; variantLabel: string | null; product: { id: number; sku: string; name: string } | null };
export type AdminOrderRow = { id: number; userId: number; status: string; currency: string | null; subtotalCents: number; totalCents: number; providerReference: string | null; createdAt: Stamp; user: UserRef; items: AdminOrderItemRow[] };
export type AdminMediaRow = { id: number; title: string; kind: string | null; game: string | null; thumbnailUrl: string | null; views: number | null; likes: number | null; published: boolean | null; createdAt: Stamp; uploader: { id: number; name: string; handle: string | null } };
export type AdminAnnouncementRow = { id: number; title: string; body: string; pinned: boolean; createdAt: Stamp; author: NamedRef; tournament: NamedRef | null };
export type AdminDisputeMatch = { id: number; status: MatchStatus; round: number; homeTeam: TeamRef | null; awayTeam: TeamRef | null; homeScore: number; awayScore: number; tournament: { id: number; name: string; game: string; status: string } | null };
export type AdminDisputeRow = { id: number; matchId: number; reason: string; status: DisputeStatus; adminDecision: string | null; winnerTeamId: number | null; createdAt: Stamp; resolvedAt: Stamp | null; match: AdminDisputeMatch | null; openedByUser: NamedRef; resolvedByUser: NamedRef | null };

/** Narrow a lossy server list to its documented row shape. */
export function rowsOf<T>(data: unknown): T[] {
  return (Array.isArray(data) ? data : []) as T[];
}
