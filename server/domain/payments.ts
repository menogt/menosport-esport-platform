/**
 * Payments domain (sandbox provider). No real money moves: every charge is a
 * `succeeded` sandbox row with an `sbx_` reference so the client can exercise
 * the full entry-fee and checkout flow.
 */
import type { PaymentStatus } from "@shared/arena";
import { assertTeamCaptain, loadTournament, type Actor } from "./matches";
import { badRequest, camelRows, db, fail, forbidden, camel } from "./_shared";

export type PaymentView = {
  id: number;
  userId: number;
  kind: "entry_fee" | "order";
  tournamentId: number | null;
  teamId: number | null;
  orderId: number | null;
  amountCents: number;
  currency: string;
  status: PaymentStatus;
  provider: string;
  reference: string | null;
  createdAt: Date;
  updatedAt: Date;
  tournament: { id: number; name: string } | null;
  team: { id: number; name: string; tag: string } | null;
};

const PAYMENT_SELECT = "*, tournament:tournaments(id,name), team:teams(id,name,tag)";

function toView(row: Record<string, any>): PaymentView {
  const payment = camel<PaymentView>(row);
  return {
    ...payment,
    amountCents: Number(payment.amountCents),
    tournament: row.tournament ? { id: Number(row.tournament.id), name: String(row.tournament.name) } : null,
    team: row.team ? { id: Number(row.team.id), name: String(row.team.name), tag: String(row.team.tag) } : null,
  };
}

export async function listMyPayments(actor: Actor): Promise<PaymentView[]> {
  const { data, error } = await db().from("payments").select(PAYMENT_SELECT).eq("user_id", actor.id).order("created_at", { ascending: false }).limit(100);
  if (error) fail(error, "Payment lookup failed");
  return camelRows(data).length ? (data ?? []).map(toView) : [];
}

export function sandboxReference(): string {
  return `sbx_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export type SandboxChargeInput = { amountCents: number; purpose: "entry_fee" | "order"; tournamentId?: number; teamId?: number; orderId?: number };

/** Paid entries grow the prize pool, so a charge must match something this user really owes. */
async function assertPayable(actor: Actor, input: SandboxChargeInput): Promise<void> {
  if (input.purpose === "order") {
    const { data, error } = await db().from("orders").select("user_id, status, total_cents").eq("id", input.orderId!).maybeSingle();
    if (error) fail(error, "Order lookup failed");
    if (!data || Number(data.user_id) !== actor.id) forbidden("That order isn't yours.");
    if (data.status !== "pending_checkout") badRequest("That order isn't waiting for a payment.");
    if (Number(data.total_cents) !== input.amountCents) badRequest("The amount doesn't match the order total.");
    return;
  }
  if (!input.teamId) badRequest("Entry fee payments must reference a team.");
  const tournament = await loadTournament(input.tournamentId!);
  await assertTeamCaptain(input.teamId, actor, "Only the team owner or captain can pay its entry fee.");
  if (tournament.entryFeeCents <= 0 || tournament.entryFeeCents !== input.amountCents) badRequest("The amount doesn't match the entry fee.");
  const { data, error } = await db().from("tournament_registrations").select("payment_id").eq("tournament_id", tournament.id).eq("team_id", input.teamId).neq("status", "withdrawn").maybeSingle();
  if (error) fail(error, "Registration lookup failed");
  if (!data) badRequest("Register the team first.");
  if (data.payment_id) badRequest("This team has already paid.");
}

export async function sandboxCharge(actor: Actor, input: SandboxChargeInput): Promise<PaymentView> {
  if (input.purpose === "entry_fee" && !input.tournamentId) badRequest("Entry fee payments must reference a tournament.");
  if (input.purpose === "order" && !input.orderId) badRequest("Order payments must reference an order.");
  await assertPayable(actor, input);
  const { data, error } = await db().from("payments").insert({
    user_id: actor.id,
    kind: input.purpose,
    tournament_id: input.tournamentId ?? null,
    team_id: input.teamId ?? null,
    order_id: input.orderId ?? null,
    amount_cents: input.amountCents,
    currency: "USD",
    status: "succeeded",
    provider: "sandbox",
    reference: sandboxReference(),
  }).select(PAYMENT_SELECT).single();
  if (error) fail(error, "Sandbox charge failed");
  const settled = input.purpose === "order"
    ? await db().from("orders").update({ status: "paid", provider_reference: data.reference }).eq("id", input.orderId!)
    : await db().from("tournament_registrations").update({ payment_id: Number(data.id) }).eq("tournament_id", input.tournamentId!).eq("team_id", input.teamId!);
  if (settled.error) fail(settled.error, "Payment could not be recorded");
  return toView(data);
}
