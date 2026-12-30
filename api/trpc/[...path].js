// server/_core/app.ts
import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";

// shared/const.ts
var COOKIE_NAME = "app_session_id";
var ONE_YEAR_MS = 1e3 * 60 * 60 * 24 * 365;
var AXIOS_TIMEOUT_MS = 3e4;
var UNAUTHED_ERR_MSG = "Please login (10001)";
var NOT_ADMIN_ERR_MSG = "You do not have required permission (10002)";
var OAUTH_STATE_COOKIE = "__Host-oauth_state";
var decodeOAuthState = (state) => {
  let decoded;
  try {
    decoded = atob(state);
  } catch {
    return { redirectUri: "" };
  }
  try {
    const parsed = JSON.parse(decoded);
    if (parsed && typeof parsed.redirectUri === "string") return parsed;
  } catch {
  }
  return { redirectUri: decoded };
};

// server/_core/oauth.ts
import { parse as parseCookieHeader2 } from "cookie";

// server/db.ts
import { and, desc, eq } from "drizzle-orm";

// drizzle/schema.ts
import {
  int,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  unique,
  varchar
} from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";
var users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "organizer", "sponsor", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull()
});
var playerProfiles = mysqlTable(
  "player_profiles",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    handle: varchar("handle", { length: 48 }).notNull(),
    bio: text("bio"),
    region: varchar("region", { length: 64 }),
    primaryGame: varchar("primaryGame", { length: 64 }),
    wins: int("wins").default(0).notNull(),
    losses: int("losses").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
  },
  (table) => ({ userUnique: unique("player_profiles_user_unique").on(table.userId) })
);
var teams = mysqlTable("teams", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  name: varchar("name", { length: 80 }).notNull(),
  tag: varchar("tag", { length: 12 }).notNull(),
  game: varchar("game", { length: 64 }).notNull(),
  region: varchar("region", { length: 64 }),
  description: text("description"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var teamMembers = mysqlTable(
  "team_members",
  {
    teamId: int("teamId").notNull(),
    userId: int("userId").notNull(),
    role: mysqlEnum("role", ["captain", "player", "manager"]).default("player").notNull(),
    joinedAt: timestamp("joinedAt").defaultNow().notNull()
  },
  (table) => ({ pk: primaryKey({ columns: [table.teamId, table.userId] }) })
);
var clans = mysqlTable("clans", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  name: varchar("name", { length: 80 }).notNull(),
  tag: varchar("tag", { length: 12 }).notNull(),
  region: varchar("region", { length: 64 }),
  bio: text("bio"),
  foundedYear: int("foundedYear"),
  socials: text("socials"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var clanTeams = mysqlTable(
  "clan_teams",
  {
    clanId: int("clanId").notNull(),
    teamId: int("teamId").notNull(),
    addedAt: timestamp("addedAt").defaultNow().notNull()
  },
  (table) => ({ pk: primaryKey({ columns: [table.clanId, table.teamId] }) })
);
var clanMembers = mysqlTable(
  "clan_members",
  {
    clanId: int("clanId").notNull(),
    userId: int("userId").notNull(),
    role: mysqlEnum("role", ["owner", "manager", "scout", "member"]).default("member").notNull(),
    joinedAt: timestamp("joinedAt").defaultNow().notNull()
  },
  (table) => ({ pk: primaryKey({ columns: [table.clanId, table.userId] }) })
);
var tournaments = mysqlTable("tournaments", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  game: varchar("game", { length: 64 }).notNull(),
  format: mysqlEnum("format", ["single_elimination", "double_elimination", "round_robin", "swiss"]).default("single_elimination").notNull(),
  status: mysqlEnum("status", ["registration", "live", "completed"]).default("registration").notNull(),
  startsAt: timestamp("startsAt").notNull(),
  registrationClosesAt: timestamp("registrationClosesAt"),
  prizePoolCents: int("prizePoolCents").default(0).notNull(),
  entryFeeCents: int("entryFeeCents").default(0).notNull(),
  maxTeams: int("maxTeams").default(16).notNull(),
  rules: text("rules"),
  sponsorName: varchar("sponsorName", { length: 120 }),
  streamUrl: varchar("streamUrl", { length: 500 }),
  clanEligible: int("clanEligible").default(0).notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var tournamentRegistrations = mysqlTable(
  "tournament_registrations",
  {
    id: int("id").autoincrement().primaryKey(),
    tournamentId: int("tournamentId").notNull(),
    teamId: int("teamId").notNull(),
    registeredBy: int("registeredBy").notNull(),
    status: mysqlEnum("status", ["pending", "confirmed", "checked_in", "withdrawn"]).default("pending").notNull(),
    acceptedRulesAt: timestamp("acceptedRulesAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
  },
  (table) => ({ uniqueRegistration: unique("tournament_team_unique").on(table.tournamentId, table.teamId) })
);
var matches = mysqlTable("matches", {
  id: int("id").autoincrement().primaryKey(),
  tournamentId: int("tournamentId").notNull(),
  round: int("round").notNull(),
  position: int("position").notNull(),
  homeTeamId: int("homeTeamId"),
  awayTeamId: int("awayTeamId"),
  homeScore: int("homeScore").default(0).notNull(),
  awayScore: int("awayScore").default(0).notNull(),
  status: mysqlEnum("status", ["upcoming", "live", "waiting", "disputed", "completed"]).default("upcoming").notNull(),
  scheduledAt: timestamp("scheduledAt"),
  winnerTeamId: int("winnerTeamId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var matchReports = mysqlTable("match_reports", {
  id: int("id").autoincrement().primaryKey(),
  matchId: int("matchId").notNull(),
  submittedBy: int("submittedBy").notNull(),
  teamId: int("teamId").notNull(),
  scoreFor: int("scoreFor").notNull(),
  scoreAgainst: int("scoreAgainst").notNull(),
  screenshotUrl: varchar("screenshotUrl", { length: 500 }),
  notes: text("notes"),
  status: mysqlEnum("status", ["submitted", "waiting_confirmation", "confirmed", "disputed", "admin_resolved"]).default("submitted").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var disputes = mysqlTable("disputes", {
  id: int("id").autoincrement().primaryKey(),
  matchId: int("matchId").notNull(),
  openedBy: int("openedBy").notNull(),
  reason: text("reason").notNull(),
  status: mysqlEnum("status", ["open", "under_review", "resolved"]).default("open").notNull(),
  adminDecision: text("adminDecision"),
  winnerTeamId: int("winnerTeamId"),
  resolvedBy: int("resolvedBy"),
  resolvedAt: timestamp("resolvedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var usersRelations = relations(users, ({ one, many }) => ({
  profile: one(playerProfiles, { fields: [users.id], references: [playerProfiles.userId] }),
  teams: many(teamMembers),
  ownedTeams: many(teams),
  ownedClans: many(clans),
  clanMemberships: many(clanMembers),
  createdTournaments: many(tournaments)
}));
var teamsRelations = relations(teams, ({ one, many }) => ({
  owner: one(users, { fields: [teams.ownerId], references: [users.id] }),
  members: many(teamMembers),
  clanLinks: many(clanTeams),
  registrations: many(tournamentRegistrations),
  submittedReports: many(matchReports)
}));
var clansRelations = relations(clans, ({ one, many }) => ({
  owner: one(users, { fields: [clans.ownerId], references: [users.id] }),
  teams: many(clanTeams),
  members: many(clanMembers)
}));
var tournamentsRelations = relations(tournaments, ({ one, many }) => ({
  creator: one(users, { fields: [tournaments.createdBy], references: [users.id] }),
  matches: many(matches),
  registrations: many(tournamentRegistrations)
}));
var matchesRelations = relations(matches, ({ one, many }) => ({
  tournament: one(tournaments, { fields: [matches.tournamentId], references: [tournaments.id] }),
  homeTeam: one(teams, { fields: [matches.homeTeamId], references: [teams.id] }),
  awayTeam: one(teams, { fields: [matches.awayTeamId], references: [teams.id] }),
  winner: one(teams, { fields: [matches.winnerTeamId], references: [teams.id] }),
  reports: many(matchReports),
  disputes: many(disputes)
}));
var teamMembersRelations = relations(teamMembers, ({ one }) => ({
  team: one(teams, { fields: [teamMembers.teamId], references: [teams.id] }),
  user: one(users, { fields: [teamMembers.userId], references: [users.id] })
}));
var clanTeamsRelations = relations(clanTeams, ({ one }) => ({
  clan: one(clans, { fields: [clanTeams.clanId], references: [clans.id] }),
  team: one(teams, { fields: [clanTeams.teamId], references: [teams.id] })
}));
var clanMembersRelations = relations(clanMembers, ({ one }) => ({
  clan: one(clans, { fields: [clanMembers.clanId], references: [clans.id] }),
  user: one(users, { fields: [clanMembers.userId], references: [users.id] })
}));
var tournamentRegistrationsRelations = relations(tournamentRegistrations, ({ one }) => ({
  tournament: one(tournaments, { fields: [tournamentRegistrations.tournamentId], references: [tournaments.id] }),
  team: one(teams, { fields: [tournamentRegistrations.teamId], references: [teams.id] }),
  registeredByUser: one(users, { fields: [tournamentRegistrations.registeredBy], references: [users.id] })
}));
var matchReportsRelations = relations(matchReports, ({ one }) => ({
  match: one(matches, { fields: [matchReports.matchId], references: [matches.id] }),
  submitter: one(users, { fields: [matchReports.submittedBy], references: [users.id] }),
  team: one(teams, { fields: [matchReports.teamId], references: [teams.id] })
}));
var disputesRelations = relations(disputes, ({ one }) => ({
  match: one(matches, { fields: [disputes.matchId], references: [matches.id] }),
  opener: one(users, { fields: [disputes.openedBy], references: [users.id] }),
  resolver: one(users, { fields: [disputes.resolvedBy], references: [users.id] }),
  winner: one(teams, { fields: [disputes.winnerTeamId], references: [teams.id] })
}));

// server/_core/env.ts
var ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? ""
};

// server/_core/supabaseAdmin.ts
import { createClient } from "@supabase/supabase-js";
var url = process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
var serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
function createOptionalSupabaseAdmin(urlValue, key) {
  if (!urlValue || !key) {
    console.warn("[Supabase] Server domain client is not configured");
    return null;
  }
  try {
    new URL(urlValue);
    return createClient(urlValue, key, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
  } catch (error) {
    console.warn("[Supabase] Ignoring invalid server domain client configuration", error);
    return null;
  }
}
var supabaseAdmin = createOptionalSupabaseAdmin(url, serviceRoleKey);
function hasSupabaseDomainClient() {
  return Boolean(supabaseAdmin);
}

// server/supabaseDomain.ts
var toDate = (value) => value ? new Date(String(value)) : null;
var camel = (row) => {
  const result = {};
  for (const [key, value] of Object.entries(row)) {
    result[key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
  }
  for (const key of ["createdAt", "updatedAt", "startsAt", "registrationClosesAt", "scheduledAt", "lastSignedIn", "resolvedAt", "readAt", "joinedAt"]) {
    if (key in result) result[key] = toDate(result[key]);
  }
  return result;
};
function requireClient() {
  if (!supabaseAdmin) throw new Error("Supabase domain client is not configured");
  return supabaseAdmin;
}
async function supabaseUpdatePlayerProfile(input) {
  const row = {
    user_id: input.userId,
    handle: input.handle.trim().toUpperCase(),
    bio: input.bio?.trim() || null,
    region: input.region?.trim().toUpperCase() || null,
    primary_game: input.primaryGame?.trim() || null
  };
  const { data, error } = await requireClient().from("player_profiles").upsert(row, { onConflict: "user_id" }).select().single();
  if (error) throw new Error(`[Supabase] Profile update failed: ${error.message}`);
  return camel(data);
}
async function supabaseGetPlayerDashboard(userId) {
  const client = requireClient();
  const [profileResult, teamsResult, tournamentsResult, matchesResult, clanResult] = await Promise.all([
    client.from("player_profiles").select("*").eq("user_id", userId).maybeSingle(),
    client.from("team_members").select("team:teams(*)").eq("user_id", userId),
    client.from("tournaments").select("*").order("starts_at", { ascending: false }).limit(6),
    client.from("matches").select("*").order("scheduled_at", { ascending: false }).limit(8),
    client.from("clans").select("*").eq("owner_id", userId).limit(1)
  ]);
  const failed = [profileResult, teamsResult, tournamentsResult, matchesResult, clanResult].find((result) => result.error);
  if (failed?.error) throw new Error(`[Supabase] Player dashboard failed: ${failed.error.message}`);
  return {
    profile: profileResult.data ? camel(profileResult.data) : { handle: "NEW_PLAYER", bio: null, region: "SEA", primaryGame: "VALORANT", wins: 0, losses: 0 },
    teams: (teamsResult.data ?? []).map((row) => camel(row.team)),
    tournaments: (tournamentsResult.data ?? []).map(camel),
    matches: (matchesResult.data ?? []).map(camel),
    clan: clanResult.data?.[0] ? camel(clanResult.data[0]) : null
  };
}
async function supabaseGetTeamsForUser(userId) {
  const { data, error } = await requireClient().from("team_members").select("team:teams(*)").eq("user_id", userId);
  if (error) throw new Error(`[Supabase] Team lookup failed: ${error.message}`);
  return (data ?? []).map((row) => camel(row.team));
}
async function supabaseCreateTeam(input) {
  const client = requireClient();
  const { data, error } = await client.from("teams").insert({ owner_id: input.ownerId, name: input.name.trim(), tag: input.tag.trim().toUpperCase(), game: input.game.trim(), region: input.region?.trim().toUpperCase() || null, description: input.description?.trim() || null }).select().single();
  if (error) throw new Error(`[Supabase] Team creation failed: ${error.message}`);
  const { error: memberError } = await client.from("team_members").insert({ team_id: data.id, user_id: input.ownerId, role: "captain" });
  if (memberError) throw new Error(`[Supabase] Team membership failed: ${memberError.message}`);
  return camel(data);
}
async function supabaseGetClansForUser(userId) {
  const { data, error } = await requireClient().from("clans").select("*").eq("owner_id", userId).order("created_at", { ascending: false });
  if (error) throw new Error(`[Supabase] Clan lookup failed: ${error.message}`);
  return (data ?? []).map(camel);
}
async function supabaseCreateClan(input) {
  const client = requireClient();
  const { data, error } = await client.from("clans").insert({ owner_id: input.ownerId, name: input.name.trim(), tag: input.tag.trim().toUpperCase(), region: input.region?.trim().toUpperCase() || null, bio: input.bio?.trim() || null, founded_year: input.foundedYear ?? null, socials: input.socials?.trim() || null }).select().single();
  if (error) throw new Error(`[Supabase] Clan creation failed: ${error.message}`);
  const { error: memberError } = await client.from("clan_members").insert({ clan_id: data.id, user_id: input.ownerId, role: "owner" });
  if (memberError) throw new Error(`[Supabase] Clan membership failed: ${memberError.message}`);
  return camel(data);
}
async function supabaseGetClanDashboard(clanId, userId) {
  const client = requireClient();
  const { data: clan, error } = await client.from("clans").select("*").eq("id", clanId).eq("owner_id", userId).maybeSingle();
  if (error) throw new Error(`[Supabase] Clan dashboard failed: ${error.message}`);
  if (!clan) return { clan: null, teams: [] };
  const { data: links, error: linkError } = await client.from("clan_teams").select("team:teams(*)").eq("clan_id", clanId);
  if (linkError) throw new Error(`[Supabase] Clan teams failed: ${linkError.message}`);
  return { clan: camel(clan), teams: (links ?? []).map((row) => camel(row.team)) };
}
async function supabaseCreateTournament(input) {
  const { data, error } = await requireClient().from("tournaments").insert({ created_by: input.createdBy, name: input.name.trim(), game: input.game.trim(), format: input.format, status: "registration", starts_at: input.startsAt.toISOString(), registration_closes_at: input.registrationClosesAt?.toISOString() ?? null, prize_pool_cents: input.prizePoolCents ?? 0, entry_fee_cents: input.entryFeeCents ?? 0, max_teams: input.maxTeams ?? 16, rules: input.rules?.trim() || null, sponsor_name: input.sponsorName?.trim() || null, stream_url: input.streamUrl?.trim() || null, clan_eligible: Boolean(input.clanEligible) }).select().single();
  if (error) throw new Error(`[Supabase] Tournament creation failed: ${error.message}`);
  return camel(data);
}
async function supabaseSubmitMatchReport(input) {
  const client = requireClient();
  const { data, error } = await client.from("match_reports").insert({ match_id: input.matchId, submitted_by: input.submittedBy, team_id: input.teamId, score_for: input.scoreFor, score_against: input.scoreAgainst, screenshot_url: input.screenshotUrl?.trim() || null, notes: input.notes?.trim() || null, status: "waiting_confirmation" }).select().single();
  if (error) throw new Error(`[Supabase] Match report failed: ${error.message}`);
  const { error: matchError } = await client.from("matches").update({ status: "waiting" }).eq("id", input.matchId);
  if (matchError) throw new Error(`[Supabase] Match status update failed: ${matchError.message}`);
  return camel(data);
}
async function supabaseOpenDispute(input) {
  const client = requireClient();
  const { data, error } = await client.from("disputes").insert({ match_id: input.matchId, opened_by: input.openedBy, reason: input.reason.trim(), status: "open" }).select().single();
  if (error) throw new Error(`[Supabase] Dispute creation failed: ${error.message}`);
  const { error: matchError } = await client.from("matches").update({ status: "disputed" }).eq("id", input.matchId);
  if (matchError) throw new Error(`[Supabase] Dispute match update failed: ${matchError.message}`);
  return camel(data);
}
async function supabaseGetOpenDisputes() {
  const { data, error } = await requireClient().from("disputes").select("*").eq("status", "open").order("created_at", { ascending: false });
  if (error) throw new Error(`[Supabase] Dispute lookup failed: ${error.message}`);
  return (data ?? []).map(camel);
}
async function supabaseResolveDispute(input) {
  const client = requireClient();
  const { data: dispute, error: lookupError } = await client.from("disputes").select("match_id").eq("id", input.disputeId).maybeSingle();
  if (lookupError) throw new Error(`[Supabase] Dispute lookup failed: ${lookupError.message}`);
  if (!dispute) return null;
  const { data, error } = await client.from("disputes").update({ status: "resolved", winner_team_id: input.winnerTeamId, admin_decision: input.adminDecision.trim(), resolved_by: input.resolvedBy, resolved_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", input.disputeId).select().single();
  if (error) throw new Error(`[Supabase] Dispute resolution failed: ${error.message}`);
  const { error: matchError } = await client.from("matches").update({ status: "completed", winner_team_id: input.winnerTeamId }).eq("id", dispute.match_id);
  if (matchError) throw new Error(`[Supabase] Resolved match update failed: ${matchError.message}`);
  return camel(data);
}

// server/db.ts
var _db = null;
var isVitestRuntime = process.env.NODE_ENV === "test" || Boolean(process.env.VITEST_WORKER_ID) || process.argv.some((argument) => argument.includes("vitest"));
var shouldUseSupabaseDomain = () => !isVitestRuntime && hasSupabaseDomainClient();
async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      const { drizzle } = await import("drizzle-orm/mysql2");
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}
function normalizeSupabaseUserId(openId) {
  return openId.startsWith("supabase:") ? openId.slice("supabase:".length) : openId;
}
function mapSupabaseUser(row) {
  const supabaseUserId = String(row.supabase_user_id);
  return {
    id: Number(row.id),
    openId: `supabase:${supabaseUserId}`,
    name: row.name ?? null,
    email: row.email ?? null,
    loginMethod: "supabase",
    role: row.role ?? "user",
    lastSignedIn: new Date(String(row.last_signed_in)),
    createdAt: new Date(String(row.created_at)),
    updatedAt: new Date(String(row.updated_at))
  };
}
function buildSupabaseUserUpsertRow(user, ownerOpenId = ENV.ownerOpenId) {
  const row = {
    supabase_user_id: normalizeSupabaseUserId(user.openId),
    name: user.name ?? null,
    email: user.email ?? null,
    last_signed_in: (user.lastSignedIn ?? /* @__PURE__ */ new Date()).toISOString()
  };
  if (user.role !== void 0) {
    row.role = user.role;
  } else if (ownerOpenId && user.openId === ownerOpenId) {
    row.role = "admin";
  }
  return row;
}
async function upsertUser(user) {
  if (!user.openId) throw new Error("User openId is required for upsert");
  if (shouldUseSupabaseDomain() && supabaseAdmin) {
    const row = buildSupabaseUserUpsertRow(user);
    const { error } = await supabaseAdmin.from("users").upsert(row, { onConflict: "supabase_user_id" });
    if (error) throw new Error(`[Supabase] Failed to upsert user: ${error.message}`);
    return;
  }
  const db2 = await getDb();
  if (!db2) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }
  const values = { openId: user.openId };
  const updateSet = {};
  const textFields = ["name", "email", "loginMethod"];
  for (const field of textFields) {
    if (user[field] === void 0) continue;
    const normalized = user[field] ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  }
  if (user.lastSignedIn !== void 0) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== void 0) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  values.lastSignedIn ??= /* @__PURE__ */ new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = /* @__PURE__ */ new Date();
  await db2.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}
async function getUserByOpenId(openId) {
  if (shouldUseSupabaseDomain() && supabaseAdmin) {
    const { data, error } = await supabaseAdmin.from("users").select("*").eq("supabase_user_id", normalizeSupabaseUserId(openId)).maybeSingle();
    if (error) throw new Error(`[Supabase] Failed to load user: ${error.message}`);
    return data ? mapSupabaseUser(data) : void 0;
  }
  const db2 = await getDb();
  if (!db2) return void 0;
  const result = await db2.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}
var fallbackTournaments = [
  {
    id: 101,
    name: "Neon Circuit: Open Qualifier",
    game: "VALORANT",
    format: "single_elimination",
    status: "registration",
    startsAt: /* @__PURE__ */ new Date("2026-09-12T18:00:00Z"),
    registrationClosesAt: /* @__PURE__ */ new Date("2026-09-10T18:00:00Z"),
    prizePoolCents: 25e4,
    maxTeams: 32,
    createdBy: 1,
    createdAt: /* @__PURE__ */ new Date(),
    updatedAt: /* @__PURE__ */ new Date()
  },
  {
    id: 102,
    name: "Meno Arena Clash #04",
    game: "Mobile Legends",
    format: "single_elimination",
    status: "live",
    startsAt: /* @__PURE__ */ new Date("2026-08-22T14:00:00Z"),
    registrationClosesAt: null,
    prizePoolCents: 5e5,
    maxTeams: 16,
    createdBy: 1,
    createdAt: /* @__PURE__ */ new Date(),
    updatedAt: /* @__PURE__ */ new Date()
  }
];
var fallbackTeams = [
  { id: 201, ownerId: 1, name: "Null Sector", tag: "NSEC", game: "VALORANT", region: "SEA", description: "Precision under pressure.", createdAt: /* @__PURE__ */ new Date(), updatedAt: /* @__PURE__ */ new Date() }
];
var fallbackMatches = [
  { id: 301, tournamentId: 102, round: 1, position: 1, homeTeamId: 201, awayTeamId: null, homeScore: 2, awayScore: 0, status: "live", scheduledAt: /* @__PURE__ */ new Date(), winnerTeamId: null, createdAt: /* @__PURE__ */ new Date(), updatedAt: /* @__PURE__ */ new Date() }
];
async function updatePlayerProfile(input) {
  if (shouldUseSupabaseDomain()) return supabaseUpdatePlayerProfile(input);
  const db2 = await getDb();
  const normalized = {
    userId: input.userId,
    handle: input.handle.trim().toUpperCase(),
    bio: input.bio?.trim() || null,
    region: input.region?.trim().toUpperCase() || null,
    primaryGame: input.primaryGame?.trim() || null
  };
  if (!db2) return { ...normalized, id: 0, wins: 0, losses: 0, createdAt: /* @__PURE__ */ new Date(), updatedAt: /* @__PURE__ */ new Date() };
  await db2.insert(playerProfiles).values(normalized).onDuplicateKeyUpdate({ set: { handle: normalized.handle, bio: normalized.bio, region: normalized.region, primaryGame: normalized.primaryGame } });
  const rows = await db2.select().from(playerProfiles).where(eq(playerProfiles.userId, input.userId)).limit(1);
  return rows[0];
}
async function getPlayerDashboard(userId) {
  if (shouldUseSupabaseDomain()) return supabaseGetPlayerDashboard(userId);
  const db2 = await getDb();
  if (!db2) {
    return {
      profile: { handle: "NOVA_PLAYER", bio: "Competing from the front line.", region: "SEA", primaryGame: "VALORANT", wins: 18, losses: 7 },
      teams: fallbackTeams,
      tournaments: fallbackTournaments,
      matches: fallbackMatches,
      clan: { name: "Axiom Collective", tag: "AXM", region: "SEA" }
    };
  }
  const [profileRows, memberships, tournamentRows, matchRows, ownedClans] = await Promise.all([
    db2.select().from(playerProfiles).where(eq(playerProfiles.userId, userId)).limit(1),
    db2.select({ team: teams }).from(teamMembers).innerJoin(teams, eq(teamMembers.teamId, teams.id)).where(eq(teamMembers.userId, userId)),
    db2.select().from(tournaments).orderBy(desc(tournaments.startsAt)).limit(6),
    db2.select().from(matches).orderBy(desc(matches.scheduledAt)).limit(8),
    db2.select().from(clans).where(eq(clans.ownerId, userId)).limit(1)
  ]);
  return {
    profile: profileRows[0] ?? { handle: "NEW_PLAYER", bio: null, region: "SEA", primaryGame: "VALORANT", wins: 0, losses: 0 },
    teams: memberships.map((item) => item.team),
    tournaments: tournamentRows.length ? tournamentRows : fallbackTournaments,
    matches: matchRows.length ? matchRows : fallbackMatches,
    clan: ownedClans[0] ?? null
  };
}
async function getTeamsForUser(userId) {
  if (shouldUseSupabaseDomain()) return supabaseGetTeamsForUser(userId);
  const db2 = await getDb();
  if (!db2) return fallbackTeams;
  const rows = await db2.select({ team: teams }).from(teamMembers).innerJoin(teams, eq(teamMembers.teamId, teams.id)).where(eq(teamMembers.userId, userId));
  return rows.length ? rows.map((row) => row.team) : fallbackTeams;
}
async function createTeamForUser(input) {
  if (shouldUseSupabaseDomain()) return supabaseCreateTeam(input);
  const db2 = await getDb();
  if (!db2) return { ...input, id: Date.now(), createdAt: /* @__PURE__ */ new Date(), updatedAt: /* @__PURE__ */ new Date() };
  const result = await db2.insert(teams).values(input);
  const teamId = Number(result[0].insertId);
  await db2.insert(teamMembers).values({ teamId, userId: input.ownerId, role: "captain" });
  const rows = await db2.select().from(teams).where(eq(teams.id, teamId)).limit(1);
  return rows[0];
}
var fallbackClans = [
  { id: 401, ownerId: 1, name: "Axiom Collective", tag: "AXM", region: "SEA", bio: "A multi-title competitive collective built for high-pressure rooms.", foundedYear: 2022, socials: "discord.com/axiom", createdAt: /* @__PURE__ */ new Date(), updatedAt: /* @__PURE__ */ new Date() }
];
async function getClansForUser(userId) {
  if (shouldUseSupabaseDomain()) return supabaseGetClansForUser(userId);
  const db2 = await getDb();
  if (!db2) return fallbackClans;
  const rows = await db2.select().from(clans).where(eq(clans.ownerId, userId)).orderBy(desc(clans.createdAt));
  return rows.length ? rows : fallbackClans;
}
async function createClanForUser(input) {
  if (shouldUseSupabaseDomain()) return supabaseCreateClan(input);
  const db2 = await getDb();
  const values = {
    ownerId: input.ownerId,
    name: input.name.trim(),
    tag: input.tag.trim().toUpperCase(),
    region: input.region?.trim().toUpperCase() || null,
    bio: input.bio?.trim() || null,
    foundedYear: input.foundedYear ?? null,
    socials: input.socials?.trim() || null
  };
  if (!db2) return { ...values, id: Date.now(), createdAt: /* @__PURE__ */ new Date(), updatedAt: /* @__PURE__ */ new Date() };
  const result = await db2.insert(clans).values(values);
  const clanId = Number(result[0].insertId);
  await db2.insert(clanMembers).values({ clanId, userId: input.ownerId, role: "owner" });
  const rows = await db2.select().from(clans).where(eq(clans.id, clanId)).limit(1);
  return rows[0];
}
async function getClanDashboard(clanId, userId) {
  if (shouldUseSupabaseDomain()) return supabaseGetClanDashboard(clanId, userId);
  const db2 = await getDb();
  if (!db2) return { clan: fallbackClans.find((clan) => clan.id === clanId) ?? null, teams: fallbackTeams };
  const clanRows = await db2.select().from(clans).where(and(eq(clans.id, clanId), eq(clans.ownerId, userId))).limit(1);
  if (!clanRows[0]) return { clan: null, teams: [] };
  const teamRows = await db2.select({ team: teams }).from(clanTeams).innerJoin(teams, eq(clanTeams.teamId, teams.id)).where(eq(clanTeams.clanId, clanId));
  return { clan: clanRows[0], teams: teamRows.map((row) => row.team) };
}
async function createTournamentForUser(input) {
  if (shouldUseSupabaseDomain()) return supabaseCreateTournament(input);
  const db2 = await getDb();
  const values = {
    createdBy: input.createdBy,
    name: input.name.trim(),
    game: input.game.trim(),
    format: input.format,
    status: "registration",
    startsAt: input.startsAt,
    registrationClosesAt: input.registrationClosesAt ?? null,
    prizePoolCents: input.prizePoolCents ?? 0,
    entryFeeCents: input.entryFeeCents ?? 0,
    maxTeams: input.maxTeams ?? 16,
    rules: input.rules?.trim() || null,
    sponsorName: input.sponsorName?.trim() || null,
    streamUrl: input.streamUrl?.trim() || null,
    clanEligible: input.clanEligible ? 1 : 0
  };
  if (!db2) return { ...values, id: Date.now(), createdAt: /* @__PURE__ */ new Date(), updatedAt: /* @__PURE__ */ new Date() };
  const result = await db2.insert(tournaments).values(values);
  const tournamentId = Number(result[0].insertId);
  const rows = await db2.select().from(tournaments).where(eq(tournaments.id, tournamentId)).limit(1);
  return rows[0];
}
async function submitMatchReport(input) {
  if (shouldUseSupabaseDomain()) return supabaseSubmitMatchReport(input);
  const db2 = await getDb();
  const values = {
    matchId: input.matchId,
    submittedBy: input.submittedBy,
    teamId: input.teamId,
    scoreFor: input.scoreFor,
    scoreAgainst: input.scoreAgainst,
    screenshotUrl: input.screenshotUrl?.trim() || null,
    notes: input.notes?.trim() || null,
    status: "waiting_confirmation"
  };
  if (!db2) return { ...values, id: Date.now(), createdAt: /* @__PURE__ */ new Date(), updatedAt: /* @__PURE__ */ new Date() };
  const result = await db2.insert(matchReports).values(values);
  await db2.update(matches).set({ status: "waiting" }).where(eq(matches.id, input.matchId));
  const reportId = Number(result[0].insertId);
  const rows = await db2.select().from(matchReports).where(eq(matchReports.id, reportId)).limit(1);
  return rows[0];
}
async function openMatchDispute(input) {
  if (shouldUseSupabaseDomain()) return supabaseOpenDispute(input);
  const db2 = await getDb();
  const values = { matchId: input.matchId, openedBy: input.openedBy, reason: input.reason.trim(), status: "open" };
  if (!db2) return { ...values, id: Date.now(), adminDecision: null, winnerTeamId: null, resolvedBy: null, resolvedAt: null, createdAt: /* @__PURE__ */ new Date(), updatedAt: /* @__PURE__ */ new Date() };
  const result = await db2.insert(disputes).values(values);
  await db2.update(matches).set({ status: "disputed" }).where(eq(matches.id, input.matchId));
  const disputeId = Number(result[0].insertId);
  const rows = await db2.select().from(disputes).where(eq(disputes.id, disputeId)).limit(1);
  return rows[0];
}
async function getOpenDisputes() {
  if (shouldUseSupabaseDomain()) return supabaseGetOpenDisputes();
  const db2 = await getDb();
  if (!db2) return [];
  return db2.select().from(disputes).where(eq(disputes.status, "open")).orderBy(desc(disputes.createdAt));
}
async function resolveMatchDispute(input) {
  if (shouldUseSupabaseDomain()) return supabaseResolveDispute(input);
  const db2 = await getDb();
  if (!db2) return { ...input, status: "resolved", resolvedAt: /* @__PURE__ */ new Date() };
  const disputeRows = await db2.select().from(disputes).where(eq(disputes.id, input.disputeId)).limit(1);
  const dispute = disputeRows[0];
  if (!dispute) return null;
  await db2.update(disputes).set({ status: "resolved", winnerTeamId: input.winnerTeamId, adminDecision: input.adminDecision.trim(), resolvedBy: input.resolvedBy, resolvedAt: /* @__PURE__ */ new Date() }).where(eq(disputes.id, input.disputeId));
  await db2.update(matches).set({ status: "completed", winnerTeamId: input.winnerTeamId }).where(eq(matches.id, dispute.matchId));
  const rows = await db2.select().from(disputes).where(eq(disputes.id, input.disputeId)).limit(1);
  return rows[0];
}

// server/_core/cookies.ts
function isSecureRequest(req) {
  if (req.protocol === "https") return true;
  const forwardedProto = req.headers["x-forwarded-proto"];
  if (!forwardedProto) return false;
  const protoList = Array.isArray(forwardedProto) ? forwardedProto : forwardedProto.split(",");
  return protoList.some((proto) => proto.trim().toLowerCase() === "https");
}
function getSessionCookieOptions(req) {
  return {
    httpOnly: true,
    path: "/",
    sameSite: "none",
    secure: isSecureRequest(req)
  };
}

// shared/_core/errors.ts
var HttpError = class extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.name = "HttpError";
  }
};
var ForbiddenError = (msg) => new HttpError(403, msg);

// server/_core/sdk.ts
import axios from "axios";
import { parse as parseCookieHeader } from "cookie";
import { SignJWT, jwtVerify } from "jose";
var isNonEmptyString = (value) => typeof value === "string" && value.length > 0;
var EXCHANGE_TOKEN_PATH = `/webdev.v1.WebDevAuthPublicService/ExchangeToken`;
var GET_USER_INFO_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfo`;
var GET_USER_INFO_WITH_JWT_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt`;
var OAuthService = class {
  constructor(client) {
    this.client = client;
    console.log("[OAuth] Initialized with baseURL:", ENV.oAuthServerUrl);
    if (!ENV.oAuthServerUrl) {
      console.error(
        "[OAuth] ERROR: OAUTH_SERVER_URL is not configured! Set OAUTH_SERVER_URL environment variable."
      );
    }
  }
  decodeState(state) {
    return decodeOAuthState(state).redirectUri;
  }
  async getTokenByCode(code, state) {
    const payload = {
      clientId: ENV.appId,
      grantType: "authorization_code",
      code,
      redirectUri: this.decodeState(state)
    };
    const { data } = await this.client.post(
      EXCHANGE_TOKEN_PATH,
      payload
    );
    return data;
  }
  async getUserInfoByToken(token) {
    const { data } = await this.client.post(
      GET_USER_INFO_PATH,
      {
        accessToken: token.accessToken
      }
    );
    return data;
  }
};
var createOAuthHttpClient = () => axios.create({
  baseURL: ENV.oAuthServerUrl,
  timeout: AXIOS_TIMEOUT_MS
});
var SDKServer = class {
  client;
  oauthService;
  constructor(client = createOAuthHttpClient()) {
    this.client = client;
    this.oauthService = new OAuthService(this.client);
  }
  deriveLoginMethod(platforms, fallback) {
    if (fallback && fallback.length > 0) return fallback;
    if (!Array.isArray(platforms) || platforms.length === 0) return null;
    const set = new Set(
      platforms.filter((p) => typeof p === "string")
    );
    if (set.has("REGISTERED_PLATFORM_EMAIL")) return "email";
    if (set.has("REGISTERED_PLATFORM_GOOGLE")) return "google";
    if (set.has("REGISTERED_PLATFORM_APPLE")) return "apple";
    if (set.has("REGISTERED_PLATFORM_MICROSOFT") || set.has("REGISTERED_PLATFORM_AZURE"))
      return "microsoft";
    if (set.has("REGISTERED_PLATFORM_GITHUB")) return "github";
    const first = Array.from(set)[0];
    return first ? first.toLowerCase() : null;
  }
  /**
   * Exchange OAuth authorization code for access token
   * @example
   * const tokenResponse = await sdk.exchangeCodeForToken(code, state);
   */
  async exchangeCodeForToken(code, state) {
    return this.oauthService.getTokenByCode(code, state);
  }
  /**
   * Get user information using access token
   * @example
   * const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
   */
  async getUserInfo(accessToken) {
    const data = await this.oauthService.getUserInfoByToken({
      accessToken
    });
    const loginMethod = this.deriveLoginMethod(
      data?.platforms,
      data?.platform ?? data.platform ?? null
    );
    return {
      ...data,
      platform: loginMethod,
      loginMethod
    };
  }
  parseCookies(cookieHeader) {
    if (!cookieHeader) {
      return /* @__PURE__ */ new Map();
    }
    const parsed = parseCookieHeader(cookieHeader);
    return new Map(Object.entries(parsed));
  }
  getSessionSecret() {
    const secret = ENV.cookieSecret;
    return new TextEncoder().encode(secret);
  }
  /**
   * Create a session token for a Manus user openId
   * @example
   * const sessionToken = await sdk.createSessionToken(userInfo.openId);
   */
  async createSessionToken(openId, options = {}) {
    return this.signSession(
      {
        openId,
        appId: ENV.appId,
        name: options.name || ""
      },
      options
    );
  }
  async signSession(payload, options = {}) {
    const issuedAt = Date.now();
    const expiresInMs = options.expiresInMs ?? ONE_YEAR_MS;
    const expirationSeconds = Math.floor((issuedAt + expiresInMs) / 1e3);
    const secretKey = this.getSessionSecret();
    return new SignJWT({
      openId: payload.openId,
      appId: payload.appId,
      name: payload.name
    }).setProtectedHeader({ alg: "HS256", typ: "JWT" }).setExpirationTime(expirationSeconds).sign(secretKey);
  }
  async verifySession(cookieValue) {
    if (!cookieValue) {
      console.warn("[Auth] Missing session cookie");
      return null;
    }
    try {
      const secretKey = this.getSessionSecret();
      const { payload } = await jwtVerify(cookieValue, secretKey, {
        algorithms: ["HS256"]
      });
      const { openId, appId, name } = payload;
      if (!isNonEmptyString(openId) || !isNonEmptyString(appId) || !isNonEmptyString(name)) {
        console.warn("[Auth] Session payload missing required fields");
        return null;
      }
      return {
        openId,
        appId,
        name
      };
    } catch (error) {
      console.warn("[Auth] Session verification failed", String(error));
      return null;
    }
  }
  async getUserInfoWithJwt(jwtToken) {
    const payload = {
      jwtToken,
      projectId: ENV.appId
    };
    const { data } = await this.client.post(
      GET_USER_INFO_WITH_JWT_PATH,
      payload
    );
    const loginMethod = this.deriveLoginMethod(
      data?.platforms,
      data?.platform ?? data.platform ?? null
    );
    return {
      ...data,
      platform: loginMethod,
      loginMethod
    };
  }
  async authenticateRequest(req) {
    const cookies = this.parseCookies(req.headers.cookie);
    let sessionToken = cookies.get(COOKIE_NAME);
    if (!sessionToken) {
      const authHeader = req.headers.authorization;
      if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
        sessionToken = authHeader.slice(7);
      }
    }
    const session = await this.verifySession(sessionToken);
    if (!session) {
      throw ForbiddenError("Invalid session cookie");
    }
    if (session.openId.startsWith(CRON_OPEN_ID_PREFIX)) {
      const userInfo = await this.getUserInfoWithJwt(sessionToken ?? "");
      const taskUid = userInfo.taskUid ?? null;
      if (!taskUid) {
        throw ForbiddenError("Cron session missing task_uid");
      }
      return buildCronUser(userInfo);
    }
    const sessionUserId = session.openId;
    const signedInAt = /* @__PURE__ */ new Date();
    let user = await getUserByOpenId(sessionUserId);
    if (!user) {
      try {
        const userInfo = await this.getUserInfoWithJwt(sessionToken ?? "");
        await upsertUser({
          openId: userInfo.openId,
          name: userInfo.name || null,
          email: userInfo.email ?? null,
          loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
          lastSignedIn: signedInAt
        });
        user = await getUserByOpenId(userInfo.openId);
      } catch (error) {
        console.error("[Auth] Failed to sync user from OAuth:", error);
        throw ForbiddenError("Failed to sync user info");
      }
    }
    if (!user) {
      throw ForbiddenError("User not found");
    }
    await upsertUser({
      openId: user.openId,
      lastSignedIn: signedInAt
    });
    return user;
  }
};
var CRON_OPEN_ID_PREFIX = "cron_";
function buildCronUser(userInfo) {
  const now = /* @__PURE__ */ new Date();
  return {
    id: -1,
    openId: userInfo.openId,
    name: userInfo.name || "Manus Scheduled Task",
    email: null,
    loginMethod: null,
    role: "user",
    createdAt: now,
    updatedAt: now,
    lastSignedIn: now,
    taskUid: userInfo.taskUid ?? void 0,
    isCron: true
  };
}
var sdk = new SDKServer();

// server/_core/oauth.ts
function getQueryParam(req, key) {
  const value = req.query[key];
  return typeof value === "string" ? value : void 0;
}
function registerOAuthRoutes(app2) {
  app2.get("/api/oauth/callback", async (req, res) => {
    const code = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");
    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }
    const { nonce } = decodeOAuthState(state);
    const expectedNonce = parseCookieHeader2(req.headers.cookie ?? "")[OAUTH_STATE_COOKIE];
    if (!nonce || nonce !== expectedNonce) {
      res.status(403).json({ error: "invalid oauth state" });
      return;
    }
    res.clearCookie(OAUTH_STATE_COOKIE, { path: "/", secure: true, sameSite: "none" });
    try {
      const tokenResponse = await sdk.exchangeCodeForToken(code, state);
      const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
      if (!userInfo.openId) {
        res.status(400).json({ error: "openId missing from user info" });
        return;
      }
      await upsertUser({
        openId: userInfo.openId,
        name: userInfo.name || null,
        email: userInfo.email ?? null,
        loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
        lastSignedIn: /* @__PURE__ */ new Date()
      });
      const sessionToken = await sdk.createSessionToken(userInfo.openId, {
        name: userInfo.name || "",
        expiresInMs: ONE_YEAR_MS
      });
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.redirect(302, "/");
    } catch (error) {
      console.error("[OAuth] Callback failed", error);
      res.status(500).json({ error: "OAuth callback failed" });
    }
  });
}

// server/_core/storageProxy.ts
function registerStorageProxy(app2) {
  app2.get("/manus-storage/*", async (req, res) => {
    const key = req.params[0];
    if (!key) {
      res.status(400).send("Missing storage key");
      return;
    }
    if (!ENV.forgeApiUrl || !ENV.forgeApiKey) {
      res.status(500).send("Storage proxy not configured");
      return;
    }
    try {
      const forgeUrl = new URL(
        "v1/storage/presign/get",
        ENV.forgeApiUrl.replace(/\/+$/, "") + "/"
      );
      forgeUrl.searchParams.set("path", key);
      const forgeResp = await fetch(forgeUrl, {
        headers: { Authorization: `Bearer ${ENV.forgeApiKey}` }
      });
      if (!forgeResp.ok) {
        const body = await forgeResp.text().catch(() => "");
        console.error(`[StorageProxy] forge error: ${forgeResp.status} ${body}`);
        res.status(502).send("Storage backend error");
        return;
      }
      const { url: url6 } = await forgeResp.json();
      if (!url6) {
        res.status(502).send("Empty signed URL from backend");
        return;
      }
      res.set("Cache-Control", "no-store");
      res.redirect(307, url6);
    } catch (err) {
      console.error("[StorageProxy] failed:", err);
      res.status(502).send("Storage proxy error");
    }
  });
}

// server/_core/systemRouter.ts
import { z } from "zod";

// server/_core/notification.ts
import { TRPCError } from "@trpc/server";
var TITLE_MAX_LENGTH = 1200;
var CONTENT_MAX_LENGTH = 2e4;
var trimValue = (value) => value.trim();
var isNonEmptyString2 = (value) => typeof value === "string" && value.trim().length > 0;
var buildEndpointUrl = (baseUrl) => {
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL(
    "webdevtoken.v1.WebDevService/SendNotification",
    normalizedBase
  ).toString();
};
var validatePayload = (input) => {
  if (!isNonEmptyString2(input.title)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Notification title is required."
    });
  }
  if (!isNonEmptyString2(input.content)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Notification content is required."
    });
  }
  const title = trimValue(input.title);
  const content = trimValue(input.content);
  if (title.length > TITLE_MAX_LENGTH) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Notification title must be at most ${TITLE_MAX_LENGTH} characters.`
    });
  }
  if (content.length > CONTENT_MAX_LENGTH) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Notification content must be at most ${CONTENT_MAX_LENGTH} characters.`
    });
  }
  return { title, content };
};
async function notifyOwner(payload) {
  const { title, content } = validatePayload(payload);
  if (!ENV.forgeApiUrl) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service URL is not configured."
    });
  }
  if (!ENV.forgeApiKey) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service API key is not configured."
    });
  }
  const endpoint = buildEndpointUrl(ENV.forgeApiUrl);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${ENV.forgeApiKey}`,
        "content-type": "application/json",
        "connect-protocol-version": "1"
      },
      body: JSON.stringify({ title, content })
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn(
        `[Notification] Failed to notify owner (${response.status} ${response.statusText})${detail ? `: ${detail}` : ""}`
      );
      return false;
    }
    return true;
  } catch (error) {
    console.warn("[Notification] Error calling notification service:", error);
    return false;
  }
}

// server/_core/trpc.ts
import { initTRPC, TRPCError as TRPCError2 } from "@trpc/server";
import superjson from "superjson";
var t = initTRPC.context().create({
  transformer: superjson
});
var router = t.router;
var publicProcedure = t.procedure;
var requireUser = t.middleware(async (opts) => {
  const { ctx, next } = opts;
  if (!ctx.user) {
    throw new TRPCError2({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user
    }
  });
});
var protectedProcedure = t.procedure.use(requireUser);
var organizerProcedure = t.procedure.use(
  t.middleware(async (opts) => {
    const { ctx, next } = opts;
    if (!ctx.user) {
      throw new TRPCError2({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    }
    if (ctx.user.role !== "admin" && ctx.user.role !== "organizer") {
      throw new TRPCError2({ code: "FORBIDDEN", message: "Organizer access required. Ask an admin to grant the organizer role." });
    }
    return next({
      ctx: {
        ...ctx,
        user: ctx.user
      }
    });
  })
);
var adminProcedure = t.procedure.use(
  t.middleware(async (opts) => {
    const { ctx, next } = opts;
    if (!ctx.user || ctx.user.role !== "admin") {
      throw new TRPCError2({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    return next({
      ctx: {
        ...ctx,
        user: ctx.user
      }
    });
  })
);

// server/_core/systemRouter.ts
var systemRouter = router({
  health: publicProcedure.input(
    z.object({
      timestamp: z.number().min(0, "timestamp cannot be negative")
    })
  ).query(() => ({
    ok: true
  })),
  notifyOwner: adminProcedure.input(
    z.object({
      title: z.string().min(1, "title is required"),
      content: z.string().min(1, "content is required")
    })
  ).mutation(async ({ input }) => {
    const delivered = await notifyOwner(input);
    return {
      success: delivered
    };
  })
});

// shared/arena.ts
var USER_ROLES = ["user", "organizer", "sponsor", "admin"];
var TEAM_ROLES = ["captain", "player", "manager"];
var CLAN_ROLES = ["owner", "manager", "scout", "member"];
var TOURNAMENT_FORMATS = ["single_elimination", "double_elimination", "round_robin", "swiss"];
var TOURNAMENT_STATUSES = ["draft", "registration", "checkin", "live", "completed", "cancelled"];
var REGISTRATION_STATUSES = ["pending", "confirmed", "checked_in", "withdrawn"];
var MATCH_STATUSES = ["upcoming", "live", "waiting", "disputed", "completed"];
var DISPUTE_STATUSES = ["open", "under_review", "resolved"];
var PAYOUT_STATUSES = ["pending", "processing", "paid"];
var PAYMENT_STATUSES = ["pending", "succeeded", "failed", "refunded"];
var MEDIA_KINDS = ["short", "reel", "highlight", "meme", "reaction", "promo"];
var PRODUCT_CATEGORIES = ["jersey", "hoodie", "accessory", "digital"];
var SPONSOR_TIERS = ["presenting", "partner", "supporting"];
var SPONSOR_PLACEMENTS = ["tournament", "bracket", "clan", "landing"];
var INTEGRATION_PROVIDERS = ["discord", "twitch"];
var DEFAULT_PRIZE_SPLIT = [60, 30, 10];
function ordinal(n) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}
function normalizePrizeSplit(split) {
  if (!Array.isArray(split)) return [...DEFAULT_PRIZE_SPLIT];
  const values = split.map(Number).filter((value) => Number.isFinite(value) && value >= 0);
  const total = values.reduce((sum, value) => sum + value, 0);
  if (!values.length || total <= 0 || total > 100.0001) return [...DEFAULT_PRIZE_SPLIT];
  return values;
}

// server/routers/admin.ts
import { z as z2 } from "zod";

// shared/games.ts
var GAMES = [
  {
    slug: "mobile-legends",
    name: "Mobile Legends: Bang Bang",
    shortName: "MLBB",
    publisher: "Moonton",
    genre: "MOBA",
    platform: "Mobile",
    teamSize: 5,
    accent: "lime",
    headerImage: null,
    headerLabel: "[GAME_HEADER_IMAGE: Mobile Legends: Bang Bang]",
    tagline: "Five lanes. One Land of Dawn.",
    description: "The flagship mobile MOBA circuit. Draft-phase depth, objective control, and roster discipline decide every series.",
    heroCards: [
      { name: "Fanny", role: "Assassin", pickRate: 18.4, winRate: 52.1, banRate: 61.2, tier: "S" },
      { name: "Ling", role: "Assassin", pickRate: 22.7, winRate: 50.8, banRate: 48.9, tier: "S" },
      { name: "Tigreal", role: "Tank", pickRate: 31.5, winRate: 53.4, banRate: 12.3, tier: "A" },
      { name: "Chou", role: "Fighter", pickRate: 27.9, winRate: 51.6, banRate: 34.7, tier: "A" },
      { name: "Layla", role: "Marksman", pickRate: 14.2, winRate: 49.3, banRate: 2.1, tier: "B" }
    ]
  },
  {
    slug: "valorant",
    name: "Valorant",
    shortName: "VAL",
    publisher: "Riot Games",
    genre: "Tactical shooter",
    platform: "PC",
    teamSize: 5,
    accent: "blue",
    headerImage: null,
    headerLabel: "[GAME_HEADER_IMAGE: Valorant]",
    tagline: "Precision gunplay. Agent utility. Map control.",
    description: "Best-of series on a rotating map pool. Economy management and executes separate playoff rosters from open qualifiers.",
    heroCards: [
      { name: "Jett", role: "Duelist", pickRate: 41.2, winRate: 50.4, banRate: 0, tier: "S" },
      { name: "Omen", role: "Controller", pickRate: 38.6, winRate: 51.1, banRate: 0, tier: "S" },
      { name: "Sova", role: "Initiator", pickRate: 29.3, winRate: 49.8, banRate: 0, tier: "A" },
      { name: "Killjoy", role: "Sentinel", pickRate: 27.4, winRate: 52, banRate: 0, tier: "A" },
      { name: "Raze", role: "Duelist", pickRate: 24.8, winRate: 50.9, banRate: 0, tier: "A" }
    ]
  },
  {
    slug: "free-fire",
    name: "Free Fire",
    shortName: "FF",
    publisher: "Garena",
    genre: "Battle royale",
    platform: "Mobile",
    teamSize: 4,
    accent: "orange",
    headerImage: null,
    headerLabel: "[GAME_HEADER_IMAGE: Free Fire]",
    tagline: "Twelve squads. One survivor.",
    description: "Point-based lobbies across multiple rounds. Placement and eliminations both count toward the leaderboard.",
    heroCards: [
      { name: "Alok", role: "Support", pickRate: 52.3, winRate: 0, banRate: 0, tier: "S" },
      { name: "Chrono", role: "Defense", pickRate: 33.1, winRate: 0, banRate: 0, tier: "A" },
      { name: "K", role: "Sustain", pickRate: 28.7, winRate: 0, banRate: 0, tier: "A" },
      { name: "Kelly", role: "Mobility", pickRate: 21.4, winRate: 0, banRate: 0, tier: "B" }
    ]
  },
  {
    slug: "cod-mobile",
    name: "Call of Duty: Mobile",
    shortName: "CODM",
    publisher: "Activision",
    genre: "FPS",
    platform: "Mobile",
    teamSize: 5,
    accent: "violet",
    headerImage: null,
    headerLabel: "[GAME_HEADER_IMAGE: Call of Duty: Mobile]",
    tagline: "Search & Destroy. Hardpoint. Domination.",
    description: "Multi-mode series with map vetoes. Objective time and round conversion decide the bracket.",
    heroCards: [
      { name: "AK117", role: "Assault rifle", pickRate: 36.5, winRate: 0, banRate: 0, tier: "S" },
      { name: "DL Q33", role: "Sniper", pickRate: 29.2, winRate: 0, banRate: 0, tier: "A" },
      { name: "QQ9", role: "SMG", pickRate: 24.8, winRate: 0, banRate: 0, tier: "A" },
      { name: "M4", role: "Assault rifle", pickRate: 18.9, winRate: 0, banRate: 0, tier: "B" }
    ]
  }
];
var GAME_ALIASES = {
  "mobile-legends": "mobile-legends",
  "mobile legends": "mobile-legends",
  "mobile legends: bang bang": "mobile-legends",
  mlbb: "mobile-legends",
  valorant: "valorant",
  val: "valorant",
  "free-fire": "free-fire",
  "free fire": "free-fire",
  ff: "free-fire",
  "cod-mobile": "cod-mobile",
  "cod mobile": "cod-mobile",
  "call of duty: mobile": "cod-mobile",
  "call of duty mobile": "cod-mobile",
  codm: "cod-mobile"
};
function findGame(value) {
  if (!value) return void 0;
  const key = value.trim().toLowerCase();
  const slug = GAME_ALIASES[key] ?? GAMES.find((game) => game.slug === key || game.name.toLowerCase() === key)?.slug;
  return slug ? GAMES.find((game) => game.slug === slug) : void 0;
}
function gameSlugFor(value) {
  return findGame(value)?.slug ?? null;
}

// server/domain/_shared.ts
import { TRPCError as TRPCError3 } from "@trpc/server";
function db() {
  if (!supabaseAdmin) {
    throw new TRPCError3({ code: "PRECONDITION_FAILED", message: "Database is not configured. Set SUPABASE_SERVICE_ROLE_KEY on the server." });
  }
  return supabaseAdmin;
}
function hasDb() {
  return Boolean(supabaseAdmin);
}
var DATE_KEYS = /* @__PURE__ */ new Set([
  "createdAt",
  "updatedAt",
  "startsAt",
  "registrationClosesAt",
  "checkinOpensAt",
  "scheduledAt",
  "lastSignedIn",
  "resolvedAt",
  "readAt",
  "joinedAt",
  "addedAt",
  "respondedAt",
  "checkedInAt",
  "acceptedRulesAt",
  "lineupLockedAt",
  "paidAt",
  "achievedAt",
  "completedAt",
  "confirmedAt",
  "capturedAt",
  "endsAt",
  "bracketPublishedAt"
]);
function camel2(row) {
  const result = {};
  for (const [key, value] of Object.entries(row)) {
    const camelKey = key.replace(/_([a-z0-9])/g, (_, letter) => letter.toUpperCase());
    if (value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date)) {
      result[camelKey] = camel2(value);
    } else if (Array.isArray(value) && value.length && value[0] && typeof value[0] === "object") {
      result[camelKey] = value.map((item) => camel2(item));
    } else {
      result[camelKey] = DATE_KEYS.has(camelKey) && value ? new Date(String(value)) : value;
    }
  }
  return result;
}
function camelRows(rows) {
  return (rows ?? []).map((row) => camel2(row));
}
function snake(input) {
  const result = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === void 0) continue;
    const snakeKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    result[snakeKey] = value instanceof Date ? value.toISOString() : value;
  }
  return result;
}
var isDuplicate = (error) => error?.code === "23505";
function fail(error, context) {
  if (error?.code === "23503") {
    throw new TRPCError3({ code: "BAD_REQUEST", message: "That record is still used elsewhere, or no longer exists, so this can't be done." });
  }
  if (isDuplicate(error)) throw new TRPCError3({ code: "CONFLICT", message: "That was already done a moment ago. Refresh the page." });
  throw new TRPCError3({ code: "INTERNAL_SERVER_ERROR", message: `[Supabase] ${context}: ${error?.message ?? "unknown error"}` });
}
function notFound(what) {
  throw new TRPCError3({ code: "NOT_FOUND", message: `${what} not found.` });
}
function forbidden(message = "You do not have permission to do that.") {
  throw new TRPCError3({ code: "FORBIDDEN", message });
}
function badRequest(message) {
  throw new TRPCError3({ code: "BAD_REQUEST", message });
}
function clean(value) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

// server/domain/lookups.ts
var isAdmin = (viewer) => viewer?.role === "admin";
var uniqueIds = (ids) => Array.from(new Set(Array.from(ids).filter((id10) => typeof id10 === "number" && id10 > 0)));
var safeFilter = (value) => value.replace(/[,()%\\]/g, " ").trim();
var quoted = (value) => `"${value.replace(/[\\"]/g, "\\$&")}"`;
function teamInviteFilter(viewer) {
  const email = viewer.email?.trim().toLowerCase();
  return email ? `invited_user_id.eq.${viewer.id},invited_email.eq.${quoted(email)}` : `invited_user_id.eq.${viewer.id}`;
}
var userLabel = (user, fallback = "Player") => user?.name ?? user?.handle ?? fallback;
async function usersById(ids) {
  const unique2 = uniqueIds(ids);
  const map = /* @__PURE__ */ new Map();
  if (!unique2.length) return map;
  const [users2, profiles] = await Promise.all([
    db().from("users").select("id, name, email, avatar_url, role").in("id", unique2),
    db().from("player_profiles").select("user_id, handle, avatar_url, region, primary_game, wins, losses").in("user_id", unique2)
  ]);
  if (users2.error) fail(users2.error, "User lookup failed");
  if (profiles.error) fail(profiles.error, "Profile lookup failed");
  const profileByUser = new Map((profiles.data ?? []).map((row) => [Number(row.user_id), row]));
  for (const row of users2.data ?? []) {
    const profile = profileByUser.get(Number(row.id));
    map.set(Number(row.id), {
      id: Number(row.id),
      name: row.name ?? null,
      email: row.email ?? null,
      role: row.role ?? "user",
      avatarUrl: profile?.avatar_url ?? row.avatar_url ?? null,
      handle: profile?.handle ?? null,
      region: profile?.region ?? null,
      primaryGame: profile?.primary_game ?? null,
      wins: profile?.wins ?? 0,
      losses: profile?.losses ?? 0
    });
  }
  return map;
}
async function resolveUser(target) {
  if (target.userId) {
    const { data, error } = await db().from("users").select("id, name, email").eq("id", target.userId).maybeSingle();
    if (error) fail(error, "User lookup failed");
    return data ? { id: Number(data.id), name: data.name, email: data.email } : null;
  }
  if (target.handle) {
    const { data, error } = await db().from("player_profiles").select("user_id, handle").eq("handle", target.handle.trim().replace(/^@/, "").toUpperCase()).maybeSingle();
    if (error) fail(error, "Handle lookup failed");
    if (!data) return null;
    return resolveUser({ userId: Number(data.user_id) });
  }
  if (target.email) {
    const { data, error } = await db().from("users").select("id, name, email").eq("email", target.email.trim().toLowerCase()).limit(1).maybeSingle();
    if (error) fail(error, "Email lookup failed");
    return data ? { id: Number(data.id), name: data.name, email: data.email } : null;
  }
  return null;
}
var clanSummary = (clan) => clan ? { id: clan.id, name: clan.name, tag: clan.tag, verified: Boolean(clan.verified), logoUrl: clan.logoUrl ?? null } : null;
async function teamsById(ids) {
  const unique2 = uniqueIds(ids);
  if (!unique2.length) return /* @__PURE__ */ new Map();
  const { data, error } = await db().from("teams").select("*").in("id", unique2);
  if (error) fail(error, "Team lookup failed");
  return new Map(camelRows(data).map((team) => [team.id, team]));
}
async function clansById(ids) {
  const unique2 = uniqueIds(ids);
  if (!unique2.length) return /* @__PURE__ */ new Map();
  const { data, error } = await db().from("clans").select("*").in("id", unique2);
  if (error) fail(error, "Clan lookup failed");
  return new Map(camelRows(data).map((clan) => [clan.id, clan]));
}
async function tournamentsById(ids) {
  const unique2 = uniqueIds(ids);
  if (!unique2.length) return /* @__PURE__ */ new Map();
  const { data, error } = await db().from("tournaments").select("*").in("id", unique2);
  if (error) fail(error, "Tournament lookup failed");
  return new Map(camelRows(data).map((row) => [Number(row.id), row]));
}
async function clanLinksForTeams(teamIds) {
  const unique2 = uniqueIds(teamIds);
  if (!unique2.length) return /* @__PURE__ */ new Map();
  const { data, error } = await db().from("clan_teams").select("clan_id, team_id").in("team_id", unique2);
  if (error) fail(error, "Clan link lookup failed");
  const clans2 = await clansById((data ?? []).map((row) => Number(row.clan_id)));
  const map = /* @__PURE__ */ new Map();
  for (const row of data ?? []) {
    const summary = clanSummary(clans2.get(Number(row.clan_id)));
    if (summary) map.set(Number(row.team_id), summary);
  }
  return map;
}
async function memberCountsForTeams(teamIds) {
  const unique2 = uniqueIds(teamIds);
  if (!unique2.length) return /* @__PURE__ */ new Map();
  const { data, error } = await db().from("team_members").select("team_id").in("team_id", unique2);
  if (error) fail(error, "Team member count failed");
  const map = /* @__PURE__ */ new Map();
  for (const row of data ?? []) map.set(Number(row.team_id), (map.get(Number(row.team_id)) ?? 0) + 1);
  return map;
}
async function teamIdsForClans(clanIds) {
  const unique2 = uniqueIds(clanIds);
  if (!unique2.length) return /* @__PURE__ */ new Map();
  const { data, error } = await db().from("clan_teams").select("clan_id, team_id").in("clan_id", unique2);
  if (error) fail(error, "Clan roster lookup failed");
  const map = /* @__PURE__ */ new Map();
  for (const row of data ?? []) map.set(Number(row.clan_id), [...map.get(Number(row.clan_id)) ?? [], Number(row.team_id)]);
  return map;
}
async function teamAccess(teamId, viewer) {
  const { data, error } = await db().from("teams").select("*").eq("id", teamId).maybeSingle();
  if (error) fail(error, "Team lookup failed");
  if (!data) notFound("Team");
  const team = camel2(data);
  let memberRole = null;
  if (viewer) {
    const membership = await db().from("team_members").select("role").eq("team_id", teamId).eq("user_id", viewer.id).maybeSingle();
    if (membership.error) fail(membership.error, "Team membership lookup failed");
    memberRole = membership.data?.role ?? null;
  }
  const admin = isAdmin(viewer);
  const isOwner = Boolean(viewer && team.ownerId === viewer.id);
  const isCaptain = Boolean(viewer && (team.captainId === viewer.id || memberRole === "captain"));
  const isMember = isOwner || memberRole !== null;
  const canLead = admin || isOwner || isCaptain;
  return { team, memberRole, isOwner, isCaptain, isMember, canManage: canLead || memberRole === "manager", canLead };
}
var requireTeamManager = (access) => {
  if (!access.canManage) forbidden("Only the team owner, captain, or a manager can do that.");
};
var requireTeamLead = (access) => {
  if (!access.canLead) forbidden("Only the team owner or captain can do that.");
};
async function clanAccess(clanId, viewer) {
  const { data, error } = await db().from("clans").select("*").eq("id", clanId).maybeSingle();
  if (error) fail(error, "Clan lookup failed");
  if (!data) notFound("Clan");
  const clan = camel2(data);
  let memberRole = null;
  if (viewer) {
    const membership = await db().from("clan_members").select("role").eq("clan_id", clanId).eq("user_id", viewer.id).maybeSingle();
    if (membership.error) fail(membership.error, "Clan membership lookup failed");
    memberRole = membership.data?.role ?? null;
  }
  const isOwner = Boolean(viewer && (clan.ownerId === viewer.id || memberRole === "owner"));
  const canManage = isAdmin(viewer) || isOwner || memberRole === "manager";
  return { clan, memberRole, isOwner, isMember: isOwner || memberRole !== null, canManage };
}
var requireClanManager = (access) => {
  if (!access.canManage) forbidden("Only the clan owner or a manager can do that.");
};
var requireClanOwner = (access, viewer) => {
  if (!access.isOwner && !isAdmin(viewer)) forbidden("Only the clan owner can do that.");
};
function gameMatches(stored, wanted, slugOf) {
  if (!wanted) return true;
  if (!stored) return false;
  const wantedSlug = slugOf(wanted);
  const storedSlug = slugOf(stored);
  if (wantedSlug && storedSlug) return wantedSlug === storedSlug;
  return stored.trim().toLowerCase() === wanted.trim().toLowerCase();
}
var winRate = (wins, losses) => wins + losses ? Math.round(wins / (wins + losses) * 100) : 0;
var isoNow = () => (/* @__PURE__ */ new Date()).toISOString();

// server/domain/notifications.ts
async function notify(inputs) {
  const list = (Array.isArray(inputs) ? inputs : [inputs]).filter((item) => item.userId > 0);
  if (!list.length || !hasDb()) return;
  const { error } = await db().from("notifications").insert(list.map((item) => ({ user_id: item.userId, kind: item.kind, title: item.title, body: item.body, href: item.href ?? null })));
  if (error) console.warn("[Notifications] insert failed:", error.message);
}
async function listNotifications(userId, limit = 40) {
  const { data, error } = await db().from("notifications").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(limit);
  if (error) fail(error, "Notification lookup failed");
  return camelRows(data);
}
async function unreadCount(userId) {
  const { count: count2, error } = await db().from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null);
  if (error) fail(error, "Notification count failed");
  return count2 ?? 0;
}
async function markNotificationsRead(userId, ids) {
  let query = db().from("notifications").update({ read_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("user_id", userId).is("read_at", null);
  if (ids?.length) query = query.in("id", ids);
  const { error } = await query;
  if (error) fail(error, "Notification update failed");
  return { success: true };
}

// server/domain/admin.ts
var NOTIFY_BATCH = 500;
async function count(table, filter) {
  let query = db().from(table).select("id", { count: "exact", head: true });
  if (filter) query = filter(query);
  const { count: total, error } = await query;
  if (error) fail(error, `${table} count failed`);
  return total ?? 0;
}
async function adminOverview() {
  db();
  const [users2, teams2, clans2, tournaments2, liveTournaments, registrations, openDisputes, payments, media, registrationsLatest, paymentsLatest, disputesLatest] = await Promise.all([
    count("users"),
    count("teams"),
    count("clans"),
    count("tournaments"),
    count("tournaments", (q) => q.eq("status", "live")),
    count("tournament_registrations"),
    count("disputes", (q) => q.neq("status", "resolved")),
    count("payments", (q) => q.eq("status", "succeeded")),
    count("media_assets"),
    db().from("tournament_registrations").select("*").order("created_at", { ascending: false }).limit(10),
    db().from("payments").select("*").order("created_at", { ascending: false }).limit(10),
    db().from("disputes").select("*").order("created_at", { ascending: false }).limit(10)
  ]);
  if (registrationsLatest.error) fail(registrationsLatest.error, "Registration lookup failed");
  if (paymentsLatest.error) fail(paymentsLatest.error, "Payment lookup failed");
  if (disputesLatest.error) fail(disputesLatest.error, "Dispute lookup failed");
  const [latestRegistrations, latestPayments, latestDisputes] = await Promise.all([
    decorateRegistrations(registrationsLatest.data ?? []),
    decoratePayments(paymentsLatest.data ?? []),
    decorateDisputes(disputesLatest.data ?? [])
  ]);
  return {
    counts: { users: users2, teams: teams2, clans: clans2, tournaments: tournaments2, liveTournaments, registrations, openDisputes, payments, media },
    latestRegistrations,
    latestPayments,
    latestDisputes
  };
}
async function listUsers(input) {
  const limit = input.limit ?? 50;
  let query = db().from("users").select("*").order("id", { ascending: false }).limit(limit);
  if (input.role) query = query.eq("role", input.role);
  if (input.cursor) query = query.lt("id", input.cursor);
  if (input.search) {
    const term = safeFilter(input.search);
    if (term) query = query.or(`name.ilike.%${term}%,email.ilike.%${term}%`);
  }
  const { data, error } = await query;
  if (error) fail(error, "User lookup failed");
  const rows = camelRows(data);
  const profiles = await usersById(rows.map((row) => row.id));
  const items = rows.map((row) => {
    const profile = profiles.get(row.id);
    return { id: row.id, name: row.name ?? null, email: row.email ?? null, role: row.role, avatarUrl: profile?.avatarUrl ?? row.avatarUrl ?? null, handle: profile?.handle ?? null, region: profile?.region ?? null, primaryGame: profile?.primaryGame ?? null, createdAt: row.createdAt, lastSignedIn: row.lastSignedIn };
  });
  return { items, nextCursor: items.length === limit ? items[items.length - 1].id : null };
}
async function setUserRole(viewer, input) {
  if (input.userId === viewer.id && input.role !== "admin") badRequest("You cannot remove your own admin role.");
  const { data, error } = await db().from("users").update({ role: input.role }).eq("id", input.userId).select("id, name, email, role").maybeSingle();
  if (error) fail(error, "Role update failed");
  if (!data) notFound("User");
  await notify({ userId: input.userId, kind: "system", title: "Your account role changed", body: `An admin set your Meno Arena role to ${input.role}.`, href: "/dashboard" });
  return camel2(data);
}
async function removeUser(viewer, userId) {
  if (userId === viewer.id) badRequest("You cannot delete your own account from the admin console.");
  const [teams2, clans2] = await Promise.all([count("teams", (q) => q.eq("owner_id", userId)), count("clans", (q) => q.eq("owner_id", userId))]);
  if (teams2 || clans2) badRequest(`This user still owns ${teams2} team(s) and ${clans2} clan(s). Transfer or delete those first.`);
  const { data, error } = await db().from("users").delete().eq("id", userId).select("id");
  if (error) fail(error, "User removal failed");
  if (!data?.length) notFound("User");
  return { success: true };
}
async function listTeamsAdmin(input) {
  let query = db().from("teams").select("*").order("created_at", { ascending: false }).limit(300);
  if (input.search) {
    const term = safeFilter(input.search);
    if (term) query = query.or(`name.ilike.%${term}%,tag.ilike.%${term}%`);
  }
  const { data, error } = await query;
  if (error) fail(error, "Team lookup failed");
  const teams2 = camelRows(data).filter((team) => gameMatches(team.game, input.game, gameSlugFor));
  const owners = await usersById(teams2.map((team) => team.ownerId));
  return teams2.map((team) => ({ ...team, gameSlug: gameSlugFor(team.game), owner: { id: team.ownerId, name: userLabel(owners.get(team.ownerId)), email: owners.get(team.ownerId)?.email ?? null } }));
}
async function removeTeamAdmin(teamId) {
  const { data, error } = await db().from("teams").delete().eq("id", teamId).select("id");
  if (error) fail(error, "Team removal failed");
  if (!data?.length) notFound("Team");
  return { success: true };
}
async function listClansAdmin(input) {
  let query = db().from("clans").select("*").order("created_at", { ascending: false }).limit(300);
  if (input.verified !== void 0) query = query.eq("verified", input.verified);
  if (input.search) {
    const term = safeFilter(input.search);
    if (term) query = query.or(`name.ilike.%${term}%,tag.ilike.%${term}%`);
  }
  const { data, error } = await query;
  if (error) fail(error, "Clan lookup failed");
  const clans2 = camelRows(data);
  const owners = await usersById(clans2.map((clan) => clan.ownerId));
  return clans2.map((clan) => ({ ...clan, owner: { id: clan.ownerId, name: userLabel(owners.get(clan.ownerId)), email: owners.get(clan.ownerId)?.email ?? null } }));
}
async function setClanVerified(input) {
  const { data, error } = await db().from("clans").update({ verified: input.verified }).eq("id", input.clanId).select().maybeSingle();
  if (error) fail(error, "Clan update failed");
  if (!data) notFound("Clan");
  await notify({ userId: Number(data.owner_id), kind: "system", title: input.verified ? `${data.name} is now verified` : `${data.name} verification removed`, body: input.verified ? "Your clan carries the verified badge across the platform." : "An admin removed the verified badge from your clan.", href: `/clans/${data.id}` });
  return camel2(data);
}
async function removeClanAdmin(clanId) {
  const { data, error } = await db().from("clans").delete().eq("id", clanId).select("id");
  if (error) fail(error, "Clan removal failed");
  if (!data?.length) notFound("Clan");
  return { success: true };
}
async function listTournamentsAdmin(input) {
  let query = db().from("tournaments").select("*").order("starts_at", { ascending: false }).limit(300);
  if (input.status) query = query.eq("status", input.status);
  const { data, error } = await query;
  if (error) fail(error, "Tournament lookup failed");
  const tournaments2 = camelRows(data);
  const ids = tournaments2.map((t2) => t2.id);
  const registrations = ids.length ? await db().from("tournament_registrations").select("tournament_id").in("tournament_id", ids).neq("status", "withdrawn") : { data: [], error: null };
  if (registrations.error) fail(registrations.error, "Registration count failed");
  const counts = /* @__PURE__ */ new Map();
  for (const row of registrations.data ?? []) counts.set(Number(row.tournament_id), (counts.get(Number(row.tournament_id)) ?? 0) + 1);
  const creators = await usersById(tournaments2.map((t2) => t2.createdBy));
  return tournaments2.map((t2) => ({ ...t2, gameSlug: gameSlugFor(t2.game), registeredCount: counts.get(t2.id) ?? 0, creator: { id: t2.createdBy, name: userLabel(creators.get(t2.createdBy), "Organizer") } }));
}
async function removeTournamentAdmin(tournamentId) {
  const { data, error } = await db().from("tournaments").delete().eq("id", tournamentId).select("id");
  if (error) fail(error, "Tournament removal failed");
  if (!data?.length) notFound("Tournament");
  return { success: true };
}
async function decorateMatches(rows) {
  const matches2 = camelRows(rows);
  const [teams2, tournaments2] = await Promise.all([teamsById(matches2.flatMap((match) => [match.homeTeamId, match.awayTeamId, match.winnerTeamId])), tournamentsById(matches2.map((match) => match.tournamentId))]);
  const mini = (id10) => {
    const team = id10 ? teams2.get(id10) : null;
    return team ? { id: team.id, name: team.name, tag: team.tag, logoUrl: team.logoUrl ?? null } : null;
  };
  return matches2.map((match) => ({
    ...match,
    id: Number(match.id),
    tournamentId: Number(match.tournamentId),
    round: Number(match.round),
    position: Number(match.position),
    bracket: match.bracket ?? "winners",
    status: match.status,
    homeScore: Number(match.homeScore ?? 0),
    awayScore: Number(match.awayScore ?? 0),
    bestOf: Number(match.bestOf ?? 1),
    scheduledAt: match.scheduledAt ?? null,
    completedAt: match.completedAt ?? null,
    streamUrl: match.streamUrl ?? null,
    homeTeam: mini(match.homeTeamId),
    awayTeam: mini(match.awayTeamId),
    winnerTeam: mini(match.winnerTeamId),
    tournament: ((t2) => t2 ? { id: t2.id, name: t2.name, game: t2.game, gameSlug: gameSlugFor(t2.game), status: t2.status } : null)(tournaments2.get(match.tournamentId))
  }));
}
async function listMatchesAdmin(input) {
  let query = db().from("matches").select("*").order("scheduled_at", { ascending: false, nullsFirst: false }).order("round", { ascending: true }).limit(400);
  if (input.tournamentId) query = query.eq("tournament_id", input.tournamentId);
  if (input.status) query = query.eq("status", input.status);
  const { data, error } = await query;
  if (error) fail(error, "Match lookup failed");
  return decorateMatches(data ?? []);
}
async function setMatchStatus(input) {
  const { data: current, error: currentError } = await db().from("matches").select("status, winner_team_id").eq("id", input.matchId).maybeSingle();
  if (currentError) fail(currentError, "Match lookup failed");
  if (!current) notFound("Match");
  if (input.status === "completed" && !current.winner_team_id) badRequest("A match needs a winner to be completed. Open a dispute on the match page and rule on it to set the result.");
  if (input.status !== "completed" && current.status === "completed" && current.winner_team_id) badRequest("This result has already moved the bracket on, so the match can't be reopened. Regenerate the bracket to replay it.");
  const patch = { status: input.status };
  if (input.status === "completed") patch.completed_at = (/* @__PURE__ */ new Date()).toISOString();
  const { data, error } = await db().from("matches").update(patch).eq("id", input.matchId).select().maybeSingle();
  if (error) fail(error, "Match update failed");
  if (!data) notFound("Match");
  const [match] = await decorateMatches([data]);
  return match;
}
async function scheduleMatch(input) {
  const patch = {};
  if (input.scheduledAt !== void 0) patch.scheduled_at = input.scheduledAt ? input.scheduledAt.toISOString() : null;
  if (input.streamUrl !== void 0) patch.stream_url = clean(input.streamUrl);
  if (!Object.keys(patch).length) badRequest("Nothing to update.");
  const { data, error } = await db().from("matches").update(patch).eq("id", input.matchId).select().maybeSingle();
  if (error) fail(error, "Match schedule failed");
  if (!data) notFound("Match");
  const [match] = await decorateMatches([data]);
  const recipients = uniqueIds([match.homeTeam?.id, match.awayTeam?.id]);
  if (recipients.length) {
    const teams2 = await teamsById(recipients);
    await notify(Array.from(teams2.values()).map((team) => ({ userId: team.ownerId, kind: "match_start", title: `Match schedule updated`, body: `${match.homeTeam?.name ?? "TBD"} vs ${match.awayTeam?.name ?? "TBD"}${match.scheduledAt ? ` \xB7 ${new Date(match.scheduledAt).toUTCString()}` : ""}`, href: `/matches/${input.matchId}` })));
  }
  return match;
}
async function decorateRegistrations(rows) {
  const registrations = camelRows(rows);
  const [teams2, tournaments2, users2] = await Promise.all([teamsById(registrations.map((r) => r.teamId)), tournamentsById(registrations.map((r) => r.tournamentId)), usersById(registrations.map((r) => r.registeredBy))]);
  return registrations.map((reg) => ({
    ...reg,
    id: Number(reg.id),
    tournamentId: Number(reg.tournamentId),
    teamId: Number(reg.teamId),
    registeredBy: Number(reg.registeredBy),
    status: reg.status,
    checkedInAt: reg.checkedInAt ?? null,
    seed: reg.seed ?? null,
    createdAt: reg.createdAt,
    team: ((t2) => t2 ? { id: t2.id, name: t2.name, tag: t2.tag, logoUrl: t2.logoUrl ?? null } : null)(teams2.get(reg.teamId)),
    tournament: ((t2) => t2 ? { id: t2.id, name: t2.name, game: t2.game, gameSlug: gameSlugFor(t2.game), status: t2.status, startsAt: t2.startsAt } : null)(tournaments2.get(reg.tournamentId)),
    registeredByUser: ((u) => ({ id: reg.registeredBy, name: userLabel(u), email: u?.email ?? null }))(users2.get(reg.registeredBy))
  }));
}
async function listRegistrationsAdmin(input) {
  let query = db().from("tournament_registrations").select("*").order("created_at", { ascending: false }).limit(400);
  if (input.tournamentId) query = query.eq("tournament_id", input.tournamentId);
  const { data, error } = await query;
  if (error) fail(error, "Registration lookup failed");
  return decorateRegistrations(data ?? []);
}
async function setRegistrationStatus(input) {
  const patch = { status: input.status };
  if (input.status === "checked_in") patch.checked_in_at = (/* @__PURE__ */ new Date()).toISOString();
  const { data, error } = await db().from("tournament_registrations").update(patch).eq("id", input.registrationId).select().maybeSingle();
  if (error) fail(error, "Registration update failed");
  if (!data) notFound("Registration");
  const [registration] = await decorateRegistrations([data]);
  await notify({ userId: registration.registeredBy, kind: "tournament", title: `Registration ${input.status.replace("_", " ")}`, body: `${registration.team?.name ?? "Your team"} is now ${input.status.replace("_", " ")} for ${registration.tournament?.name ?? "the tournament"}.`, href: `/tournaments/${registration.tournamentId}` });
  return registration;
}
async function decoratePayments(rows) {
  const payments = camelRows(rows);
  const [users2, tournaments2, teams2] = await Promise.all([usersById(payments.map((p) => p.userId)), tournamentsById(payments.map((p) => p.tournamentId)), teamsById(payments.map((p) => p.teamId))]);
  return payments.map((payment) => ({
    ...payment,
    user: ((u) => ({ id: payment.userId, name: userLabel(u), email: u?.email ?? null }))(users2.get(payment.userId)),
    tournament: ((t2) => t2 ? { id: t2.id, name: t2.name } : null)(payment.tournamentId ? tournaments2.get(payment.tournamentId) : null),
    team: ((t2) => t2 ? { id: t2.id, name: t2.name, tag: t2.tag } : null)(payment.teamId ? teams2.get(payment.teamId) : null),
    orderRef: payment.orderId ? `ORD-${payment.orderId}` : null
  }));
}
async function listPaymentsAdmin(input) {
  let query = db().from("payments").select("*").order("created_at", { ascending: false }).limit(400);
  if (input.status) query = query.eq("status", input.status);
  if (input.kind) query = query.eq("kind", input.kind);
  const { data, error } = await query;
  if (error) fail(error, "Payment lookup failed");
  return decoratePayments(data ?? []);
}
async function refundPayment(paymentId) {
  const { data: existing, error: lookupError } = await db().from("payments").select("*").eq("id", paymentId).maybeSingle();
  if (lookupError) fail(lookupError, "Payment lookup failed");
  if (!existing) notFound("Payment");
  if (existing.status !== "succeeded") badRequest(`Only succeeded payments can be refunded (current status: ${existing.status}).`);
  const { data, error } = await db().from("payments").update({ status: "refunded" }).eq("id", paymentId).select().single();
  if (error) fail(error, "Refund failed");
  if (existing.order_id) {
    const order = await db().from("orders").update({ status: "refunded" }).eq("id", existing.order_id);
    if (order.error) fail(order.error, "Order refund failed");
  }
  await notify({ userId: Number(existing.user_id), kind: "payout", title: "Payment refunded", body: `Your ${existing.kind === "order" ? "store order" : "entry fee"} payment of ${(Number(existing.amount_cents) / 100).toFixed(2)} ${existing.currency} was refunded (sandbox).`, href: "/dashboard" });
  const [payment] = await decoratePayments([data]);
  return payment;
}
async function listSponsorsAdmin() {
  const [sponsors, campaigns] = await Promise.all([db().from("sponsors").select("*").order("name"), db().from("sponsor_campaigns").select("*").order("created_at", { ascending: false })]);
  if (sponsors.error) fail(sponsors.error, "Sponsor lookup failed");
  if (campaigns.error) fail(campaigns.error, "Campaign lookup failed");
  const sponsorRows = camelRows(sponsors.data);
  const campaignRows = camelRows(campaigns.data);
  const clans2 = await clansById(sponsorRows.map((s) => s.clanId));
  return sponsorRows.map((sponsor) => ({ ...sponsor, clan: ((c) => c ? { id: c.id, name: c.name, tag: c.tag } : null)(sponsor.clanId ? clans2.get(sponsor.clanId) : null), campaigns: campaignRows.filter((c) => c.sponsorId === sponsor.id) }));
}
async function upsertSponsor(input) {
  const row = { name: input.name.trim(), mark: input.mark.trim().toUpperCase().slice(0, 4), logo_url: clean(input.logoUrl), website_url: clean(input.websiteUrl), tier: input.tier, tone: input.tone, clan_id: input.clanId ?? null, active: input.active ?? true };
  const result = input.id ? await db().from("sponsors").update(row).eq("id", input.id).select().maybeSingle() : await db().from("sponsors").insert(row).select().single();
  if (result.error) fail(result.error, "Sponsor save failed");
  if (!result.data) notFound("Sponsor");
  return camel2(result.data);
}
async function removeSponsor(sponsorId) {
  const { data, error } = await db().from("sponsors").delete().eq("id", sponsorId).select("id");
  if (error) fail(error, "Sponsor removal failed");
  if (!data?.length) notFound("Sponsor");
  return { success: true };
}
async function upsertCampaign(input) {
  const row = {
    sponsor_id: input.sponsorId,
    tournament_id: input.tournamentId ?? null,
    clan_id: input.clanId ?? null,
    placement: input.placement,
    headline: input.headline.trim(),
    body: clean(input.body),
    cta_label: clean(input.ctaLabel),
    cta_url: clean(input.ctaUrl),
    starts_at: input.startsAt ? input.startsAt.toISOString() : null,
    ends_at: input.endsAt ? input.endsAt.toISOString() : null,
    active: input.active ?? true
  };
  const result = input.id ? await db().from("sponsor_campaigns").update(row).eq("id", input.id).select().maybeSingle() : await db().from("sponsor_campaigns").insert(row).select().single();
  if (result.error) fail(result.error, "Campaign save failed");
  if (!result.data) notFound("Campaign");
  return camel2(result.data);
}
async function removeCampaign(campaignId) {
  const { data, error } = await db().from("sponsor_campaigns").delete().eq("id", campaignId).select("id");
  if (error) fail(error, "Campaign removal failed");
  if (!data?.length) notFound("Campaign");
  return { success: true };
}
async function listProductsAdmin() {
  const { data, error } = await db().from("products").select("*").order("created_at", { ascending: false });
  if (error) fail(error, "Product lookup failed");
  const products = camelRows(data);
  const clans2 = await clansById(products.map((p) => p.clanId));
  return products.map((product) => ({ ...product, clan: ((c) => c ? { id: c.id, name: c.name, tag: c.tag } : null)(product.clanId ? clans2.get(product.clanId) : null) }));
}
async function upsertProduct(input) {
  const row = {
    sku: input.sku.trim().toUpperCase(),
    name: input.name.trim(),
    description: clean(input.description),
    category: input.category,
    price_cents: input.priceCents,
    currency: (input.currency ?? "USD").toUpperCase().slice(0, 3),
    image_url: clean(input.imageUrl),
    inventory_label: clean(input.inventoryLabel),
    badge: clean(input.badge),
    color: clean(input.color),
    org_label: clean(input.orgLabel),
    clan_id: input.clanId ?? null,
    active: input.active ?? true
  };
  const result = input.id ? await db().from("products").update(row).eq("id", input.id).select().maybeSingle() : await db().from("products").insert(row).select().single();
  if (result.error) fail(result.error, "Product save failed");
  if (!result.data) notFound("Product");
  return camel2(result.data);
}
async function removeProduct(productId) {
  const { data, error } = await db().from("products").delete().eq("id", productId).select("id");
  if (error) fail(error, "Product removal failed. Products with orders can be deactivated instead");
  if (!data?.length) notFound("Product");
  return { success: true };
}
async function listOrdersAdmin() {
  db();
  const { data, error } = await db().from("orders").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) fail(error, "Order lookup failed");
  const orders = camelRows(data);
  const orderIds = orders.map((order) => order.id);
  const [users2, items] = await Promise.all([usersById(orders.map((order) => order.userId)), orderIds.length ? db().from("order_items").select("*").in("order_id", orderIds) : Promise.resolve({ data: [], error: null })]);
  if (items.error) fail(items.error, "Order items lookup failed");
  const itemRows = camelRows(items.data);
  const products = await db().from("products").select("id, sku, name").in("id", uniqueIds(itemRows.map((item) => item.productId)).concat(0));
  const productById = new Map(camelRows(products.data).map((product) => [product.id, product]));
  return orders.map((order) => ({
    ...order,
    user: ((u) => ({ id: order.userId, name: userLabel(u), email: u?.email ?? null }))(users2.get(order.userId)),
    items: itemRows.filter((item) => item.orderId === order.id).map((item) => ({ ...item, product: productById.get(item.productId) ?? null }))
  }));
}
async function listMediaAdmin(input) {
  let query = db().from("media_assets").select("*").order("created_at", { ascending: false }).limit(300);
  if (input.published !== void 0) query = query.eq("published", input.published);
  const { data, error } = await query;
  if (error) fail(error, "Media lookup failed");
  const assets = camelRows(data);
  const users2 = await usersById(assets.map((asset) => asset.uploadedBy));
  return assets.map((asset) => ({ ...asset, uploader: ((u) => ({ id: asset.uploadedBy, name: userLabel(u), handle: u?.handle ?? null }))(users2.get(asset.uploadedBy)) }));
}
async function setMediaPublished(input) {
  const { data, error } = await db().from("media_assets").update({ published: input.published }).eq("id", input.mediaId).select().maybeSingle();
  if (error) fail(error, "Media update failed");
  if (!data) notFound("Media");
  return camel2(data);
}
async function removeMediaAdmin(mediaId) {
  const { data, error } = await db().from("media_assets").delete().eq("id", mediaId).select("id");
  if (error) fail(error, "Media removal failed");
  if (!data?.length) notFound("Media");
  return { success: true };
}
async function listAnnouncements() {
  const { data, error } = await db().from("announcements").select("*").order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(200);
  if (error) fail(error, "Announcement lookup failed");
  const announcements = camelRows(data);
  const [authors, tournaments2] = await Promise.all([usersById(announcements.map((a) => a.authorId)), tournamentsById(announcements.map((a) => a.tournamentId))]);
  return announcements.map((announcement) => ({
    ...announcement,
    author: ((u) => ({ id: announcement.authorId, name: userLabel(u, "Admin") }))(authors.get(announcement.authorId)),
    tournament: ((t2) => t2 ? { id: t2.id, name: t2.name } : null)(announcement.tournamentId ? tournaments2.get(announcement.tournamentId) : null)
  }));
}
async function createAnnouncement(viewer, input) {
  const { data, error } = await db().from("announcements").insert({ title: input.title.trim(), body: input.body.trim(), pinned: input.pinned ?? false, tournament_id: input.tournamentId ?? null, author_id: viewer.id }).select().single();
  if (error) fail(error, "Announcement failed");
  const href = input.tournamentId ? `/tournaments/${input.tournamentId}` : "/";
  const body = input.body.trim().slice(0, 240);
  let recipients = [];
  if (input.tournamentId) {
    const registrations = await db().from("tournament_registrations").select("team_id").eq("tournament_id", input.tournamentId).neq("status", "withdrawn");
    if (registrations.error) fail(registrations.error, "Registration lookup failed");
    const teamIds = uniqueIds((registrations.data ?? []).map((row) => Number(row.team_id)));
    if (teamIds.length) {
      const [members, teams2] = await Promise.all([db().from("team_members").select("user_id").in("team_id", teamIds), teamsById(teamIds)]);
      if (members.error) fail(members.error, "Team member lookup failed");
      recipients = uniqueIds([...(members.data ?? []).map((row) => Number(row.user_id)), ...Array.from(teams2.values()).map((team) => team.ownerId)]);
    }
  } else {
    const pageSize = 1e3;
    for (let from = 0; ; from += pageSize) {
      const page = await db().from("users").select("id").order("id", { ascending: true }).range(from, from + pageSize - 1);
      if (page.error) fail(page.error, "User lookup failed");
      recipients.push(...(page.data ?? []).map((row) => Number(row.id)));
      if ((page.data ?? []).length < pageSize) break;
    }
  }
  const kind = input.tournamentId ? "tournament" : "system";
  for (let index = 0; index < recipients.length; index += NOTIFY_BATCH) {
    await notify(recipients.slice(index, index + NOTIFY_BATCH).map((userId) => ({ userId, kind, title: input.title.trim(), body, href })));
  }
  return { ...camel2(data), notified: recipients.length };
}
async function removeAnnouncement(announcementId) {
  const { data, error } = await db().from("announcements").delete().eq("id", announcementId).select("id");
  if (error) fail(error, "Announcement removal failed");
  if (!data?.length) notFound("Announcement");
  return { success: true };
}
async function decorateDisputes(rows) {
  const disputes2 = camelRows(rows);
  const matchIds = uniqueIds(disputes2.map((d) => d.matchId));
  const matches2 = matchIds.length ? await db().from("matches").select("*").in("id", matchIds) : { data: [], error: null };
  if (matches2.error) fail(matches2.error, "Match lookup failed");
  const matchRows = await decorateMatches(matches2.data ?? []);
  const matchById = new Map(matchRows.map((match) => [match.id, match]));
  const users2 = await usersById(disputes2.flatMap((d) => [d.openedBy, d.resolvedBy]));
  return disputes2.map((dispute) => {
    const match = matchById.get(dispute.matchId) ?? null;
    return {
      ...dispute,
      match: match ? { id: match.id, status: match.status, round: match.round, homeTeam: match.homeTeam, awayTeam: match.awayTeam, homeScore: match.homeScore, awayScore: match.awayScore, tournament: match.tournament } : null,
      openedByUser: ((u) => ({ id: dispute.openedBy, name: userLabel(u) }))(users2.get(dispute.openedBy)),
      resolvedByUser: dispute.resolvedBy ? ((u) => ({ id: dispute.resolvedBy, name: userLabel(u, "Admin") }))(users2.get(dispute.resolvedBy)) : null
    };
  });
}
async function listDisputesAdmin(input) {
  let query = db().from("disputes").select("*").order("created_at", { ascending: false }).limit(300);
  if (input.status) query = query.eq("status", input.status);
  const { data, error } = await query;
  if (error) fail(error, "Dispute lookup failed");
  return decorateDisputes(data ?? []);
}

// server/routers/admin.ts
var id = z2.number().int().positive();
var url2 = z2.string().trim().url().max(500);
var search = z2.string().trim().max(80).optional();
var adminRouter = router({
  overview: adminProcedure.query(() => adminOverview()),
  users: router({
    list: adminProcedure.input(z2.object({ search, role: z2.enum(USER_ROLES).optional(), limit: z2.number().int().min(1).max(200).optional(), cursor: id.optional() }).optional()).query(({ input }) => listUsers(input ?? {})),
    setRole: adminProcedure.input(z2.object({ userId: id, role: z2.enum(USER_ROLES) })).mutation(({ ctx, input }) => setUserRole(ctx.user, input)),
    remove: adminProcedure.input(z2.object({ userId: id })).mutation(({ ctx, input }) => removeUser(ctx.user, input.userId))
  }),
  teams: router({
    list: adminProcedure.input(z2.object({ search, game: z2.string().trim().max(80).optional() }).optional()).query(({ input }) => listTeamsAdmin(input ?? {})),
    remove: adminProcedure.input(z2.object({ teamId: id })).mutation(({ input }) => removeTeamAdmin(input.teamId))
  }),
  clans: router({
    list: adminProcedure.input(z2.object({ search, verified: z2.boolean().optional() }).optional()).query(({ input }) => listClansAdmin(input ?? {})),
    setVerified: adminProcedure.input(z2.object({ clanId: id, verified: z2.boolean() })).mutation(({ input }) => setClanVerified(input)),
    remove: adminProcedure.input(z2.object({ clanId: id })).mutation(({ input }) => removeClanAdmin(input.clanId))
  }),
  tournaments: router({
    list: adminProcedure.input(z2.object({ status: z2.enum(TOURNAMENT_STATUSES).optional() }).optional()).query(({ input }) => listTournamentsAdmin(input ?? {})),
    remove: adminProcedure.input(z2.object({ tournamentId: id })).mutation(({ input }) => removeTournamentAdmin(input.tournamentId))
  }),
  matches: router({
    list: adminProcedure.input(z2.object({ tournamentId: id.optional(), status: z2.enum(MATCH_STATUSES).optional() }).optional()).query(({ input }) => listMatchesAdmin(input ?? {})),
    setStatus: adminProcedure.input(z2.object({ matchId: id, status: z2.enum(MATCH_STATUSES) })).mutation(({ input }) => setMatchStatus(input)),
    schedule: adminProcedure.input(z2.object({ matchId: id, scheduledAt: z2.coerce.date().nullable().optional(), streamUrl: url2.or(z2.literal("")).nullable().optional() })).mutation(({ input }) => scheduleMatch(input))
  }),
  registrations: router({
    list: adminProcedure.input(z2.object({ tournamentId: id.optional() }).optional()).query(({ input }) => listRegistrationsAdmin(input ?? {})),
    setStatus: adminProcedure.input(z2.object({ registrationId: id, status: z2.enum(REGISTRATION_STATUSES) })).mutation(({ input }) => setRegistrationStatus(input))
  }),
  payments: router({
    list: adminProcedure.input(z2.object({ status: z2.enum(PAYMENT_STATUSES).optional(), kind: z2.enum(["order", "entry_fee"]).optional() }).optional()).query(({ input }) => listPaymentsAdmin(input ?? {})),
    refund: adminProcedure.input(z2.object({ paymentId: id })).mutation(({ input }) => refundPayment(input.paymentId))
  }),
  sponsors: router({
    list: adminProcedure.query(() => listSponsorsAdmin()),
    upsert: adminProcedure.input(z2.object({
      id: id.optional(),
      name: z2.string().trim().min(2).max(80),
      mark: z2.string().trim().min(1).max(4),
      logoUrl: url2.optional(),
      websiteUrl: url2.optional(),
      tier: z2.enum(SPONSOR_TIERS),
      tone: z2.enum(["lime", "steel", "amber"]),
      clanId: id.nullable().optional(),
      active: z2.boolean().optional()
    })).mutation(({ input }) => upsertSponsor(input)),
    remove: adminProcedure.input(z2.object({ sponsorId: id })).mutation(({ input }) => removeSponsor(input.sponsorId))
  }),
  campaigns: router({
    upsert: adminProcedure.input(z2.object({
      id: id.optional(),
      sponsorId: id,
      tournamentId: id.nullable().optional(),
      clanId: id.nullable().optional(),
      placement: z2.enum(SPONSOR_PLACEMENTS),
      headline: z2.string().trim().min(2).max(140),
      body: z2.string().trim().max(600).optional(),
      ctaLabel: z2.string().trim().max(60).optional(),
      ctaUrl: url2.optional(),
      startsAt: z2.coerce.date().nullable().optional(),
      endsAt: z2.coerce.date().nullable().optional(),
      active: z2.boolean().optional()
    })).mutation(({ input }) => upsertCampaign(input)),
    remove: adminProcedure.input(z2.object({ campaignId: id })).mutation(({ input }) => removeCampaign(input.campaignId))
  }),
  products: router({
    list: adminProcedure.query(() => listProductsAdmin()),
    upsert: adminProcedure.input(z2.object({
      id: id.optional(),
      sku: z2.string().trim().min(2).max(40),
      name: z2.string().trim().min(2).max(120),
      description: z2.string().trim().max(600).optional(),
      category: z2.enum(PRODUCT_CATEGORIES),
      priceCents: z2.number().int().min(0).max(1e7),
      currency: z2.string().trim().length(3).optional(),
      imageUrl: url2.optional(),
      inventoryLabel: z2.string().trim().max(80).optional(),
      badge: z2.string().trim().max(40).optional(),
      color: z2.string().trim().max(80).optional(),
      orgLabel: z2.string().trim().max(80).optional(),
      clanId: id.nullable().optional(),
      active: z2.boolean().optional()
    })).mutation(({ input }) => upsertProduct(input)),
    remove: adminProcedure.input(z2.object({ productId: id })).mutation(({ input }) => removeProduct(input.productId))
  }),
  orders: router({
    list: adminProcedure.query(() => listOrdersAdmin())
  }),
  media: router({
    list: adminProcedure.input(z2.object({ published: z2.boolean().optional() }).optional()).query(({ input }) => listMediaAdmin(input ?? {})),
    setPublished: adminProcedure.input(z2.object({ mediaId: id, published: z2.boolean() })).mutation(({ input }) => setMediaPublished(input)),
    remove: adminProcedure.input(z2.object({ mediaId: id })).mutation(({ input }) => removeMediaAdmin(input.mediaId))
  }),
  announcements: router({
    list: adminProcedure.query(() => listAnnouncements()),
    create: adminProcedure.input(z2.object({ title: z2.string().trim().min(2).max(140), body: z2.string().trim().min(2).max(4e3), pinned: z2.boolean().optional(), tournamentId: id.nullable().optional() })).mutation(({ ctx, input }) => createAnnouncement(ctx.user, input)),
    remove: adminProcedure.input(z2.object({ announcementId: id })).mutation(({ input }) => removeAnnouncement(input.announcementId))
  }),
  disputes: router({
    /** Read-only; resolution lives in `matches.disputes.resolve`. */
    list: adminProcedure.input(z2.object({ status: z2.enum(DISPUTE_STATUSES).optional() }).optional()).query(({ input }) => listDisputesAdmin(input ?? {}))
  })
});

// server/seed/data.ts
var DEMO_DOMAIN = "demo.menoarena.gg";
var seedUsers = [
  { key: "admin", email: `admin@${DEMO_DOMAIN}`, name: "Circuit Admin", role: "admin", handle: "CIRCUIT_ADMIN", region: "SEA", primaryGame: "Valorant", bio: "Runs the Meno Arena circuit desk.", wins: 0, losses: 0 },
  { key: "organizer", email: `organizer@${DEMO_DOMAIN}`, name: "Nightfall Ops", role: "organizer", handle: "NIGHTFALL_OPS", region: "SEA", primaryGame: "Mobile Legends: Bang Bang", bio: "Tournament operations for the Nightfall circuit.", wins: 0, losses: 0 },
  { key: "sponsor", email: `sponsor@${DEMO_DOMAIN}`, name: "ARC / NINE Partnerships", role: "sponsor", handle: "ARC_NINE", region: "NA", primaryGame: "Valorant", bio: "Brand activation desk.", wins: 0, losses: 0 },
  { key: "astra-owner", email: `astra.owner@${DEMO_DOMAIN}`, name: "Rin Kastellan", role: "user", handle: "KASTELLAN", region: "SEA", primaryGame: "Valorant", bio: "Founder of Astra Forge.", wins: 48, losses: 19 },
  { key: "astra-igl", email: `astra.igl@${DEMO_DOMAIN}`, name: "Devan Cross", role: "user", handle: "CROSSFIRE", region: "SEA", primaryGame: "Valorant", bio: "In-game leader, Astra Forge Valorant.", wins: 41, losses: 22 },
  { key: "astra-mlbb", email: `astra.mlbb@${DEMO_DOMAIN}`, name: "Mira Sol", role: "user", handle: "SOLSTICE", region: "SEA", primaryGame: "Mobile Legends: Bang Bang", bio: "Jungle for Astra Forge MLBB.", wins: 56, losses: 24 },
  { key: "orbit-owner", email: `orbit.owner@${DEMO_DOMAIN}`, name: "Kenji Orbita", role: "user", handle: "ORBITA", region: "SEA", primaryGame: "Mobile Legends: Bang Bang", bio: "Orbit Syndicate director.", wins: 62, losses: 30 },
  { key: "orbit-mid", email: `orbit.mid@${DEMO_DOMAIN}`, name: "Lea Vantz", role: "user", handle: "VANTZ", region: "SEA", primaryGame: "Mobile Legends: Bang Bang", bio: "Mid lane, Orbit Syndicate.", wins: 58, losses: 27 },
  { key: "kairo-owner", email: `kairo.owner@${DEMO_DOMAIN}`, name: "Sasha Kairo", role: "user", handle: "KAIRO", region: "NA", primaryGame: "Call of Duty: Mobile", bio: "Kairo Seven org lead.", wins: 39, losses: 25 },
  { key: "kairo-slayer", email: `kairo.slayer@${DEMO_DOMAIN}`, name: "Tobi Ren", role: "user", handle: "RENEGADE", region: "NA", primaryGame: "Call of Duty: Mobile", bio: "Slayer, Kairo Seven CODM.", wins: 35, losses: 21 },
  { key: "nox-owner", email: `nox.owner@${DEMO_DOMAIN}`, name: "Ivo Noxen", role: "user", handle: "NOXEN", region: "EU", primaryGame: "Free Fire", bio: "Nox Division founder.", wins: 44, losses: 31 },
  { key: "nox-rusher", email: `nox.rusher@${DEMO_DOMAIN}`, name: "Ama Diallo", role: "user", handle: "DIALLO", region: "EU", primaryGame: "Free Fire", bio: "Rusher, Nox Division FF.", wins: 40, losses: 29 },
  { key: "haven-captain", email: `haven.captain@${DEMO_DOMAIN}`, name: "Jules Haven", role: "user", handle: "HAVEN", region: "SEA", primaryGame: "Mobile Legends: Bang Bang", bio: "Independent captain, Haven House.", wins: 21, losses: 18 },
  { key: "hush-captain", email: `hush.captain@${DEMO_DOMAIN}`, name: "Pio Marlo", role: "user", handle: "MARLO", region: "NA", primaryGame: "Valorant", bio: "Independent captain, Hush Protocol.", wins: 17, losses: 16 },
  { key: "free-agent", email: `player@${DEMO_DOMAIN}`, name: "Nova Player", role: "user", handle: "NOVA_PLAYER", region: "SEA", primaryGame: "Valorant", bio: "Looking for a roster.", wins: 12, losses: 9 }
];
var seedClans = [
  { key: "astra", name: "Astra Forge", tag: "AST", region: "SEA", foundedYear: 2019, bio: "Multi-title organisation built around disciplined draft phases and a deep academy pipeline.", ownerKey: "astra-owner", verified: true, followerCount: 48210, prizeEarningsCents: 1865e4, trophies: 14, socialLinks: { twitter: "https://x.com/astraforge", youtube: "https://youtube.com/@astraforge", discord: "https://discord.gg/astraforge" }, accent: "lime" },
  { key: "orbit", name: "Orbit Syndicate", tag: "ORB", region: "SEA", foundedYear: 2020, bio: "Mobile-first powerhouse. Three rosters, one broadcast identity.", ownerKey: "orbit-owner", verified: true, followerCount: 39480, prizeEarningsCents: 142e5, trophies: 11, socialLinks: { twitter: "https://x.com/orbitsyndicate", tiktok: "https://tiktok.com/@orbitsyndicate", discord: "https://discord.gg/orbit" }, accent: "blue" },
  { key: "kairo", name: "Kairo Seven", tag: "K7", region: "NA", foundedYear: 2021, bio: "Seven founding players, now a cross-platform org with a broadcast-first culture.", ownerKey: "kairo-owner", verified: true, followerCount: 27350, prizeEarningsCents: 91e5, trophies: 7, socialLinks: { twitter: "https://x.com/kairoseven", instagram: "https://instagram.com/kairoseven" }, accent: "violet" },
  { key: "nox", name: "Nox Division", tag: "NOX", region: "EU", foundedYear: 2018, bio: "Battle-royale specialists expanding into tactical shooters.", ownerKey: "nox-owner", verified: false, followerCount: 18900, prizeEarningsCents: 64e5, trophies: 5, socialLinks: { twitter: "https://x.com/noxdivision", youtube: "https://youtube.com/@noxdivision" }, accent: "orange" }
];
var seedTeams = [
  { key: "astra-val", name: "Astra Forge Valorant", tag: "AST", game: "Valorant", region: "SEA", description: "Main Valorant roster.", ownerKey: "astra-owner", clanKey: "astra", memberKeys: ["astra-owner", "astra-igl"], wins: 31, losses: 9 },
  { key: "astra-mlbb", name: "Astra Forge MLBB", tag: "AST", game: "Mobile Legends: Bang Bang", region: "SEA", description: "Mobile Legends roster.", ownerKey: "astra-owner", clanKey: "astra", memberKeys: ["astra-owner", "astra-mlbb"], wins: 27, losses: 12 },
  { key: "orbit-mlbb", name: "Orbit Syndicate MLBB", tag: "ORB", game: "Mobile Legends: Bang Bang", region: "SEA", description: "Flagship Mobile Legends roster.", ownerKey: "orbit-owner", clanKey: "orbit", memberKeys: ["orbit-owner", "orbit-mid"], wins: 34, losses: 8 },
  { key: "orbit-ff", name: "Orbit Syndicate FF", tag: "ORB", game: "Free Fire", region: "SEA", description: "Free Fire squad.", ownerKey: "orbit-owner", clanKey: "orbit", memberKeys: ["orbit-owner"], wins: 19, losses: 14 },
  { key: "kairo-codm", name: "Kairo Seven CODM", tag: "K7", game: "Call of Duty: Mobile", region: "NA", description: "Call of Duty: Mobile roster.", ownerKey: "kairo-owner", clanKey: "kairo", memberKeys: ["kairo-owner", "kairo-slayer"], wins: 24, losses: 11 },
  { key: "kairo-val", name: "Kairo Seven Valorant", tag: "K7", game: "Valorant", region: "NA", description: "Valorant roster.", ownerKey: "kairo-owner", clanKey: "kairo", memberKeys: ["kairo-owner"], wins: 18, losses: 13 },
  { key: "nox-ff", name: "Nox Division FF", tag: "NOX", game: "Free Fire", region: "EU", description: "Free Fire squad.", ownerKey: "nox-owner", clanKey: "nox", memberKeys: ["nox-owner", "nox-rusher"], wins: 22, losses: 10 },
  { key: "nox-val", name: "Nox Division Valorant", tag: "NOX", game: "Valorant", region: "EU", description: "Valorant roster.", ownerKey: "nox-owner", clanKey: "nox", memberKeys: ["nox-owner"], wins: 12, losses: 15 },
  { key: "haven", name: "Haven House", tag: "HVN", game: "Mobile Legends: Bang Bang", region: "SEA", description: "Independent Mobile Legends team.", ownerKey: "haven-captain", clanKey: null, memberKeys: ["haven-captain"], wins: 14, losses: 12 },
  { key: "hush", name: "Hush Protocol", tag: "HSH", game: "Valorant", region: "NA", description: "Independent Valorant team.", ownerKey: "hush-captain", clanKey: null, memberKeys: ["hush-captain"], wins: 11, losses: 13 }
];
var day = (offset, hour = 18) => {
  const date = /* @__PURE__ */ new Date();
  date.setUTCDate(date.getUTCDate() + offset);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
};
var seedTournaments = [
  { key: "nightfall-val", name: "Nightfall Circuit: Valorant Open", game: "Valorant", format: "single_elimination", status: "live", startsAt: day(-1), registrationClosesAt: day(-3), checkinOpensAt: day(-1, 16), prizePoolCents: 5e5, entryFeeCents: 2500, maxTeams: 8, rules: "Best-of-3 through the semifinals; best-of-5 grand final. Map veto alternates starting with the higher seed. Pauses limited to two per map.", sponsorName: "ARC / NINE", sponsorContributionCents: 15e4, streamUrl: "https://twitch.tv/menoarena_live", clanEligible: false, description: "The flagship open qualifier. Eight rosters, one broadcast night.", region: "Global", bestOf: 3, createdByKey: "organizer", registeredTeamKeys: ["astra-val", "kairo-val", "nox-val", "hush"] },
  { key: "clash-mlbb", name: "Meno Arena Clash #04", game: "Mobile Legends: Bang Bang", format: "double_elimination", status: "checkin", startsAt: day(1), registrationClosesAt: day(0, 12), checkinOpensAt: day(0, 12), prizePoolCents: 25e4, entryFeeCents: 1500, maxTeams: 8, rules: "Double elimination. Draft mode ranked rules. Screenshots required for every game result.", sponsorName: "FIELD NOTES", sponsorContributionCents: 5e4, streamUrl: "https://twitch.tv/orbitbroadcast", clanEligible: true, description: "Org-only Mobile Legends clash. Only clan-rostered teams may enter.", region: "SEA", bestOf: 3, createdByKey: "organizer", registeredTeamKeys: ["astra-mlbb", "orbit-mlbb"] },
  { key: "freefire-royale", name: "Nox Royale Series", game: "Free Fire", format: "round_robin", status: "registration", startsAt: day(6), registrationClosesAt: day(4), checkinOpensAt: day(6, 15), prizePoolCents: 12e4, entryFeeCents: 0, maxTeams: 6, rules: "Round robin, three lobbies per round. Points: placement + eliminations.", sponsorName: null, sponsorContributionCents: 0, streamUrl: null, clanEligible: false, description: "Free-entry Free Fire league night.", region: "EU", bestOf: 1, createdByKey: "organizer", registeredTeamKeys: ["nox-ff", "orbit-ff"] },
  { key: "codm-swiss", name: "CODM Swiss Invitational", game: "Call of Duty: Mobile", format: "swiss", status: "registration", startsAt: day(9), registrationClosesAt: day(7), checkinOpensAt: day(9, 16), prizePoolCents: 3e5, entryFeeCents: 2e3, maxTeams: 16, rules: "Four Swiss rounds. Search & Destroy / Hardpoint rotation. Ties broken by Buchholz.", sponsorName: "SABLE AUDIO", sponsorContributionCents: 8e4, streamUrl: null, clanEligible: false, description: "Swiss format invitational for Call of Duty: Mobile.", region: "NA", bestOf: 3, createdByKey: "organizer", registeredTeamKeys: ["kairo-codm"] },
  { key: "clash-03", name: "Meno Arena Clash #03", game: "Mobile Legends: Bang Bang", format: "single_elimination", status: "completed", startsAt: day(-14), registrationClosesAt: day(-16), checkinOpensAt: day(-14, 16), prizePoolCents: 2e5, entryFeeCents: 1500, maxTeams: 8, rules: "Single elimination, best-of-3.", sponsorName: "FIELD NOTES", sponsorContributionCents: 25e3, streamUrl: "https://twitch.tv/orbitbroadcast", clanEligible: false, description: "Previous Mobile Legends clash.", region: "SEA", bestOf: 3, createdByKey: "organizer", registeredTeamKeys: ["astra-mlbb", "orbit-mlbb", "haven"] },
  { key: "val-showdown", name: "Astra Showdown: Valorant", game: "Valorant", format: "single_elimination", status: "completed", startsAt: day(-30), registrationClosesAt: day(-32), checkinOpensAt: day(-30, 16), prizePoolCents: 15e4, entryFeeCents: 0, maxTeams: 4, rules: "Single elimination, best-of-3.", sponsorName: null, sponsorContributionCents: 0, streamUrl: null, clanEligible: false, description: "Community showdown hosted by Astra Forge.", region: "Global", bestOf: 3, createdByKey: "organizer", registeredTeamKeys: ["astra-val", "kairo-val", "nox-val", "hush"] }
];
var seedAchievements = [
  { clanKey: "astra", title: "Astra Showdown: Valorant \u2014 Champions", placement: 1, prizeCents: 9e4, achievedAt: day(-29) },
  { clanKey: "orbit", title: "Meno Arena Clash #03 \u2014 Champions", placement: 1, prizeCents: 135e3, achievedAt: day(-13) },
  { clanKey: "astra", title: "Meno Arena Clash #03 \u2014 Runners-up", placement: 2, prizeCents: 67500, achievedAt: day(-13) },
  { clanKey: "kairo", title: "Astra Showdown: Valorant \u2014 Runners-up", placement: 2, prizeCents: 45e3, achievedAt: day(-29) },
  { clanKey: "nox", title: "Astra Showdown: Valorant \u2014 Third", placement: 3, prizeCents: 15e3, achievedAt: day(-29) }
];
var seedSponsors = [
  { key: "arc-nine", name: "ARC / NINE", mark: "A9", tier: "presenting", tone: "lime", websiteUrl: "https://example.com/arc-nine", campaigns: [
    { placement: "tournament", headline: "Fuel the nightfall circuit.", body: "A tournament presentation layer built for broadcasts, brackets, and community drops \u2014 not intrusive banner inventory.", ctaLabel: "View campaign brief", ctaUrl: "https://example.com/arc-nine/brief" },
    { placement: "landing", headline: "Presented by ARC / NINE.", body: "Official presenting partner of the Nightfall Circuit.", ctaLabel: "Meet the partner", ctaUrl: "https://example.com/arc-nine" }
  ] },
  { key: "field-notes", name: "FIELD NOTES", mark: "FN", tier: "partner", tone: "steel", websiteUrl: "https://example.com/field-notes", campaigns: [
    { placement: "bracket", headline: "Precision in every round.", body: "A native bracket placement for strategic gear drops during key match windows.", ctaLabel: "Explore placement", ctaUrl: "https://example.com/field-notes" }
  ] },
  { key: "sable-audio", name: "SABLE AUDIO", mark: "SA", tier: "supporting", tone: "amber", websiteUrl: "https://example.com/sable", campaigns: [
    { placement: "clan", headline: "Built for the comms that decide maps.", body: "Clan profile placement with a measurable path to sponsored roster activations.", ctaLabel: "See clan package", ctaUrl: "https://example.com/sable/clans" }
  ] }
];
var seedProducts = [
  { sku: "AST-JERSEY-26", name: "Astra Forge match jersey", description: "Official 2026 match jersey with sublimated signal-lime panels.", category: "jersey", priceCents: 6800, clanKey: "astra", orgLabel: "ASTRA FORGE", color: "Signal lime / charcoal", badge: "Limited run", inventoryLabel: "Sizes S\u2013XXL" },
  { sku: "ORB-HOODIE-26", name: "Orbit Syndicate heavyweight hoodie", description: "400gsm heavyweight hoodie with embroidered ORB tag.", category: "hoodie", priceCents: 8200, clanKey: "orbit", orgLabel: "ORBIT SYNDICATE", color: "Ink / cobalt stitch", badge: null, inventoryLabel: "Sizes XS\u2013XXL" },
  { sku: "K7-JERSEY-26", name: "Kairo Seven pro jersey", description: "Lightweight pro-cut jersey with K7 chest mark.", category: "jersey", priceCents: 6400, clanKey: "kairo", orgLabel: "KAIRO SEVEN", color: "Violet / black", badge: "New", inventoryLabel: "Sizes S\u2013XL" },
  { sku: "NOX-HOODIE-26", name: "Nox Division zip hoodie", description: "Full-zip hoodie with reflective NOX print.", category: "hoodie", priceCents: 7600, clanKey: "nox", orgLabel: "NOX DIVISION", color: "Ember / black", badge: null, inventoryLabel: "Sizes S\u2013XXL" },
  { sku: "MENO-CAP-01", name: "Meno Arena split-panel cap", description: "Six-panel cap with reflective trim.", category: "accessory", priceCents: 3400, clanKey: null, orgLabel: "MENO ARENA", color: "Charcoal / reflective trim", badge: null, inventoryLabel: "One size" },
  { sku: "MENO-PACK-NF", name: "Nightfall broadcast pack", description: "Stream overlays, panels, and alerts in the Nightfall visual system.", category: "digital", priceCents: 1800, clanKey: null, orgLabel: "MENO ARENA", color: "Digital download", badge: "Instant access", inventoryLabel: "Includes overlays + panels" }
];
var seedMedia = [
  { key: "ace-clutch", title: "1v4 clutch to close the map", description: "Crossfire holds site alone and converts.", kind: "highlight", game: "Valorant", tags: ["clutch", "valorant", "astra"], views: 128400, likes: 9120, durationSeconds: 42, uploadedByKey: "astra-owner", clanKey: "astra" },
  { key: "fanny-cables", title: "Fanny cable chain across three lanes", description: "Solstice tears through the backline.", kind: "short", game: "Mobile Legends: Bang Bang", tags: ["fanny", "mlbb", "astra"], views: 96300, likes: 7480, durationSeconds: 28, uploadedByKey: "astra-mlbb", clanKey: "astra" },
  { key: "orbit-comeback", title: "Orbit Syndicate lord steal comeback", description: "Down 8k gold, one lord, one throne.", kind: "highlight", game: "Mobile Legends: Bang Bang", tags: ["comeback", "mlbb", "orbit"], views: 210800, likes: 15600, durationSeconds: 61, uploadedByKey: "orbit-owner", clanKey: "orbit" },
  { key: "kairo-snd", title: "K7 ninja defuse in overtime", description: "Renegade with the smoke plant read.", kind: "reel", game: "Call of Duty: Mobile", tags: ["snd", "codm", "kairo"], views: 54200, likes: 4100, durationSeconds: 33, uploadedByKey: "kairo-owner", clanKey: "kairo" },
  { key: "nox-zone", title: "Nox Division final zone rotation", description: "Diallo reads the zone and takes the booyah.", kind: "highlight", game: "Free Fire", tags: ["booyah", "freefire", "nox"], views: 47800, likes: 3620, durationSeconds: 55, uploadedByKey: "nox-owner", clanKey: "nox" },
  { key: "clash-promo", title: "Meno Arena Clash #04 \u2014 official promo", description: "Org-only. Double elimination. One night.", kind: "promo", game: "Mobile Legends: Bang Bang", tags: ["promo", "clash"], views: 33100, likes: 2210, durationSeconds: 45, uploadedByKey: "organizer", clanKey: null },
  { key: "reaction-desk", title: "Desk reacts to the grand final reset", description: "Nobody saw the lower bracket run coming.", kind: "reaction", game: "Valorant", tags: ["reaction", "desk"], views: 28900, likes: 1980, durationSeconds: 39, uploadedByKey: "organizer", clanKey: null },
  { key: "meme-pause", title: "The 4th tactical pause", description: "We all know the feeling.", kind: "meme", game: "Valorant", tags: ["meme"], views: 76500, likes: 8800, durationSeconds: 12, uploadedByKey: "free-agent", clanKey: null }
];
var seedIntegrations = [
  { provider: "discord", scope: "clan", clanKey: "astra", displayName: "Astra Forge HQ", status: "ready" },
  { provider: "twitch", scope: "tournament", tournamentKey: "nightfall-val", displayName: "menoarena_live", status: "ready" },
  { provider: "discord", scope: "tournament", tournamentKey: "clash-mlbb", displayName: "Clash #04 announcements", status: "pending" }
];
var seedStreamSchedule = [
  { startsAt: day(0, 18), game: "Valorant", match: "Astra Forge vs Kairo Seven", channel: "menoarena_live", status: "live" },
  { startsAt: day(0, 20), game: "Mobile Legends: Bang Bang", match: "Orbit Syndicate vs Haven House", channel: "orbitbroadcast", status: "up-next" },
  { startsAt: day(1, 18), game: "Free Fire", match: "Nox Division vs Orbit Syndicate", channel: "nightfallgg", status: "scheduled" }
];

// server/domain/seed.ts
var DAY = 864e5;
var daysAgo = (days) => new Date(Date.now() - days * DAY);
var seedUserId = (key) => key ? seedUsers.findIndex((user) => user.key === key) + 1 : 0;
var seedClanId = (key) => key ? seedClans.findIndex((clan) => clan.key === key) + 1 : 0;
var seedTeamId = (key) => key ? seedTeams.findIndex((team) => team.key === key) + 1 : 0;
var seedTournamentId = (key) => key ? seedTournaments.findIndex((t2) => t2.key === key) + 1 : 0;
function fallbackUsers() {
  return seedUsers.map((user, index) => ({
    id: index + 1,
    name: user.name,
    email: user.email,
    role: user.role,
    handle: user.handle,
    avatarUrl: null,
    bannerUrl: null,
    region: user.region,
    primaryGame: user.primaryGame,
    bio: user.bio,
    wins: user.wins,
    losses: user.losses,
    socials: {},
    createdAt: daysAgo(400 - index * 10)
  }));
}
function fallbackClanSummary(key) {
  const index = seedClans.findIndex((clan2) => clan2.key === key);
  if (index < 0) return null;
  const clan = seedClans[index];
  return { id: index + 1, name: clan.name, tag: clan.tag, verified: clan.verified, logoUrl: null };
}
function fallbackTeams2() {
  return seedTeams.map((team, index) => ({
    id: index + 1,
    ownerId: seedUserId(team.ownerKey),
    captainId: seedUserId(team.ownerKey),
    name: team.name,
    tag: team.tag,
    game: team.game,
    gameSlug: gameSlugFor(team.game),
    region: team.region,
    description: team.description,
    logoUrl: null,
    bannerUrl: null,
    socials: {},
    lineupLockedAt: null,
    wins: team.wins,
    losses: team.losses,
    memberCount: team.memberKeys.length,
    clan: fallbackClanSummary(team.clanKey),
    createdAt: daysAgo(300 - index * 12),
    updatedAt: daysAgo(3)
  }));
}
function fallbackTeamRoster(teamId) {
  const seed = seedTeams[teamId - 1];
  if (!seed) return [];
  const users2 = fallbackUsers();
  return seed.memberKeys.map((key, index) => {
    const user = users2[seedUserId(key) - 1];
    return { userId: user.id, name: user.name, handle: user.handle, avatarUrl: null, role: key === seed.ownerKey ? "captain" : "player", joinedAt: daysAgo(200 - index * 5) };
  });
}
function fallbackClans2() {
  const teams2 = fallbackTeams2();
  return seedClans.map((clan, index) => {
    const id10 = index + 1;
    const clanTeams2 = teams2.filter((team) => team.clan?.id === id10);
    const wins = clanTeams2.reduce((sum, team) => sum + team.wins, 0);
    const losses = clanTeams2.reduce((sum, team) => sum + team.losses, 0);
    return {
      id: id10,
      ownerId: seedUserId(clan.ownerKey),
      name: clan.name,
      tag: clan.tag,
      region: clan.region,
      bio: clan.bio,
      foundedYear: clan.foundedYear,
      socials: null,
      socialLinks: clan.socialLinks,
      logoUrl: null,
      bannerUrl: null,
      verified: clan.verified,
      followerCount: clan.followerCount,
      prizeEarningsCents: clan.prizeEarningsCents,
      trophies: clan.trophies,
      accent: clan.accent,
      teamCount: clanTeams2.length,
      games: Array.from(new Set(clanTeams2.map((team) => team.game))),
      stats: { wins, losses, winRate: wins + losses ? Math.round(wins / (wins + losses) * 100) : 0, prizeEarningsCents: clan.prizeEarningsCents, trophies: clan.trophies },
      createdAt: daysAgo(500 - index * 30),
      updatedAt: daysAgo(2)
    };
  });
}
function fallbackAchievements(clanId) {
  return seedAchievements.map((achievement, index) => ({ id: index + 1, clanId: seedClanId(achievement.clanKey), tournamentId: null, teamId: null, title: achievement.title, placement: achievement.placement, prizeCents: achievement.prizeCents, achievedAt: new Date(achievement.achievedAt) })).filter((achievement) => !clanId || achievement.clanId === clanId);
}
function fallbackTournaments2() {
  return seedTournaments.map((tournament, index) => ({
    id: index + 1,
    name: tournament.name,
    game: tournament.game,
    gameSlug: gameSlugFor(tournament.game),
    format: tournament.format,
    status: tournament.status,
    startsAt: new Date(tournament.startsAt),
    registrationClosesAt: new Date(tournament.registrationClosesAt),
    checkinOpensAt: new Date(tournament.checkinOpensAt),
    prizePoolCents: tournament.prizePoolCents,
    entryFeeCents: tournament.entryFeeCents,
    maxTeams: tournament.maxTeams,
    sponsorName: tournament.sponsorName,
    sponsorContributionCents: tournament.sponsorContributionCents,
    streamUrl: tournament.streamUrl,
    region: tournament.region,
    bestOf: tournament.bestOf,
    clanEligible: tournament.clanEligible,
    description: tournament.description,
    createdBy: seedUserId(tournament.createdByKey),
    registeredTeamIds: tournament.registeredTeamKeys.map(seedTeamId)
  }));
}
function fallbackSponsors() {
  return seedSponsors.map((sponsor, index) => ({
    id: index + 1,
    name: sponsor.name,
    mark: sponsor.mark,
    logoUrl: null,
    websiteUrl: sponsor.websiteUrl,
    tier: sponsor.tier,
    tone: sponsor.tone,
    clanId: null,
    active: true,
    campaignCount: sponsor.campaigns.length,
    createdAt: daysAgo(120 - index * 10)
  }));
}
function fallbackCampaigns() {
  let id10 = 0;
  return seedSponsors.flatMap((sponsor, sponsorIndex) => sponsor.campaigns.map((campaign) => {
    id10 += 1;
    return {
      id: id10,
      sponsorId: sponsorIndex + 1,
      name: sponsor.name,
      mark: sponsor.mark,
      logoUrl: null,
      tier: sponsor.tier,
      tone: sponsor.tone,
      headline: campaign.headline,
      body: campaign.body,
      placement: campaign.placement,
      ctaLabel: campaign.ctaLabel,
      ctaUrl: campaign.ctaUrl,
      clanId: null,
      tournamentId: null,
      active: true
    };
  }));
}
function fallbackProducts() {
  return seedProducts.map((product, index) => {
    const clan = product.clanKey ? seedClans[seedClanId(product.clanKey) - 1] ?? null : null;
    return {
      id: index + 1,
      sku: product.sku,
      name: product.name,
      description: product.description,
      category: product.category,
      priceCents: product.priceCents,
      currency: "USD",
      imageUrl: null,
      inventoryLabel: product.inventoryLabel,
      badge: product.badge,
      color: product.color,
      orgLabel: product.orgLabel,
      clanId: product.clanKey ? seedClanId(product.clanKey) : null,
      clan: clan ? { name: clan.name, tag: clan.tag } : null,
      active: true,
      createdAt: daysAgo(90 - index * 3)
    };
  });
}
function fallbackMedia() {
  const users2 = fallbackUsers();
  return seedMedia.map((media, index) => {
    const uploader = users2[seedUserId(media.uploadedByKey) - 1];
    const clan = media.clanKey ? seedClans[seedClanId(media.clanKey) - 1] : null;
    return {
      id: index + 1,
      uploadedBy: uploader.id,
      title: media.title,
      description: media.description,
      assetUrl: null,
      thumbnailUrl: null,
      kind: media.kind,
      game: media.game,
      gameSlug: gameSlugFor(media.game),
      tags: media.tags,
      views: media.views,
      likes: media.likes,
      durationSeconds: media.durationSeconds,
      published: true,
      clanId: media.clanKey ? seedClanId(media.clanKey) : null,
      tournamentId: null,
      uploader: { name: uploader.name, handle: uploader.handle, avatarUrl: null },
      clan: clan ? { name: clan.name, tag: clan.tag } : null,
      createdAt: daysAgo(30 - index * 3)
    };
  });
}
function fallbackIntegrations() {
  return seedIntegrations.map((integration, index) => {
    const targetName = integration.scope === "clan" ? seedClans.find((clan) => clan.key === integration.clanKey)?.name ?? "Clan" : seedTournaments.find((t2) => t2.key === integration.tournamentKey)?.name ?? "Tournament";
    return {
      id: index + 1,
      provider: integration.provider,
      scope: integration.scope,
      clanId: integration.scope === "clan" ? seedClanId(integration.clanKey) : null,
      tournamentId: integration.scope === "tournament" ? seedTournamentId(integration.tournamentKey) : null,
      targetName,
      displayName: integration.displayName,
      status: integration.status,
      webhookUrl: null,
      createdAt: daysAgo(40 - index * 5)
    };
  });
}
function fallbackStreamSchedule() {
  return seedStreamSchedule.map((slot, index) => ({
    id: index + 1,
    matchId: null,
    tournamentId: null,
    tournamentName: null,
    startsAt: new Date(slot.startsAt),
    game: slot.game,
    gameSlug: gameSlugFor(slot.game),
    match: slot.match,
    homeTeam: slot.match.split(" vs ")[0] ?? slot.match,
    awayTeam: slot.match.split(" vs ")[1] ?? "TBD",
    channel: slot.channel,
    streamUrl: `https://twitch.tv/${slot.channel}`,
    status: slot.status === "live" ? "live" : "upcoming",
    slot: slot.status
  }));
}

// server/domain/analytics.ts
var DAY2 = 864e5;
var WINDOW_DAYS = 30;
var dayKey = (date) => date.toISOString().slice(0, 10);
function emptySeries(days = WINDOW_DAYS) {
  const today = /* @__PURE__ */ new Date();
  today.setUTCHours(0, 0, 0, 0);
  return Array.from({ length: days }, (_, index) => ({ date: dayKey(new Date(today.getTime() - (days - 1 - index) * DAY2)), count: 0 }));
}
function bucket(series, timestamps, weight = () => 1) {
  const index = new Map(series.map((point, i) => [point.date, i]));
  timestamps.forEach((value, i) => {
    if (!value) return;
    const slot = index.get(dayKey(new Date(value)));
    if (slot !== void 0) series[slot].count += weight(i);
  });
  return series;
}
var pct = (part, whole) => whole ? Math.round(part / whole * 100) : 0;
var direction = (current, previous) => current > previous ? "up" : current < previous ? "down" : "flat";
var deltaLabel = (current, previous) => {
  if (!previous) return current ? "new" : "0%";
  const change = Math.round((current - previous) / previous * 100);
  return `${change > 0 ? "+" : ""}${change}%`;
};
var money = (cents) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(cents / 100);
function buildOverview(params) {
  const { totals, window } = params;
  const liveTournaments = totals.tournamentsByStatus.live ?? 0;
  const metrics = [
    { key: "registrations", label: "Registrations (30d)", value: String(window.registrations), delta: deltaLabel(window.registrations, window.previousRegistrations), detail: `${totals.registrations} all-time team entries`, direction: direction(window.registrations, window.previousRegistrations) },
    { key: "revenue", label: "Sandbox revenue (30d)", value: money(window.revenueCents), delta: deltaLabel(window.revenueCents, window.previousRevenueCents), detail: `${money(totals.revenueCents)} settled all-time`, direction: direction(window.revenueCents, window.previousRevenueCents) },
    { key: "matches", label: "Matches completed (30d)", value: String(window.matches), delta: deltaLabel(window.matches, window.previousMatches), detail: `${totals.bracketCompletion}% of scheduled matches resolved`, direction: direction(window.matches, window.previousMatches) },
    { key: "players", label: "New players (30d)", value: String(window.newUsers), delta: deltaLabel(window.newUsers, window.previousNewUsers), detail: `${totals.users} accounts \xB7 ${totals.teams} teams \xB7 ${totals.clans} clans`, direction: direction(window.newUsers, window.previousNewUsers) },
    { key: "checkin", label: "Check-in conversion", value: `${totals.checkinConversion}%`, detail: "Confirmed registrations that checked in", direction: totals.checkinConversion >= 70 ? "up" : totals.checkinConversion >= 40 ? "flat" : "down" },
    { key: "disputes", label: "Open dispute rate", value: `${totals.openDisputeRate}%`, detail: `${liveTournaments} live tournament${liveTournaments === 1 ? "" : "s"} right now`, direction: totals.openDisputeRate === 0 ? "flat" : totals.openDisputeRate > 10 ? "down" : "up" }
  ];
  return { metrics, series: params.series, totals, generatedAt: /* @__PURE__ */ new Date() };
}
async function analyticsOverview() {
  if (!hasDb()) return demoOverview();
  const since = new Date(Date.now() - WINDOW_DAYS * 2 * DAY2).toISOString();
  const [users2, teams2, clans2, tournaments2, registrations, matches2, disputes2, payments, recentUsers, allRegistrations] = await Promise.all([
    db().from("users").select("id", { count: "exact", head: true }),
    db().from("teams").select("id", { count: "exact", head: true }),
    db().from("clans").select("id", { count: "exact", head: true }),
    db().from("tournaments").select("id, status"),
    db().from("tournament_registrations").select("id, status, checked_in_at, created_at, tournament_id").gte("created_at", since),
    db().from("matches").select("id, status, completed_at, created_at").limit(5e3),
    db().from("disputes").select("id, status"),
    db().from("payments").select("id, amount_cents, status, created_at").eq("status", "succeeded").limit(5e3),
    db().from("users").select("id, created_at").gte("created_at", since),
    db().from("tournament_registrations").select("id, status, checked_in_at", { count: "exact" }).limit(5e3)
  ]);
  for (const result of [users2, teams2, clans2, tournaments2, registrations, matches2, disputes2, payments, recentUsers, allRegistrations]) {
    if (result.error) fail(result.error, "Analytics query failed");
  }
  const windowStart = Date.now() - WINDOW_DAYS * DAY2;
  const inWindow = (value) => Boolean(value) && new Date(value).getTime() >= windowStart;
  const inPrevious = (value) => Boolean(value) && new Date(value).getTime() < windowStart;
  const tournamentsByStatus = {};
  for (const row of tournaments2.data ?? []) tournamentsByStatus[row.status] = (tournamentsByStatus[row.status] ?? 0) + 1;
  const regRows = registrations.data ?? [];
  const allRegs = allRegistrations.data ?? [];
  const eligible = allRegs.filter((row) => row.status === "confirmed" || row.status === "checked_in");
  const checkedIn = allRegs.filter((row) => row.status === "checked_in" || row.checked_in_at);
  const matchRows = matches2.data ?? [];
  const completedMatches = matchRows.filter((row) => row.status === "completed");
  const disputeRows = disputes2.data ?? [];
  const openDisputes = disputeRows.filter((row) => row.status !== "resolved");
  const paymentRows = payments.data ?? [];
  const revenueCents = paymentRows.reduce((sum, row) => sum + Number(row.amount_cents ?? 0), 0);
  const totals = {
    users: users2.count ?? 0,
    teams: teams2.count ?? 0,
    clans: clans2.count ?? 0,
    tournamentsByStatus,
    registrations: allRegistrations.count ?? allRegs.length,
    checkinConversion: pct(checkedIn.length, eligible.length),
    bracketCompletion: pct(completedMatches.length, matchRows.length),
    openDisputeRate: pct(openDisputes.length, Math.max(completedMatches.length + openDisputes.length, disputeRows.length)),
    revenueCents
  };
  const series = {
    registrationsPerDay: bucket(emptySeries(), regRows.map((row) => row.created_at)),
    matchesPerDay: bucket(emptySeries(), completedMatches.map((row) => row.completed_at ?? row.created_at)),
    revenuePerDay: bucket(emptySeries(), paymentRows.map((row) => row.created_at), (index) => Number(paymentRows[index]?.amount_cents ?? 0))
  };
  const window = {
    registrations: regRows.filter((row) => inWindow(row.created_at)).length,
    previousRegistrations: regRows.filter((row) => inPrevious(row.created_at)).length,
    revenueCents: paymentRows.filter((row) => inWindow(row.created_at)).reduce((sum, row) => sum + Number(row.amount_cents ?? 0), 0),
    previousRevenueCents: paymentRows.filter((row) => inPrevious(row.created_at) && new Date(row.created_at).getTime() >= windowStart - WINDOW_DAYS * DAY2).reduce((sum, row) => sum + Number(row.amount_cents ?? 0), 0),
    matches: completedMatches.filter((row) => inWindow(row.completed_at ?? row.created_at)).length,
    previousMatches: completedMatches.filter((row) => inPrevious(row.completed_at ?? row.created_at) && new Date(row.completed_at ?? row.created_at).getTime() >= windowStart - WINDOW_DAYS * DAY2).length,
    newUsers: (recentUsers.data ?? []).filter((row) => inWindow(row.created_at)).length,
    previousNewUsers: (recentUsers.data ?? []).filter((row) => inPrevious(row.created_at)).length
  };
  return buildOverview({ totals, series, window });
}
function demoOverview() {
  const users2 = fallbackUsers();
  const teams2 = fallbackTeams2();
  const clans2 = fallbackClans2();
  const tournaments2 = fallbackTournaments2();
  const products = fallbackProducts();
  const tournamentsByStatus = {};
  for (const tournament of tournaments2) tournamentsByStatus[tournament.status] = (tournamentsByStatus[tournament.status] ?? 0) + 1;
  const registrations = tournaments2.reduce((sum2, tournament) => sum2 + tournament.registeredTeamIds.length, 0);
  const entryRevenue = tournaments2.reduce((sum2, tournament) => sum2 + tournament.entryFeeCents * tournament.registeredTeamIds.length, 0);
  const storeRevenue = products.reduce((sum2, product, index) => sum2 + product.priceCents * (index % 3 + 1), 0);
  const wave = (index, base, amplitude) => Math.max(0, Math.round(base + amplitude * Math.sin(index / 3) + (index % 4 === 0 ? amplitude / 2 : 0)));
  const registrationsPerDay = emptySeries().map((point, index) => ({ ...point, count: wave(index, 3, 2) }));
  const matchesPerDay = emptySeries().map((point, index) => ({ ...point, count: wave(index, 4, 3) }));
  const revenuePerDay = emptySeries().map((point, index) => ({ ...point, count: wave(index, 14e3, 9e3) }));
  const sum = (series) => series.reduce((total, point) => total + point.count, 0);
  const totals = {
    users: users2.length,
    teams: teams2.length,
    clans: clans2.length,
    tournamentsByStatus,
    registrations,
    checkinConversion: 82,
    bracketCompletion: 64,
    openDisputeRate: 4,
    revenueCents: entryRevenue + storeRevenue
  };
  return buildOverview({
    totals,
    series: { registrationsPerDay, matchesPerDay, revenuePerDay },
    window: {
      registrations: sum(registrationsPerDay),
      previousRegistrations: Math.round(sum(registrationsPerDay) * 0.84),
      revenueCents: sum(revenuePerDay),
      previousRevenueCents: Math.round(sum(revenuePerDay) * 0.91),
      matches: sum(matchesPerDay),
      previousMatches: Math.round(sum(matchesPerDay) * 1.05),
      newUsers: Math.round(users2.length * 0.4),
      previousNewUsers: Math.round(users2.length * 0.3)
    }
  });
}
async function platformStats() {
  if (!hasDb()) {
    const tournaments3 = fallbackTournaments2();
    return {
      players: fallbackUsers().filter((user) => user.role === "user").length,
      teams: fallbackTeams2().length,
      clans: fallbackClans2().length,
      tournaments: tournaments3.filter((t2) => t2.status !== "draft" && t2.status !== "cancelled").length,
      liveMatches: tournaments3.filter((t2) => t2.status === "live").length * 2,
      prizePoolCents: tournaments3.filter((t2) => t2.status !== "cancelled").reduce((sum, t2) => sum + t2.prizePoolCents + t2.sponsorContributionCents, 0),
      mediaClips: fallbackMedia().length
    };
  }
  const [players, teams2, clans2, tournaments2, liveMatches, prizePools, media] = await Promise.all([
    db().from("player_profiles").select("id", { count: "exact", head: true }),
    db().from("teams").select("id", { count: "exact", head: true }),
    db().from("clans").select("id", { count: "exact", head: true }),
    db().from("tournaments").select("id", { count: "exact", head: true }).in("status", ["registration", "checkin", "live", "completed"]),
    db().from("matches").select("id", { count: "exact", head: true }).eq("status", "live"),
    db().from("tournaments").select("prize_pool_cents, sponsor_contribution_cents").neq("status", "cancelled"),
    db().from("media_assets").select("id", { count: "exact", head: true }).eq("published", true)
  ]);
  for (const result of [players, teams2, clans2, tournaments2, liveMatches, prizePools, media]) {
    if (result.error) fail(result.error, "Platform stats failed");
  }
  return {
    players: players.count ?? 0,
    teams: teams2.count ?? 0,
    clans: clans2.count ?? 0,
    tournaments: tournaments2.count ?? 0,
    liveMatches: liveMatches.count ?? 0,
    prizePoolCents: (prizePools.data ?? []).reduce((sum, row) => sum + Number(row.prize_pool_cents ?? 0) + Number(row.sponsor_contribution_cents ?? 0), 0),
    mediaClips: media.count ?? 0
  };
}

// server/routers/analytics.ts
var analyticsRouter = router({
  /** Admin-only platform analytics computed from live tables (demo data without a database). */
  overview: adminProcedure.query(() => analyticsOverview()),
  /** Public homepage counters. */
  platform: publicProcedure.query(() => platformStats())
});

// server/routers/clans.ts
import { z as z3 } from "zod";

// server/domain/teams.ts
var normalizeTag = (tag) => tag.trim().toUpperCase().slice(0, 8);
var normalizeRegion = (region) => clean(region)?.toUpperCase() ?? null;
var teamHref = (teamId) => `/teams/${teamId}`;
function legacyTeamRow(team) {
  return {
    id: Number(team.id),
    ownerId: Number(team.ownerId),
    captainId: Number(team.captainId ?? team.ownerId),
    name: String(team.name ?? ""),
    tag: String(team.tag ?? ""),
    game: String(team.game ?? ""),
    region: team.region ?? null,
    description: team.description ?? null,
    logoUrl: team.logoUrl ?? null,
    bannerUrl: team.bannerUrl ?? null,
    socials: team.socials ?? {},
    lineupLockedAt: team.lineupLockedAt ?? null,
    wins: Number(team.wins ?? 0),
    losses: Number(team.losses ?? 0),
    createdAt: team.createdAt ? new Date(team.createdAt) : /* @__PURE__ */ new Date(),
    updatedAt: team.updatedAt ? new Date(team.updatedAt) : /* @__PURE__ */ new Date()
  };
}
function presentTeam(team, extras = {}) {
  return {
    ...team,
    gameSlug: gameSlugFor(team.game),
    socials: team.socials ?? {},
    wins: team.wins ?? 0,
    losses: team.losses ?? 0,
    memberCount: extras.memberCount ?? 0,
    clan: extras.clan ?? null
  };
}
async function decorateTeams(teams2) {
  const ids = teams2.map((team) => team.id);
  const [counts, clans2] = await Promise.all([memberCountsForTeams(ids), clanLinksForTeams(ids)]);
  return teams2.map((team) => presentTeam(team, { memberCount: counts.get(team.id) ?? 0, clan: clans2.get(team.id) ?? null }));
}
async function listMyTeams(viewer) {
  if (!hasDb()) {
    const legacy = await getTeamsForUser(viewer.id);
    return legacy.map((team) => ({ ...presentTeam(legacyTeamRow(team), { memberCount: 1 }), myRole: "owner" }));
  }
  return listMyTeamsDb(viewer);
}
async function listMyTeamsDb(viewer) {
  const memberships = await db().from("team_members").select("team_id, role").eq("user_id", viewer.id);
  if (memberships.error) fail(memberships.error, "Team membership lookup failed");
  const roleByTeam = new Map((memberships.data ?? []).map((row) => [Number(row.team_id), row.role]));
  const ids = uniqueIds(roleByTeam.keys());
  const filter = ids.length ? `owner_id.eq.${viewer.id},id.in.(${ids.join(",")})` : `owner_id.eq.${viewer.id}`;
  const { data, error } = await db().from("teams").select("*").or(filter).order("created_at", { ascending: false });
  if (error) fail(error, "Team lookup failed");
  const decorated = await decorateTeams(camelRows(data));
  return decorated.map((team) => ({
    ...team,
    myRole: team.ownerId === viewer.id ? "owner" : team.captainId === viewer.id ? "captain" : roleByTeam.get(team.id) ?? "player"
  }));
}
async function listTeams(input) {
  const limit = input.limit ?? 60;
  if (!hasDb()) {
    return fallbackTeams2().filter((team) => gameMatches(team.game, input.game, gameSlugFor)).filter((team) => !input.region || team.region?.toLowerCase() === input.region.toLowerCase()).filter((team) => !input.search || `${team.name} ${team.tag}`.toLowerCase().includes(input.search.toLowerCase())).slice(0, limit);
  }
  let query = db().from("teams").select("*").order("wins", { ascending: false }).order("created_at", { ascending: false }).limit(input.game ? Math.max(limit * 4, 200) : limit);
  if (input.region) query = query.ilike("region", safeFilter(input.region));
  if (input.search) {
    const term = safeFilter(input.search);
    if (term) query = query.or(`name.ilike.%${term}%,tag.ilike.%${term}%`);
  }
  const { data, error } = await query;
  if (error) fail(error, "Team directory failed");
  const rows = camelRows(data).filter((team) => gameMatches(team.game, input.game, gameSlugFor)).slice(0, limit);
  return decorateTeams(rows);
}
async function getTeam(teamId, viewer) {
  if (!hasDb()) return getTeamFallback(teamId, viewer);
  const access = await teamAccess(teamId, viewer);
  const { team } = access;
  const [members, clanLinks, matchesResult, registrationsResult, payoutsResult] = await Promise.all([
    db().from("team_members").select("user_id, role, joined_at").eq("team_id", teamId).order("joined_at", { ascending: true }),
    clanLinksForTeams([teamId]),
    db().from("matches").select("*").or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`).order("scheduled_at", { ascending: false, nullsFirst: false }).limit(8),
    db().from("tournament_registrations").select("*").eq("team_id", teamId).order("created_at", { ascending: false }).limit(20),
    db().from("prize_payouts").select("*").eq("team_id", teamId)
  ]);
  if (members.error) fail(members.error, "Roster lookup failed");
  if (matchesResult.error) fail(matchesResult.error, "Match lookup failed");
  if (registrationsResult.error) fail(registrationsResult.error, "Registration lookup failed");
  if (payoutsResult.error) fail(payoutsResult.error, "Payout lookup failed");
  const memberRows = members.data ?? [];
  const matches2 = camelRows(matchesResult.data);
  const registrations = camelRows(registrationsResult.data);
  const payouts = camelRows(payoutsResult.data);
  const [users2, opponents, tournaments2] = await Promise.all([
    usersById([team.ownerId, ...memberRows.map((row) => Number(row.user_id))]),
    teamsById(matches2.flatMap((match) => [match.homeTeamId, match.awayTeamId])),
    tournamentsById([...matches2.map((match) => match.tournamentId), ...registrations.map((reg) => reg.tournamentId)])
  ]);
  const roster = memberRows.map((row) => {
    const user = users2.get(Number(row.user_id));
    return { userId: Number(row.user_id), name: userLabel(user), handle: user?.handle ?? null, avatarUrl: user?.avatarUrl ?? null, role: row.role, joinedAt: new Date(String(row.joined_at)) };
  });
  if (!roster.some((member) => member.userId === team.ownerId)) {
    const owner = users2.get(team.ownerId);
    roster.unshift({ userId: team.ownerId, name: userLabel(owner, "Owner"), handle: owner?.handle ?? null, avatarUrl: owner?.avatarUrl ?? null, role: "captain", joinedAt: team.createdAt });
  }
  const recentMatches = matches2.map((match) => {
    const isHome = match.homeTeamId === teamId;
    const opponentId = isHome ? match.awayTeamId : match.homeTeamId;
    const opponent = opponentId ? opponents.get(opponentId) : null;
    const result = match.status === "completed" ? match.winnerTeamId === teamId ? "win" : match.winnerTeamId ? "loss" : (isHome ? match.homeScore > match.awayScore : match.awayScore > match.homeScore) ? "win" : "loss" : "pending";
    return {
      id: match.id,
      tournamentId: match.tournamentId,
      tournamentName: tournaments2.get(match.tournamentId)?.name ?? null,
      status: match.status,
      scheduledAt: match.scheduledAt ?? null,
      completedAt: match.completedAt ?? null,
      streamUrl: match.streamUrl ?? null,
      isHome,
      opponent: opponent ? { id: opponent.id, name: opponent.name, tag: opponent.tag, logoUrl: opponent.logoUrl ?? null } : null,
      scoreFor: isHome ? match.homeScore : match.awayScore,
      scoreAgainst: isHome ? match.awayScore : match.homeScore,
      result
    };
  });
  const tournamentHistory = registrations.map((reg) => {
    const tournament = tournaments2.get(reg.tournamentId);
    const payout = payouts.find((row) => row.tournamentId === reg.tournamentId) ?? null;
    return {
      id: reg.id,
      status: reg.status,
      checkedInAt: reg.checkedInAt ?? null,
      seed: reg.seed ?? null,
      createdAt: reg.createdAt,
      tournament: tournament ? { id: tournament.id, name: tournament.name, game: tournament.game, gameSlug: gameSlugFor(tournament.game), status: tournament.status, startsAt: tournament.startsAt, format: tournament.format, prizePoolCents: tournament.prizePoolCents } : null,
      placement: payout?.placement ?? null,
      prizeCents: payout ? Number(payout.amountCents ?? 0) : 0
    };
  }).filter((entry) => entry.tournament);
  const wins = team.wins ?? 0;
  const losses = team.losses ?? 0;
  return {
    ...presentTeam(team, { memberCount: memberRows.length, clan: clanLinks.get(teamId) ?? null }),
    roster,
    stats: { wins, losses, winRate: winRate(wins, losses) },
    recentMatches,
    tournamentHistory,
    viewer: viewer ? { canManage: access.canManage, canLead: access.canLead, isMember: access.isMember, isOwner: access.isOwner, role: access.isOwner ? "owner" : access.memberRole } : null
  };
}
function getTeamFallback(teamId, viewer) {
  const team = fallbackTeams2().find((entry) => entry.id === teamId);
  if (!team) notFound("Team");
  const roster = fallbackTeamRoster(teamId);
  const history = fallbackTournaments2().filter((t2) => t2.registeredTeamIds.includes(teamId));
  const achievements = fallbackAchievements(team.clan?.id);
  return {
    ...team,
    roster,
    stats: { wins: team.wins, losses: team.losses, winRate: winRate(team.wins, team.losses) },
    recentMatches: [],
    tournamentHistory: history.map((tournament, index) => {
      const achievement = achievements.find((entry) => entry.title.startsWith(tournament.name)) ?? null;
      return {
        id: teamId * 100 + index + 1,
        status: tournament.status === "completed" ? "checked_in" : "confirmed",
        checkedInAt: null,
        seed: null,
        createdAt: tournament.registrationClosesAt,
        tournament: { id: tournament.id, name: tournament.name, game: tournament.game, gameSlug: tournament.gameSlug, status: tournament.status, startsAt: tournament.startsAt, format: tournament.format, prizePoolCents: tournament.prizePoolCents },
        placement: achievement?.placement ?? null,
        prizeCents: achievement?.prizeCents ?? 0
      };
    }),
    viewer: viewer ? { canManage: isAdmin(viewer) || team.ownerId === viewer.id, canLead: isAdmin(viewer) || team.ownerId === viewer.id, isMember: roster.some((member) => member.userId === viewer.id), isOwner: team.ownerId === viewer.id, role: team.ownerId === viewer.id ? "owner" : null } : null
  };
}
async function createTeam(viewer, input) {
  if (!hasDb()) return createTeamForUser({ ownerId: viewer.id, name: input.name, tag: input.tag, game: input.game, region: input.region, description: input.description });
  const row = {
    owner_id: viewer.id,
    captain_id: viewer.id,
    name: input.name.trim(),
    tag: normalizeTag(input.tag),
    game: input.game.trim(),
    region: normalizeRegion(input.region),
    description: clean(input.description),
    logo_url: clean(input.logoUrl),
    banner_url: clean(input.bannerUrl),
    socials: input.socials ?? {}
  };
  const { data, error } = await db().from("teams").insert(row).select().single();
  if (error) fail(error, "Team creation failed");
  const membership = await db().from("team_members").insert({ team_id: data.id, user_id: viewer.id, role: "captain" });
  if (membership.error) fail(membership.error, "Captain membership failed");
  return presentTeam(camel2(data), { memberCount: 1 });
}
async function updateTeam(viewer, input) {
  const access = await teamAccess(input.teamId, viewer);
  requireTeamManager(access);
  const patch = {};
  if (input.name !== void 0) patch.name = input.name.trim();
  if (input.tag !== void 0) patch.tag = normalizeTag(input.tag);
  if (input.region !== void 0) patch.region = normalizeRegion(input.region);
  if (input.description !== void 0) patch.description = clean(input.description);
  if (input.logoUrl !== void 0) patch.logo_url = clean(input.logoUrl);
  if (input.bannerUrl !== void 0) patch.banner_url = clean(input.bannerUrl);
  if (input.socials !== void 0) patch.socials = { ...access.team.socials ?? {}, ...input.socials };
  if (!Object.keys(patch).length) badRequest("Nothing to update.");
  const { data, error } = await db().from("teams").update(patch).eq("id", input.teamId).select().single();
  if (error) fail(error, "Team update failed");
  return presentTeam(camel2(data));
}
async function inviteToTeam(viewer, input) {
  const targets = [input.email, input.handle, input.userId].filter((value) => value !== void 0 && value !== null && value !== "");
  if (targets.length !== 1) badRequest("Provide exactly one of email, handle, or userId.");
  const access = await teamAccess(input.teamId, viewer);
  requireTeamManager(access);
  if (access.team.lineupLockedAt) badRequest("The lineup is locked. Unlock it before inviting players.");
  const role = input.role ?? "player";
  if (role === "captain" && !access.canLead) forbidden("Only the owner or captain can invite a captain.");
  const resolved = await resolveUser({ userId: input.userId, handle: input.handle, email: input.email });
  if ((input.userId || input.handle) && !resolved) notFound("Player");
  const email = resolved?.email ?? clean(input.email);
  if (resolved?.id === viewer.id) badRequest("You are already on this team.");
  if (resolved) {
    if (resolved.id === access.team.ownerId) badRequest("That player already owns this team.");
    const existing = await db().from("team_members").select("user_id").eq("team_id", input.teamId).eq("user_id", resolved.id).maybeSingle();
    if (existing.error) fail(existing.error, "Membership check failed");
    if (existing.data) badRequest("That player is already on the roster.");
  }
  let pending = db().from("team_invites").select("id").eq("team_id", input.teamId).eq("status", "pending");
  pending = resolved ? pending.eq("invited_user_id", resolved.id) : pending.eq("invited_email", (email ?? "").toLowerCase());
  const pendingResult = await pending.limit(1).maybeSingle();
  if (pendingResult.error) fail(pendingResult.error, "Invite check failed");
  if (pendingResult.data) badRequest("An invite is already pending for that player.");
  const { data, error } = await db().from("team_invites").insert({
    team_id: input.teamId,
    invited_user_id: resolved?.id ?? null,
    invited_email: resolved ? null : email?.toLowerCase() ?? null,
    invited_by: viewer.id,
    role,
    message: clean(input.message)
  }).select().single();
  if (isDuplicate(error)) badRequest("An invite is already pending for that player.");
  if (error) fail(error, "Invite creation failed");
  if (resolved) {
    await notify({ userId: resolved.id, kind: "team_invite", title: `Invite to join ${access.team.name}`, body: `${viewer.name ?? "A team manager"} invited you to join ${access.team.name} [${access.team.tag}] as ${role}.`, href: "/dashboard" });
  }
  return { ...camel2(data), invitee: resolved ? { id: resolved.id, name: resolved.name, email: resolved.email } : { id: null, name: null, email } };
}
async function decorateInvites(rows) {
  const invites = camelRows(rows);
  const teamIds = invites.map((invite) => invite.teamId);
  const [teams2, clans2, users2] = await Promise.all([
    teamsById(teamIds),
    clanLinksForTeams(teamIds),
    usersById(invites.flatMap((invite) => [invite.invitedBy, invite.invitedUserId]))
  ]);
  return invites.map((invite) => {
    const team = teams2.get(invite.teamId);
    const inviter = users2.get(invite.invitedBy);
    const invitee = invite.invitedUserId ? users2.get(invite.invitedUserId) : null;
    return {
      ...invite,
      team: team ? { id: team.id, name: team.name, tag: team.tag, game: team.game, gameSlug: gameSlugFor(team.game), logoUrl: team.logoUrl ?? null, region: team.region ?? null } : null,
      clan: clans2.get(invite.teamId) ?? null,
      inviter: { id: invite.invitedBy, name: userLabel(inviter, "Team manager"), handle: inviter?.handle ?? null },
      invitee: invitee ? { id: invitee.id, name: userLabel(invitee), handle: invitee.handle, email: invitee.email } : { id: null, name: null, handle: null, email: invite.invitedEmail ?? null }
    };
  });
}
async function listMyTeamInvites(viewer) {
  if (!hasDb()) return [];
  const { data, error } = await db().from("team_invites").select("*").eq("status", "pending").or(teamInviteFilter(viewer)).order("created_at", { ascending: false });
  if (error) fail(error, "Invite lookup failed");
  return decorateInvites(data ?? []);
}
async function listTeamInvites(viewer, teamId) {
  const access = await teamAccess(teamId, viewer);
  requireTeamManager(access);
  const { data, error } = await db().from("team_invites").select("*").eq("team_id", teamId).eq("status", "pending").order("created_at", { ascending: false });
  if (error) fail(error, "Invite lookup failed");
  return decorateInvites(data ?? []);
}
async function loadInvite(inviteId) {
  const { data, error } = await db().from("team_invites").select("*").eq("id", inviteId).maybeSingle();
  if (error) fail(error, "Invite lookup failed");
  if (!data) notFound("Invite");
  return camel2(data);
}
async function respondToTeamInvite(viewer, input) {
  const invite = await loadInvite(input.inviteId);
  const email = clean(viewer.email)?.toLowerCase();
  const isTarget = invite.invitedUserId === viewer.id || Boolean(email) && invite.invitedEmail?.toLowerCase() === email;
  if (!isTarget) forbidden("This invite was not sent to you.");
  if (invite.status !== "pending") badRequest("This invite has already been handled.");
  const team = (await teamsById([invite.teamId])).get(invite.teamId);
  if (!team) notFound("Team");
  if (input.accept && team.lineupLockedAt) badRequest("The team lineup is currently locked. Ask the captain to unlock it first.");
  const { data, error } = await db().from("team_invites").update({ status: input.accept ? "accepted" : "declined", responded_at: isoNow(), invited_user_id: invite.invitedUserId ?? viewer.id, invited_email: invite.invitedUserId ? invite.invitedEmail : null }).eq("id", invite.id).eq("status", "pending").select().maybeSingle();
  if (error) fail(error, "Invite update failed");
  if (!data) badRequest("This invite has already been handled.");
  if (input.accept) {
    const joinsAsCaptain = invite.role === "captain";
    const membership = await db().from("team_members").upsert({ team_id: team.id, user_id: viewer.id, role: joinsAsCaptain ? "player" : invite.role }, { onConflict: "team_id,user_id", ignoreDuplicates: true });
    if (membership.error) {
      await db().from("team_invites").update({ status: "pending", responded_at: null }).eq("id", invite.id);
      fail(membership.error, "Joining the team failed");
    }
    if (joinsAsCaptain) await makeCaptain(team, viewer.id);
  }
  await notify({ userId: invite.invitedBy, kind: "team", title: input.accept ? `${viewer.name ?? "A player"} joined ${team.name}` : `${viewer.name ?? "A player"} declined your invite`, body: input.accept ? `${viewer.name ?? "A player"} accepted the invite to ${team.name} as ${invite.role}.` : `The invite to ${team.name} was declined.`, href: teamHref(team.id) });
  return { ...camel2(data), team: { id: team.id, name: team.name, tag: team.tag } };
}
async function revokeTeamInvite(viewer, inviteId) {
  const invite = await loadInvite(inviteId);
  const access = await teamAccess(invite.teamId, viewer);
  requireTeamManager(access);
  if (invite.status !== "pending") badRequest("Only pending invites can be revoked.");
  const { error } = await db().from("team_invites").update({ status: "revoked", responded_at: isoNow() }).eq("id", inviteId);
  if (error) fail(error, "Invite revoke failed");
  return { success: true };
}
async function makeCaptain(team, userId) {
  const update = await db().from("teams").update({ captain_id: userId }).eq("id", team.id);
  if (update.error) fail(update.error, "Captain transfer failed");
  const demote = await db().from("team_members").update({ role: "player" }).eq("team_id", team.id).eq("role", "captain").neq("user_id", userId);
  if (demote.error) fail(demote.error, "Captain demotion failed");
  const promote = await db().from("team_members").upsert({ team_id: team.id, user_id: userId, role: "captain" }, { onConflict: "team_id,user_id" });
  if (promote.error) fail(promote.error, "Captain promotion failed");
}
async function removeTeamMember(viewer, input) {
  const access = await teamAccess(input.teamId, viewer);
  const leaving = input.userId === viewer.id;
  if (!leaving) requireTeamLead(access);
  if (input.userId === access.team.ownerId) badRequest(leaving ? "You own this team, so you can't leave it." : "The team owner cannot be removed.");
  if (access.team.lineupLockedAt && !isAdmin(viewer)) badRequest("The lineup is locked. Unlock it before changing the roster.");
  const { data, error } = await db().from("team_members").delete().eq("team_id", input.teamId).eq("user_id", input.userId).select("user_id");
  if (error) fail(error, "Roster update failed");
  if (!data?.length) notFound("Team member");
  if (access.team.captainId === input.userId) await makeCaptain(access.team, access.team.ownerId);
  if (leaving) {
    await notify({ userId: access.team.ownerId, kind: "team", title: `${viewer.name ?? "A player"} left ${access.team.name}`, body: `${viewer.name ?? "A player"} is no longer on the ${access.team.name} roster.`, href: teamHref(input.teamId) });
    return { success: true };
  }
  await notify({ userId: input.userId, kind: "team", title: `Removed from ${access.team.name}`, body: `You are no longer on the ${access.team.name} roster.`, href: "/dashboard" });
  return { success: true };
}
async function transferCaptain(viewer, input) {
  const access = await teamAccess(input.teamId, viewer);
  requireTeamLead(access);
  const target = await db().from("team_members").select("user_id, role").eq("team_id", input.teamId).eq("user_id", input.userId).maybeSingle();
  if (target.error) fail(target.error, "Membership lookup failed");
  if (!target.data && input.userId !== access.team.ownerId) badRequest("The new captain must already be on the roster.");
  await makeCaptain(access.team, input.userId);
  await notify({ userId: input.userId, kind: "team", title: `You are now captain of ${access.team.name}`, body: `${viewer.name ?? "The team owner"} transferred the captaincy to you.`, href: teamHref(input.teamId) });
  return { success: true, captainId: input.userId };
}
async function setLineupLock(viewer, teamId, locked) {
  const access = await teamAccess(teamId, viewer);
  requireTeamLead(access);
  const { data, error } = await db().from("teams").update({ lineup_locked_at: locked ? isoNow() : null }).eq("id", teamId).select().single();
  if (error) fail(error, "Lineup lock update failed");
  const members = await db().from("team_members").select("user_id").eq("team_id", teamId);
  const recipients = uniqueIds([...(members.data ?? []).map((row) => Number(row.user_id)), access.team.ownerId]).filter((id10) => id10 !== viewer.id);
  await notify(recipients.map((userId) => ({
    userId,
    kind: "team",
    title: locked ? `${access.team.name} lineup locked` : `${access.team.name} lineup unlocked`,
    body: locked ? "The roster is frozen for the upcoming bracket. Contact the captain for changes." : "Roster changes are open again.",
    href: teamHref(teamId)
  })));
  return presentTeam(camel2(data));
}
var lockLineup = (viewer, teamId) => setLineupLock(viewer, teamId, true);
var unlockLineup = (viewer, teamId) => setLineupLock(viewer, teamId, false);
async function linkTeamToClan(viewer, input) {
  const access = await teamAccess(input.teamId, viewer);
  requireTeamManager(access);
  const existingLink = await db().from("clan_teams").select("clan_id").eq("team_id", input.teamId).maybeSingle();
  if (existingLink.error) fail(existingLink.error, "Clan link lookup failed");
  if (existingLink.data) {
    if (Number(existingLink.data.clan_id) === input.clanId) badRequest("This team is already part of that clan.");
    badRequest("This team already belongs to a clan. Leave it before joining another.");
  }
  const clan = await clanAccess(input.clanId, viewer);
  if (clan.canManage) {
    const { error: error2 } = await db().from("clan_teams").insert({ clan_id: input.clanId, team_id: input.teamId });
    if (error2) fail(error2, "Clan link failed");
    return { linked: true, requested: false, clan: { id: clan.clan.id, name: clan.clan.name, tag: clan.clan.tag } };
  }
  const pending = await db().from("clan_invites").select("id").eq("clan_id", input.clanId).eq("team_id", input.teamId).eq("status", "pending").maybeSingle();
  if (pending.error) fail(pending.error, "Clan request lookup failed");
  if (pending.data) badRequest("A request to join this clan is already pending.");
  const { error } = await db().from("clan_invites").insert({ clan_id: input.clanId, team_id: input.teamId, invited_by: viewer.id, role: "member", message: `${access.team.name} requested to join ${clan.clan.name}.` });
  if (isDuplicate(error)) badRequest("A request to join this clan is already pending.");
  if (error) fail(error, "Clan request failed");
  await notify({ userId: clan.clan.ownerId, kind: "clan_invite", title: `${access.team.name} wants to join ${clan.clan.name}`, body: `${viewer.name ?? "A team manager"} requested to add ${access.team.name} [${access.team.tag}] to your clan.`, href: "/dashboard/clan" });
  return { linked: false, requested: true, clan: { id: clan.clan.id, name: clan.clan.name, tag: clan.clan.tag } };
}
async function unlinkTeamFromClan(viewer, teamId) {
  const access = await teamAccess(teamId, viewer);
  const link = await db().from("clan_teams").select("clan_id").eq("team_id", teamId).maybeSingle();
  if (link.error) fail(link.error, "Clan link lookup failed");
  if (!link.data) badRequest("This team is not part of a clan.");
  const clanId = Number(link.data.clan_id);
  const clan = await clanAccess(clanId, viewer);
  if (!access.isOwner && !clan.canManage) forbidden("Only the team owner or the clan's managers can unlink this team.");
  const { error } = await db().from("clan_teams").delete().eq("team_id", teamId).eq("clan_id", clanId);
  if (error) fail(error, "Clan unlink failed");
  const recipients = uniqueIds([access.team.ownerId, clan.clan.ownerId]).filter((id10) => id10 !== viewer.id);
  await notify(recipients.map((userId) => ({ userId, kind: "clan_roster", title: `${access.team.name} left ${clan.clan.name}`, body: `${viewer.name ?? "A manager"} removed ${access.team.name} from the clan roster.`, href: `/clans/${clanId}` })));
  return { success: true };
}

// server/domain/clans.ts
var normalizeTag2 = (tag) => tag.trim().toUpperCase().slice(0, 8);
var normalizeRegion2 = (region) => clean(region)?.toUpperCase() ?? null;
async function assertTagFree(tag, exceptClanId) {
  let query = db().from("clans").select("id").eq("tag", tag);
  if (exceptClanId) query = query.neq("id", exceptClanId);
  const { data, error } = await query.limit(1);
  if (error) fail(error, "Clan tag lookup failed");
  if (data?.length) badRequest(`The tag ${tag} is already used by another clan. Try another one.`);
}
var clanHref = (clanId) => `/clans/${clanId}`;
function legacyClanRow(clan) {
  return {
    id: Number(clan.id),
    ownerId: Number(clan.ownerId),
    name: String(clan.name ?? ""),
    tag: String(clan.tag ?? ""),
    region: clan.region ?? null,
    bio: clan.bio ?? null,
    foundedYear: clan.foundedYear ?? null,
    socials: clan.socials ?? null,
    socialLinks: clan.socialLinks ?? {},
    logoUrl: clan.logoUrl ?? null,
    bannerUrl: clan.bannerUrl ?? null,
    verified: Boolean(clan.verified),
    followerCount: Number(clan.followerCount ?? 0),
    prizeEarningsCents: Number(clan.prizeEarningsCents ?? 0),
    trophies: Number(clan.trophies ?? 0),
    createdAt: clan.createdAt ? new Date(clan.createdAt) : /* @__PURE__ */ new Date(),
    updatedAt: clan.updatedAt ? new Date(clan.updatedAt) : /* @__PURE__ */ new Date()
  };
}
function presentClan(clan) {
  return {
    ...clan,
    socialLinks: clan.socialLinks ?? {},
    verified: Boolean(clan.verified),
    followerCount: clan.followerCount ?? 0,
    prizeEarningsCents: Number(clan.prizeEarningsCents ?? 0),
    trophies: clan.trophies ?? 0
  };
}
var teamMini = (team, memberCount = 0) => ({
  id: team.id,
  name: team.name,
  tag: team.tag,
  game: team.game,
  gameSlug: gameSlugFor(team.game),
  region: team.region ?? null,
  logoUrl: team.logoUrl ?? null,
  memberCount,
  wins: team.wins ?? 0,
  losses: team.losses ?? 0,
  lineupLockedAt: team.lineupLockedAt ?? null,
  ownerId: team.ownerId
});
async function clanRosters(clanIds) {
  const links = await teamIdsForClans(clanIds);
  const teamIds = uniqueIds(Array.from(links.values()).flat());
  const [teams2, counts] = await Promise.all([teamsById(teamIds), memberCountsForTeams(teamIds)]);
  const byClan = /* @__PURE__ */ new Map();
  for (const [clanId, ids] of Array.from(links.entries())) {
    byClan.set(clanId, ids.map((id10) => teams2.get(id10)).filter((team) => Boolean(team)).map((team) => teamMini(team, counts.get(team.id) ?? 0)));
  }
  return byClan;
}
function statsFor(clan, teams2) {
  const wins = teams2.reduce((sum, team) => sum + team.wins, 0);
  const losses = teams2.reduce((sum, team) => sum + team.losses, 0);
  return { wins, losses, winRate: winRate(wins, losses), prizeEarningsCents: Number(clan.prizeEarningsCents ?? 0), trophies: clan.trophies ?? 0 };
}
async function loadClanRow(clanId) {
  const { data, error } = await db().from("clans").select("*").eq("id", clanId).maybeSingle();
  if (error) fail(error, "Clan lookup failed");
  if (!data) notFound("Clan");
  return camel2(data);
}
async function listMyClans(viewer) {
  if (!hasDb()) {
    const legacy = await getClansForUser(viewer.id);
    return legacy.map((clan) => {
      const row = legacyClanRow(clan);
      return { ...presentClan(row), myRole: "owner", teamCount: 0, stats: statsFor(row, []) };
    });
  }
  const memberships = await db().from("clan_members").select("clan_id, role").eq("user_id", viewer.id);
  if (memberships.error) fail(memberships.error, "Clan membership lookup failed");
  const roleByClan = new Map((memberships.data ?? []).map((row) => [Number(row.clan_id), row.role]));
  const ids = uniqueIds(roleByClan.keys());
  const filter = ids.length ? `owner_id.eq.${viewer.id},id.in.(${ids.join(",")})` : `owner_id.eq.${viewer.id}`;
  const { data, error } = await db().from("clans").select("*").or(filter).order("created_at", { ascending: false });
  if (error) fail(error, "Clan lookup failed");
  const clans2 = camelRows(data);
  const rosters = await clanRosters(clans2.map((clan) => clan.id));
  return clans2.map((clan) => ({
    ...presentClan(clan),
    myRole: clan.ownerId === viewer.id ? "owner" : roleByClan.get(clan.id) ?? "member",
    teamCount: rosters.get(clan.id)?.length ?? 0,
    stats: statsFor(clan, rosters.get(clan.id) ?? [])
  }));
}
async function clanDirectory(input) {
  const limit = input.limit ?? 50;
  const sort = input.sort ?? "trophies";
  let rows;
  if (!hasDb()) {
    rows = fallbackClans2();
  } else {
    let query = db().from("clans").select("*").limit(Math.max(limit * 4, 200));
    if (input.region) query = query.ilike("region", safeFilter(input.region));
    if (input.search) {
      const term = safeFilter(input.search);
      if (term) query = query.or(`name.ilike.%${term}%,tag.ilike.%${term}%`);
    }
    const { data, error } = await query;
    if (error) fail(error, "Clan directory failed");
    const clans2 = camelRows(data);
    const rosters = await clanRosters(clans2.map((clan) => clan.id));
    rows = clans2.map((clan) => {
      const teams2 = rosters.get(clan.id) ?? [];
      return { ...presentClan(clan), teamCount: teams2.length, games: Array.from(new Set(teams2.map((team) => team.game))), stats: statsFor(clan, teams2) };
    });
  }
  const filtered = rows.filter((clan) => !input.region || clan.region?.toLowerCase() === input.region.toLowerCase()).filter((clan) => !input.search || `${clan.name} ${clan.tag}`.toLowerCase().includes(input.search.toLowerCase())).filter((clan) => !input.game || clan.games.some((game) => gameMatches(game, input.game, gameSlugFor)));
  const sorters = {
    trophies: (a, b) => b.trophies - a.trophies || b.prizeEarningsCents - a.prizeEarningsCents,
    earnings: (a, b) => b.prizeEarningsCents - a.prizeEarningsCents || b.trophies - a.trophies,
    followers: (a, b) => b.followerCount - a.followerCount,
    region: (a, b) => (a.region ?? "").localeCompare(b.region ?? "") || b.trophies - a.trophies,
    newest: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || b.id - a.id
  };
  return filtered.sort(sorters[sort]).slice(0, limit);
}
async function clanLeaderboard(input) {
  const rows = await clanDirectory({ ...input, sort: input.sort ?? "trophies" });
  return rows.map((clan, index) => ({ ...clan, rank: index + 1 }));
}
async function getClan(input, viewer) {
  if (!input.clanId && !input.tag) badRequest("Provide a clanId or tag.");
  if (!hasDb()) return getClanFallback(input, viewer);
  let query = db().from("clans").select("*");
  query = input.clanId ? query.eq("id", input.clanId) : query.ilike("tag", safeFilter(input.tag));
  const { data, error } = await query.limit(1).maybeSingle();
  if (error) fail(error, "Clan lookup failed");
  if (!data) notFound("Clan");
  const clan = camel2(data);
  const [rosters, members, achievements, sponsors, following] = await Promise.all([
    clanRosters([clan.id]),
    db().from("clan_members").select("user_id, role, joined_at").eq("clan_id", clan.id).order("joined_at", { ascending: true }),
    db().from("clan_achievements").select("*").eq("clan_id", clan.id).order("achieved_at", { ascending: false }).limit(20),
    db().from("sponsors").select("*").eq("clan_id", clan.id).eq("active", true),
    viewer ? db().from("clan_followers").select("user_id").eq("clan_id", clan.id).eq("user_id", viewer.id).maybeSingle() : Promise.resolve({ data: null, error: null })
  ]);
  if (members.error) fail(members.error, "Clan staff lookup failed");
  if (achievements.error) fail(achievements.error, "Achievement lookup failed");
  if (sponsors.error) fail(sponsors.error, "Sponsor lookup failed");
  if (following.error) fail(following.error, "Follow lookup failed");
  const teams2 = rosters.get(clan.id) ?? [];
  const teamIds = teams2.map((team) => team.id);
  const [teamMembers2, completedMatches] = await Promise.all([
    teamIds.length ? db().from("team_members").select("team_id, user_id, role").in("team_id", teamIds) : Promise.resolve({ data: [], error: null }),
    teamIds.length ? db().from("matches").select("home_team_id, away_team_id, winner_team_id").eq("status", "completed").or(`home_team_id.in.(${teamIds.join(",")}),away_team_id.in.(${teamIds.join(",")})`).limit(500) : Promise.resolve({ data: [], error: null })
  ]);
  if (teamMembers2.error) fail(teamMembers2.error, "Roster lookup failed");
  if (completedMatches.error) fail(completedMatches.error, "Rivalry lookup failed");
  const userIds = [clan.ownerId, ...(members.data ?? []).map((row) => Number(row.user_id)), ...(teamMembers2.data ?? []).map((row) => Number(row.user_id))];
  const users2 = await usersById(userIds);
  const rosterByTeam = /* @__PURE__ */ new Map();
  for (const row of teamMembers2.data ?? []) {
    const user = users2.get(Number(row.user_id));
    const list = rosterByTeam.get(Number(row.team_id)) ?? [];
    list.push({ userId: Number(row.user_id), name: userLabel(user), handle: user?.handle ?? null, avatarUrl: user?.avatarUrl ?? null, role: row.role });
    rosterByTeam.set(Number(row.team_id), list);
  }
  const teamIdSet = new Set(teamIds);
  const opponentTeamIds = uniqueIds((completedMatches.data ?? []).flatMap((row) => [Number(row.home_team_id), Number(row.away_team_id)]).filter((id10) => !teamIdSet.has(id10)));
  const opponentClanLinks = opponentTeamIds.length ? await db().from("clan_teams").select("clan_id, team_id").in("team_id", opponentTeamIds) : { data: [], error: null };
  if (opponentClanLinks.error) fail(opponentClanLinks.error, "Rivalry lookup failed");
  const clanByTeam = new Map((opponentClanLinks.data ?? []).map((row) => [Number(row.team_id), Number(row.clan_id)]));
  const rivalryTotals = /* @__PURE__ */ new Map();
  for (const row of completedMatches.data ?? []) {
    const home = Number(row.home_team_id);
    const away = Number(row.away_team_id);
    const ours = teamIdSet.has(home) ? home : away;
    const theirs = ours === home ? away : home;
    const rivalClanId = clanByTeam.get(theirs);
    if (!rivalClanId || rivalClanId === clan.id) continue;
    const totals = rivalryTotals.get(rivalClanId) ?? { wins: 0, losses: 0, matches: 0 };
    totals.matches += 1;
    if (Number(row.winner_team_id) === ours) totals.wins += 1;
    else if (row.winner_team_id) totals.losses += 1;
    rivalryTotals.set(rivalClanId, totals);
  }
  const rivalClans = await clansById(rivalryTotals.keys());
  const rivalries = Array.from(rivalryTotals.entries()).sort((a, b) => b[1].matches - a[1].matches).slice(0, 3).map(([rivalId, totals]) => {
    const rival = rivalClans.get(rivalId);
    return { clan: rival ? { id: rival.id, name: rival.name, tag: rival.tag, verified: Boolean(rival.verified), logoUrl: rival.logoUrl ?? null } : { id: rivalId, name: "Unknown clan", tag: "???", verified: false, logoUrl: null }, ...totals };
  });
  const staff = (members.data ?? []).map((row) => {
    const user = users2.get(Number(row.user_id));
    return { userId: Number(row.user_id), name: userLabel(user), handle: user?.handle ?? null, avatarUrl: user?.avatarUrl ?? null, role: row.role, joinedAt: new Date(String(row.joined_at)) };
  });
  if (!staff.some((member) => member.userId === clan.ownerId)) {
    const owner = users2.get(clan.ownerId);
    staff.unshift({ userId: clan.ownerId, name: userLabel(owner, "Owner"), handle: owner?.handle ?? null, avatarUrl: owner?.avatarUrl ?? null, role: "owner", joinedAt: clan.createdAt });
  }
  const access = viewer ? await clanAccess(clan.id, viewer) : null;
  return {
    ...presentClan(clan),
    teams: teams2.map((team) => ({ ...team, roster: rosterByTeam.get(team.id) ?? [] })),
    achievements: camelRows(achievements.data).map((row) => ({ ...row, prizeCents: Number(row.prizeCents ?? 0) })),
    stats: statsFor(clan, teams2),
    followerCount: clan.followerCount ?? 0,
    isFollowing: Boolean(following.data),
    sponsors: camelRows(sponsors.data),
    members: staff,
    rivalries,
    viewer: access ? { canManage: access.canManage, isOwner: access.isOwner, isMember: access.isMember, role: access.isOwner ? "owner" : access.memberRole } : null
  };
}
function getClanFallback(input, viewer) {
  const clan = fallbackClans2().find((entry) => input.clanId ? entry.id === input.clanId : entry.tag.toLowerCase() === input.tag?.toLowerCase());
  if (!clan) notFound("Clan");
  const teams2 = fallbackTeams2().filter((team) => team.clan?.id === clan.id);
  const owner = fallbackUsers()[clan.ownerId - 1];
  const isOwner = viewer?.id === clan.ownerId;
  return {
    ...clan,
    teams: teams2.map((team) => ({ ...teamMini(team, team.memberCount), roster: fallbackTeamRoster(team.id) })),
    achievements: fallbackAchievements(clan.id),
    followerCount: clan.followerCount,
    isFollowing: false,
    sponsors: fallbackSponsors().filter((sponsor) => sponsor.clanId === clan.id),
    members: owner ? [{ userId: owner.id, name: owner.name, handle: owner.handle, avatarUrl: null, role: "owner", joinedAt: clan.createdAt }] : [],
    rivalries: [],
    viewer: viewer ? { canManage: isOwner || isAdmin(viewer), isOwner, isMember: isOwner, role: isOwner ? "owner" : null } : null
  };
}
async function clanDashboard(viewer, clanId) {
  if (!hasDb()) {
    const legacy = await getClanDashboard(clanId, viewer.id);
    if (!legacy.clan) notFound("Clan");
    const row = legacyClanRow(legacy.clan);
    const teams3 = legacy.teams.map((team) => teamMini(legacyTeamRow(team), 1));
    return {
      clan: presentClan(row),
      teams: teams3,
      members: [],
      pendingInvites: [],
      achievements: [],
      followerCount: 0,
      sponsors: [],
      stats: statsFor(row, teams3),
      myRole: "owner",
      viewer: { canManage: true, isOwner: true }
    };
  }
  const access = await clanAccess(clanId, viewer);
  if (!access.isMember && !isAdmin(viewer)) forbidden("You are not part of this clan.");
  const { clan } = access;
  const [rosters, members, invites, achievements, sponsors] = await Promise.all([
    clanRosters([clanId]),
    db().from("clan_members").select("user_id, role, joined_at").eq("clan_id", clanId).order("joined_at", { ascending: true }),
    access.canManage ? db().from("clan_invites").select("*").eq("clan_id", clanId).eq("status", "pending").order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    db().from("clan_achievements").select("*").eq("clan_id", clanId).order("achieved_at", { ascending: false }),
    db().from("sponsors").select("*").eq("clan_id", clanId)
  ]);
  if (members.error) fail(members.error, "Clan staff lookup failed");
  if (invites.error) fail(invites.error, "Invite lookup failed");
  if (achievements.error) fail(achievements.error, "Achievement lookup failed");
  if (sponsors.error) fail(sponsors.error, "Sponsor lookup failed");
  const teams2 = rosters.get(clanId) ?? [];
  const pendingInvites = await decorateClanInvites(invites.data ?? []);
  const users2 = await usersById([clan.ownerId, ...(members.data ?? []).map((row) => Number(row.user_id))]);
  const staff = (members.data ?? []).map((row) => {
    const user = users2.get(Number(row.user_id));
    return { userId: Number(row.user_id), name: userLabel(user), handle: user?.handle ?? null, avatarUrl: user?.avatarUrl ?? null, role: row.role, joinedAt: new Date(String(row.joined_at)) };
  });
  if (!staff.some((member) => member.userId === clan.ownerId)) {
    const owner = users2.get(clan.ownerId);
    staff.unshift({ userId: clan.ownerId, name: userLabel(owner, "Owner"), handle: owner?.handle ?? null, avatarUrl: owner?.avatarUrl ?? null, role: "owner", joinedAt: clan.createdAt });
  }
  return {
    clan: presentClan(clan),
    teams: teams2,
    members: staff,
    pendingInvites,
    achievements: camelRows(achievements.data).map((row) => ({ ...row, prizeCents: Number(row.prizeCents ?? 0) })),
    followerCount: clan.followerCount ?? 0,
    sponsors: camelRows(sponsors.data),
    stats: statsFor(clan, teams2),
    myRole: access.isOwner ? "owner" : access.memberRole,
    viewer: { canManage: access.canManage, isOwner: access.isOwner }
  };
}
async function createClan(viewer, input) {
  if (!hasDb()) return createClanForUser({ ownerId: viewer.id, name: input.name, tag: input.tag, region: input.region, bio: input.bio, foundedYear: input.foundedYear, socials: input.socials });
  const row = {
    owner_id: viewer.id,
    name: input.name.trim(),
    tag: normalizeTag2(input.tag),
    region: normalizeRegion2(input.region),
    bio: clean(input.bio),
    founded_year: input.foundedYear ?? null,
    socials: clean(input.socials),
    logo_url: clean(input.logoUrl),
    banner_url: clean(input.bannerUrl),
    social_links: input.socialLinks ?? {}
  };
  await assertTagFree(row.tag);
  const { data, error } = await db().from("clans").insert(row).select().single();
  if (error) fail(error, "Clan creation failed");
  const membership = await db().from("clan_members").insert({ clan_id: data.id, user_id: viewer.id, role: "owner" });
  if (membership.error) fail(membership.error, "Clan ownership failed");
  return presentClan(camel2(data));
}
async function updateClan(viewer, input) {
  const access = await clanAccess(input.clanId, viewer);
  requireClanManager(access);
  const patch = {};
  if (input.name !== void 0) patch.name = input.name.trim();
  if (input.tag !== void 0) {
    patch.tag = normalizeTag2(input.tag);
    if (patch.tag !== access.clan.tag) await assertTagFree(normalizeTag2(input.tag), input.clanId);
  }
  if (input.region !== void 0) patch.region = normalizeRegion2(input.region);
  if (input.bio !== void 0) patch.bio = clean(input.bio);
  if (input.foundedYear !== void 0) patch.founded_year = input.foundedYear;
  if (input.socials !== void 0) patch.socials = clean(input.socials);
  if (input.logoUrl !== void 0) patch.logo_url = clean(input.logoUrl);
  if (input.bannerUrl !== void 0) patch.banner_url = clean(input.bannerUrl);
  if (input.socialLinks !== void 0) patch.social_links = { ...access.clan.socialLinks ?? {}, ...input.socialLinks };
  if (!Object.keys(patch).length) badRequest("Nothing to update.");
  const { data, error } = await db().from("clans").update(patch).eq("id", input.clanId).select().single();
  if (error) fail(error, "Clan update failed");
  return presentClan(camel2(data));
}
async function followClan(viewer, clanId, follow) {
  await loadClanRow(clanId);
  if (follow) {
    const { error } = await db().from("clan_followers").upsert({ clan_id: clanId, user_id: viewer.id }, { onConflict: "clan_id,user_id", ignoreDuplicates: true });
    if (error) fail(error, "Follow failed");
  } else {
    const { error } = await db().from("clan_followers").delete().eq("clan_id", clanId).eq("user_id", viewer.id);
    if (error) fail(error, "Unfollow failed");
  }
  const clan = await loadClanRow(clanId);
  return { following: follow, followerCount: clan.followerCount ?? 0 };
}
async function inviteToClan(viewer, input) {
  const targets = [input.teamId, input.userId, input.handle].filter((value) => value !== void 0 && value !== null && value !== "");
  if (targets.length !== 1) badRequest("Provide exactly one of teamId, userId, or handle.");
  const access = await clanAccess(input.clanId, viewer);
  requireClanManager(access);
  const role = input.role ?? "member";
  if (role === "owner") badRequest("Ownership cannot be granted through an invite.");
  if (input.teamId) {
    const team = (await teamsById([input.teamId])).get(input.teamId);
    if (!team) notFound("Team");
    const linked = await db().from("clan_teams").select("clan_id").eq("team_id", input.teamId).maybeSingle();
    if (linked.error) fail(linked.error, "Clan link lookup failed");
    if (linked.data) badRequest(Number(linked.data.clan_id) === input.clanId ? "That team is already in this clan." : "That team already belongs to another clan.");
    const pending2 = await db().from("clan_invites").select("id").eq("clan_id", input.clanId).eq("team_id", input.teamId).eq("status", "pending").maybeSingle();
    if (pending2.error) fail(pending2.error, "Invite check failed");
    if (pending2.data) badRequest("An invite for that team is already pending.");
    const { data: data2, error: error2 } = await db().from("clan_invites").insert({ clan_id: input.clanId, team_id: input.teamId, invited_by: viewer.id, role: "member", message: clean(input.message) }).select().single();
    if (isDuplicate(error2)) badRequest("An invite for that team is already pending.");
    if (error2) fail(error2, "Invite creation failed");
    await notify({ userId: team.ownerId, kind: "clan_invite", title: `${access.clan.name} invited ${team.name}`, body: `${viewer.name ?? "A clan manager"} invited your team ${team.name} [${team.tag}] to join ${access.clan.name}.`, href: "/dashboard" });
    return camel2(data2);
  }
  const user = await resolveUser({ userId: input.userId, handle: input.handle });
  if (!user) notFound("Player");
  if (user.id === access.clan.ownerId) badRequest("That player already owns this clan.");
  const member = await db().from("clan_members").select("user_id").eq("clan_id", input.clanId).eq("user_id", user.id).maybeSingle();
  if (member.error) fail(member.error, "Membership check failed");
  if (member.data) badRequest("That player is already a clan member.");
  const pending = await db().from("clan_invites").select("id").eq("clan_id", input.clanId).eq("user_id", user.id).eq("status", "pending").maybeSingle();
  if (pending.error) fail(pending.error, "Invite check failed");
  if (pending.data) badRequest("An invite for that player is already pending.");
  const { data, error } = await db().from("clan_invites").insert({ clan_id: input.clanId, user_id: user.id, invited_by: viewer.id, role, message: clean(input.message) }).select().single();
  if (isDuplicate(error)) badRequest("An invite for that player is already pending.");
  if (error) fail(error, "Invite creation failed");
  await notify({ userId: user.id, kind: "clan_invite", title: `Invite to join ${access.clan.name}`, body: `${viewer.name ?? "A clan manager"} invited you to join ${access.clan.name} as ${role}.`, href: "/dashboard" });
  return camel2(data);
}
async function decorateClanInvites(rows) {
  const invites = camelRows(rows);
  if (!invites.length) return [];
  const [clans2, teams2, users2, managers] = await Promise.all([
    clansById(invites.map((invite) => invite.clanId)),
    teamsById(invites.map((invite) => invite.teamId)),
    usersById(invites.flatMap((invite) => [invite.invitedBy, invite.userId])),
    db().from("clan_members").select("clan_id, user_id").in("clan_id", uniqueIds(invites.map((invite) => invite.clanId))).in("role", ["owner", "manager"])
  ]);
  if (managers.error) fail(managers.error, "Clan staff lookup failed");
  const manages = new Set((managers.data ?? []).map((row) => `${row.clan_id}:${row.user_id}`));
  return invites.map((invite) => {
    const clan = clans2.get(invite.clanId);
    const team = invite.teamId ? teams2.get(invite.teamId) : null;
    const user = invite.userId ? users2.get(invite.userId) : null;
    const inviter = users2.get(invite.invitedBy);
    const isRequest = Boolean(team && clan && clan.ownerId !== invite.invitedBy && !manages.has(`${clan.id}:${invite.invitedBy}`));
    return {
      ...invite,
      id: Number(invite.id),
      clanId: Number(invite.clanId),
      teamId: invite.teamId ?? null,
      userId: invite.userId ?? null,
      invitedBy: Number(invite.invitedBy),
      role: invite.role,
      status: invite.status,
      message: invite.message ?? null,
      createdAt: invite.createdAt,
      kind: invite.teamId ? isRequest ? "team_request" : "team" : "user",
      clan: clan ? { id: clan.id, name: clan.name, tag: clan.tag, verified: Boolean(clan.verified), logoUrl: clan.logoUrl ?? null } : null,
      team: team ? { id: team.id, name: team.name, tag: team.tag, game: team.game, gameSlug: gameSlugFor(team.game), logoUrl: team.logoUrl ?? null, ownerId: team.ownerId } : null,
      user: user ? { id: user.id, name: userLabel(user), handle: user.handle, avatarUrl: user.avatarUrl } : null,
      inviter: { id: invite.invitedBy, name: userLabel(inviter, "Clan manager"), handle: inviter?.handle ?? null }
    };
  });
}
async function listMyClanInvites(viewer) {
  if (!hasDb()) return [];
  const owned = await db().from("teams").select("id").or(`owner_id.eq.${viewer.id},captain_id.eq.${viewer.id}`);
  if (owned.error) fail(owned.error, "Team lookup failed");
  const teamIds = (owned.data ?? []).map((row) => Number(row.id));
  const filter = teamIds.length ? `user_id.eq.${viewer.id},team_id.in.(${teamIds.join(",")})` : `user_id.eq.${viewer.id}`;
  const { data, error } = await db().from("clan_invites").select("*").eq("status", "pending").or(filter).order("created_at", { ascending: false });
  if (error) fail(error, "Invite lookup failed");
  const invites = await decorateClanInvites(data ?? []);
  return invites.filter((invite) => invite.invitedBy !== viewer.id && invite.kind !== "team_request");
}
async function listClanInvites(viewer, clanId) {
  const access = await clanAccess(clanId, viewer);
  requireClanManager(access);
  const { data, error } = await db().from("clan_invites").select("*").eq("clan_id", clanId).eq("status", "pending").order("created_at", { ascending: false });
  if (error) fail(error, "Invite lookup failed");
  return decorateClanInvites(data ?? []);
}
async function loadClanInvite(inviteId) {
  const { data, error } = await db().from("clan_invites").select("*").eq("id", inviteId).maybeSingle();
  if (error) fail(error, "Invite lookup failed");
  if (!data) notFound("Invite");
  return camel2(data);
}
async function answerClanInvite(inviteId, accept) {
  const { data, error } = await db().from("clan_invites").update({ status: accept ? "accepted" : "declined", responded_at: isoNow() }).eq("id", inviteId).eq("status", "pending").select("id");
  if (error) fail(error, "Invite update failed");
  if (!data?.length) badRequest("This invite has already been handled.");
}
var reopenClanInvite = (inviteId) => db().from("clan_invites").update({ status: "pending", responded_at: null }).eq("id", inviteId);
async function respondToClanInvite(viewer, input) {
  const invite = await loadClanInvite(input.inviteId);
  if (invite.status !== "pending") badRequest("This invite has already been handled.");
  const clan = await loadClanRow(invite.clanId);
  if (invite.teamId) {
    const team = (await teamsById([invite.teamId])).get(invite.teamId);
    if (!team) notFound("Team");
    const inviterClanAccess = await clanAccess(clan.id, { id: invite.invitedBy, role: "user" });
    if (inviterClanAccess.canManage) {
      const access = await teamAccess(team.id, viewer);
      if (!access.canLead) forbidden("Only the team owner or captain can respond to this invite.");
    } else {
      const access = await clanAccess(clan.id, viewer);
      requireClanManager(access);
    }
    if (input.accept) {
      const linked = await db().from("clan_teams").select("clan_id").eq("team_id", team.id).maybeSingle();
      if (linked.error) fail(linked.error, "Clan link lookup failed");
      if (linked.data) badRequest("That team already belongs to a clan.");
    }
    await answerClanInvite(invite.id, input.accept);
    if (input.accept) {
      const { error } = await db().from("clan_teams").insert({ clan_id: clan.id, team_id: team.id });
      if (error) {
        await reopenClanInvite(invite.id);
        fail(error, "Clan roster update failed");
      }
    }
    const recipients = uniqueIds([clan.ownerId, team.ownerId, invite.invitedBy]).filter((id10) => id10 !== viewer.id);
    await notify(recipients.map((userId) => ({
      userId,
      kind: "clan_roster",
      title: input.accept ? `${team.name} joined ${clan.name}` : `${team.name} will not join ${clan.name}`,
      body: input.accept ? `${team.name} [${team.tag}] is now part of the ${clan.name} roster.` : `The clan roster request between ${team.name} and ${clan.name} was declined.`,
      href: clanHref(clan.id)
    })));
    return { inviteId: invite.id, accepted: input.accept, clan: { id: clan.id, name: clan.name, tag: clan.tag }, team: { id: team.id, name: team.name, tag: team.tag } };
  }
  if (invite.userId !== viewer.id) forbidden("This invite was not sent to you.");
  await answerClanInvite(invite.id, input.accept);
  if (input.accept) {
    const { error } = await db().from("clan_members").upsert({ clan_id: clan.id, user_id: viewer.id, role: invite.role }, { onConflict: "clan_id,user_id", ignoreDuplicates: true });
    if (error) {
      await reopenClanInvite(invite.id);
      fail(error, "Joining the clan failed");
    }
  }
  await notify({ userId: invite.invitedBy, kind: "clan_roster", title: input.accept ? `${viewer.name ?? "A player"} joined ${clan.name}` : `${viewer.name ?? "A player"} declined the clan invite`, body: input.accept ? `${viewer.name ?? "A player"} accepted the invite to ${clan.name} as ${invite.role}.` : `The invite to ${clan.name} was declined.`, href: clanHref(clan.id) });
  return { inviteId: invite.id, accepted: input.accept, clan: { id: clan.id, name: clan.name, tag: clan.tag }, team: null };
}
async function revokeClanInvite(viewer, inviteId) {
  const invite = await loadClanInvite(inviteId);
  if (invite.status !== "pending") badRequest("Only pending invites can be revoked.");
  const access = await clanAccess(invite.clanId, viewer);
  if (!access.canManage && invite.invitedBy !== viewer.id) forbidden("Only the clan's managers or the person who sent the invite can revoke it.");
  const { error } = await db().from("clan_invites").update({ status: "revoked", responded_at: isoNow() }).eq("id", inviteId);
  if (error) fail(error, "Invite revoke failed");
  return { success: true };
}
async function setClanMemberRole(viewer, input) {
  const access = await clanAccess(input.clanId, viewer);
  requireClanOwner(access, viewer);
  if (input.userId === access.clan.ownerId) badRequest("The clan owner's role cannot be changed here.");
  if (input.role === "owner") badRequest("Ownership transfer is not supported yet.");
  const { data, error } = await db().from("clan_members").update({ role: input.role }).eq("clan_id", input.clanId).eq("user_id", input.userId).select("user_id");
  if (error) fail(error, "Role update failed");
  if (!data?.length) notFound("Clan member");
  await notify({ userId: input.userId, kind: "clan_roster", title: `Your role in ${access.clan.name} changed`, body: `You are now a ${input.role} of ${access.clan.name}.`, href: clanHref(input.clanId) });
  return { success: true };
}
async function removeClanMember(viewer, input) {
  const access = await clanAccess(input.clanId, viewer);
  const leaving = input.userId === viewer.id;
  if (!leaving) requireClanManager(access);
  if (input.userId === access.clan.ownerId) badRequest(leaving ? "You own this clan, so you can't leave it." : "The clan owner cannot be removed.");
  if (!leaving && !access.isOwner && !isAdmin(viewer)) {
    const target = await db().from("clan_members").select("role").eq("clan_id", input.clanId).eq("user_id", input.userId).maybeSingle();
    if (target.error) fail(target.error, "Membership lookup failed");
    if (target.data?.role === "manager") forbidden("Only the clan owner can remove a manager.");
  }
  const { data, error } = await db().from("clan_members").delete().eq("clan_id", input.clanId).eq("user_id", input.userId).select("user_id");
  if (error) fail(error, "Roster update failed");
  if (!data?.length) notFound("Clan member");
  if (leaving) {
    await notify({ userId: access.clan.ownerId, kind: "clan_roster", title: `${viewer.name ?? "A member"} left ${access.clan.name}`, body: `${viewer.name ?? "A member"} is no longer a member of ${access.clan.name}.`, href: clanHref(input.clanId) });
    return { success: true };
  }
  await notify({ userId: input.userId, kind: "clan_roster", title: `Removed from ${access.clan.name}`, body: `You are no longer a member of ${access.clan.name}.`, href: "/dashboard" });
  return { success: true };
}
async function removeClanTeam(viewer, input) {
  const access = await clanAccess(input.clanId, viewer);
  requireClanManager(access);
  const { data, error } = await db().from("clan_teams").delete().eq("clan_id", input.clanId).eq("team_id", input.teamId).select("team_id");
  if (error) fail(error, "Roster update failed");
  if (!data?.length) notFound("Clan team");
  const team = (await teamsById([input.teamId])).get(input.teamId);
  if (team && team.ownerId !== viewer.id) {
    await notify({ userId: team.ownerId, kind: "clan_roster", title: `${team.name} removed from ${access.clan.name}`, body: `${viewer.name ?? "A clan manager"} removed ${team.name} from the clan roster.`, href: clanHref(input.clanId) });
  }
  return { success: true };
}

// server/routers/clans.ts
var id2 = z3.number().int().positive();
var url3 = z3.string().trim().url().max(500);
var socialLinksSchema = z3.object({
  twitter: z3.string().trim().max(200).optional(),
  instagram: z3.string().trim().max(200).optional(),
  youtube: z3.string().trim().max(200).optional(),
  tiktok: z3.string().trim().max(200).optional(),
  discord: z3.string().trim().max(200).optional()
}).strict();
var directoryInput = z3.object({
  sort: z3.enum(["trophies", "earnings", "followers", "region", "newest"]).optional(),
  region: z3.string().trim().max(40).optional(),
  game: z3.string().trim().max(80).optional(),
  search: z3.string().trim().max(80).optional(),
  limit: z3.number().int().min(1).max(200).optional()
}).optional();
var clansRouter = router({
  mine: protectedProcedure.query(({ ctx }) => listMyClans(ctx.user)),
  create: protectedProcedure.input(z3.object({
    name: z3.string().trim().min(2).max(60),
    tag: z3.string().trim().min(2).max(8),
    region: z3.string().trim().max(40).optional(),
    bio: z3.string().trim().max(600).optional(),
    foundedYear: z3.number().int().min(1900).max(2100).optional(),
    socials: z3.string().trim().max(300).optional(),
    logoUrl: url3.optional(),
    bannerUrl: url3.optional(),
    socialLinks: socialLinksSchema.optional()
  })).mutation(({ ctx, input }) => createClan(ctx.user, input)),
  dashboard: protectedProcedure.input(z3.object({ clanId: id2 })).query(({ ctx, input }) => clanDashboard(ctx.user, input.clanId)),
  directory: publicProcedure.input(directoryInput).query(({ input }) => clanDirectory(input ?? {})),
  leaderboard: publicProcedure.input(directoryInput).query(({ input }) => clanLeaderboard(input ?? {})),
  byId: publicProcedure.input(z3.object({ clanId: id2.optional(), tag: z3.string().trim().min(1).max(8).optional() }).refine((value) => value.clanId || value.tag, { message: "Provide a clanId or tag." })).query(({ ctx, input }) => getClan(input, ctx.user)),
  follow: protectedProcedure.input(z3.object({ clanId: id2 })).mutation(({ ctx, input }) => followClan(ctx.user, input.clanId, true)),
  unfollow: protectedProcedure.input(z3.object({ clanId: id2 })).mutation(({ ctx, input }) => followClan(ctx.user, input.clanId, false)),
  update: protectedProcedure.input(z3.object({
    clanId: id2,
    name: z3.string().trim().min(2).max(60).optional(),
    tag: z3.string().trim().min(2).max(8).optional(),
    region: z3.string().trim().max(40).optional(),
    bio: z3.string().trim().max(600).optional(),
    foundedYear: z3.number().int().min(1900).max(2100).nullable().optional(),
    socials: z3.string().trim().max(300).optional(),
    logoUrl: url3.or(z3.literal("")).optional(),
    bannerUrl: url3.or(z3.literal("")).optional(),
    socialLinks: socialLinksSchema.optional()
  })).mutation(({ ctx, input }) => updateClan(ctx.user, input)),
  invite: protectedProcedure.input(z3.object({
    clanId: id2,
    teamId: id2.optional(),
    userId: id2.optional(),
    handle: z3.string().trim().min(2).max(40).optional(),
    role: z3.enum(CLAN_ROLES).optional(),
    message: z3.string().trim().max(300).optional()
  })).mutation(({ ctx, input }) => inviteToClan(ctx.user, input)),
  invites: router({
    mine: protectedProcedure.input(z3.object({}).optional()).query(({ ctx }) => listMyClanInvites(ctx.user)),
    forClan: protectedProcedure.input(z3.object({ clanId: id2 })).query(({ ctx, input }) => listClanInvites(ctx.user, input.clanId)),
    respond: protectedProcedure.input(z3.object({ inviteId: id2, accept: z3.boolean() })).mutation(({ ctx, input }) => respondToClanInvite(ctx.user, input)),
    revoke: protectedProcedure.input(z3.object({ inviteId: id2 })).mutation(({ ctx, input }) => revokeClanInvite(ctx.user, input.inviteId))
  }),
  members: router({
    setRole: protectedProcedure.input(z3.object({ clanId: id2, userId: id2, role: z3.enum(CLAN_ROLES) })).mutation(({ ctx, input }) => setClanMemberRole(ctx.user, input)),
    remove: protectedProcedure.input(z3.object({ clanId: id2, userId: id2 })).mutation(({ ctx, input }) => removeClanMember(ctx.user, input))
  }),
  removeTeam: protectedProcedure.input(z3.object({ clanId: id2, teamId: id2 })).mutation(({ ctx, input }) => removeClanTeam(ctx.user, input))
});

// server/routers/commerce.ts
import { z as z4 } from "zod";

// server/domain/commerce.ts
import { nanoid } from "nanoid";
async function featuredCampaigns(input) {
  if (!hasDb()) {
    return fallbackCampaigns().filter((campaign) => !input.placement || campaign.placement === input.placement);
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  let query = db().from("sponsor_campaigns").select("*").eq("active", true).or(`starts_at.is.null,starts_at.lte.${nowIso}`).or(`ends_at.is.null,ends_at.gte.${nowIso}`).order("created_at", { ascending: false }).limit(50);
  if (input.placement) query = query.eq("placement", input.placement);
  if (input.tournamentId) query = query.or(`tournament_id.eq.${input.tournamentId},tournament_id.is.null`);
  if (input.clanId) query = query.or(`clan_id.eq.${input.clanId},clan_id.is.null`);
  const { data, error } = await query;
  if (error) fail(error, "Campaign lookup failed");
  const campaigns = camelRows(data);
  const sponsorIds = uniqueIds(campaigns.map((campaign) => campaign.sponsorId));
  const sponsors = sponsorIds.length ? await db().from("sponsors").select("*").in("id", sponsorIds).eq("active", true) : { data: [], error: null };
  if (sponsors.error) fail(sponsors.error, "Sponsor lookup failed");
  const sponsorById = new Map(camelRows(sponsors.data).map((sponsor) => [sponsor.id, sponsor]));
  return campaigns.flatMap((campaign) => {
    const sponsor = sponsorById.get(campaign.sponsorId);
    if (!sponsor) return [];
    return [{
      id: campaign.id,
      sponsorId: sponsor.id,
      name: sponsor.name,
      mark: sponsor.mark,
      logoUrl: sponsor.logoUrl ?? null,
      tier: sponsor.tier,
      tone: sponsor.tone ?? "lime",
      headline: campaign.headline,
      body: campaign.body ?? null,
      placement: campaign.placement,
      ctaLabel: campaign.ctaLabel ?? null,
      ctaUrl: campaign.ctaUrl ?? null,
      clanId: campaign.clanId ?? null,
      tournamentId: campaign.tournamentId ?? null,
      active: true
    }];
  });
}
async function listSponsors() {
  if (!hasDb()) return fallbackSponsors();
  const [sponsors, campaigns] = await Promise.all([
    db().from("sponsors").select("*").eq("active", true).order("tier", { ascending: true }).order("name", { ascending: true }),
    db().from("sponsor_campaigns").select("sponsor_id").eq("active", true)
  ]);
  if (sponsors.error) fail(sponsors.error, "Sponsor lookup failed");
  if (campaigns.error) fail(campaigns.error, "Campaign lookup failed");
  const counts = /* @__PURE__ */ new Map();
  for (const row of campaigns.data ?? []) counts.set(Number(row.sponsor_id), (counts.get(Number(row.sponsor_id)) ?? 0) + 1);
  return camelRows(sponsors.data).map((sponsor) => ({ ...sponsor, tone: sponsor.tone ?? "lime", campaignCount: counts.get(sponsor.id) ?? 0 }));
}
async function decorateProducts(rows) {
  const products = camelRows(rows);
  const clans2 = await clansById(products.map((product) => product.clanId));
  return products.map((product) => {
    const clan = product.clanId ? clans2.get(product.clanId) : null;
    return { ...product, clan: clan ? { name: clan.name, tag: clan.tag } : null };
  });
}
async function storeCatalog(input) {
  if (!hasDb()) {
    return fallbackProducts().filter((product) => !input.category || product.category === input.category).filter((product) => !input.clanId || product.clanId === input.clanId).filter((product) => !input.search || `${product.name} ${product.orgLabel ?? ""} ${product.sku}`.toLowerCase().includes(input.search.toLowerCase()));
  }
  let query = db().from("products").select("*").eq("active", true).order("created_at", { ascending: false }).limit(200);
  if (input.category) query = query.eq("category", input.category);
  if (input.clanId) query = query.eq("clan_id", input.clanId);
  if (input.search) {
    const term = safeFilter(input.search);
    if (term) query = query.or(`name.ilike.%${term}%,sku.ilike.%${term}%,org_label.ilike.%${term}%`);
  }
  const { data, error } = await query;
  if (error) fail(error, "Catalog lookup failed");
  return decorateProducts(data ?? []);
}
async function storeProduct(sku) {
  if (!hasDb()) {
    const product2 = fallbackProducts().find((entry) => entry.sku.toLowerCase() === sku.toLowerCase());
    if (!product2) notFound("Product");
    return product2;
  }
  const { data, error } = await db().from("products").select("*").ilike("sku", safeFilter(sku)).eq("active", true).limit(1).maybeSingle();
  if (error) fail(error, "Product lookup failed");
  if (!data) notFound("Product");
  const [product] = await decorateProducts([data]);
  return product;
}
async function checkout(viewer, input) {
  if (!input.items.length) badRequest("Your cart is empty.");
  const merged = /* @__PURE__ */ new Map();
  for (const item of input.items) {
    const variantLabel = clean(item.variantLabel) ?? "default";
    const key = `${item.productId}::${variantLabel}`;
    const existing = merged.get(key);
    if (existing) existing.quantity = Math.min(99, existing.quantity + item.quantity);
    else merged.set(key, { productId: item.productId, quantity: item.quantity, variantLabel });
  }
  const lines = Array.from(merged.values());
  const { data: productRows, error: productError } = await db().from("products").select("*").in("id", uniqueIds(lines.map((line) => line.productId)));
  if (productError) fail(productError, "Product lookup failed");
  const products = new Map(camelRows(productRows).map((product) => [product.id, product]));
  for (const line of lines) {
    const product = products.get(line.productId);
    if (!product) notFound(`Product #${line.productId}`);
    if (!product.active) badRequest(`${product.name} is no longer available.`);
  }
  const currency = products.get(lines[0].productId)?.currency ?? "USD";
  const subtotalCents = lines.reduce((sum, line) => sum + products.get(line.productId).priceCents * line.quantity, 0);
  const order = await db().from("orders").insert({ user_id: viewer.id, status: "pending_checkout", currency, subtotal_cents: subtotalCents, total_cents: subtotalCents }).select().single();
  if (order.error) fail(order.error, "Order creation failed");
  const orderId = Number(order.data.id);
  const items = await db().from("order_items").insert(lines.map((line) => ({
    order_id: orderId,
    product_id: line.productId,
    quantity: line.quantity,
    unit_price_cents: products.get(line.productId).priceCents,
    variant_label: line.variantLabel
  }))).select();
  if (items.error) {
    await db().from("orders").update({ status: "cancelled" }).eq("id", orderId);
    fail(items.error, "Order items failed");
  }
  const reference = `sbx_${nanoid(12)}`;
  const payment = await db().from("payments").insert({
    user_id: viewer.id,
    kind: "order",
    order_id: orderId,
    amount_cents: subtotalCents,
    currency,
    status: "succeeded",
    provider: "sandbox",
    reference
  }).select().single();
  if (payment.error) fail(payment.error, "Payment failed");
  const paid = await db().from("orders").update({ status: "paid", provider_reference: reference }).eq("id", orderId).select().single();
  if (paid.error) fail(paid.error, "Order settlement failed");
  return {
    order: camel2(paid.data),
    items: camelRows(items.data).map((item) => ({ ...item, product: (({ id: id10, sku, name, imageUrl, category }) => ({ id: id10, sku, name, imageUrl: imageUrl ?? null, category }))(products.get(item.productId)) })),
    payment: camel2(payment.data),
    receiptEmail: clean(input.email) ?? viewer.email ?? null
  };
}
async function myOrders(viewer) {
  if (!hasDb()) return [];
  const { data, error } = await db().from("orders").select("*").eq("user_id", viewer.id).order("created_at", { ascending: false }).limit(50);
  if (error) fail(error, "Order lookup failed");
  const orders = camelRows(data);
  const orderIds = orders.map((order) => order.id);
  if (!orderIds.length) return [];
  const [items, payments] = await Promise.all([
    db().from("order_items").select("*").in("order_id", orderIds),
    db().from("payments").select("*").in("order_id", orderIds).eq("kind", "order")
  ]);
  if (items.error) fail(items.error, "Order items lookup failed");
  if (payments.error) fail(payments.error, "Payment lookup failed");
  const productIds = uniqueIds((items.data ?? []).map((row) => Number(row.product_id)));
  const products = productIds.length ? await db().from("products").select("id, sku, name, image_url, category").in("id", productIds) : { data: [], error: null };
  if (products.error) fail(products.error, "Product lookup failed");
  const productById = new Map(camelRows(products.data).map((product) => [product.id, product]));
  const itemRows = camelRows(items.data);
  const paymentRows = camelRows(payments.data);
  return orders.map((order) => ({
    ...order,
    items: itemRows.filter((item) => item.orderId === order.id).map((item) => ({ ...item, product: productById.get(item.productId) ?? null })),
    payment: paymentRows.find((payment) => payment.orderId === order.id) ?? null
  }));
}
var maskWebhook = (url6) => url6 ? `\u2022\u2022\u2022\u2022\u2022\u2022${url6.slice(-6)}` : null;
async function decorateIntegrations(rows) {
  const integrations = camelRows(rows);
  const [clans2, tournaments2] = await Promise.all([clansById(integrations.map((row) => row.clanId)), tournamentsById(integrations.map((row) => row.tournamentId))]);
  return integrations.map((row) => ({
    id: row.id,
    provider: row.provider,
    scope: row.clanId ? "clan" : "tournament",
    clanId: row.clanId ?? null,
    tournamentId: row.tournamentId ?? null,
    targetName: row.clanId ? clans2.get(row.clanId)?.name ?? "Clan" : tournaments2.get(row.tournamentId)?.name ?? "Tournament",
    displayName: row.displayName ?? null,
    externalId: row.externalId ?? null,
    status: row.status,
    webhookUrl: maskWebhook(row.webhookUrl),
    roleMapping: row.roleMapping ?? {},
    createdAt: row.createdAt,
    createdBy: row.createdBy
  }));
}
async function communityHub() {
  if (!hasDb()) return { integrations: fallbackIntegrations(), streamSchedule: fallbackStreamSchedule() };
  const [integrations, matches2] = await Promise.all([
    db().from("integration_connections").select("*").order("created_at", { ascending: false }).limit(50),
    db().from("matches").select("*").not("stream_url", "is", null).in("status", ["live", "upcoming"]).order("scheduled_at", { ascending: true, nullsFirst: false }).limit(12)
  ]);
  if (integrations.error) fail(integrations.error, "Integration lookup failed");
  if (matches2.error) fail(matches2.error, "Stream schedule failed");
  const matchRows = camelRows(matches2.data);
  const [teams2, tournaments2] = await Promise.all([teamsById(matchRows.flatMap((match) => [match.homeTeamId, match.awayTeamId])), tournamentsById(matchRows.map((match) => match.tournamentId))]);
  const streamSchedule = matchRows.map((match) => {
    const home = match.homeTeamId ? teams2.get(match.homeTeamId) : null;
    const away = match.awayTeamId ? teams2.get(match.awayTeamId) : null;
    const tournament = tournaments2.get(match.tournamentId);
    const channel = (() => {
      try {
        return new URL(match.streamUrl).pathname.replace(/^\/+/, "").split("/")[0] || match.streamUrl;
      } catch {
        return match.streamUrl;
      }
    })();
    return {
      id: match.id,
      matchId: match.id,
      tournamentId: match.tournamentId,
      tournamentName: tournament?.name ?? null,
      startsAt: match.scheduledAt ?? tournament?.startsAt ?? null,
      game: tournament?.game ?? null,
      gameSlug: gameSlugFor(tournament?.game),
      match: `${home?.name ?? "TBD"} vs ${away?.name ?? "TBD"}`,
      homeTeam: home?.name ?? "TBD",
      awayTeam: away?.name ?? "TBD",
      channel,
      streamUrl: match.streamUrl,
      status: match.status === "live" ? "live" : "upcoming",
      slot: match.status === "live" ? "live" : "scheduled"
    };
  });
  return { integrations: await decorateIntegrations(integrations.data ?? []), streamSchedule };
}
async function assertIntegrationScopeAccess(viewer, scope) {
  if (Number(Boolean(scope.clanId)) + Number(Boolean(scope.tournamentId)) !== 1) badRequest("Provide exactly one of clanId or tournamentId.");
  if (scope.clanId) {
    const access = await clanAccess(scope.clanId, viewer);
    if (!access.isOwner && !isAdmin(viewer)) forbidden("Only the clan owner can manage its integrations.");
    return;
  }
  const { data, error } = await db().from("tournaments").select("id, created_by").eq("id", scope.tournamentId).maybeSingle();
  if (error) fail(error, "Tournament lookup failed");
  if (!data) notFound("Tournament");
  if (Number(data.created_by) !== viewer.id && !isAdmin(viewer)) forbidden("Only the tournament organizer can manage its integrations.");
}
async function connectIntegration(viewer, input) {
  await assertIntegrationScopeAccess(viewer, input);
  let existing = db().from("integration_connections").select("id").eq("provider", input.provider);
  existing = input.clanId ? existing.eq("clan_id", input.clanId) : existing.eq("tournament_id", input.tournamentId);
  const found = await existing.maybeSingle();
  if (found.error) fail(found.error, "Integration lookup failed");
  const row = {
    provider: input.provider,
    clan_id: input.clanId ?? null,
    tournament_id: input.tournamentId ?? null,
    display_name: input.displayName.trim(),
    external_id: clean(input.externalId),
    webhook_url: clean(input.webhookUrl),
    role_mapping: input.roleMapping ?? {},
    status: "pending",
    created_by: viewer.id
  };
  const result = found.data ? await db().from("integration_connections").update(row).eq("id", found.data.id).select().single() : await db().from("integration_connections").insert(row).select().single();
  if (result.error) fail(result.error, "Integration save failed");
  const [integration] = await decorateIntegrations([result.data]);
  return integration;
}
async function disconnectIntegration(viewer, integrationId) {
  const { data, error } = await db().from("integration_connections").select("*").eq("id", integrationId).maybeSingle();
  if (error) fail(error, "Integration lookup failed");
  if (!data) notFound("Integration");
  await assertIntegrationScopeAccess(viewer, { clanId: data.clan_id ?? void 0, tournamentId: data.tournament_id ?? void 0 });
  const removal = await db().from("integration_connections").delete().eq("id", integrationId);
  if (removal.error) fail(removal.error, "Integration removal failed");
  return { success: true };
}
var CLAN_ROLE_LABELS = { owner: "Clan Owner", manager: "Clan Manager", scout: "Scout", member: "Member" };
var TEAM_ROLE_LABELS = { captain: "Captain", manager: "Team Manager", player: "Player" };
async function rolePreview(viewer, input) {
  if (!hasDb()) return [];
  await assertIntegrationScopeAccess(viewer, input);
  const entries = [];
  if (input.clanId) {
    const [members, teamLinks] = await Promise.all([
      db().from("clan_members").select("user_id, role").eq("clan_id", input.clanId),
      db().from("clan_teams").select("team_id").eq("clan_id", input.clanId)
    ]);
    if (members.error) fail(members.error, "Clan members lookup failed");
    if (teamLinks.error) fail(teamLinks.error, "Clan teams lookup failed");
    const teamIds2 = (teamLinks.data ?? []).map((row) => Number(row.team_id));
    const teamMembers3 = teamIds2.length ? await db().from("team_members").select("user_id, role").in("team_id", teamIds2) : { data: [], error: null };
    if (teamMembers3.error) fail(teamMembers3.error, "Team members lookup failed");
    const users3 = await usersById([...(members.data ?? []).map((row) => Number(row.user_id)), ...(teamMembers3.data ?? []).map((row) => Number(row.user_id))]);
    const seen = /* @__PURE__ */ new Set();
    for (const row of members.data ?? []) {
      seen.add(Number(row.user_id));
      const user = users3.get(Number(row.user_id));
      entries.push({ userId: Number(row.user_id), userName: userLabel(user), handle: user?.handle ?? null, role: CLAN_ROLE_LABELS[row.role] ?? "Member" });
    }
    for (const row of teamMembers3.data ?? []) {
      if (seen.has(Number(row.user_id))) continue;
      seen.add(Number(row.user_id));
      const user = users3.get(Number(row.user_id));
      entries.push({ userId: Number(row.user_id), userName: userLabel(user), handle: user?.handle ?? null, role: TEAM_ROLE_LABELS[row.role] ?? "Player" });
    }
    return entries;
  }
  const registrations = await db().from("tournament_registrations").select("team_id").eq("tournament_id", input.tournamentId).neq("status", "withdrawn");
  if (registrations.error) fail(registrations.error, "Registration lookup failed");
  const teamIds = uniqueIds((registrations.data ?? []).map((row) => Number(row.team_id)));
  if (!teamIds.length) return [];
  const [teamMembers2, teams2] = await Promise.all([db().from("team_members").select("team_id, user_id, role").in("team_id", teamIds), teamsById(teamIds)]);
  if (teamMembers2.error) fail(teamMembers2.error, "Team members lookup failed");
  const users2 = await usersById((teamMembers2.data ?? []).map((row) => Number(row.user_id)));
  for (const row of teamMembers2.data ?? []) {
    const user = users2.get(Number(row.user_id));
    const team = teams2.get(Number(row.team_id));
    const isCaptain = row.role === "captain" || team?.captainId === Number(row.user_id);
    entries.push({ userId: Number(row.user_id), userName: userLabel(user), handle: user?.handle ?? null, role: `${isCaptain ? "Captain" : TEAM_ROLE_LABELS[row.role] ?? "Player"} \xB7 ${team?.tag ?? "TEAM"}` });
  }
  return entries;
}

// server/routers/commerce.ts
var id3 = z4.number().int().positive();
var sponsorsRouter = router({
  featured: publicProcedure.input(z4.object({ placement: z4.enum(SPONSOR_PLACEMENTS).optional(), tournamentId: id3.optional(), clanId: id3.optional() }).optional()).query(({ input }) => featuredCampaigns(input ?? {})),
  list: publicProcedure.query(() => listSponsors())
});
var storeRouter = router({
  catalog: publicProcedure.input(z4.object({ category: z4.enum(PRODUCT_CATEGORIES).optional(), clanId: id3.optional(), search: z4.string().trim().max(80).optional() }).optional()).query(({ input }) => storeCatalog(input ?? {})),
  product: publicProcedure.input(z4.object({ sku: z4.string().trim().min(1).max(60) })).query(({ input }) => storeProduct(input.sku)),
  /** Sandbox checkout — settles immediately with a `sbx_` reference; no external provider. */
  checkout: protectedProcedure.input(z4.object({
    items: z4.array(z4.object({ productId: id3, quantity: z4.number().int().min(1).max(99), variantLabel: z4.string().trim().max(60).optional() })).min(1).max(30),
    email: z4.string().trim().email().max(200).optional()
  })).mutation(({ ctx, input }) => checkout(ctx.user, input)),
  orders: router({
    mine: protectedProcedure.query(({ ctx }) => myOrders(ctx.user))
  })
});
var scopeInput = { clanId: id3.optional(), tournamentId: id3.optional() };
var communityRouter = router({
  hub: publicProcedure.query(() => communityHub()),
  connect: protectedProcedure.input(z4.object({
    provider: z4.enum(INTEGRATION_PROVIDERS),
    ...scopeInput,
    displayName: z4.string().trim().min(2).max(80),
    externalId: z4.string().trim().max(120).optional(),
    webhookUrl: z4.string().trim().url().max(500).optional(),
    roleMapping: z4.record(z4.string().max(60), z4.string().max(60)).optional()
  }).refine((value) => Number(Boolean(value.clanId)) + Number(Boolean(value.tournamentId)) === 1, { message: "Provide exactly one of clanId or tournamentId." })).mutation(({ ctx, input }) => connectIntegration(ctx.user, input)),
  disconnect: protectedProcedure.input(z4.object({ integrationId: id3 })).mutation(({ ctx, input }) => disconnectIntegration(ctx.user, input.integrationId)),
  rolePreview: protectedProcedure.input(z4.object(scopeInput).refine((value) => Number(Boolean(value.clanId)) + Number(Boolean(value.tournamentId)) === 1, { message: "Provide exactly one of clanId or tournamentId." })).query(({ ctx, input }) => rolePreview(ctx.user, input))
});

// server/routers/dashboard.ts
import { z as z5 } from "zod";

// server/domain/dashboard.ts
var STAFF_STATUSES = ["upcoming", "live", "waiting", "disputed"];
function formStreak(results) {
  if (!results.length) return "\u2014";
  const first = results[0].won;
  let run = 0;
  for (const result of results) {
    if (result.won === first) run += 1;
    else break;
  }
  return `${first ? "W" : "L"}${run}`;
}
async function fallbackDashboard(viewer) {
  const legacy = await getPlayerDashboard(viewer.id);
  const profile = legacy.profile;
  const wins = profile.wins ?? 0;
  const losses = profile.losses ?? 0;
  return {
    ...legacy,
    profile: { ...profile, avatarUrl: profile.avatarUrl ?? null, bannerUrl: profile.bannerUrl ?? null, socials: profile.socials ?? {} },
    stats: { wins, losses, winRate: winRate(wins, losses), formStreak: wins ? "W2" : "\u2014", tournamentsPlayed: legacy.tournaments.length, titles: 0 },
    teams: legacy.teams.map((team) => ({ ...presentTeam(legacyTeamRow(team), { memberCount: 1 }), myRole: "owner" })),
    clan: legacy.clan ? { id: 0, name: legacy.clan.name, tag: legacy.clan.tag, verified: false, logoUrl: null, myRole: "owner" } : null,
    registrations: [],
    upcomingMatches: [],
    recentResults: [],
    tournamentHistory: [],
    pendingInvites: { team: 0, clan: 0 },
    notifications: { unread: 0, latest: [] }
  };
}
async function playerDashboard(viewer) {
  if (!hasDb()) return fallbackDashboard(viewer);
  const [profileResult, userResult, teams2] = await Promise.all([
    db().from("player_profiles").select("*").eq("user_id", viewer.id).maybeSingle(),
    db().from("users").select("avatar_url, name, email").eq("id", viewer.id).maybeSingle(),
    listMyTeamsDb(viewer)
  ]);
  if (profileResult.error) fail(profileResult.error, "Profile lookup failed");
  if (userResult.error) fail(userResult.error, "User lookup failed");
  const profileRow = profileResult.data ? camel2(profileResult.data) : null;
  const profile = {
    handle: profileRow?.handle ?? "NEW_PLAYER",
    bio: profileRow?.bio ?? null,
    region: profileRow?.region ?? null,
    primaryGame: profileRow?.primaryGame ?? null,
    avatarUrl: profileRow?.avatarUrl ?? userResult.data?.avatar_url ?? null,
    bannerUrl: profileRow?.bannerUrl ?? null,
    socials: profileRow?.socials ?? {},
    wins: profileRow?.wins ?? 0,
    losses: profileRow?.losses ?? 0,
    name: userResult.data?.name ?? viewer.name ?? null,
    email: userResult.data?.email ?? viewer.email ?? null
  };
  const teamIds = teams2.map((team) => team.id);
  const teamById = new Map(teams2.map((team) => [team.id, team]));
  const teamFilter = teamIds.length ? `home_team_id.in.(${teamIds.join(",")}),away_team_id.in.(${teamIds.join(",")})` : null;
  const [registrationsResult, upcomingResult, completedResult, payoutsResult, clanMembership, teamInvites, clanInvites, unread, latest] = await Promise.all([
    teamIds.length ? db().from("tournament_registrations").select("*").in("team_id", teamIds).order("created_at", { ascending: false }).limit(60) : Promise.resolve({ data: [], error: null }),
    teamFilter ? db().from("matches").select("*").or(teamFilter).in("status", STAFF_STATUSES).order("scheduled_at", { ascending: true, nullsFirst: false }).limit(12) : Promise.resolve({ data: [], error: null }),
    teamFilter ? db().from("matches").select("*").or(teamFilter).eq("status", "completed").order("completed_at", { ascending: false, nullsFirst: false }).order("updated_at", { ascending: false }).limit(8) : Promise.resolve({ data: [], error: null }),
    teamIds.length ? db().from("prize_payouts").select("*").in("team_id", teamIds) : Promise.resolve({ data: [], error: null }),
    db().from("clan_members").select("clan_id, role").eq("user_id", viewer.id).order("joined_at", { ascending: true }).limit(1).maybeSingle(),
    db().from("team_invites").select("id", { count: "exact", head: true }).eq("status", "pending").or(teamInviteFilter(viewer)),
    listMyClanInvites(viewer),
    unreadCount(viewer.id),
    listNotifications(viewer.id, 5)
  ]);
  for (const result of [registrationsResult, upcomingResult, completedResult, payoutsResult, clanMembership, teamInvites]) {
    if (result.error) fail(result.error, "Dashboard query failed");
  }
  const registrations = camelRows(registrationsResult.data);
  const upcoming = camelRows(upcomingResult.data);
  const completed = camelRows(completedResult.data);
  const payouts = camelRows(payoutsResult.data);
  const opponentIds = [...upcoming, ...completed].flatMap((match) => [match.homeTeamId, match.awayTeamId]).filter((id10) => id10 && !teamById.has(id10));
  const [opponents, tournaments2] = await Promise.all([
    teamsById(opponentIds),
    tournamentsById([...registrations.map((reg) => reg.tournamentId), ...upcoming.map((match) => match.tournamentId), ...completed.map((match) => match.tournamentId)])
  ]);
  const opponentClans = await clanLinksForTeams(opponents.keys());
  const now = Date.now();
  const tournamentMini = (id10) => {
    const t2 = tournaments2.get(id10);
    return t2 ? { id: t2.id, name: t2.name, game: t2.game, gameSlug: gameSlugFor(t2.game), status: t2.status, startsAt: t2.startsAt, checkinOpensAt: t2.checkinOpensAt ?? null, format: t2.format, prizePoolCents: t2.prizePoolCents, bestOf: t2.bestOf ?? 1 } : null;
  };
  const registrationItems = registrations.map((reg) => {
    const tournament = tournamentMini(reg.tournamentId);
    const team = teamById.get(reg.teamId);
    const checkinOpen = tournament ? tournament.status === "checkin" || tournament.status === "registration" && tournament.checkinOpensAt && new Date(tournament.checkinOpensAt).getTime() <= now : false;
    const canManage = team ? team.myRole === "owner" || team.myRole === "captain" || team.myRole === "manager" : false;
    return {
      id: reg.id,
      status: reg.status,
      checkedInAt: reg.checkedInAt ?? null,
      seed: reg.seed ?? null,
      createdAt: reg.createdAt,
      tournament,
      team: team ? { id: team.id, name: team.name, tag: team.tag, logoUrl: team.logoUrl ?? null } : null,
      canCheckIn: Boolean(checkinOpen && canManage && reg.status === "confirmed" && !reg.checkedInAt)
    };
  }).filter((item) => item.tournament);
  const describeMatch = (match) => {
    const mineId = teamById.has(match.homeTeamId) ? match.homeTeamId : match.awayTeamId;
    const isHome = mineId === match.homeTeamId;
    const opponentId = isHome ? match.awayTeamId : match.homeTeamId;
    const opponent = opponentId ? opponents.get(opponentId) ?? teamById.get(opponentId) : null;
    const opponentClan = opponentId ? opponentClans.get(opponentId) ?? (teamById.get(opponentId)?.clan ?? null) : null;
    const mine = teamById.get(mineId);
    const tournament = tournaments2.get(match.tournamentId);
    return {
      id: match.id,
      tournamentId: match.tournamentId,
      tournamentName: tournament?.name ?? null,
      game: tournament?.game ?? null,
      gameSlug: gameSlugFor(tournament?.game),
      status: match.status,
      bracket: match.bracket ?? "winners",
      round: match.round,
      bestOf: match.bestOf ?? tournament?.bestOf ?? 1,
      scheduledAt: match.scheduledAt ?? null,
      completedAt: match.completedAt ?? null,
      streamUrl: match.streamUrl ?? null,
      team: mine ? { id: mine.id, name: mine.name, tag: mine.tag, logoUrl: mine.logoUrl ?? null } : null,
      opponent: opponent ? { id: opponent.id, name: opponent.name, tag: opponent.tag, logoUrl: opponent.logoUrl ?? null, clanTag: opponentClan?.tag ?? null } : null,
      scoreFor: isHome ? match.homeScore : match.awayScore,
      scoreAgainst: isHome ? match.awayScore : match.homeScore,
      won: match.status === "completed" ? match.winnerTeamId ? match.winnerTeamId === mineId : isHome ? match.homeScore > match.awayScore : match.awayScore > match.homeScore : null
    };
  };
  const upcomingMatches = upcoming.map(describeMatch);
  const recentResults = completed.map(describeMatch).map((match) => ({ ...match, won: Boolean(match.won), score: `${match.scoreFor}\u2013${match.scoreAgainst}` }));
  const tournamentHistory = registrationItems.filter((item) => item.tournament?.status === "completed").map((item) => {
    const payout = payouts.find((row) => row.tournamentId === item.tournament.id && row.teamId === item.team?.id) ?? null;
    return { ...item, placement: payout?.placement ?? null, prizeCents: payout ? Number(payout.amountCents ?? 0) : 0, payoutStatus: payout?.status ?? null };
  });
  let clan = null;
  const teamClan = teams2.find((team) => team.clan)?.clan ?? null;
  if (teamClan) clan = { ...teamClan, myRole: null };
  if (clanMembership.data) {
    const direct = (await clansById([Number(clanMembership.data.clan_id)])).get(Number(clanMembership.data.clan_id));
    if (direct && (!clan || clan.id === direct.id)) clan = { id: direct.id, name: direct.name, tag: direct.tag, verified: Boolean(direct.verified), logoUrl: direct.logoUrl ?? null, myRole: clanMembership.data.role };
    else if (direct && clan) clan = { ...clan, myRole: null };
  }
  const wins = profile.wins || recentResults.filter((match) => match.won).length;
  const losses = profile.losses || recentResults.filter((match) => !match.won).length;
  const titles = payouts.filter((row) => row.placement === 1).length;
  return {
    profile,
    stats: { wins, losses, winRate: winRate(wins, losses), formStreak: formStreak(recentResults), tournamentsPlayed: uniqueIds(registrationItems.filter((item) => item.tournament && item.tournament.status !== "draft" && item.tournament.status !== "cancelled" && item.status !== "withdrawn").map((item) => item.tournament.id)).length, titles },
    teams: teams2,
    clan,
    registrations: registrationItems,
    upcomingMatches,
    recentResults,
    tournamentHistory,
    pendingInvites: { team: teamInvites.count ?? 0, clan: clanInvites.length },
    notifications: { unread, latest },
    // Legacy keys kept for older client surfaces.
    tournaments: Array.from(tournaments2.values()).slice(0, 6),
    matches: [...upcoming, ...completed].slice(0, 8)
  };
}
async function isHandleAvailable(handle) {
  const normalized = handle.trim().toUpperCase();
  if (!hasDb()) return { handle: normalized, available: true, checked: false };
  const { count: count2, error } = await db().from("player_profiles").select("id", { count: "exact", head: true }).eq("handle", normalized);
  if (error) fail(error, "Handle lookup failed");
  return { handle: normalized, available: (count2 ?? 0) === 0, checked: true };
}
async function updateProfile(viewer, input) {
  if (!hasDb()) return updatePlayerProfile({ userId: viewer.id, handle: input.handle, bio: input.bio, region: input.region, primaryGame: input.primaryGame });
  const existing = await db().from("player_profiles").select("socials").eq("user_id", viewer.id).maybeSingle();
  if (existing.error) fail(existing.error, "Profile lookup failed");
  const row = {
    user_id: viewer.id,
    handle: input.handle.trim().toUpperCase(),
    bio: clean(input.bio),
    region: clean(input.region)?.toUpperCase() ?? null,
    primary_game: clean(input.primaryGame)
  };
  if (input.avatarUrl !== void 0) row.avatar_url = clean(input.avatarUrl);
  if (input.bannerUrl !== void 0) row.banner_url = clean(input.bannerUrl);
  if (input.socials !== void 0) row.socials = { ...existing.data?.socials ?? {}, ...input.socials };
  const { data, error } = await db().from("player_profiles").upsert(row, { onConflict: "user_id" }).select().single();
  if (isDuplicate(error)) badRequest(`The handle ${row.handle} is already taken. Try another one.`);
  if (error) fail(error, "Profile update failed");
  if (input.avatarUrl !== void 0) {
    const user = await db().from("users").update({ avatar_url: clean(input.avatarUrl) }).eq("id", viewer.id);
    if (user.error) console.warn("[Profile] avatar sync failed:", user.error.message);
  }
  return camel2(data);
}

// server/routers/dashboard.ts
var url4 = z5.string().trim().url().max(500);
var dashboardRouter = router({
  player: protectedProcedure.query(({ ctx }) => playerDashboard(ctx.user)),
  handleAvailable: publicProcedure.input(z5.object({ handle: z5.string().trim().min(2).max(24) })).query(({ input }) => isHandleAvailable(input.handle)),
  updateProfile: protectedProcedure.input(z5.object({
    handle: z5.string().trim().min(2).max(24),
    bio: z5.string().trim().max(400).optional(),
    region: z5.string().trim().max(40).optional(),
    primaryGame: z5.string().trim().max(80).optional(),
    avatarUrl: url4.or(z5.literal("")).optional(),
    bannerUrl: url4.or(z5.literal("")).optional(),
    socials: z5.object({
      twitter: z5.string().trim().max(200).optional(),
      instagram: z5.string().trim().max(200).optional(),
      youtube: z5.string().trim().max(200).optional(),
      tiktok: z5.string().trim().max(200).optional(),
      discord: z5.string().trim().max(200).optional()
    }).strict().optional()
  })).mutation(({ ctx, input }) => updateProfile(ctx.user, input))
});

// server/routers/games.ts
import { z as z6 } from "zod";

// server/domain/bracket.ts
function nextPowerOfTwo(n) {
  let size = 1;
  while (size < n) size *= 2;
  return Math.max(size, 2);
}
function roundCount(format, teamCount) {
  if (teamCount < 2) return 0;
  if (format === "single_elimination") return Math.log2(nextPowerOfTwo(teamCount));
  if (format === "double_elimination") return Math.log2(nextPowerOfTwo(teamCount)) * 2;
  if (format === "round_robin") return teamCount % 2 === 0 ? teamCount - 1 : teamCount;
  return Math.ceil(Math.log2(teamCount));
}
function seedOrder(size) {
  let order = [1];
  while (order.length < size) {
    const next = [];
    const total = order.length * 2 + 1;
    for (const seed of order) next.push(seed, total - seed);
    order = next;
  }
  return order;
}
function roundLabel(format, bracket, round, totalRounds) {
  if (bracket === "grand_final") return round > 1 ? "Grand final reset" : "Grand final";
  if (bracket === "losers") return `Lower round ${round}`;
  if (format === "round_robin") return `Round ${round}`;
  if (format === "swiss") return `Swiss round ${round}`;
  const remaining = totalRounds - round;
  if (remaining === 0) return bracket === "winners" && format === "double_elimination" ? "Upper final" : "Grand final";
  if (remaining === 1) return "Semifinals";
  if (remaining === 2) return "Quarterfinals";
  return `Round of ${2 ** (remaining + 1)}`;
}
function planSingleElimination(teamIds) {
  if (teamIds.length < 2) return [];
  const size = nextPowerOfTwo(teamIds.length);
  const rounds = Math.log2(size);
  const slots = seedOrder(size).map((seed) => teamIds[seed - 1] ?? null);
  const matches2 = [];
  for (let round = 1; round <= rounds; round++) {
    const matchCount = size / 2 ** round;
    for (let position = 1; position <= matchCount; position++) {
      const isLast = round === rounds;
      const nextPosition = Math.ceil(position / 2);
      matches2.push({
        key: `W${round}-${position}`,
        bracket: "winners",
        round,
        position,
        homeTeamId: round === 1 ? slots[(position - 1) * 2] ?? null : null,
        awayTeamId: round === 1 ? slots[(position - 1) * 2 + 1] ?? null : null,
        nextMatchKey: isLast ? null : `W${round + 1}-${nextPosition}`,
        nextMatchSlot: isLast ? null : position % 2 === 1 ? "home" : "away",
        loserNextMatchKey: null,
        loserNextMatchSlot: null,
        status: "upcoming",
        winnerTeamId: null
      });
    }
  }
  return resolveByes(matches2);
}
function planDoubleElimination(teamIds) {
  if (teamIds.length < 2) return [];
  const winners = planSingleElimination(teamIds).map((match) => ({ ...match, key: match.key, nextMatchKey: match.nextMatchKey }));
  const size = nextPowerOfTwo(teamIds.length);
  const winnersRounds = Math.log2(size);
  if (size === 2) {
    const final = winners[0];
    final.nextMatchKey = "GF-1";
    final.nextMatchSlot = "home";
    final.loserNextMatchKey = "GF-1";
    final.loserNextMatchSlot = "away";
    return resolveByes([
      final,
      { key: "GF-1", bracket: "grand_final", round: 1, position: 1, homeTeamId: null, awayTeamId: null, nextMatchKey: null, nextMatchSlot: null, loserNextMatchKey: null, loserNextMatchSlot: null, status: "upcoming", winnerTeamId: null }
    ]);
  }
  const losers = [];
  const losersRounds = (winnersRounds - 1) * 2;
  for (let round = 1; round <= losersRounds; round++) {
    const matchCount = size / 2 ** (Math.ceil(round / 2) + 1);
    for (let position = 1; position <= matchCount; position++) {
      const isLast = round === losersRounds;
      const feedsDropRound = round % 2 === 1;
      losers.push({
        key: `L${round}-${position}`,
        bracket: "losers",
        round,
        position,
        homeTeamId: null,
        awayTeamId: null,
        nextMatchKey: isLast ? "GF-1" : `L${round + 1}-${feedsDropRound ? position : Math.ceil(position / 2)}`,
        nextMatchSlot: isLast ? "away" : feedsDropRound ? "home" : position % 2 === 1 ? "home" : "away",
        loserNextMatchKey: null,
        loserNextMatchSlot: null,
        status: "upcoming",
        winnerTeamId: null
      });
    }
  }
  for (const match of winners) {
    const isWinnersFinal = match.round === winnersRounds;
    if (isWinnersFinal) {
      match.nextMatchKey = "GF-1";
      match.nextMatchSlot = "home";
      match.loserNextMatchKey = `L${losersRounds}-1`;
      match.loserNextMatchSlot = "away";
      continue;
    }
    if (match.round === 1) {
      match.loserNextMatchKey = `L1-${Math.ceil(match.position / 2)}`;
      match.loserNextMatchSlot = match.position % 2 === 1 ? "home" : "away";
    } else {
      const targetRound = 2 * (match.round - 1);
      const matchesInTargetRound = size / 2 ** (Math.ceil(targetRound / 2) + 1);
      const targetPosition = matchesInTargetRound - match.position + 1;
      match.loserNextMatchKey = `L${targetRound}-${targetPosition}`;
      match.loserNextMatchSlot = "away";
    }
  }
  const grandFinal = [
    { key: "GF-1", bracket: "grand_final", round: 1, position: 1, homeTeamId: null, awayTeamId: null, nextMatchKey: null, nextMatchSlot: null, loserNextMatchKey: null, loserNextMatchSlot: null, status: "upcoming", winnerTeamId: null },
    { key: "GF-2", bracket: "grand_final", round: 2, position: 1, homeTeamId: null, awayTeamId: null, nextMatchKey: null, nextMatchSlot: null, loserNextMatchKey: null, loserNextMatchSlot: null, status: "upcoming", winnerTeamId: null }
  ];
  return resolveByes([...winners, ...losers, ...grandFinal]);
}
function planRoundRobin(teamIds) {
  if (teamIds.length < 2) return [];
  const teams2 = [...teamIds];
  if (teams2.length % 2 === 1) teams2.push(null);
  const rounds = teams2.length - 1;
  const half = teams2.length / 2;
  const matches2 = [];
  const rotation = [...teams2];
  for (let round = 1; round <= rounds; round++) {
    let position = 1;
    for (let index = 0; index < half; index++) {
      const home = rotation[index];
      const away = rotation[rotation.length - 1 - index];
      if (home === null || away === null) continue;
      matches2.push({
        key: `RR${round}-${position}`,
        bracket: "round_robin",
        round,
        position,
        homeTeamId: round % 2 === 0 ? away : home,
        awayTeamId: round % 2 === 0 ? home : away,
        nextMatchKey: null,
        nextMatchSlot: null,
        loserNextMatchKey: null,
        loserNextMatchSlot: null,
        status: "upcoming",
        winnerTeamId: null
      });
      position++;
    }
    const fixed = rotation[0];
    const rest = rotation.slice(1);
    rest.unshift(rest.pop());
    rotation.splice(0, rotation.length, fixed, ...rest);
  }
  return matches2;
}
function planSwissFirstRound(teamIds) {
  if (teamIds.length < 2) return [];
  const half = Math.ceil(teamIds.length / 2);
  const matches2 = [];
  for (let index = 0; index < half; index++) {
    const home = teamIds[index];
    const away = teamIds[index + half] ?? null;
    matches2.push({
      key: `S1-${index + 1}`,
      bracket: "swiss",
      round: 1,
      position: index + 1,
      homeTeamId: home,
      awayTeamId: away,
      nextMatchKey: null,
      nextMatchSlot: null,
      loserNextMatchKey: null,
      loserNextMatchSlot: null,
      status: away === null ? "completed" : "upcoming",
      winnerTeamId: away === null ? home : null
    });
  }
  return matches2;
}
function pairSwissRound(standings, previousMatches, round) {
  const met = new Set(previousMatches.filter((m) => m.homeTeamId && m.awayTeamId).map((m) => pairKey(m.homeTeamId, m.awayTeamId)));
  const pool = [...standings].sort(compareStandings).map((row) => row.teamId);
  const matches2 = [];
  let position = 1;
  while (pool.length) {
    const home = pool.shift();
    let awayIndex = pool.findIndex((candidate) => !met.has(pairKey(home, candidate)));
    if (awayIndex === -1) awayIndex = pool.length ? 0 : -1;
    const away = awayIndex >= 0 ? pool.splice(awayIndex, 1)[0] : null;
    matches2.push({
      key: `S${round}-${position}`,
      bracket: "swiss",
      round,
      position,
      homeTeamId: home,
      awayTeamId: away,
      nextMatchKey: null,
      nextMatchSlot: null,
      loserNextMatchKey: null,
      loserNextMatchSlot: null,
      status: away === null ? "completed" : "upcoming",
      winnerTeamId: away === null ? home : null
    });
    position++;
  }
  return matches2;
}
function planBracket(format, teamIds) {
  switch (format) {
    case "single_elimination":
      return planSingleElimination(teamIds);
    case "double_elimination":
      return planDoubleElimination(teamIds);
    case "round_robin":
      return planRoundRobin(teamIds);
    case "swiss":
      return planSwissFirstRound(teamIds);
  }
}
function resolveByes(matches2) {
  const byKey = new Map(matches2.map((match) => [match.key, match]));
  const feedersOf = /* @__PURE__ */ new Map();
  for (const match of matches2) {
    if (!match.nextMatchKey) continue;
    feedersOf.set(match.nextMatchKey, [...feedersOf.get(match.nextMatchKey) ?? [], match]);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const match of matches2) {
      if (match.status === "completed" || match.bracket !== "winners") continue;
      const feeders = feedersOf.get(match.key) ?? [];
      if (!feeders.every((feeder) => feeder.status === "completed")) continue;
      const present = [match.homeTeamId, match.awayTeamId].filter((id10) => id10 !== null);
      if (present.length === 2) continue;
      if (present.length === 0 && match.round === 1) continue;
      match.status = "completed";
      match.winnerTeamId = present[0] ?? null;
      if (match.nextMatchKey && match.winnerTeamId !== null) {
        const next = byKey.get(match.nextMatchKey);
        if (next) {
          if (match.nextMatchSlot === "home") next.homeTeamId = match.winnerTeamId;
          else next.awayTeamId = match.winnerTeamId;
        }
      }
      changed = true;
    }
  }
  return matches2;
}
function advanceMatch(matches2, matchId, winnerTeamId, homeScore, awayScore, format) {
  const byId = new Map(matches2.map((match2) => [match2.id, match2]));
  const match = byId.get(matchId);
  if (!match) throw new Error(`Match ${matchId} not found`);
  const loserTeamId = match.homeTeamId === winnerTeamId ? match.awayTeamId : match.homeTeamId;
  const updates = [
    { id: match.id, patch: { homeScore, awayScore, winnerTeamId, status: "completed" } }
  ];
  let champion = null;
  let resetRequired = false;
  if (format === "round_robin" || format === "swiss") {
    return { updates, champion: null, resetRequired: false };
  }
  const isGrandFinal = match.bracket === "grand_final";
  if (isGrandFinal && match.round === 1 && format === "double_elimination") {
    if (winnerTeamId === match.awayTeamId) {
      resetRequired = true;
      const reset = matches2.find((other) => other.bracket === "grand_final" && other.round === 2);
      if (reset) updates.push({ id: reset.id, patch: { homeTeamId: match.homeTeamId, awayTeamId: match.awayTeamId, status: "upcoming" } });
    } else {
      champion = winnerTeamId;
    }
    return { updates, champion, resetRequired };
  }
  if (isGrandFinal && match.round === 2) {
    return { updates, champion: winnerTeamId, resetRequired: false };
  }
  if (match.nextMatchId) {
    const next = byId.get(match.nextMatchId);
    if (next) updates.push({ id: next.id, patch: match.nextMatchSlot === "home" ? { homeTeamId: winnerTeamId } : { awayTeamId: winnerTeamId } });
  } else if (match.bracket === "winners") {
    champion = winnerTeamId;
  }
  if (match.loserNextMatchId && loserTeamId) {
    const drop = byId.get(match.loserNextMatchId);
    if (drop) updates.push({ id: drop.id, patch: match.loserNextMatchSlot === "home" ? { homeTeamId: loserTeamId } : { awayTeamId: loserTeamId } });
  }
  return { updates, champion, resetRequired };
}
function computeStandings(matches2, teamIds) {
  const rows = /* @__PURE__ */ new Map();
  for (const teamId of teamIds) rows.set(teamId, { teamId, played: 0, wins: 0, losses: 0, draws: 0, scoreFor: 0, scoreAgainst: 0, points: 0, buchholz: 0 });
  const ensure = (teamId) => {
    if (!rows.has(teamId)) rows.set(teamId, { teamId, played: 0, wins: 0, losses: 0, draws: 0, scoreFor: 0, scoreAgainst: 0, points: 0, buchholz: 0 });
    return rows.get(teamId);
  };
  for (const match of matches2) {
    if (match.status !== "completed") continue;
    const byeTeamId = match.homeTeamId && !match.awayTeamId ? match.homeTeamId : !match.homeTeamId && match.awayTeamId ? match.awayTeamId : null;
    if (byeTeamId) {
      const byeTeam = ensure(byeTeamId);
      byeTeam.played++;
      byeTeam.wins++;
      byeTeam.points += 3;
      continue;
    }
    if (!match.homeTeamId || !match.awayTeamId) continue;
    const home = ensure(match.homeTeamId);
    const away = ensure(match.awayTeamId);
    home.played++;
    away.played++;
    home.scoreFor += match.homeScore;
    home.scoreAgainst += match.awayScore;
    away.scoreFor += match.awayScore;
    away.scoreAgainst += match.homeScore;
    const winner = match.winnerTeamId ?? (match.homeScore > match.awayScore ? match.homeTeamId : match.awayScore > match.homeScore ? match.awayTeamId : null);
    if (winner === match.homeTeamId) {
      home.wins++;
      away.losses++;
      home.points += 3;
    } else if (winner === match.awayTeamId) {
      away.wins++;
      home.losses++;
      away.points += 3;
    } else {
      home.draws++;
      away.draws++;
      home.points += 1;
      away.points += 1;
    }
  }
  for (const match of matches2) {
    if (match.status !== "completed" || !match.homeTeamId || !match.awayTeamId) continue;
    const home = rows.get(match.homeTeamId);
    const away = rows.get(match.awayTeamId);
    if (home && away) {
      home.buchholz += away.points;
      away.buchholz += home.points;
    }
  }
  return Array.from(rows.values()).sort(compareStandings);
}
function compareStandings(a, b) {
  return b.points - a.points || b.buchholz - a.buchholz || b.scoreFor - b.scoreAgainst - (a.scoreFor - a.scoreAgainst) || b.scoreFor - a.scoreFor || a.teamId - b.teamId;
}
function computePlacements(matches2, format, teamIds) {
  if (format === "round_robin" || format === "swiss") {
    return computeStandings(matches2, teamIds).map((row, index) => ({ teamId: row.teamId, placement: index + 1 }));
  }
  const eliminatedAt = /* @__PURE__ */ new Map();
  const order = (match) => match.bracket === "grand_final" ? 1e3 + match.round : match.bracket === "winners" ? 100 + match.round : match.round;
  let champion = null;
  for (const match of matches2) {
    if (match.status !== "completed" || !match.winnerTeamId) continue;
    const loser = match.homeTeamId === match.winnerTeamId ? match.awayTeamId : match.homeTeamId;
    const isFinalMatch = format === "single_elimination" ? !match.nextMatchId && match.bracket === "winners" : match.bracket === "grand_final";
    if (isFinalMatch) champion = match.winnerTeamId;
    if (loser && (format === "single_elimination" || match.bracket !== "winners")) {
      eliminatedAt.set(loser, Math.max(eliminatedAt.get(loser) ?? 0, order(match)));
    }
  }
  const ranked = Array.from(eliminatedAt.entries()).filter(([teamId]) => teamId !== champion).sort((a, b) => b[1] - a[1]);
  const placements = [];
  if (champion) placements.push({ teamId: champion, placement: 1 });
  let placement = 2;
  let lastDepth = null;
  let lastPlacement = 2;
  for (const [teamId, depth] of ranked) {
    if (lastDepth !== null && depth === lastDepth) placements.push({ teamId, placement: lastPlacement });
    else {
      placements.push({ teamId, placement });
      lastPlacement = placement;
      lastDepth = depth;
    }
    placement++;
  }
  return placements;
}
function pairKey(a, b) {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

// server/domain/prizes.ts
function computePrizeBreakdown(input) {
  const split = normalizePrizeSplit(input.prizeSplit);
  const entryFeeContributionCents = Math.max(0, input.entryFeeCents) * Math.max(0, input.paidRegistrations);
  const sponsorContributionCents = Math.max(0, input.sponsorContributionCents ?? 0);
  const baseCents = Math.max(0, input.prizePoolCents);
  const totalCents = baseCents + entryFeeContributionCents + sponsorContributionCents;
  const placements = split.map((sharePercent, index) => ({ placement: index + 1, sharePercent, amountCents: Math.floor(totalCents * sharePercent / 100) }));
  const distributed = placements.reduce((sum, row) => sum + row.amountCents, 0);
  if (placements[0] && split.reduce((sum, value) => sum + value, 0) >= 99.999) placements[0].amountCents += totalCents - distributed;
  return { totalCents, entryFeeContributionCents, sponsorContributionCents, baseCents, placements };
}

// server/domain/matches.ts
var isAdmin2 = (actor) => actor?.role === "admin";
var ELIMINATION_FORMATS = ["single_elimination", "double_elimination"];
var BRACKET_ORDER = { winners: 0, losers: 1, grand_final: 2, round_robin: 0, swiss: 0 };
function resolveResult(matches2, matchId, winnerTeamId, homeScore, awayScore, format) {
  const state = matches2.map((match) => ({ ...match }));
  const byId = /* @__PURE__ */ new Map();
  for (const match of state) byId.set(match.id, match);
  const merged = /* @__PURE__ */ new Map();
  const order = [];
  let champion = null;
  let resetRequired = false;
  const apply = (result) => {
    for (const update of result.updates) {
      const target = byId.get(update.id);
      if (!target) continue;
      Object.assign(target, update.patch);
      if (!merged.has(update.id)) order.push(update.id);
      merged.set(update.id, { ...merged.get(update.id) ?? {}, ...update.patch });
    }
    if (result.champion) champion = result.champion;
    if (result.resetRequired) resetRequired = true;
  };
  apply(advanceMatch(state, matchId, winnerTeamId, homeScore, awayScore, format));
  if (ELIMINATION_FORMATS.includes(format)) {
    let changed = true;
    while (changed) {
      changed = false;
      for (const match of state) {
        if (match.status !== "upcoming" || match.bracket === "grand_final") continue;
        const present = [match.homeTeamId, match.awayTeamId].filter((id10) => id10 !== null);
        if (present.length === 2) continue;
        const feeders = state.filter((other) => other.nextMatchId === match.id || other.loserNextMatchId === match.id);
        if (!feeders.length || !feeders.every((feeder) => feeder.status === "completed")) continue;
        if (present.length === 1) {
          apply(advanceMatch(state, match.id, present[0], 0, 0, format));
        } else {
          apply({ updates: [{ id: match.id, patch: { status: "completed", winnerTeamId: null } }], champion: null, resetRequired: false });
        }
        changed = true;
      }
    }
  }
  return { patches: order.map((id10) => ({ id: id10, patch: merged.get(id10) ?? {} })), champion, resetRequired, matches: state };
}
function repairDoubleEliminationLinks(plan) {
  const perRound = /* @__PURE__ */ new Map();
  for (const match of plan) if (match.bracket === "losers") perRound.set(match.round, (perRound.get(match.round) ?? 0) + 1);
  const lastRound = Math.max(0, ...Array.from(perRound.keys()));
  return plan.map((match) => {
    if (match.bracket !== "losers" || match.round === lastRound) return match;
    const current = perRound.get(match.round) ?? 0;
    const next = perRound.get(match.round + 1) ?? 0;
    if (current === next) return { ...match, nextMatchKey: `L${match.round + 1}-${match.position}`, nextMatchSlot: "home" };
    return { ...match, nextMatchKey: `L${match.round + 1}-${Math.ceil(match.position / 2)}`, nextMatchSlot: match.position % 2 === 1 ? "home" : "away" };
  });
}
function planTournamentBracket(format, teamIds) {
  const plan = planBracket(format, teamIds);
  return format === "double_elimination" ? repairDoubleEliminationLinks(plan) : plan;
}
function toBracketLike(row) {
  return {
    id: row.id,
    bracket: row.bracket,
    round: row.round,
    position: row.position,
    homeTeamId: row.homeTeamId,
    awayTeamId: row.awayTeamId,
    homeScore: row.homeScore,
    awayScore: row.awayScore,
    status: row.status,
    winnerTeamId: row.winnerTeamId,
    nextMatchId: row.nextMatchId,
    nextMatchSlot: row.nextMatchSlot,
    loserNextMatchId: row.loserNextMatchId,
    loserNextMatchSlot: row.loserNextMatchSlot
  };
}
function compareMatches(a, b) {
  return BRACKET_ORDER[a.bracket] - BRACKET_ORDER[b.bracket] || a.round - b.round || a.position - b.position;
}
function plausibleScore(matchId, bestOf2) {
  const winnerScore = Math.max(1, Math.ceil(bestOf2 / 2));
  return { winnerScore, loserScore: matchId % winnerScore };
}
function plausibleWinner(match, seedOrder2) {
  const home = match.homeTeamId;
  const away = match.awayTeamId;
  const homeSeed = seedOrder2.indexOf(home);
  const awaySeed = seedOrder2.indexOf(away);
  const favourite = homeSeed === -1 ? away : awaySeed === -1 ? home : homeSeed <= awaySeed ? home : away;
  const underdog = favourite === home ? away : home;
  return match.id % 3 === 0 ? underdog : favourite;
}
function pickNextPlayable(matches2, throughRound) {
  const ordered = [...matches2].sort(compareMatches);
  for (const match of ordered) {
    if (match.status !== "upcoming" || match.homeTeamId === null || match.awayTeamId === null) continue;
    if (throughRound !== void 0 && (match.bracket === "losers" || match.bracket === "grand_final" || match.round > throughRound)) continue;
    return match;
  }
  return null;
}
function materializePlan(plan, idBase) {
  const idByKey = /* @__PURE__ */ new Map();
  plan.forEach((match, index) => idByKey.set(match.key, idBase + index + 1));
  return plan.map((match) => ({
    id: idByKey.get(match.key),
    bracket: match.bracket,
    round: match.round,
    position: match.position,
    homeTeamId: match.homeTeamId,
    awayTeamId: match.awayTeamId,
    homeScore: 0,
    awayScore: 0,
    status: match.status,
    winnerTeamId: match.winnerTeamId,
    nextMatchId: match.nextMatchKey ? idByKey.get(match.nextMatchKey) ?? null : null,
    nextMatchSlot: match.nextMatchSlot,
    loserNextMatchId: match.loserNextMatchKey ? idByKey.get(match.loserNextMatchKey) ?? null : null,
    loserNextMatchSlot: match.loserNextMatchSlot
  }));
}
function simulateBracket(plan, format, options) {
  let matches2 = materializePlan(plan, options.idBase);
  let champion = null;
  for (let guard = 0; guard < 4096; guard++) {
    const next = pickNextPlayable(matches2, options.throughRound);
    if (!next) break;
    const winner = plausibleWinner(next, options.seedOrder);
    const { winnerScore, loserScore } = plausibleScore(next.id, options.bestOf);
    const homeScore = winner === next.homeTeamId ? winnerScore : loserScore;
    const awayScore = winner === next.awayTeamId ? winnerScore : loserScore;
    const result = resolveResult(matches2, next.id, winner, homeScore, awayScore, format);
    matches2 = result.matches;
    if (result.champion) champion = result.champion;
  }
  return { matches: matches2, champion };
}
function labelForMatch(format, match, matches2) {
  const totalRounds = matches2.reduce((max, other) => other.bracket === "winners" ? Math.max(max, other.round) : max, 0);
  return roundLabel(format, match.bracket, match.round, totalRounds || match.round);
}
function placementLabel(placement) {
  if (placement === 1) return "Champions";
  if (placement === 2) return "Runners-up";
  return `${ordinal(placement)} place`;
}
function normalizeTournament(row) {
  const tournament = camel2(row);
  tournament.prizeSplit = Array.isArray(tournament.prizeSplit) ? tournament.prizeSplit.map(Number) : [60, 30, 10];
  tournament.bestOf = [1, 3, 5, 7].includes(tournament.bestOf) ? tournament.bestOf : 1;
  return tournament;
}
async function loadTournament(tournamentId) {
  const { data, error } = await db().from("tournaments").select("*").eq("id", tournamentId).maybeSingle();
  if (error) fail(error, "Tournament lookup failed");
  if (!data) notFound("Tournament");
  return normalizeTournament(data);
}
async function findTournament(tournamentId) {
  const { data, error } = await db().from("tournaments").select("*").eq("id", tournamentId).maybeSingle();
  if (error) fail(error, "Tournament lookup failed");
  return data ? normalizeTournament(data) : null;
}
function canManageTournament(tournament, actor) {
  return Boolean(actor) && (tournament.createdBy === actor?.id || isAdmin2(actor));
}
function assertCanManage(tournament, actor) {
  if (!canManageTournament(tournament, actor)) forbidden("Only the tournament organizer or an admin can do that.");
}
function hasBracketStarted(tournament) {
  return Boolean(tournament.bracketPublishedAt) || tournament.status === "live" || tournament.status === "completed";
}
async function loadMatch(matchId) {
  const { data, error } = await db().from("matches").select("*").eq("id", matchId).maybeSingle();
  if (error) fail(error, "Match lookup failed");
  if (!data) notFound("Match");
  return camel2(data);
}
async function listMatchRows(tournamentId) {
  const { data, error } = await db().from("matches").select("*").eq("tournament_id", tournamentId);
  if (error) fail(error, "Match lookup failed");
  return camelRows(data).sort(compareMatches);
}
function mapTeamSummary(row) {
  const link = Array.isArray(row.clan_teams) ? row.clan_teams[0] : null;
  const clan = link?.clan ?? link?.clans ?? null;
  return {
    id: Number(row.id),
    name: String(row.name),
    tag: String(row.tag),
    logoUrl: row.logo_url ?? null,
    game: String(row.game ?? ""),
    wins: Number(row.wins ?? 0),
    losses: Number(row.losses ?? 0),
    clan: clan ? { id: Number(clan.id), name: String(clan.name), tag: String(clan.tag), verified: Boolean(clan.verified) } : null
  };
}
var TEAM_SUMMARY_SELECT = "id,name,tag,logo_url,game,wins,losses,clan_teams(clan:clans(id,name,tag,verified))";
async function fetchTeamSummaries(teamIds) {
  const ids = Array.from(new Set(teamIds.filter((id10) => typeof id10 === "number" && id10 > 0)));
  const result = /* @__PURE__ */ new Map();
  if (!ids.length) return result;
  const { data, error } = await db().from("teams").select(TEAM_SUMMARY_SELECT).in("id", ids);
  if (error) fail(error, "Team lookup failed");
  for (const row of data ?? []) result.set(Number(row.id), mapTeamSummary(row));
  return result;
}
async function teamMemberIds(teamIds) {
  const ids = Array.from(new Set(teamIds.filter((id10) => id10 > 0)));
  const result = /* @__PURE__ */ new Map();
  if (!ids.length) return /* @__PURE__ */ new Map();
  const [members, teams2] = await Promise.all([
    db().from("team_members").select("team_id,user_id").in("team_id", ids),
    db().from("teams").select("id,owner_id,captain_id").in("id", ids)
  ]);
  if (members.error) fail(members.error, "Team roster lookup failed");
  if (teams2.error) fail(teams2.error, "Team lookup failed");
  const add = (teamId, userId) => {
    if (!userId) return;
    if (!result.has(teamId)) result.set(teamId, /* @__PURE__ */ new Set());
    result.get(teamId)?.add(userId);
  };
  for (const row of members.data ?? []) add(Number(row.team_id), Number(row.user_id));
  for (const row of teams2.data ?? []) {
    add(Number(row.id), row.owner_id ? Number(row.owner_id) : null);
    add(Number(row.id), row.captain_id ? Number(row.captain_id) : null);
  }
  const out = /* @__PURE__ */ new Map();
  result.forEach((users2, teamId) => out.set(teamId, Array.from(users2)));
  return out;
}
async function notifyTeams(teamIds, kind, title, body, href) {
  try {
    const rosters = await teamMemberIds(teamIds);
    const userIds = /* @__PURE__ */ new Set();
    rosters.forEach((users2) => users2.forEach((id10) => userIds.add(id10)));
    await notify(Array.from(userIds).map((userId) => ({ userId, kind, title, body, href })));
  } catch (error) {
    console.warn("[Notifications] team notification failed:", error instanceof Error ? error.message : error);
  }
}
async function adminUserIds() {
  const { data, error } = await db().from("users").select("id").eq("role", "admin");
  if (error) fail(error, "Admin lookup failed");
  return (data ?? []).map((row) => Number(row.id));
}
async function userTeamRoles(userId) {
  const [members, owned] = await Promise.all([
    db().from("team_members").select("team_id,role").eq("user_id", userId),
    db().from("teams").select("id,owner_id,captain_id").or(`owner_id.eq.${userId},captain_id.eq.${userId}`)
  ]);
  if (members.error) fail(members.error, "Team membership lookup failed");
  if (owned.error) fail(owned.error, "Team lookup failed");
  const member = /* @__PURE__ */ new Set();
  const captain = /* @__PURE__ */ new Set();
  for (const row of members.data ?? []) {
    member.add(Number(row.team_id));
    if (row.role === "captain") captain.add(Number(row.team_id));
  }
  for (const row of owned.data ?? []) {
    member.add(Number(row.id));
    captain.add(Number(row.id));
  }
  return { memberTeamIds: Array.from(member), captainTeamIds: Array.from(captain) };
}
async function assertTeamCaptain(teamId, actor, message = "Only the team owner or captain can do that.") {
  if (isAdmin2(actor)) return;
  const roles = await userTeamRoles(actor.id);
  if (!roles.captainTeamIds.includes(teamId)) forbidden(message);
}
async function assertTeamMember(teamId, actor, message = "You are not a member of that team.") {
  if (isAdmin2(actor)) return;
  const roles = await userTeamRoles(actor.id);
  if (!roles.memberTeamIds.includes(teamId)) forbidden(message);
}
async function countPaidRegistrations(tournamentId) {
  const { count: count2, error } = await db().from("payments").select("id", { count: "exact", head: true }).eq("tournament_id", tournamentId).eq("kind", "entry_fee").eq("status", "succeeded");
  if (error) fail(error, "Payment count failed");
  return count2 ?? 0;
}
function breakdownFor(tournament, paidRegistrations) {
  return computePrizeBreakdown({ prizePoolCents: tournament.prizePoolCents, entryFeeCents: tournament.entryFeeCents, paidRegistrations, sponsorContributionCents: tournament.sponsorContributionCents, prizeSplit: tournament.prizeSplit });
}
async function attachTeams(rows, format) {
  const teams2 = await fetchTeamSummaries(rows.flatMap((row) => [row.homeTeamId, row.awayTeamId]));
  return rows.map((row) => ({ ...row, roundLabel: labelForMatch(format, row, rows), homeTeam: row.homeTeamId ? teams2.get(row.homeTeamId) ?? null : null, awayTeam: row.awayTeamId ? teams2.get(row.awayTeamId) ?? null : null }));
}
async function bumpTeamRecord(teamId, field) {
  if (!teamId) return;
  const { data, error } = await db().from("teams").select(field).eq("id", teamId).maybeSingle();
  if (error || !data) return;
  const current = Number(data[field] ?? 0);
  await db().from("teams").update({ [field]: current + 1 }).eq("id", teamId);
}
async function completeTournament(tournament, matches2) {
  const client = db();
  const { error: statusError } = await client.from("tournaments").update({ status: "completed" }).eq("id", tournament.id);
  if (statusError) fail(statusError, "Tournament completion failed");
  const teamIds = Array.from(new Set(matches2.flatMap((match) => [match.homeTeamId, match.awayTeamId]).filter((id10) => id10 !== null)));
  const placements = computePlacements(matches2, tournament.format, teamIds);
  const breakdown = breakdownFor(tournament, await countPaidRegistrations(tournament.id));
  const placed = [];
  for (let index = 0; index < placements.length; index++) {
    const share = breakdown.placements[index];
    if (!share) break;
    const entry = placements[index];
    const rank = index + 1;
    const { error } = await client.from("prize_payouts").upsert({ tournament_id: tournament.id, team_id: entry.teamId, placement: rank, share_percent: share.sharePercent, amount_cents: share.amountCents, status: "pending" }, { onConflict: "tournament_id,placement" });
    if (error) fail(error, "Prize payout upsert failed");
    placed.push({ teamId: entry.teamId, placement: rank, amountCents: share.amountCents });
  }
  if (placed.length) {
    const { data: links, error: linkError } = await client.from("clan_teams").select("clan_id,team_id").in("team_id", placed.map((row) => row.teamId));
    if (linkError) fail(linkError, "Clan lookup failed");
    for (const link of links ?? []) {
      const entry = placed.find((row) => row.teamId === Number(link.team_id));
      if (!entry) continue;
      const clanId = Number(link.clan_id);
      await client.from("clan_achievements").insert({ clan_id: clanId, tournament_id: tournament.id, team_id: entry.teamId, title: `${tournament.name} \u2014 ${placementLabel(entry.placement)}`, placement: entry.placement, prize_cents: entry.amountCents, achieved_at: (/* @__PURE__ */ new Date()).toISOString() });
      const { data: clan } = await client.from("clans").select("trophies,prize_earnings_cents").eq("id", clanId).maybeSingle();
      if (clan) await client.from("clans").update({ trophies: Number(clan.trophies ?? 0) + (entry.placement === 1 ? 1 : 0), prize_earnings_cents: Number(clan.prize_earnings_cents ?? 0) + entry.amountCents }).eq("id", clanId);
    }
    for (const entry of placed) {
      await notifyTeams([entry.teamId], "payout", `${placementLabel(entry.placement)} \u2014 ${tournament.name}`, entry.amountCents > 0 ? `Your team placed ${ordinal(entry.placement)}. A prize payout is pending.` : `Your team placed ${ordinal(entry.placement)}.`, `/tournaments/${tournament.id}`);
    }
  }
  return placed;
}
async function finalizeMatchResult(input) {
  const client = db();
  const match = await loadMatch(input.matchId);
  if (match.status === "completed") badRequest("This match is already completed.");
  if (match.homeTeamId === null || match.awayTeamId === null) badRequest("Both teams must be assigned before a result can be recorded.");
  if (input.winnerTeamId !== match.homeTeamId && input.winnerTeamId !== match.awayTeamId) badRequest("The winner must be one of the teams in this match.");
  if (input.homeScore < 0 || input.awayScore < 0) badRequest("Scores cannot be negative.");
  const tournament = await loadTournament(match.tournamentId);
  const rows = await listMatchRows(match.tournamentId);
  const result = resolveResult(rows.map(toBracketLike), match.id, input.winnerTeamId, input.homeScore, input.awayScore, tournament.format);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  for (const { id: id10, patch } of result.patches) {
    const row = snake(patch);
    if (patch.status === "completed") row.completed_at = now;
    const { error } = await client.from("matches").update(row).eq("id", id10);
    if (error) fail(error, "Match update failed");
  }
  const loserTeamId = input.winnerTeamId === match.homeTeamId ? match.awayTeamId : match.homeTeamId;
  await bumpTeamRecord(input.winnerTeamId, "wins");
  await bumpTeamRecord(loserTeamId, "losses");
  const finished = Boolean(result.champion) || tournament.format === "round_robin" && result.matches.every((row) => row.status === "completed");
  const placements = finished ? await completeTournament(tournament, result.matches) : [];
  return { matchId: match.id, winnerTeamId: input.winnerTeamId, champion: result.champion ?? placements[0]?.teamId ?? null, resetRequired: result.resetRequired, tournamentCompleted: finished, placements };
}
async function listTournamentMatches(tournamentId) {
  const tournament = await findTournament(tournamentId);
  if (!tournament) return [];
  return attachTeams(await listMatchRows(tournamentId), tournament.format);
}
async function getMatchDetail(matchId, actor) {
  const match = await loadMatch(matchId);
  const tournament = await loadTournament(match.tournamentId);
  const [rows, reportsResult, disputesResult] = await Promise.all([
    listMatchRows(match.tournamentId),
    db().from("match_reports").select("*").eq("match_id", matchId).order("created_at", { ascending: true }),
    db().from("disputes").select("*").eq("match_id", matchId).order("created_at", { ascending: false })
  ]);
  if (reportsResult.error) fail(reportsResult.error, "Report lookup failed");
  if (disputesResult.error) fail(disputesResult.error, "Dispute lookup failed");
  const [view] = await attachTeams([match], tournament.format);
  const reports = camelRows(reportsResult.data);
  const disputes2 = camelRows(disputesResult.data);
  let viewer = null;
  if (actor) {
    const roles = await userTeamRoles(actor.id);
    const myTeamId = [match.homeTeamId, match.awayTeamId].find((id10) => id10 !== null && roles.memberTeamIds.includes(id10)) ?? null;
    const opponentPending = reports.find((report) => report.status === "waiting_confirmation" && report.teamId !== myTeamId) ?? null;
    const minePending = reports.some((report) => report.status === "waiting_confirmation" && report.teamId === myTeamId);
    const reportable = match.status === "upcoming" || match.status === "live" || match.status === "waiting";
    viewer = {
      myTeamId,
      canReport: myTeamId !== null && reportable && !minePending,
      canConfirm: myTeamId !== null && reportable && Boolean(opponentPending),
      canManage: canManageTournament(tournament, actor),
      pendingReport: myTeamId !== null ? opponentPending : null
    };
  }
  return {
    ...view,
    roundLabel: labelForMatch(tournament.format, match, rows),
    tournament: { id: tournament.id, name: tournament.name, game: tournament.game, format: tournament.format, bestOf: tournament.bestOf, streamUrl: tournament.streamUrl, status: tournament.status, createdBy: tournament.createdBy },
    reports,
    disputes: disputes2,
    viewer
  };
}
function scoresFor(match, teamId, scoreFor, scoreAgainst) {
  return teamId === match.homeTeamId ? { homeScore: scoreFor, awayScore: scoreAgainst } : { homeScore: scoreAgainst, awayScore: scoreFor };
}
function assertSeriesScore(bestOf2, scoreFor, scoreAgainst) {
  if (scoreFor === scoreAgainst) badRequest("A series cannot end in a tie. Report the deciding score.");
  if (bestOf2 <= 1) return;
  const needed = Math.floor(bestOf2 / 2) + 1;
  if (Math.max(scoreFor, scoreAgainst) !== needed) badRequest(`This is a best of ${bestOf2}: the winner's score must be ${needed}.`);
}
async function settleReport(reportId, patch) {
  const { data, error } = await db().from("match_reports").update(patch).eq("id", reportId).eq("status", "waiting_confirmation").select("id");
  if (error) fail(error, "Report update failed");
  if (!data?.length) badRequest("This result has already been handled. Refresh the page.");
}
async function submitReport(actor, input) {
  const client = db();
  const match = await loadMatch(input.matchId);
  if (match.status === "completed") badRequest("This match is already completed.");
  if (match.status === "disputed") badRequest("This match is under dispute. Wait for an admin ruling.");
  if (input.teamId !== match.homeTeamId && input.teamId !== match.awayTeamId) badRequest("That team is not playing in this match.");
  if (match.homeTeamId === null || match.awayTeamId === null) badRequest("The opponent has not been decided yet.");
  assertSeriesScore(Number(match.bestOf ?? 1), input.scoreFor, input.scoreAgainst);
  await assertTeamMember(input.teamId, actor, "Only members of the reporting team can submit its result.");
  const opponentTeamId = input.teamId === match.homeTeamId ? match.awayTeamId : match.homeTeamId;
  const tournament = await loadTournament(match.tournamentId);
  const { data: existing, error: existingError } = await client.from("match_reports").select("*").eq("match_id", match.id).eq("status", "waiting_confirmation");
  if (existingError) fail(existingError, "Report lookup failed");
  const pending = camelRows(existing);
  if (pending.some((report) => report.teamId === input.teamId)) badRequest("Your team already submitted a result for this match. Wait for the opponent to confirm.");
  const opponentReport = pending.find((report) => report.teamId === opponentTeamId) ?? null;
  const base = { match_id: match.id, submitted_by: actor.id, team_id: input.teamId, opponent_team_id: opponentTeamId, score_for: input.scoreFor, score_against: input.scoreAgainst, screenshot_url: clean(input.screenshotUrl), notes: clean(input.notes) };
  const href = `/matches/${match.id}`;
  if (opponentReport) {
    const consistent = Number(opponentReport.scoreFor) === input.scoreAgainst && Number(opponentReport.scoreAgainst) === input.scoreFor;
    if (consistent) {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      await settleReport(opponentReport.id, { status: "confirmed", confirmed_by: actor.id, confirmed_at: now });
      const { data: data3, error: error3 } = await client.from("match_reports").insert({ ...base, status: "confirmed", confirmed_by: actor.id, confirmed_at: now }).select().single();
      if (error3) fail(error3, "Report submission failed");
      const scores = scoresFor(match, input.teamId, input.scoreFor, input.scoreAgainst);
      const winnerTeamId = scores.homeScore > scores.awayScore ? match.homeTeamId : match.awayTeamId;
      await finalizeMatchResult({ matchId: match.id, winnerTeamId, homeScore: scores.homeScore, awayScore: scores.awayScore, actorUserId: actor.id, source: "confirmed" });
      await notifyTeams([opponentTeamId, input.teamId], "result", `Result confirmed \u2014 ${tournament.name}`, `Both teams reported ${scores.homeScore}-${scores.awayScore}. The bracket has advanced.`, href);
      return camel2(data3);
    }
    await settleReport(opponentReport.id, { status: "disputed" });
    const { data: data2, error: error2 } = await client.from("match_reports").insert({ ...base, status: "disputed" }).select().single();
    if (error2) fail(error2, "Report submission failed");
    await client.from("matches").update({ status: "disputed" }).eq("id", match.id);
    const { data: openDisputes } = await client.from("disputes").select("id").eq("match_id", match.id).in("status", ["open", "under_review"]);
    if (!openDisputes?.length) {
      await client.from("disputes").insert({ match_id: match.id, opened_by: actor.id, reason: "Conflicting score reports", status: "open" });
      await notifyDisputeReviewers(tournament, match.id, "Conflicting score reports");
    }
    await notifyTeams([opponentTeamId], "result", `Conflicting result \u2014 ${tournament.name}`, `The opponent reported ${input.scoreFor}-${input.scoreAgainst}, which conflicts with your report. An admin will review the match.`, href);
    return camel2(data2);
  }
  const { data, error } = await client.from("match_reports").insert({ ...base, status: "waiting_confirmation" }).select().single();
  if (error) fail(error, "Report submission failed");
  const { error: matchError } = await client.from("matches").update({ status: "waiting" }).eq("id", match.id);
  if (matchError) fail(matchError, "Match status update failed");
  await notifyTeams([opponentTeamId], "result", `Result reported \u2014 ${tournament.name}`, `The opponent reported ${input.scoreFor}-${input.scoreAgainst}. Confirm or dispute the result.`, href);
  return camel2(data);
}
async function confirmReport(actor, matchId) {
  const client = db();
  const match = await loadMatch(matchId);
  if (match.status === "completed") badRequest("This match is already completed.");
  if (match.status === "disputed") badRequest("This match is under dispute. Wait for an admin ruling.");
  const { data, error } = await client.from("match_reports").select("*").eq("match_id", matchId).eq("status", "waiting_confirmation").order("created_at", { ascending: false });
  if (error) fail(error, "Report lookup failed");
  const pending = camelRows(data);
  if (!pending.length) badRequest("There is no result waiting for confirmation.");
  const roles = await userTeamRoles(actor.id);
  const report = pending.find((item) => item.opponentTeamId && roles.memberTeamIds.includes(Number(item.opponentTeamId))) ?? (isAdmin2(actor) ? pending[0] : null);
  if (!report) forbidden("Only the opposing team can confirm this result.");
  const now = (/* @__PURE__ */ new Date()).toISOString();
  await settleReport(report.id, { status: "confirmed", confirmed_by: actor.id, confirmed_at: now });
  const scores = scoresFor(match, Number(report.teamId), Number(report.scoreFor), Number(report.scoreAgainst));
  const winnerTeamId = scores.homeScore > scores.awayScore ? match.homeTeamId : match.awayTeamId;
  const result = await finalizeMatchResult({ matchId, winnerTeamId, homeScore: scores.homeScore, awayScore: scores.awayScore, actorUserId: actor.id, source: "confirmed" });
  const tournament = await loadTournament(match.tournamentId);
  await notifyTeams([Number(report.teamId)], "result", `Result confirmed \u2014 ${tournament.name}`, `The opponent confirmed ${report.scoreFor}-${report.scoreAgainst}. The bracket has advanced.`, `/matches/${matchId}`);
  return result;
}
async function setMatchLive(actor, matchId) {
  const match = await loadMatch(matchId);
  const tournament = await loadTournament(match.tournamentId);
  assertCanManage(tournament, actor);
  if (match.status === "completed") badRequest("This match is already completed.");
  if (match.homeTeamId === null || match.awayTeamId === null) badRequest("Both teams must be assigned before the match goes live.");
  const { data, error } = await db().from("matches").update({ status: "live" }).eq("id", matchId).select().single();
  if (error) fail(error, "Match update failed");
  await notifyTeams([match.homeTeamId, match.awayTeamId], "match_start", `Match live \u2014 ${tournament.name}`, `Your ${labelForMatch(tournament.format, match, await listMatchRows(match.tournamentId)).toLowerCase()} match is live now.`, `/matches/${matchId}`);
  return camel2(data);
}
async function scheduleMatch2(actor, input) {
  const match = await loadMatch(input.matchId);
  const tournament = await loadTournament(match.tournamentId);
  assertCanManage(tournament, actor);
  if (match.status === "completed") badRequest("Completed matches cannot be rescheduled.");
  const patch = { scheduled_at: input.scheduledAt.toISOString() };
  if (input.streamUrl !== void 0) patch.stream_url = clean(input.streamUrl);
  const { data, error } = await db().from("matches").update(patch).eq("id", input.matchId).select().single();
  if (error) fail(error, "Match update failed");
  if (match.homeTeamId && match.awayTeamId) await notifyTeams([match.homeTeamId, match.awayTeamId], "match_start", `Match scheduled \u2014 ${tournament.name}`, `Your match is scheduled for ${input.scheduledAt.toUTCString()}.`, `/matches/${input.matchId}`);
  return camel2(data);
}
async function notifyDisputeReviewers(tournament, matchId, reason) {
  try {
    const admins = await adminUserIds();
    const recipients = Array.from(/* @__PURE__ */ new Set([tournament.createdBy, ...admins]));
    await notify(recipients.map((userId) => ({ userId, kind: "dispute", title: `Dispute opened \u2014 ${tournament.name}`, body: reason, href: `/admin/disputes` })));
  } catch (error) {
    console.warn("[Notifications] dispute notification failed:", error instanceof Error ? error.message : error);
  }
}
async function openDispute(actor, input) {
  const client = db();
  const match = await loadMatch(input.matchId);
  if (match.status === "completed" && !isAdmin2(actor)) badRequest("Completed matches can only be disputed through an admin.");
  const tournament = await loadTournament(match.tournamentId);
  if (!isAdmin2(actor) && !canManageTournament(tournament, actor)) {
    const roles = await userTeamRoles(actor.id);
    const involved = [match.homeTeamId, match.awayTeamId].some((id10) => id10 !== null && roles.memberTeamIds.includes(id10));
    if (!involved) forbidden("Only teams playing this match can open a dispute.");
  }
  const { data: current, error: currentError } = await client.from("disputes").select("id").eq("match_id", match.id).in("status", ["open", "under_review"]).limit(1);
  if (currentError) fail(currentError, "Dispute lookup failed");
  if (current?.length) badRequest("This match already has an open dispute. An admin will rule on it.");
  const { data, error } = await client.from("disputes").insert({ match_id: match.id, opened_by: actor.id, reason: input.reason.trim(), status: "open" }).select().single();
  if (isDuplicate(error)) badRequest("This match already has an open dispute. An admin will rule on it.");
  if (error) fail(error, "Dispute creation failed");
  if (match.status !== "completed") {
    const { error: matchError } = await client.from("matches").update({ status: "disputed" }).eq("id", match.id);
    if (matchError) fail(matchError, "Dispute match update failed");
  }
  await notifyDisputeReviewers(tournament, match.id, input.reason.trim());
  return camel2(data);
}
async function decorateDisputes2(rows) {
  const disputes2 = camelRows(rows);
  if (!disputes2.length) return [];
  const matchIds = Array.from(new Set(disputes2.map((dispute) => Number(dispute.matchId))));
  const { data: matchRows, error } = await db().from("matches").select("*, tournament:tournaments(id,name,game,format)").in("id", matchIds);
  if (error) fail(error, "Match lookup failed");
  const matches2 = /* @__PURE__ */ new Map();
  for (const row of matchRows ?? []) matches2.set(Number(row.id), camel2(row));
  const teams2 = await fetchTeamSummaries(Array.from(matches2.values()).flatMap((match) => [match.homeTeamId, match.awayTeamId]));
  return disputes2.map((dispute) => {
    const match = matches2.get(Number(dispute.matchId)) ?? null;
    return {
      ...dispute,
      match: match ? { id: match.id, tournamentId: match.tournamentId, bracket: match.bracket, round: match.round, position: match.position, status: match.status, homeScore: match.homeScore, awayScore: match.awayScore, homeTeam: match.homeTeamId ? teams2.get(match.homeTeamId) ?? null : null, awayTeam: match.awayTeamId ? teams2.get(match.awayTeamId) ?? null : null } : null,
      tournament: match?.tournament ?? null
    };
  });
}
async function listOpenDisputes() {
  const { data, error } = await db().from("disputes").select("*").in("status", ["open", "under_review"]).order("created_at", { ascending: false });
  if (error) fail(error, "Dispute lookup failed");
  return decorateDisputes2(data ?? []);
}
async function listMyDisputes(actor) {
  const roles = await userTeamRoles(actor.id);
  if (!roles.memberTeamIds.length) return [];
  const teamList = roles.memberTeamIds.join(",");
  const { data: matchRows, error: matchError } = await db().from("matches").select("id").or(`home_team_id.in.(${teamList}),away_team_id.in.(${teamList})`);
  if (matchError) fail(matchError, "Match lookup failed");
  const matchIds = (matchRows ?? []).map((row) => Number(row.id));
  if (!matchIds.length) return [];
  const { data, error } = await db().from("disputes").select("*").in("match_id", matchIds).order("created_at", { ascending: false });
  if (error) fail(error, "Dispute lookup failed");
  return decorateDisputes2(data ?? []);
}
async function resolveDispute(actor, input) {
  const client = db();
  const { data: existing, error: lookupError } = await client.from("disputes").select("*").eq("id", input.disputeId).maybeSingle();
  if (lookupError) fail(lookupError, "Dispute lookup failed");
  if (!existing) notFound("Dispute");
  if (existing.status === "resolved") badRequest("This dispute has already been resolved.");
  const match = await loadMatch(Number(existing.match_id));
  if (input.winnerTeamId !== match.homeTeamId && input.winnerTeamId !== match.awayTeamId) badRequest("The winner must be one of the teams in this match.");
  const { data, error } = await client.from("disputes").update({ status: "resolved", winner_team_id: input.winnerTeamId, admin_decision: input.adminDecision.trim(), resolved_by: actor.id, resolved_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", input.disputeId).neq("status", "resolved").select().maybeSingle();
  if (error) fail(error, "Dispute resolution failed");
  if (!data) badRequest("This dispute has already been resolved.");
  const { error: siblingError } = await client.from("disputes").update({ status: "resolved", winner_team_id: input.winnerTeamId, admin_decision: input.adminDecision.trim(), resolved_by: actor.id, resolved_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("match_id", match.id).neq("status", "resolved");
  if (siblingError) fail(siblingError, "Dispute resolution failed");
  if (match.status !== "completed") {
    const { data: reports } = await client.from("match_reports").select("*").eq("match_id", match.id).eq("team_id", input.winnerTeamId).order("created_at", { ascending: false }).limit(1);
    const winnerReport = reports?.[0] ? camel2(reports[0]) : null;
    const scores = winnerReport ? scoresFor(match, input.winnerTeamId, Number(winnerReport.scoreFor), Number(winnerReport.scoreAgainst)) : scoresFor(match, input.winnerTeamId, 1, 0);
    if (input.winnerTeamId === match.homeTeamId && scores.homeScore <= scores.awayScore || input.winnerTeamId === match.awayTeamId && scores.awayScore <= scores.homeScore) {
      Object.assign(scores, scoresFor(match, input.winnerTeamId, 1, 0));
    }
    await finalizeMatchResult({ matchId: match.id, winnerTeamId: input.winnerTeamId, homeScore: scores.homeScore, awayScore: scores.awayScore, actorUserId: actor.id, source: "admin" });
  }
  await client.from("match_reports").update({ status: "admin_resolved" }).eq("match_id", match.id).in("status", ["waiting_confirmation", "disputed", "submitted"]);
  const tournament = await loadTournament(match.tournamentId);
  const teams2 = [match.homeTeamId, match.awayTeamId].filter((id10) => id10 !== null);
  await notifyTeams(teams2, "admin_decision", `Dispute resolved \u2014 ${tournament.name}`, input.adminDecision.trim(), `/matches/${match.id}`);
  return camel2(data);
}

// server/domain/tournaments.ts
var STATUS_FLOW = {
  draft: ["registration", "cancelled"],
  registration: ["checkin", "cancelled"],
  checkin: ["live", "cancelled"],
  live: ["completed", "cancelled"],
  completed: ["cancelled"],
  cancelled: []
};
var ACTIVE_REGISTRATION = ["confirmed", "checked_in"];
var ROUND_GAP_MS = 75 * 60 * 1e3;
function sortTournaments(rows) {
  const rank = (row) => row.status === "live" ? 0 : row.status === "completed" || row.status === "cancelled" ? 2 : 1;
  return [...rows].sort((a, b) => {
    const diff = rank(a) - rank(b);
    if (diff) return diff;
    return rank(a) === 2 ? b.startsAt.getTime() - a.startsAt.getTime() : a.startsAt.getTime() - b.startsAt.getTime();
  });
}
function matchesGame(value, filter) {
  if (!filter) return true;
  const wanted = gameSlugFor(filter);
  const actual = gameSlugFor(value);
  if (wanted && actual) return wanted === actual;
  return value.trim().toLowerCase() === filter.trim().toLowerCase();
}
function sameGame(a, b) {
  return matchesGame(a, b);
}
function scheduledFor(startsAt, round) {
  return new Date(startsAt.getTime() + (round - 1) * ROUND_GAP_MS).toISOString();
}
var seedId = {
  user: (key) => seedUsers.findIndex((user) => user.key === key) + 1,
  clan: (key) => key ? seedClans.findIndex((clan) => clan.key === key) + 1 : 0,
  team: (key) => seedTeams.findIndex((team) => team.key === key) + 1,
  tournament: (key) => seedTournaments.findIndex((tournament) => tournament.key === key) + 1
};
function seedTeamSummary(teamId) {
  const team = seedTeams[teamId - 1];
  if (!team) return null;
  const clan = team.clanKey ? seedClans[seedId.clan(team.clanKey) - 1] : null;
  return { id: teamId, name: team.name, tag: team.tag, logoUrl: null, game: team.game, wins: team.wins, losses: team.losses, clan: clan ? { id: seedId.clan(team.clanKey), name: clan.name, tag: clan.tag, verified: clan.verified } : null };
}
function seedTournamentRow(seed, index) {
  const startsAt = new Date(seed.startsAt);
  const started = seed.status === "live" || seed.status === "completed";
  return {
    id: index + 1,
    name: seed.name,
    game: seed.game,
    format: seed.format,
    status: seed.status,
    startsAt,
    registrationClosesAt: new Date(seed.registrationClosesAt),
    checkinOpensAt: new Date(seed.checkinOpensAt),
    prizePoolCents: seed.prizePoolCents,
    entryFeeCents: seed.entryFeeCents,
    maxTeams: seed.maxTeams,
    rules: seed.rules,
    sponsorName: seed.sponsorName,
    streamUrl: seed.streamUrl,
    clanEligible: seed.clanEligible,
    createdBy: seedId.user(seed.createdByKey),
    description: seed.description,
    bannerUrl: null,
    bestOf: seed.bestOf,
    prizeSplit: [60, 30, 10],
    sponsorContributionCents: seed.sponsorContributionCents,
    region: seed.region,
    discordUrl: null,
    bracketPublishedAt: started ? startsAt : null,
    createdAt: new Date(startsAt.getTime() - 20 * 24 * 60 * 60 * 1e3),
    updatedAt: startsAt
  };
}
function seedOrganizer(seed) {
  const user = seedUsers[seedId.user(seed.createdByKey) - 1];
  return { id: seedId.user(seed.createdByKey), name: user?.name ?? null };
}
function seedTeamIds(seed) {
  return seed.registeredTeamKeys.map((key) => seedId.team(key)).filter((id10) => id10 > 0);
}
var seedMatchCache = /* @__PURE__ */ new Map();
function seedBracket(tournamentId) {
  const cached = seedMatchCache.get(tournamentId);
  if (cached) return cached;
  const seed = seedTournaments[tournamentId - 1];
  if (!seed || seed.status !== "live" && seed.status !== "completed") return [];
  const teamIds = seedTeamIds(seed);
  const plan = planTournamentBracket(seed.format, teamIds);
  const { matches: matches2 } = simulateBracket(plan, seed.format, { idBase: tournamentId * 100, seedOrder: teamIds, bestOf: seed.bestOf, throughRound: seed.status === "live" ? 1 : void 0 });
  seedMatchCache.set(tournamentId, matches2);
  return matches2;
}
function seedMatchViews(tournamentId) {
  const seed = seedTournaments[tournamentId - 1];
  if (!seed) return [];
  const startsAt = new Date(seed.startsAt);
  const bracket = seedBracket(tournamentId);
  const rows = bracket.map((match) => ({
    ...match,
    tournamentId,
    scheduledAt: new Date(scheduledFor(startsAt, match.round)),
    bestOf: seed.bestOf,
    streamUrl: seed.streamUrl,
    completedAt: match.status === "completed" ? new Date(startsAt.getTime() + match.round * ROUND_GAP_MS) : null,
    createdAt: startsAt,
    updatedAt: startsAt
  }));
  return rows.map((row) => ({ ...row, roundLabel: labelForMatch(seed.format, row, rows), homeTeam: row.homeTeamId ? seedTeamSummary(row.homeTeamId) : null, awayTeam: row.awayTeamId ? seedTeamSummary(row.awayTeamId) : null }));
}
function seedTournamentListItem(index) {
  const seed = seedTournaments[index];
  const row = seedTournamentRow(seed, index);
  const teamIds = seedTeamIds(seed);
  const started = seed.status === "live" || seed.status === "completed";
  return {
    ...row,
    gameSlug: gameSlugFor(seed.game),
    registeredCount: teamIds.length,
    checkedInCount: started ? teamIds.length : 0,
    organizer: seedOrganizer(seed),
    prizeBreakdown: breakdownFor(row, seed.entryFeeCents > 0 ? teamIds.length : 0)
  };
}
function seedTournamentList(filters = {}) {
  const rows = seedTournaments.map((_, index) => seedTournamentListItem(index)).filter((row) => {
    if (row.status === "draft") return false;
    if (filters.status && row.status !== filters.status) return false;
    if (filters.format && row.format !== filters.format) return false;
    if (!matchesGame(row.game, filters.game)) return false;
    if (filters.search && !row.name.toLowerCase().includes(filters.search.toLowerCase())) return false;
    return true;
  });
  return sortTournaments(rows).slice(0, filters.limit ?? 50);
}
function seedRegistrations(tournamentId) {
  const seed = seedTournaments[tournamentId - 1];
  if (!seed) return [];
  const started = seed.status === "live" || seed.status === "completed";
  const startsAt = new Date(seed.startsAt);
  return seedTeamIds(seed).map((teamId, index) => ({
    id: tournamentId * 100 + index + 1,
    tournamentId,
    teamId,
    registeredBy: seedId.user(seedTeams[teamId - 1]?.ownerKey ?? ""),
    status: started ? "checked_in" : "confirmed",
    seed: index + 1,
    checkedInAt: started ? new Date(seed.checkinOpensAt) : null,
    acceptedRulesAt: new Date(seed.registrationClosesAt),
    paymentId: null,
    createdAt: new Date(startsAt.getTime() - 10 * 24 * 60 * 60 * 1e3),
    updatedAt: startsAt,
    team: seedTeamSummary(teamId)
  }));
}
function seedPayouts(tournamentId, item) {
  const seed = seedTournaments[tournamentId - 1];
  if (!seed || seed.status !== "completed") return [];
  const bracket = seedBracket(tournamentId);
  const placements = computePlacements(bracket, seed.format, seedTeamIds(seed));
  return placements.slice(0, item.prizeBreakdown.placements.length).map((entry, index) => {
    const share = item.prizeBreakdown.placements[index];
    return { id: tournamentId * 10 + index + 1, tournamentId, teamId: entry.teamId, placement: index + 1, sharePercent: share.sharePercent, amountCents: share.amountCents, status: "paid", paidAt: new Date(seed.startsAt), createdAt: new Date(seed.startsAt), updatedAt: new Date(seed.startsAt), team: seedTeamSummary(entry.teamId) };
  });
}
function seedTournamentDetail(tournamentId, actor) {
  const index = tournamentId - 1;
  if (!seedTournaments[index]) return null;
  const item = seedTournamentListItem(index);
  const bracket = seedBracket(tournamentId);
  return {
    ...item,
    registrations: seedRegistrations(tournamentId),
    announcements: [],
    prize: item.prizeBreakdown,
    payouts: seedPayouts(tournamentId, item),
    matchSummary: { total: bracket.length, completed: bracket.filter((match) => match.status === "completed").length, live: bracket.filter((match) => match.status === "live").length },
    viewer: actor ? { eligibleTeams: [], registration: null, canManage: isAdmin2(actor) } : null
  };
}
function seedStandings(tournamentId) {
  const seed = seedTournaments[tournamentId - 1];
  if (!seed) return null;
  const bracket = seedBracket(tournamentId);
  const teamIds = seedTeamIds(seed);
  return buildStandings({ id: tournamentId, format: seed.format, status: seed.status }, bracket, teamIds, (id10) => seedTeamSummary(id10));
}
function buildStandings(tournament, bracket, teamIds, lookup) {
  const isTable = tournament.format === "round_robin" || tournament.format === "swiss";
  const standings = isTable ? computeStandings(bracket, teamIds).map((row, index) => ({ ...row, rank: index + 1, team: lookup(row.teamId) })) : [];
  const placements = tournament.status === "completed" ? computePlacements(bracket, tournament.format, teamIds).map((entry) => ({ ...entry, team: lookup(entry.teamId) })) : [];
  return { tournamentId: tournament.id, format: tournament.format, status: tournament.status, standings, placements };
}
async function countsFor(tournamentIds) {
  const registered = /* @__PURE__ */ new Map();
  const checkedIn = /* @__PURE__ */ new Map();
  const paid = /* @__PURE__ */ new Map();
  if (!tournamentIds.length) return { registered, checkedIn, paid };
  const [registrations, payments] = await Promise.all([
    db().from("tournament_registrations").select("tournament_id,status").in("tournament_id", tournamentIds).in("status", ACTIVE_REGISTRATION),
    db().from("payments").select("tournament_id").in("tournament_id", tournamentIds).eq("kind", "entry_fee").eq("status", "succeeded")
  ]);
  if (registrations.error) fail(registrations.error, "Registration count failed");
  if (payments.error) fail(payments.error, "Payment count failed");
  for (const row of registrations.data ?? []) {
    const id10 = Number(row.tournament_id);
    registered.set(id10, (registered.get(id10) ?? 0) + 1);
    if (row.status === "checked_in") checkedIn.set(id10, (checkedIn.get(id10) ?? 0) + 1);
  }
  for (const row of payments.data ?? []) {
    const id10 = Number(row.tournament_id);
    paid.set(id10, (paid.get(id10) ?? 0) + 1);
  }
  return { registered, checkedIn, paid };
}
function toListItem(row, counts) {
  const tournament = normalizeTournament(row);
  const organizer = row.organizer ? { id: Number(row.organizer.id), name: row.organizer.name ?? null } : null;
  const base = { ...tournament };
  delete base.organizer;
  return {
    ...base,
    gameSlug: gameSlugFor(tournament.game),
    registeredCount: counts.registered.get(tournament.id) ?? 0,
    checkedInCount: counts.checkedIn.get(tournament.id) ?? 0,
    organizer,
    prizeBreakdown: breakdownFor(tournament, counts.paid.get(tournament.id) ?? 0)
  };
}
var TOURNAMENT_SELECT = "*, organizer:users(id,name)";
async function listTournaments(filters = {}) {
  let query = db().from("tournaments").select(TOURNAMENT_SELECT).neq("status", "draft");
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.format) query = query.eq("format", filters.format);
  if (filters.search) query = query.ilike("name", `%${filters.search.replace(/[%_]/g, "")}%`);
  const { data, error } = await query.limit(400);
  if (error) fail(error, "Tournament lookup failed");
  const rows = (data ?? []).filter((row) => matchesGame(String(row.game), filters.game));
  const counts = await countsFor(rows.map((row) => Number(row.id)));
  return sortTournaments(rows.map((row) => toListItem(row, counts))).slice(0, filters.limit ?? 50);
}
async function featuredTournaments() {
  const { data, error } = await db().from("tournaments").select(TOURNAMENT_SELECT).in("status", ["live", "checkin", "registration"]).limit(60);
  if (error) fail(error, "Tournament lookup failed");
  const counts = await countsFor((data ?? []).map((row) => Number(row.id)));
  return sortTournaments((data ?? []).map((row) => toListItem(row, counts))).slice(0, 6);
}
async function listRegistrations(tournamentId) {
  const { data, error } = await db().from("tournament_registrations").select("*").eq("tournament_id", tournamentId).order("seed", { ascending: true, nullsFirst: false }).order("created_at", { ascending: true });
  if (error) fail(error, "Registration lookup failed");
  const rows = camelRows(data);
  const teams2 = await fetchTeamSummaries(rows.map((row) => row.teamId));
  return rows.map((row) => ({ ...row, team: teams2.get(row.teamId) ?? null }));
}
async function listPayouts(tournamentId) {
  const { data, error } = await db().from("prize_payouts").select("*").eq("tournament_id", tournamentId).order("placement", { ascending: true });
  if (error) fail(error, "Payout lookup failed");
  const rows = camelRows(data).map((row) => ({ ...row, sharePercent: Number(row.sharePercent), amountCents: Number(row.amountCents) }));
  const teams2 = await fetchTeamSummaries(rows.map((row) => row.teamId));
  return rows.map((row) => ({ ...row, team: row.teamId ? teams2.get(row.teamId) ?? null : null }));
}
async function listAnnouncements2(tournamentId) {
  const { data, error } = await db().from("announcements").select("*, author:users(id,name)").eq("tournament_id", tournamentId).order("pinned", { ascending: false }).order("created_at", { ascending: false });
  if (error) fail(error, "Announcement lookup failed");
  return camelRows(data).map((row) => ({ ...row, author: row.author ? { id: Number(row.author.id), name: row.author.name ?? null } : null }));
}
async function getTournamentDetail(tournamentId, actor) {
  const { data, error } = await db().from("tournaments").select(TOURNAMENT_SELECT).eq("id", tournamentId).maybeSingle();
  if (error) fail(error, "Tournament lookup failed");
  if (!data) return null;
  const tournament = normalizeTournament(data);
  if (tournament.status === "draft" && !canManageTournament(tournament, actor)) return null;
  const [counts, registrations, announcements, payouts, matchRows] = await Promise.all([
    countsFor([tournamentId]),
    listRegistrations(tournamentId),
    listAnnouncements2(tournamentId),
    listPayouts(tournamentId),
    listMatchRows(tournamentId)
  ]);
  const item = toListItem(data, counts);
  let viewer = null;
  if (actor) {
    const roles = await userTeamRoles(actor.id);
    const captainTeams = roles.captainTeamIds.length ? await fetchTeamSummaries(roles.captainTeamIds) : /* @__PURE__ */ new Map();
    const eligibleTeams = Array.from(captainTeams.values()).filter((team) => sameGame(team.game, tournament.game));
    const registration = registrations.find((row) => roles.memberTeamIds.includes(row.teamId) && row.status !== "withdrawn") ?? registrations.find((row) => roles.memberTeamIds.includes(row.teamId)) ?? null;
    viewer = { eligibleTeams, registration, canManage: canManageTournament(tournament, actor) };
  }
  return {
    ...item,
    registrations,
    announcements,
    prize: item.prizeBreakdown,
    payouts,
    matchSummary: { total: matchRows.length, completed: matchRows.filter((row) => row.status === "completed").length, live: matchRows.filter((row) => row.status === "live").length },
    viewer
  };
}
async function myTournaments(actor) {
  const roles = await userTeamRoles(actor.id);
  const [organizedResult, registrationResult] = await Promise.all([
    db().from("tournaments").select(TOURNAMENT_SELECT).eq("created_by", actor.id),
    roles.memberTeamIds.length ? db().from("tournament_registrations").select("*").in("team_id", roles.memberTeamIds).neq("status", "withdrawn") : Promise.resolve({ data: [], error: null })
  ]);
  if (organizedResult.error) fail(organizedResult.error, "Tournament lookup failed");
  if (registrationResult.error) fail(registrationResult.error, "Registration lookup failed");
  const registrations = camelRows(registrationResult.data);
  const enteredIds = Array.from(new Set(registrations.map((row) => row.tournamentId)));
  const enteredResult = enteredIds.length ? await db().from("tournaments").select(TOURNAMENT_SELECT).in("id", enteredIds) : { data: [], error: null };
  if (enteredResult.error) fail(enteredResult.error, "Tournament lookup failed");
  const allRows = [...organizedResult.data ?? [], ...enteredResult.data ?? []];
  const counts = await countsFor(Array.from(new Set(allRows.map((row) => Number(row.id)))));
  const teams2 = await fetchTeamSummaries(registrations.map((row) => row.teamId));
  const organized = sortTournaments((organizedResult.data ?? []).map((row) => toListItem(row, counts)));
  const entered = sortTournaments((enteredResult.data ?? []).map((row) => {
    const item = toListItem(row, counts);
    const registration = registrations.find((reg) => reg.tournamentId === item.id);
    return { ...item, registration: { ...registration, team: teams2.get(registration.teamId) ?? null } };
  }));
  return { organized, entered };
}
async function getStandings(tournamentId) {
  const tournament = await loadTournament(tournamentId);
  const [rows, registrations] = await Promise.all([listMatchRows(tournamentId), listRegistrations(tournamentId)]);
  const bracket = rows.map(toBracketLike);
  const teamIds = Array.from(/* @__PURE__ */ new Set([
    ...bracket.flatMap((match) => [match.homeTeamId, match.awayTeamId]).filter((id10) => id10 !== null),
    ...registrations.filter((row) => ACTIVE_REGISTRATION.includes(row.status)).map((row) => row.teamId)
  ]));
  const teams2 = await fetchTeamSummaries(teamIds);
  return buildStandings(tournament, bracket, teamIds, (id10) => teams2.get(id10) ?? null);
}
function tournamentValues(input) {
  const values = {};
  if (input.name !== void 0) values.name = input.name.trim();
  if (input.game !== void 0) values.game = findGame(input.game)?.name ?? input.game.trim();
  if (input.format !== void 0) values.format = input.format;
  if (input.startsAt !== void 0) values.starts_at = input.startsAt.toISOString();
  if (input.registrationClosesAt !== void 0) values.registration_closes_at = input.registrationClosesAt?.toISOString() ?? null;
  if (input.checkinOpensAt !== void 0) values.checkin_opens_at = input.checkinOpensAt?.toISOString() ?? null;
  if (input.prizePoolCents !== void 0) values.prize_pool_cents = input.prizePoolCents;
  if (input.entryFeeCents !== void 0) values.entry_fee_cents = input.entryFeeCents;
  if (input.maxTeams !== void 0) values.max_teams = input.maxTeams;
  if (input.rules !== void 0) values.rules = clean(input.rules);
  if (input.sponsorName !== void 0) values.sponsor_name = clean(input.sponsorName);
  if (input.streamUrl !== void 0) values.stream_url = clean(input.streamUrl);
  if (input.clanEligible !== void 0) values.clan_eligible = Boolean(input.clanEligible);
  if (input.description !== void 0) values.description = clean(input.description);
  if (input.bestOf !== void 0) values.best_of = input.bestOf;
  if (input.prizeSplit !== void 0) values.prize_split = input.prizeSplit;
  if (input.sponsorContributionCents !== void 0) values.sponsor_contribution_cents = input.sponsorContributionCents;
  if (input.region !== void 0) values.region = clean(input.region);
  if (input.discordUrl !== void 0) values.discord_url = clean(input.discordUrl);
  if (input.bannerUrl !== void 0) values.banner_url = clean(input.bannerUrl);
  return values;
}
async function createTournament(actor, input) {
  if (input.prizeSplit && input.prizeSplit.reduce((sum, value) => sum + value, 0) > 100.0001) badRequest("Prize split percentages cannot exceed 100%.");
  if (input.registrationClosesAt && input.registrationClosesAt > input.startsAt) badRequest("Registration must close before the tournament starts.");
  const values = { ...tournamentValues(input), created_by: actor.id, status: input.status ?? "registration" };
  const { data, error } = await db().from("tournaments").insert(values).select().single();
  if (error) fail(error, "Tournament creation failed");
  return normalizeTournament(data);
}
async function updateTournament(actor, tournamentId, input) {
  const tournament = await loadTournament(tournamentId);
  assertCanManage(tournament, actor);
  if (tournament.status === "completed" || tournament.status === "cancelled") badRequest("Finished tournaments cannot be edited.");
  if (input.prizeSplit && input.prizeSplit.reduce((sum, value) => sum + value, 0) > 100.0001) badRequest("Prize split percentages cannot exceed 100%.");
  if (hasBracketStarted(tournament) && (input.format !== void 0 || input.maxTeams !== void 0)) badRequest("Format and capacity are locked once the bracket is published.");
  const values = tournamentValues(input);
  if (!Object.keys(values).length) return tournament;
  const { data, error } = await db().from("tournaments").update(values).eq("id", tournamentId).select().single();
  if (error) fail(error, "Tournament update failed");
  return normalizeTournament(data);
}
async function setTournamentStatus(actor, tournamentId, status) {
  const tournament = await loadTournament(tournamentId);
  assertCanManage(tournament, actor);
  if (tournament.status === status) return tournament;
  if (!STATUS_FLOW[tournament.status].includes(status)) badRequest(`A ${tournament.status} tournament cannot move to ${status}.`);
  if (status === "completed") {
    const unplayed = (await listMatchRows(tournamentId)).filter((row) => row.status !== "completed" && !(row.bracket === "grand_final" && row.round === 2 && row.homeTeamId === null));
    if (unplayed.length) badRequest(`${unplayed.length} match${unplayed.length === 1 ? " is" : "es are"} still to be played. Finish the bracket first, or cancel the tournament.`);
  }
  const values = { status };
  if (status === "checkin" && !tournament.checkinOpensAt) values.checkin_opens_at = (/* @__PURE__ */ new Date()).toISOString();
  const { data, error } = await db().from("tournaments").update(values).eq("id", tournamentId).select().single();
  if (error) fail(error, "Tournament status update failed");
  const updated = normalizeTournament(data);
  if (status === "completed") {
    const { count: count2 } = await db().from("prize_payouts").select("id", { count: "exact", head: true }).eq("tournament_id", tournamentId);
    if (!count2) {
      const rows = await listMatchRows(tournamentId);
      if (rows.some((row) => row.status === "completed")) await completeTournament(updated, rows.map(toBracketLike));
    }
  }
  const refunded = status === "cancelled" && tournament.status !== "completed" && tournament.entryFeeCents > 0;
  if (refunded) {
    const refund = await db().from("payments").update({ status: "refunded" }).eq("tournament_id", tournamentId).eq("kind", "entry_fee").eq("status", "succeeded");
    if (refund.error) fail(refund.error, "Entry fee refunds failed");
  }
  const registeredTeams = await activeTeamIds(tournamentId);
  if (status === "checkin") await notifyTeams(registeredTeams, "checkin", `Check-in open \u2014 ${tournament.name}`, "Check in now to secure your slot in the bracket.", `/tournaments/${tournamentId}`);
  if (status === "live") await notifyTeams(registeredTeams, "tournament", `${tournament.name} is live`, "The tournament has started. Watch the bracket for your match times.", `/tournaments/${tournamentId}`);
  if (status === "cancelled") await notifyTeams(registeredTeams, "tournament", `${tournament.name} was cancelled`, refunded ? "The organizer cancelled this tournament. Your entry fee was refunded." : "The organizer cancelled this tournament.", `/tournaments/${tournamentId}`);
  return updated;
}
async function activeTeamIds(tournamentId) {
  const { data, error } = await db().from("tournament_registrations").select("team_id").eq("tournament_id", tournamentId).in("status", ACTIVE_REGISTRATION);
  if (error) fail(error, "Registration lookup failed");
  return (data ?? []).map((row) => Number(row.team_id));
}
async function loadRegistration(tournamentId, teamId) {
  const { data, error } = await db().from("tournament_registrations").select("*").eq("tournament_id", tournamentId).eq("team_id", teamId).maybeSingle();
  if (error) fail(error, "Registration lookup failed");
  return data ? camel2(data) : null;
}
async function withTeam(row) {
  const teams2 = await fetchTeamSummaries([row.teamId]);
  return { ...row, team: teams2.get(row.teamId) ?? null };
}
async function releaseSlot(registrationId, existing) {
  const row = db().from("tournament_registrations");
  const { error } = existing ? await row.update({ status: "withdrawn", payment_id: existing.paymentId }).eq("id", registrationId) : await row.delete().eq("id", registrationId);
  if (error) fail(error, "Registration could not be undone");
}
async function takeSlot(actor, tournament, teamId, existing) {
  const pause = (attempt) => new Promise((resolve) => setTimeout(resolve, (0.25 + Math.random()) * 200 * attempt));
  for (let attempt = 1; attempt <= 6; attempt++) {
    if ((await activeTeamIds(tournament.id)).length >= tournament.maxTeams) {
      if (attempt >= 3) break;
      await pause(attempt);
      continue;
    }
    const values = { status: "confirmed", registered_by: actor.id, accepted_rules_at: (/* @__PURE__ */ new Date()).toISOString(), payment_id: null, checked_in_at: null, seed: null };
    const { data, error } = existing ? await db().from("tournament_registrations").update(values).eq("id", existing.id).eq("status", "withdrawn").select().maybeSingle() : await db().from("tournament_registrations").insert({ ...values, tournament_id: tournament.id, team_id: teamId }).select().single();
    if (isDuplicate(error) || !error && !data) badRequest("This team is already registered.");
    if (error) fail(error, "Registration failed");
    if ((await activeTeamIds(tournament.id)).length <= tournament.maxTeams) return data;
    await releaseSlot(Number(data.id), existing);
    await pause(attempt);
  }
  return badRequest("This tournament is full.");
}
async function registerTeam(actor, input) {
  const client = db();
  const tournament = await loadTournament(input.tournamentId);
  if (tournament.status !== "registration" && tournament.status !== "checkin") badRequest("Registration is closed for this tournament.");
  if (tournament.registrationClosesAt && tournament.registrationClosesAt.getTime() < Date.now() && tournament.status === "registration") badRequest("The registration deadline has passed.");
  const { data: team, error: teamError } = await client.from("teams").select("id,name,game,owner_id,captain_id").eq("id", input.teamId).maybeSingle();
  if (teamError) fail(teamError, "Team lookup failed");
  if (!team) notFound("Team");
  if (!sameGame(String(team.game), tournament.game)) badRequest(`${team.name} plays ${team.game}; this tournament is for ${tournament.game}.`);
  await assertTeamCaptain(input.teamId, actor, "Only the team owner or captain can register the team.");
  if (tournament.clanEligible) {
    const { count: count2 } = await client.from("clan_teams").select("team_id", { count: "exact", head: true }).eq("team_id", input.teamId);
    if (!count2) badRequest("This tournament is clan-only. The team must belong to a clan to register.");
  }
  const existing = await loadRegistration(input.tournamentId, input.teamId);
  if (existing && existing.status !== "withdrawn") badRequest("This team is already registered.");
  let registration = await takeSlot(actor, tournament, input.teamId, existing);
  if (tournament.entryFeeCents > 0) {
    const { data: payment, error: paymentError } = await client.from("payments").insert({ user_id: actor.id, kind: "entry_fee", tournament_id: tournament.id, team_id: input.teamId, amount_cents: tournament.entryFeeCents, currency: "USD", status: "succeeded", provider: "sandbox", reference: `sbx_${Math.random().toString(36).slice(2, 12)}` }).select("id").single();
    if (paymentError) {
      await releaseSlot(Number(registration.id), existing);
      fail(paymentError, "Entry fee payment failed");
    }
    const linked = await client.from("tournament_registrations").update({ payment_id: Number(payment.id) }).eq("id", registration.id).select().single();
    if (linked.error) fail(linked.error, "Registration failed");
    registration = linked.data;
  }
  await notifyTeams([input.teamId], "tournament", `Registered \u2014 ${tournament.name}`, tournament.entryFeeCents > 0 ? `Your team is confirmed. Entry fee paid in the sandbox. Check-in opens before the bracket is published.` : `Your team is confirmed. Check-in opens before the bracket is published.`, `/tournaments/${tournament.id}`);
  return withTeam(camel2(registration));
}
async function withdrawTeam(actor, input) {
  const client = db();
  const tournament = await loadTournament(input.tournamentId);
  const registration = await loadRegistration(input.tournamentId, input.teamId);
  if (!registration || registration.status === "withdrawn") badRequest("This team is not registered.");
  await assertTeamCaptain(input.teamId, actor, "Only the team owner or captain (or an admin) can withdraw the team.");
  if (hasBracketStarted(tournament) && !isAdmin2(actor)) badRequest("Teams cannot withdraw once the bracket is published.");
  const { data, error } = await client.from("tournament_registrations").update({ status: "withdrawn" }).eq("id", registration.id).select().single();
  if (error) fail(error, "Withdrawal failed");
  if (registration.paymentId) await client.from("payments").update({ status: "refunded" }).eq("id", registration.paymentId);
  await notifyTeams([input.teamId], "tournament", `Withdrawn \u2014 ${tournament.name}`, registration.paymentId ? "Your team withdrew. The sandbox entry fee was refunded." : "Your team withdrew from the tournament.", `/tournaments/${tournament.id}`);
  return withTeam(camel2(data));
}
async function checkInTeam(actor, input) {
  const tournament = await loadTournament(input.tournamentId);
  const open = tournament.status === "checkin" || tournament.status === "live" && !tournament.bracketPublishedAt;
  if (!open) badRequest(tournament.status === "registration" ? "Check-in has not opened yet." : "Check-in is closed.");
  const registration = await loadRegistration(input.tournamentId, input.teamId);
  if (!registration || registration.status === "withdrawn") badRequest("This team is not registered.");
  if (registration.status === "checked_in") badRequest("This team is already checked in.");
  await assertTeamCaptain(input.teamId, actor, "Only the team owner or captain can check in.");
  const { data, error } = await db().from("tournament_registrations").update({ status: "checked_in", checked_in_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", registration.id).select().single();
  if (error) fail(error, "Check-in failed");
  await notifyTeams([input.teamId], "checkin", `Checked in \u2014 ${tournament.name}`, "Your team is checked in. The bracket will be published shortly.", `/tournaments/${tournament.id}`);
  return withTeam(camel2(data));
}
async function generateBracket(actor, input) {
  const client = db();
  const tournament = await loadTournament(input.tournamentId);
  assertCanManage(tournament, actor);
  if (tournament.status === "completed" || tournament.status === "cancelled" || tournament.status === "draft") badRequest(`A ${tournament.status} tournament cannot publish a bracket.`);
  const existing = await listMatchRows(tournament.id);
  if (existing.length) {
    if (!input.regenerate) badRequest("A bracket already exists. Pass regenerate to rebuild it (all results will be discarded).");
    const matchIds = existing.map((row) => row.id);
    const { error: reportError } = await client.from("match_reports").delete().in("match_id", matchIds);
    if (reportError) fail(reportError, "Report cleanup failed");
    const { error: disputeError } = await client.from("disputes").delete().in("match_id", matchIds);
    if (disputeError) fail(disputeError, "Dispute cleanup failed");
    const { error: unlinkError } = await client.from("matches").update({ next_match_id: null, loser_next_match_id: null }).eq("tournament_id", tournament.id);
    if (unlinkError) fail(unlinkError, "Match cleanup failed");
    const { error: matchError } = await client.from("matches").delete().eq("tournament_id", tournament.id);
    if (matchError) fail(matchError, "Match cleanup failed");
    await client.from("prize_payouts").delete().eq("tournament_id", tournament.id);
  }
  const registrations = (await listRegistrations(tournament.id)).filter((row) => ACTIVE_REGISTRATION.includes(row.status));
  const checkedIn = registrations.filter((row) => row.status === "checked_in");
  const useCheckedInOnly = input.useCheckedInOnly ?? checkedIn.length > 0;
  const pool = useCheckedInOnly ? checkedIn : registrations;
  if (pool.length < 2) badRequest(useCheckedInOnly ? "At least two checked-in teams are required to publish a bracket." : "At least two registered teams are required to publish a bracket.");
  const teamIds = pool.map((row) => row.teamId);
  const plan = planTournamentBracket(tournament.format, teamIds);
  const rows = plan.map((match) => ({
    tournament_id: tournament.id,
    bracket: match.bracket,
    round: match.round,
    position: match.position,
    home_team_id: match.homeTeamId,
    away_team_id: match.awayTeamId,
    status: match.status,
    winner_team_id: match.winnerTeamId,
    best_of: tournament.bestOf,
    stream_url: tournament.streamUrl,
    scheduled_at: scheduledFor(tournament.startsAt, match.round),
    completed_at: match.status === "completed" ? (/* @__PURE__ */ new Date()).toISOString() : null
  }));
  const { data: inserted, error: insertError } = await client.from("matches").insert(rows).select("id,bracket,round,position");
  if (insertError) fail(insertError, "Bracket insert failed");
  const idByKey = /* @__PURE__ */ new Map();
  for (const row of inserted ?? []) idByKey.set(`${row.bracket}:${row.round}:${row.position}`, Number(row.id));
  const idFor = (key) => {
    if (!key) return null;
    const planned = plan.find((match) => match.key === key);
    return planned ? idByKey.get(`${planned.bracket}:${planned.round}:${planned.position}`) ?? null : null;
  };
  for (const match of plan) {
    if (!match.nextMatchKey && !match.loserNextMatchKey) continue;
    const id10 = idByKey.get(`${match.bracket}:${match.round}:${match.position}`);
    if (!id10) continue;
    const { error } = await client.from("matches").update({ next_match_id: idFor(match.nextMatchKey), next_match_slot: match.nextMatchSlot, loser_next_match_id: idFor(match.loserNextMatchKey), loser_next_match_slot: match.loserNextMatchSlot }).eq("id", id10);
    if (error) fail(error, "Bracket link update failed");
  }
  for (let index = 0; index < pool.length; index++) {
    if (pool[index].seed !== index + 1) await client.from("tournament_registrations").update({ seed: index + 1 }).eq("id", pool[index].id);
  }
  const { error: statusError } = await client.from("tournaments").update({ status: "live", bracket_published_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", tournament.id);
  if (statusError) fail(statusError, "Tournament update failed");
  await notifyTeams(teamIds, "match_start", `Bracket published \u2014 ${tournament.name}`, "The bracket is live. Check your first match time and opponent.", `/tournaments/${tournament.id}/bracket`);
  return attachTeams(await listMatchRows(tournament.id), tournament.format);
}
async function nextSwissRound(actor, tournamentId) {
  const client = db();
  const tournament = await loadTournament(tournamentId);
  assertCanManage(tournament, actor);
  if (tournament.format !== "swiss") badRequest("Only Swiss tournaments pair additional rounds.");
  const rows = await listMatchRows(tournamentId);
  if (!rows.length) badRequest("Publish the first round before pairing the next one.");
  if (rows.some((row) => row.status !== "completed")) badRequest("Every match in the current round must be completed first.");
  const bracket = rows.map(toBracketLike);
  const teamIds = Array.from(new Set(bracket.flatMap((match) => [match.homeTeamId, match.awayTeamId]).filter((id10) => id10 !== null)));
  const round = rows.reduce((max, row) => Math.max(max, row.round), 0) + 1;
  if (round > roundCount("swiss", teamIds.length)) badRequest("All Swiss rounds have been played. Mark the tournament completed to finalize standings.");
  const plan = pairSwissRound(computeStandings(bracket, teamIds), bracket, round);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { error } = await client.from("matches").insert(plan.map((match) => ({
    tournament_id: tournamentId,
    bracket: match.bracket,
    round: match.round,
    position: match.position,
    home_team_id: match.homeTeamId,
    away_team_id: match.awayTeamId,
    status: match.status,
    winner_team_id: match.winnerTeamId,
    best_of: tournament.bestOf,
    stream_url: tournament.streamUrl,
    scheduled_at: scheduledFor(tournament.startsAt, match.round),
    completed_at: match.status === "completed" ? now : null
  })));
  if (error) fail(error, "Swiss round insert failed");
  await notifyTeams(teamIds, "match_start", `Swiss round ${round} \u2014 ${tournament.name}`, "New pairings are up. Check your opponent and match time.", `/tournaments/${tournamentId}/bracket`);
  return attachTeams(await listMatchRows(tournamentId), tournament.format);
}
async function prizeBreakdownFor(tournamentId) {
  const tournament = await loadTournament(tournamentId);
  return breakdownFor(tournament, await countPaidRegistrations(tournamentId));
}
async function setPayoutStatus(actor, input) {
  if (!isAdmin2(actor)) badRequest("Only admins can update payouts.");
  const { data: existing, error: lookupError } = await db().from("prize_payouts").select("*").eq("id", input.payoutId).maybeSingle();
  if (lookupError) fail(lookupError, "Payout lookup failed");
  if (!existing) notFound("Payout");
  const values = { status: input.status };
  if (input.status === "paid") values.paid_at = existing.paid_at ?? (/* @__PURE__ */ new Date()).toISOString();
  const { data, error } = await db().from("prize_payouts").update(values).eq("id", input.payoutId).select().single();
  if (error) fail(error, "Payout update failed");
  const row = camel2(data);
  const payout = { ...row, sharePercent: Number(row.sharePercent), amountCents: Number(row.amountCents) };
  if (payout.teamId) {
    const tournament = await loadTournament(payout.tournamentId);
    const label = input.status === "paid" ? "Prize paid" : input.status === "processing" ? "Prize payout processing" : "Prize payout pending";
    await notifyTeams([payout.teamId], "payout", `${label} \u2014 ${tournament.name}`, `Placement ${payout.placement}: ${(payout.amountCents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })} is now ${input.status}.`, `/tournaments/${tournament.id}`);
  }
  const teams2 = await fetchTeamSummaries([payout.teamId]);
  return { ...payout, team: payout.teamId ? teams2.get(payout.teamId) ?? null : null };
}
async function createAnnouncement2(actor, input) {
  const tournament = await loadTournament(input.tournamentId);
  assertCanManage(tournament, actor);
  const { data, error } = await db().from("announcements").insert({ tournament_id: tournament.id, author_id: actor.id, title: input.title.trim(), body: input.body.trim(), pinned: Boolean(input.pinned) }).select("*, author:users(id,name)").single();
  if (error) fail(error, "Announcement failed");
  const teamIds = await activeTeamIds(tournament.id);
  await notifyTeams(teamIds, "tournament", `${tournament.name}: ${input.title.trim()}`, input.body.trim().slice(0, 240), `/tournaments/${tournament.id}`);
  const row = camel2(data);
  return { ...row, author: row.author ? { id: Number(row.author.id), name: row.author.name ?? null } : null };
}

// server/domain/games.ts
function leaderboardFrom(teams2) {
  return teams2.map((team) => ({ ...team, played: team.wins + team.losses, winRate: team.wins + team.losses ? Math.round(team.wins / (team.wins + team.losses) * 1e3) / 10 : 0 })).sort((a, b) => b.winRate - a.winRate || b.wins - a.wins || a.name.localeCompare(b.name)).map((row, index) => ({ ...row, rank: index + 1 }));
}
function seedGameList() {
  return GAMES.map((game) => ({
    ...game,
    tournamentCount: seedTournaments.filter((row) => gameSlugFor(row.game) === game.slug).length,
    teamCount: seedTeams.filter((row) => gameSlugFor(row.game) === game.slug).length,
    liveCount: seedTournaments.filter((row) => gameSlugFor(row.game) === game.slug && row.status === "live").length
  }));
}
function seedClanCards(slug) {
  return seedClans.map((clan, index) => ({ clan, id: index + 1, teamCount: seedTeams.filter((team) => team.clanKey === clan.key && gameSlugFor(team.game) === slug).length })).filter((entry) => entry.teamCount > 0).map(({ clan, id: id10, teamCount }) => ({ id: id10, name: clan.name, tag: clan.tag, verified: clan.verified, region: clan.region, logoUrl: null, trophies: clan.trophies, prizeEarningsCents: clan.prizeEarningsCents, followerCount: clan.followerCount, teamCount })).sort((a, b) => b.trophies - a.trophies || b.prizeEarningsCents - a.prizeEarningsCents);
}
function seedGameHub(game) {
  const teams2 = seedTeams.map((_, index) => seedTeamSummary(index + 1)).filter((team) => Boolean(team) && gameSlugFor(team?.game) === game.slug);
  const tournaments2 = seedTournamentList({ game: game.slug, limit: 100 });
  const recentMatches = tournaments2.filter((row) => row.status === "live" || row.status === "completed").flatMap((row) => seedMatchViews(row.id).filter((match) => match.status === "completed" && match.homeTeamId && match.awayTeamId).map((match) => ({ ...match, tournament: { id: row.id, name: row.name, format: row.format } }))).sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0)).slice(0, 8);
  const media = seedMedia.map((item, index) => ({ item, id: index + 1 })).filter(({ item }) => gameSlugFor(item.game) === game.slug).slice(0, 6).map(({ item, id: id10 }) => ({ id: id10, title: item.title, description: item.description, kind: item.kind, game: item.game, tags: item.tags, views: item.views, likes: item.likes, durationSeconds: item.durationSeconds, assetUrl: null, thumbnailUrl: null, clanId: item.clanKey ? seedId.clan(item.clanKey) : null, createdAt: null }));
  const clans2 = seedClanCards(game.slug);
  return {
    game,
    stats: { tournamentCount: tournaments2.length, teamCount: teams2.length, liveCount: tournaments2.filter((row) => row.status === "live").length, clanCount: clans2.length },
    upcomingTournaments: tournaments2.filter((row) => row.status === "registration" || row.status === "checkin" || row.status === "live").slice(0, 6),
    topTeams: [...teams2].sort((a, b) => b.wins - a.wins).slice(0, 8),
    topClans: clans2.slice(0, 6),
    leaderboard: leaderboardFrom(teams2).slice(0, 10),
    recentMatches,
    media
  };
}
async function dbGameList() {
  const [tournaments2, teams2] = await Promise.all([
    db().from("tournaments").select("game,status").neq("status", "draft"),
    db().from("teams").select("game")
  ]);
  if (tournaments2.error) fail(tournaments2.error, "Tournament lookup failed");
  if (teams2.error) fail(teams2.error, "Team lookup failed");
  return GAMES.map((game) => ({
    ...game,
    tournamentCount: (tournaments2.data ?? []).filter((row) => gameSlugFor(row.game) === game.slug).length,
    teamCount: (teams2.data ?? []).filter((row) => gameSlugFor(row.game) === game.slug).length,
    liveCount: (tournaments2.data ?? []).filter((row) => gameSlugFor(row.game) === game.slug && row.status === "live").length
  }));
}
async function dbGameHub(game) {
  const tournaments2 = await listTournaments({ game: game.slug, limit: 200 });
  const { data: teamRows, error: teamError } = await db().from("teams").select("id,name,tag,logo_url,game,wins,losses,clan_teams(clan:clans(id,name,tag,verified))").limit(1e3);
  if (teamError) fail(teamError, "Team lookup failed");
  const gameTeamIds = (teamRows ?? []).filter((row) => gameSlugFor(row.game) === game.slug).map((row) => Number(row.id));
  const teamMap = await fetchTeamSummaries(gameTeamIds);
  const teams2 = Array.from(teamMap.values());
  let clans2 = [];
  if (gameTeamIds.length) {
    const { data: links, error: linkError } = await db().from("clan_teams").select("clan_id,team_id").in("team_id", gameTeamIds);
    if (linkError) fail(linkError, "Clan lookup failed");
    const teamCounts = /* @__PURE__ */ new Map();
    for (const link of links ?? []) teamCounts.set(Number(link.clan_id), (teamCounts.get(Number(link.clan_id)) ?? 0) + 1);
    const clanIds = Array.from(teamCounts.keys());
    if (clanIds.length) {
      const { data: clanRows, error: clanError } = await db().from("clans").select("id,name,tag,verified,region,logo_url,trophies,prize_earnings_cents,follower_count").in("id", clanIds);
      if (clanError) fail(clanError, "Clan lookup failed");
      clans2 = (clanRows ?? []).map((row) => ({ id: Number(row.id), name: String(row.name), tag: String(row.tag), verified: Boolean(row.verified), region: row.region ?? null, logoUrl: row.logo_url ?? null, trophies: Number(row.trophies ?? 0), prizeEarningsCents: Number(row.prize_earnings_cents ?? 0), followerCount: Number(row.follower_count ?? 0), teamCount: teamCounts.get(Number(row.id)) ?? 0 })).sort((a, b) => b.trophies - a.trophies || b.prizeEarningsCents - a.prizeEarningsCents);
    }
  }
  let recentMatches = [];
  const playedTournaments = tournaments2.filter((row) => row.status === "live" || row.status === "completed").slice(0, 12);
  if (playedTournaments.length) {
    const { data: matchRows, error: matchError } = await db().from("matches").select("*").in("tournament_id", playedTournaments.map((row) => row.id));
    if (matchError) fail(matchError, "Match lookup failed");
    const rows = camelRows(matchRows);
    const summaries = await fetchTeamSummaries(rows.flatMap((row) => [row.homeTeamId, row.awayTeamId]));
    recentMatches = rows.filter((row) => row.status === "completed" && row.homeTeamId && row.awayTeamId).sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0)).slice(0, 8).map((row) => {
      const tournament = playedTournaments.find((item) => item.id === row.tournamentId);
      const siblings = rows.filter((other) => other.tournamentId === row.tournamentId);
      return { ...row, roundLabel: labelForMatch(tournament.format, row, siblings), homeTeam: row.homeTeamId ? summaries.get(row.homeTeamId) ?? null : null, awayTeam: row.awayTeamId ? summaries.get(row.awayTeamId) ?? null : null, tournament: { id: tournament.id, name: tournament.name, format: tournament.format } };
    });
  }
  const { data: mediaRows, error: mediaError } = await db().from("media_assets").select("*").eq("published", true).order("created_at", { ascending: false }).limit(80);
  if (mediaError) fail(mediaError, "Media lookup failed");
  const media = camelRows(mediaRows).filter((row) => gameSlugFor(row.game) === game.slug).slice(0, 6).map((row) => ({ id: Number(row.id), title: String(row.title), description: row.description ?? null, kind: row.kind ?? "highlight", game: row.game ?? null, tags: Array.isArray(row.tags) ? row.tags : [], views: Number(row.views ?? 0), likes: Number(row.likes ?? 0), durationSeconds: row.durationSeconds ?? null, assetUrl: row.assetUrl ?? null, thumbnailUrl: row.thumbnailUrl ?? null, clanId: row.clanId ?? null, createdAt: row.createdAt ?? null }));
  return {
    game,
    stats: { tournamentCount: tournaments2.length, teamCount: teams2.length, liveCount: tournaments2.filter((row) => row.status === "live").length, clanCount: clans2.length },
    upcomingTournaments: tournaments2.filter((row) => row.status === "registration" || row.status === "checkin" || row.status === "live").slice(0, 6),
    topTeams: [...teams2].sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name)).slice(0, 8),
    topClans: clans2.slice(0, 6),
    leaderboard: leaderboardFrom(teams2).slice(0, 10),
    recentMatches,
    media
  };
}
async function listGames() {
  return hasDb() ? dbGameList() : seedGameList();
}
async function gameHub(slug) {
  const game = findGame(slug);
  if (!game) notFound("Game");
  return hasDb() ? dbGameHub(game) : seedGameHub(game);
}

// server/routers/games.ts
var gamesRouter = router({
  list: publicProcedure.query(async () => listGames()),
  hub: publicProcedure.input(z6.object({ slug: z6.string().trim().min(1).max(80) })).query(async ({ input }) => gameHub(input.slug))
});

// server/routers/matches.ts
import { z as z7 } from "zod";
var id4 = z7.number().int().positive();
var reportInput = z7.object({
  matchId: id4,
  teamId: id4,
  scoreFor: z7.number().int().min(0).max(99),
  scoreAgainst: z7.number().int().min(0).max(99),
  screenshotUrl: z7.string().max(1e3).optional(),
  notes: z7.string().max(2e3).optional()
});
var disputeInput = z7.object({ matchId: id4, reason: z7.string().trim().min(10).max(2e3) });
function seedMatchDetail(matchId) {
  for (let index = 0; index < seedTournaments.length; index++) {
    const match = seedMatchViews(index + 1).find((row) => row.id === matchId);
    if (!match) continue;
    const tournament = seedTournamentListItem(index);
    return {
      ...match,
      tournament: { id: tournament.id, name: tournament.name, game: tournament.game, format: tournament.format, bestOf: tournament.bestOf, streamUrl: tournament.streamUrl, status: tournament.status, createdBy: tournament.createdBy },
      reports: [],
      disputes: [],
      viewer: null
    };
  }
  return notFound("Match");
}
var byTournament = publicProcedure.input(z7.object({ tournamentId: id4 })).query(async ({ input }) => hasDb() ? listTournamentMatches(input.tournamentId) : seedMatchViews(input.tournamentId));
var matchesRouter = router({
  byId: publicProcedure.input(z7.object({ matchId: id4 })).query(async ({ ctx, input }) => {
    if (!hasDb()) return seedMatchDetail(input.matchId);
    return getMatchDetail(input.matchId, ctx.user ? { id: ctx.user.id, role: ctx.user.role } : null);
  }),
  byTournament,
  /** Legacy name kept for the bracket page. */
  matches: byTournament,
  report: protectedProcedure.input(reportInput).mutation(async ({ ctx, input }) => {
    if (!hasDb()) return submitMatchReport({ ...input, submittedBy: ctx.user.id });
    return submitReport({ id: ctx.user.id, role: ctx.user.role }, input);
  }),
  confirm: protectedProcedure.input(z7.object({ matchId: id4 })).mutation(async ({ ctx, input }) => confirmReport({ id: ctx.user.id, role: ctx.user.role }, input.matchId)),
  setLive: protectedProcedure.input(z7.object({ matchId: id4 })).mutation(async ({ ctx, input }) => setMatchLive({ id: ctx.user.id, role: ctx.user.role }, input.matchId)),
  schedule: protectedProcedure.input(z7.object({ matchId: id4, scheduledAt: z7.date(), streamUrl: z7.string().max(500).nullable().optional() })).mutation(async ({ ctx, input }) => scheduleMatch2({ id: ctx.user.id, role: ctx.user.role }, input)),
  openDispute: protectedProcedure.input(disputeInput).mutation(async ({ ctx, input }) => {
    if (!hasDb()) return openMatchDispute({ matchId: input.matchId, openedBy: ctx.user.id, reason: input.reason });
    return openDispute({ id: ctx.user.id, role: ctx.user.role }, input);
  }),
  disputes: router({
    open: adminProcedure.query(async () => hasDb() ? listOpenDisputes() : getOpenDisputes()),
    mine: protectedProcedure.query(async ({ ctx }) => hasDb() ? listMyDisputes({ id: ctx.user.id, role: ctx.user.role }) : []),
    resolve: adminProcedure.input(z7.object({ disputeId: id4, winnerTeamId: id4, adminDecision: z7.string().trim().min(10).max(2e3) })).mutation(async ({ ctx, input }) => {
      if (!hasDb()) return resolveMatchDispute({ ...input, resolvedBy: ctx.user.id });
      return resolveDispute({ id: ctx.user.id, role: ctx.user.role }, input);
    })
  })
});

// server/routers/media.ts
import { z as z8 } from "zod";

// server/domain/media.ts
async function decorate(rows) {
  const assets = camelRows(rows);
  const [users2, clans2] = await Promise.all([usersById(assets.map((asset) => asset.uploadedBy)), clansById(assets.map((asset) => asset.clanId))]);
  return assets.map((asset) => {
    const uploader = users2.get(asset.uploadedBy);
    const clan = asset.clanId ? clans2.get(asset.clanId) : null;
    return {
      ...asset,
      tags: asset.tags ?? [],
      gameSlug: gameSlugFor(asset.game),
      uploader: { name: userLabel(uploader), handle: uploader?.handle ?? null, avatarUrl: uploader?.avatarUrl ?? null },
      clan: clan ? { name: clan.name, tag: clan.tag } : null
    };
  });
}
async function listMedia(input) {
  const limit = input.limit ?? 40;
  const sort = input.sort ?? "latest";
  const sorters = {
    latest: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    views: (a, b) => b.views - a.views,
    likes: (a, b) => b.likes - a.likes
  };
  if (!hasDb()) {
    return fallbackMedia().filter((asset) => !input.kind || asset.kind === input.kind).filter((asset) => gameMatches(asset.game, input.game, gameSlugFor)).filter((asset) => !input.clanId || asset.clanId === input.clanId).filter((asset) => !input.tag || asset.tags.map((tag) => tag.toLowerCase()).includes(input.tag.toLowerCase())).sort(sorters[sort]).slice(0, limit);
  }
  let query = db().from("media_assets").select("*").eq("published", true);
  if (input.kind) query = query.eq("kind", input.kind);
  if (input.clanId) query = query.eq("clan_id", input.clanId);
  if (input.tag) query = query.contains("tags", [input.tag.toLowerCase()]);
  const column = sort === "views" ? "views" : sort === "likes" ? "likes" : "created_at";
  query = query.order(column, { ascending: false }).limit(input.game ? Math.max(limit * 4, 200) : limit);
  const { data, error } = await query;
  if (error) fail(error, "Media lookup failed");
  const rows = (data ?? []).filter((row) => gameMatches(row.game, input.game, gameSlugFor)).slice(0, limit);
  return decorate(rows);
}
async function getMedia(mediaId, viewer) {
  if (!hasDb()) {
    const asset2 = fallbackMedia().find((entry) => entry.id === mediaId);
    if (!asset2) notFound("Media");
    return { ...asset2, liked: false };
  }
  const { data, error } = await db().from("media_assets").select("*").eq("id", mediaId).maybeSingle();
  if (error) fail(error, "Media lookup failed");
  if (!data) notFound("Media");
  const canSeeUnpublished = viewer && (isAdmin(viewer) || Number(data.uploaded_by) === viewer.id);
  if (!data.published && !canSeeUnpublished) notFound("Media");
  const nextViews = Number(data.views ?? 0) + 1;
  void db().from("media_assets").update({ views: nextViews }).eq("id", mediaId).then((result) => {
    if (result.error) console.warn("[Media] view increment failed:", result.error.message);
  });
  let liked = false;
  if (viewer) {
    const like = await db().from("media_likes").select("media_id").eq("media_id", mediaId).eq("user_id", viewer.id).maybeSingle();
    if (like.error) fail(like.error, "Like lookup failed");
    liked = Boolean(like.data);
  }
  const [asset] = await decorate([{ ...data, views: nextViews }]);
  return { ...asset, liked };
}
var isWebUrl = (value) => /^https?:\/\//i.test(value.trim());
async function createMedia(viewer, input) {
  if (!isWebUrl(input.assetUrl) || input.thumbnailUrl && !isWebUrl(input.thumbnailUrl)) badRequest("Links must start with http:// or https://.");
  if (input.clanId && !isAdmin(viewer) && !(await clanAccess(input.clanId, viewer)).isMember) forbidden("Only clan members can post for that clan.");
  const tags = Array.from(new Set((input.tags ?? []).map((tag) => tag.trim().toLowerCase().replace(/^#/, "")).filter(Boolean))).slice(0, 12);
  const { data, error } = await db().from("media_assets").insert({
    uploaded_by: viewer.id,
    title: input.title.trim(),
    description: clean(input.description),
    asset_url: input.assetUrl.trim(),
    thumbnail_url: clean(input.thumbnailUrl),
    kind: input.kind,
    game: clean(input.game),
    tags,
    duration_seconds: input.durationSeconds ?? null,
    clan_id: input.clanId ?? null,
    tournament_id: input.tournamentId ?? null,
    published: true
  }).select().single();
  if (error) fail(error, "Media upload failed");
  const [asset] = await decorate([data]);
  return { ...asset, liked: false };
}
async function toggleMediaLike(viewer, mediaId) {
  const existing = await db().from("media_likes").select("media_id").eq("media_id", mediaId).eq("user_id", viewer.id).maybeSingle();
  if (existing.error) fail(existing.error, "Like lookup failed");
  if (existing.data) {
    const { error: error2 } = await db().from("media_likes").delete().eq("media_id", mediaId).eq("user_id", viewer.id);
    if (error2) fail(error2, "Unlike failed");
  } else {
    const asset = await db().from("media_assets").select("id, published").eq("id", mediaId).maybeSingle();
    if (asset.error) fail(asset.error, "Media lookup failed");
    if (!asset.data) notFound("Media");
    const { error: error2 } = await db().from("media_likes").insert({ media_id: mediaId, user_id: viewer.id });
    if (error2) fail(error2, "Like failed");
  }
  const { data, error } = await db().from("media_assets").select("likes").eq("id", mediaId).single();
  if (error) fail(error, "Like count failed");
  return { liked: !existing.data, likes: Number(data.likes ?? 0) };
}
async function listMyMedia(viewer) {
  if (!hasDb()) return [];
  const { data, error } = await db().from("media_assets").select("*").eq("uploaded_by", viewer.id).order("created_at", { ascending: false }).limit(100);
  if (error) fail(error, "Media lookup failed");
  return decorate(data ?? []);
}
async function removeMedia(viewer, mediaId) {
  const { data, error } = await db().from("media_assets").select("id, uploaded_by").eq("id", mediaId).maybeSingle();
  if (error) fail(error, "Media lookup failed");
  if (!data) notFound("Media");
  if (Number(data.uploaded_by) !== viewer.id && !isAdmin(viewer)) forbidden("Only the uploader or an admin can remove this clip.");
  const removal = await db().from("media_assets").delete().eq("id", mediaId);
  if (removal.error) fail(removal.error, "Media removal failed");
  return { success: true };
}

// server/routers/media.ts
var id5 = z8.number().int().positive();
var mediaRouter = router({
  list: publicProcedure.input(z8.object({
    kind: z8.enum(MEDIA_KINDS).optional(),
    game: z8.string().trim().max(80).optional(),
    clanId: id5.optional(),
    tag: z8.string().trim().max(40).optional(),
    sort: z8.enum(["latest", "views", "likes"]).optional(),
    limit: z8.number().int().min(1).max(100).optional()
  }).optional()).query(({ input }) => listMedia(input ?? {})),
  byId: publicProcedure.input(z8.object({ mediaId: id5 })).query(({ ctx, input }) => getMedia(input.mediaId, ctx.user)),
  create: protectedProcedure.input(z8.object({
    title: z8.string().trim().min(2).max(120),
    description: z8.string().trim().max(600).optional(),
    assetUrl: z8.string().trim().url().max(800),
    thumbnailUrl: z8.string().trim().url().max(800).optional(),
    kind: z8.enum(MEDIA_KINDS),
    game: z8.string().trim().max(80).optional(),
    tags: z8.array(z8.string().trim().min(1).max(30)).max(12).optional(),
    durationSeconds: z8.number().int().min(0).max(24 * 3600).optional(),
    clanId: id5.optional(),
    tournamentId: id5.optional()
  })).mutation(({ ctx, input }) => createMedia(ctx.user, input)),
  toggleLike: protectedProcedure.input(z8.object({ mediaId: id5 })).mutation(({ ctx, input }) => toggleMediaLike(ctx.user, input.mediaId)),
  mine: protectedProcedure.query(({ ctx }) => listMyMedia(ctx.user)),
  remove: protectedProcedure.input(z8.object({ mediaId: id5 })).mutation(({ ctx, input }) => removeMedia(ctx.user, input.mediaId))
});

// server/routers/notifications.ts
import { z as z9 } from "zod";
var notificationsRouter = router({
  list: protectedProcedure.input(z9.object({ limit: z9.number().int().min(1).max(100).optional() }).optional()).query(({ ctx, input }) => hasDb() ? listNotifications(ctx.user.id, input?.limit ?? 40) : Promise.resolve([])),
  unreadCount: protectedProcedure.query(({ ctx }) => hasDb() ? unreadCount(ctx.user.id) : Promise.resolve(0)),
  markRead: protectedProcedure.input(z9.object({ ids: z9.array(z9.number().int().positive()).max(200).optional() }).optional()).mutation(({ ctx, input }) => hasDb() ? markNotificationsRead(ctx.user.id, input?.ids) : Promise.resolve({ success: true }))
});

// server/routers/payments.ts
import { z as z10 } from "zod";

// server/domain/payments.ts
var PAYMENT_SELECT = "*, tournament:tournaments(id,name), team:teams(id,name,tag)";
function toView(row) {
  const payment = camel2(row);
  return {
    ...payment,
    amountCents: Number(payment.amountCents),
    tournament: row.tournament ? { id: Number(row.tournament.id), name: String(row.tournament.name) } : null,
    team: row.team ? { id: Number(row.team.id), name: String(row.team.name), tag: String(row.team.tag) } : null
  };
}
async function listMyPayments(actor) {
  const { data, error } = await db().from("payments").select(PAYMENT_SELECT).eq("user_id", actor.id).order("created_at", { ascending: false }).limit(100);
  if (error) fail(error, "Payment lookup failed");
  return camelRows(data).length ? (data ?? []).map(toView) : [];
}
function sandboxReference() {
  return `sbx_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}
async function assertPayable(actor, input) {
  if (input.purpose === "order") {
    const { data: data2, error: error2 } = await db().from("orders").select("user_id, status, total_cents").eq("id", input.orderId).maybeSingle();
    if (error2) fail(error2, "Order lookup failed");
    if (!data2 || Number(data2.user_id) !== actor.id) forbidden("That order isn't yours.");
    if (data2.status !== "pending_checkout") badRequest("That order isn't waiting for a payment.");
    if (Number(data2.total_cents) !== input.amountCents) badRequest("The amount doesn't match the order total.");
    return;
  }
  if (!input.teamId) badRequest("Entry fee payments must reference a team.");
  const tournament = await loadTournament(input.tournamentId);
  await assertTeamCaptain(input.teamId, actor, "Only the team owner or captain can pay its entry fee.");
  if (tournament.entryFeeCents <= 0 || tournament.entryFeeCents !== input.amountCents) badRequest("The amount doesn't match the entry fee.");
  const { data, error } = await db().from("tournament_registrations").select("payment_id").eq("tournament_id", tournament.id).eq("team_id", input.teamId).neq("status", "withdrawn").maybeSingle();
  if (error) fail(error, "Registration lookup failed");
  if (!data) badRequest("Register the team first.");
  if (data.payment_id) badRequest("This team has already paid.");
}
async function sandboxCharge(actor, input) {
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
    reference: sandboxReference()
  }).select(PAYMENT_SELECT).single();
  if (error) fail(error, "Sandbox charge failed");
  const settled = input.purpose === "order" ? await db().from("orders").update({ status: "paid", provider_reference: data.reference }).eq("id", input.orderId) : await db().from("tournament_registrations").update({ payment_id: Number(data.id) }).eq("tournament_id", input.tournamentId).eq("team_id", input.teamId);
  if (settled.error) fail(settled.error, "Payment could not be recorded");
  return toView(data);
}

// server/routers/payments.ts
var id6 = z10.number().int().positive();
var paymentsRouter = router({
  mine: protectedProcedure.query(async ({ ctx }) => hasDb() ? listMyPayments({ id: ctx.user.id, role: ctx.user.role }) : []),
  sandboxCharge: protectedProcedure.input(z10.object({
    amountCents: z10.number().int().min(0).max(1e8),
    purpose: z10.enum(["entry_fee", "order"]),
    tournamentId: id6.optional(),
    teamId: id6.optional(),
    orderId: id6.optional()
  })).mutation(async ({ ctx, input }) => sandboxCharge({ id: ctx.user.id, role: ctx.user.role }, input))
});

// server/routers/prizes.ts
import { z as z11 } from "zod";
var id7 = z11.number().int().positive();
function seedItem(tournamentId) {
  if (!seedTournaments[tournamentId - 1]) notFound("Tournament");
  return seedTournamentListItem(tournamentId - 1);
}
var prizesRouter = router({
  breakdown: publicProcedure.input(z11.object({ tournamentId: id7 })).query(async ({ input }) => hasDb() ? prizeBreakdownFor(input.tournamentId) : seedItem(input.tournamentId).prizeBreakdown),
  payouts: publicProcedure.input(z11.object({ tournamentId: id7 })).query(async ({ input }) => {
    if (hasDb()) return listPayouts(input.tournamentId);
    return seedPayouts(input.tournamentId, seedItem(input.tournamentId));
  }),
  setPayoutStatus: adminProcedure.input(z11.object({ payoutId: id7, status: z11.enum(PAYOUT_STATUSES) })).mutation(async ({ ctx, input }) => setPayoutStatus({ id: ctx.user.id, role: ctx.user.role }, input))
});

// server/routers/storage.ts
import { z as z12 } from "zod";

// server/domain/storage.ts
import { nanoid as nanoid2 } from "nanoid";
var STORAGE_BUCKETS = ["avatars", "team-assets", "clan-assets", "match-proof", "media"];
var IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
var ALLOWED_TYPES = {
  avatars: IMAGE_TYPES,
  "team-assets": IMAGE_TYPES,
  "clan-assets": IMAGE_TYPES,
  "match-proof": IMAGE_TYPES,
  media: [...IMAGE_TYPES, "image/gif", "video/mp4", "video/webm"]
};
function sanitizeFileName(fileName) {
  const base = fileName.split(/[\\/]/).pop() ?? "upload";
  const cleaned = base.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-");
  const trimmed = cleaned.slice(-80);
  return trimmed || "upload";
}
function assertContentType(bucket2, contentType) {
  const normalized = contentType.trim().toLowerCase();
  if (!ALLOWED_TYPES[bucket2].includes(normalized)) {
    badRequest(`Files of type ${contentType} are not allowed in ${bucket2}. Allowed: ${ALLOWED_TYPES[bucket2].join(", ")}.`);
  }
  return normalized;
}
function buildObjectPath(userId, fileName) {
  return `${userId}/${Date.now()}-${nanoid2(8)}-${sanitizeFileName(fileName)}`;
}
async function createUploadUrl(userId, input) {
  const contentType = assertContentType(input.bucket, input.contentType);
  const client = db();
  const path = buildObjectPath(userId, input.fileName);
  const { data, error } = await client.storage.from(input.bucket).createSignedUploadUrl(path);
  if (error || !data) fail(error, "Signed upload URL failed");
  const publicUrl = client.storage.from(input.bucket).getPublicUrl(data.path).data.publicUrl;
  return { bucket: input.bucket, path: data.path, token: data.token, signedUrl: data.signedUrl, publicUrl, contentType };
}

// server/routers/storage.ts
var storageRouter = router({
  /**
   * Returns a signed upload URL for a Supabase Storage bucket. The client
   * uploads directly to `signedUrl` (or via `uploadToSignedUrl(path, token, file)`)
   * and then saves `publicUrl` on the profile/team/clan/media record.
   */
  createUploadUrl: protectedProcedure.input(z12.object({
    bucket: z12.enum(STORAGE_BUCKETS),
    fileName: z12.string().trim().min(1).max(200),
    contentType: z12.string().trim().min(3).max(100)
  })).mutation(({ ctx, input }) => createUploadUrl(ctx.user.id, input))
});

// server/routers/teams.ts
import { z as z13 } from "zod";
var id8 = z13.number().int().positive();
var url5 = z13.string().trim().url().max(500);
var socialsSchema = z13.object({
  twitter: z13.string().trim().max(200).optional(),
  instagram: z13.string().trim().max(200).optional(),
  youtube: z13.string().trim().max(200).optional(),
  tiktok: z13.string().trim().max(200).optional(),
  discord: z13.string().trim().max(200).optional()
}).strict();
var teamsRouter = router({
  mine: protectedProcedure.query(({ ctx }) => listMyTeams(ctx.user)),
  list: publicProcedure.input(z13.object({ game: z13.string().trim().max(80).optional(), region: z13.string().trim().max(40).optional(), search: z13.string().trim().max(80).optional(), limit: z13.number().int().min(1).max(200).optional() }).optional()).query(({ input }) => listTeams(input ?? {})),
  byId: publicProcedure.input(z13.object({ teamId: id8 })).query(({ ctx, input }) => getTeam(input.teamId, ctx.user)),
  create: protectedProcedure.input(z13.object({
    name: z13.string().trim().min(2).max(60),
    tag: z13.string().trim().min(2).max(8),
    game: z13.string().trim().min(2).max(80),
    region: z13.string().trim().max(40).optional(),
    description: z13.string().trim().max(500).optional(),
    logoUrl: url5.optional(),
    bannerUrl: url5.optional(),
    socials: socialsSchema.optional()
  })).mutation(({ ctx, input }) => createTeam(ctx.user, input)),
  update: protectedProcedure.input(z13.object({
    teamId: id8,
    name: z13.string().trim().min(2).max(60).optional(),
    tag: z13.string().trim().min(2).max(8).optional(),
    region: z13.string().trim().max(40).optional(),
    description: z13.string().trim().max(500).optional(),
    logoUrl: url5.or(z13.literal("")).optional(),
    bannerUrl: url5.or(z13.literal("")).optional(),
    socials: socialsSchema.optional()
  })).mutation(({ ctx, input }) => updateTeam(ctx.user, input)),
  invite: protectedProcedure.input(z13.object({
    teamId: id8,
    email: z13.string().trim().email().max(200).optional(),
    handle: z13.string().trim().min(2).max(40).optional(),
    userId: id8.optional(),
    role: z13.enum(TEAM_ROLES).optional(),
    message: z13.string().trim().max(300).optional()
  })).mutation(({ ctx, input }) => inviteToTeam(ctx.user, input)),
  invites: router({
    mine: protectedProcedure.query(({ ctx }) => listMyTeamInvites(ctx.user)),
    forTeam: protectedProcedure.input(z13.object({ teamId: id8 })).query(({ ctx, input }) => listTeamInvites(ctx.user, input.teamId)),
    respond: protectedProcedure.input(z13.object({ inviteId: id8, accept: z13.boolean() })).mutation(({ ctx, input }) => respondToTeamInvite(ctx.user, input)),
    revoke: protectedProcedure.input(z13.object({ inviteId: id8 })).mutation(({ ctx, input }) => revokeTeamInvite(ctx.user, input.inviteId))
  }),
  removeMember: protectedProcedure.input(z13.object({ teamId: id8, userId: id8 })).mutation(({ ctx, input }) => removeTeamMember(ctx.user, input)),
  transferCaptain: protectedProcedure.input(z13.object({ teamId: id8, userId: id8 })).mutation(({ ctx, input }) => transferCaptain(ctx.user, input)),
  lockLineup: protectedProcedure.input(z13.object({ teamId: id8 })).mutation(({ ctx, input }) => lockLineup(ctx.user, input.teamId)),
  unlockLineup: protectedProcedure.input(z13.object({ teamId: id8 })).mutation(({ ctx, input }) => unlockLineup(ctx.user, input.teamId)),
  linkClan: protectedProcedure.input(z13.object({ teamId: id8, clanId: id8 })).mutation(({ ctx, input }) => linkTeamToClan(ctx.user, input)),
  unlinkClan: protectedProcedure.input(z13.object({ teamId: id8 })).mutation(({ ctx, input }) => unlinkTeamFromClan(ctx.user, input.teamId))
});

// server/routers/tournaments.ts
import { z as z14 } from "zod";
var id9 = z14.number().int().positive();
var bestOf = z14.union([z14.literal(1), z14.literal(3), z14.literal(5), z14.literal(7)]);
var optionalText = (max) => z14.string().max(max).optional();
var listInput = z14.object({
  game: z14.string().trim().max(80).optional(),
  status: z14.enum(TOURNAMENT_STATUSES).optional(),
  format: z14.enum(TOURNAMENT_FORMATS).optional(),
  search: z14.string().trim().max(120).optional(),
  limit: z14.number().int().min(1).max(100).optional()
}).optional();
var createInput = z14.object({
  name: z14.string().trim().min(3).max(120),
  game: z14.string().trim().min(2).max(80),
  format: z14.enum(TOURNAMENT_FORMATS),
  startsAt: z14.date(),
  registrationClosesAt: z14.date().optional(),
  prizePoolCents: z14.number().int().min(0).max(1e9).optional(),
  entryFeeCents: z14.number().int().min(0).max(1e8).optional(),
  maxTeams: z14.number().int().min(2).max(256).optional(),
  rules: optionalText(8e3),
  sponsorName: optionalText(120),
  streamUrl: optionalText(500),
  clanEligible: z14.boolean().optional(),
  description: optionalText(4e3),
  checkinOpensAt: z14.date().optional(),
  bestOf: bestOf.optional(),
  prizeSplit: z14.array(z14.number().min(0).max(100)).min(1).max(16).optional(),
  sponsorContributionCents: z14.number().int().min(0).max(1e9).optional(),
  region: optionalText(60),
  discordUrl: optionalText(500),
  bannerUrl: optionalText(1e3),
  status: z14.enum(["draft", "registration"]).optional()
});
var updateInput = createInput.omit({ status: true }).partial().extend({ tournamentId: id9 });
var teamAction = z14.object({ tournamentId: id9, teamId: id9 });
var tournamentsRouter = router({
  list: publicProcedure.input(listInput).query(async ({ input }) => hasDb() ? listTournaments(input ?? {}) : seedTournamentList(input ?? {})),
  featured: publicProcedure.query(async () => hasDb() ? featuredTournaments() : seedTournamentList({ limit: 50 }).filter((row) => row.status === "live" || row.status === "checkin" || row.status === "registration").slice(0, 6)),
  byId: publicProcedure.input(z14.object({ tournamentId: id9 })).query(async ({ ctx, input }) => {
    const actor = ctx.user ? { id: ctx.user.id, role: ctx.user.role } : null;
    return hasDb() ? getTournamentDetail(input.tournamentId, actor) : seedTournamentDetail(input.tournamentId, actor);
  }),
  mine: protectedProcedure.query(async ({ ctx }) => {
    if (!hasDb()) return { organized: [], entered: [] };
    return myTournaments({ id: ctx.user.id, role: ctx.user.role });
  }),
  create: protectedProcedure.input(createInput).mutation(async ({ ctx, input }) => {
    if (!hasDb()) {
      return createTournamentForUser({ createdBy: ctx.user.id, name: input.name, game: input.game, format: input.format, startsAt: input.startsAt, registrationClosesAt: input.registrationClosesAt, prizePoolCents: input.prizePoolCents, entryFeeCents: input.entryFeeCents, maxTeams: input.maxTeams, rules: input.rules, sponsorName: input.sponsorName, streamUrl: input.streamUrl, clanEligible: input.clanEligible });
    }
    return createTournament({ id: ctx.user.id, role: ctx.user.role }, input);
  }),
  update: protectedProcedure.input(updateInput).mutation(async ({ ctx, input }) => {
    const { tournamentId, ...patch } = input;
    return updateTournament({ id: ctx.user.id, role: ctx.user.role }, tournamentId, patch);
  }),
  setStatus: protectedProcedure.input(z14.object({ tournamentId: id9, status: z14.enum(TOURNAMENT_STATUSES) })).mutation(async ({ ctx, input }) => setTournamentStatus({ id: ctx.user.id, role: ctx.user.role }, input.tournamentId, input.status)),
  register: protectedProcedure.input(teamAction.extend({ acceptRules: z14.literal(true) })).mutation(async ({ ctx, input }) => registerTeam({ id: ctx.user.id, role: ctx.user.role }, { tournamentId: input.tournamentId, teamId: input.teamId })),
  withdraw: protectedProcedure.input(teamAction).mutation(async ({ ctx, input }) => withdrawTeam({ id: ctx.user.id, role: ctx.user.role }, input)),
  checkIn: protectedProcedure.input(teamAction).mutation(async ({ ctx, input }) => checkInTeam({ id: ctx.user.id, role: ctx.user.role }, input)),
  generateBracket: protectedProcedure.input(z14.object({ tournamentId: id9, useCheckedInOnly: z14.boolean().optional(), regenerate: z14.boolean().optional() })).mutation(async ({ ctx, input }) => generateBracket({ id: ctx.user.id, role: ctx.user.role }, input)),
  standings: publicProcedure.input(z14.object({ tournamentId: id9 })).query(async ({ input }) => {
    if (hasDb()) return getStandings(input.tournamentId);
    return seedStandings(input.tournamentId) ?? notFound("Tournament");
  }),
  nextSwissRound: protectedProcedure.input(z14.object({ tournamentId: id9 })).mutation(async ({ ctx, input }) => nextSwissRound({ id: ctx.user.id, role: ctx.user.role }, input.tournamentId)),
  announcements: router({
    list: publicProcedure.input(z14.object({ tournamentId: id9 })).query(async ({ input }) => hasDb() ? listAnnouncements2(input.tournamentId) : []),
    create: protectedProcedure.input(z14.object({ tournamentId: id9, title: z14.string().trim().min(3).max(140), body: z14.string().trim().min(1).max(4e3), pinned: z14.boolean().optional() })).mutation(async ({ ctx, input }) => createAnnouncement2({ id: ctx.user.id, role: ctx.user.role }, input))
  })
});

// server/routers.ts
var appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true };
    })
  }),
  dashboard: dashboardRouter,
  clans: clansRouter,
  teams: teamsRouter,
  tournaments: tournamentsRouter,
  matches: matchesRouter,
  prizes: prizesRouter,
  payments: paymentsRouter,
  games: gamesRouter,
  notifications: notificationsRouter,
  media: mediaRouter,
  storage: storageRouter,
  community: communityRouter,
  sponsors: sponsorsRouter,
  store: storeRouter,
  analytics: analyticsRouter,
  admin: adminRouter
});

// server/_core/supabase.ts
import { createClient as createClient2 } from "@supabase/supabase-js";
var supabaseUrl = process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
var supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY ?? "";
function createOptionalSupabaseClient(url6, key) {
  if (!url6 || !key) return null;
  try {
    new URL(url6);
    return createClient2(url6, key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  } catch (error) {
    console.warn("[Supabase] Ignoring invalid server client configuration", error);
    return null;
  }
}
var supabase = createOptionalSupabaseClient(supabaseUrl, supabaseAnonKey);
function displayName(authUser) {
  return authUser.user_metadata?.full_name ?? authUser.user_metadata?.name ?? authUser.email ?? "Meno Arena player";
}
function fallbackUserId(supabaseUserId) {
  let hash = 2166136261;
  for (let index = 0; index < supabaseUserId.length; index++) {
    hash ^= supabaseUserId.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 1 || 1;
}
function buildFallbackUser(authUser, openId, now = /* @__PURE__ */ new Date()) {
  return {
    id: fallbackUserId(authUser.id),
    openId,
    name: displayName(authUser),
    email: authUser.email ?? null,
    loginMethod: "supabase",
    role: "user",
    createdAt: authUser.created_at ? new Date(authUser.created_at) : now,
    updatedAt: now,
    lastSignedIn: now
  };
}
async function authenticateSupabaseToken(token) {
  if (!token) return null;
  if (!supabase) {
    console.error(
      "[Supabase] Cannot verify bearer token: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the server environment"
    );
    return null;
  }
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    if (error) console.warn("[Supabase] Bearer token rejected:", error.message);
    return null;
  }
  const authUser = data.user;
  const openId = `supabase:${authUser.id}`;
  const now = /* @__PURE__ */ new Date();
  try {
    await upsertUser({
      openId,
      name: displayName(authUser),
      email: authUser.email ?? null,
      loginMethod: "supabase",
      lastSignedIn: now
    });
    const stored = await getUserByOpenId(openId);
    if (stored) return stored;
    console.warn("[Supabase] Authenticated user was not persisted (no database configured); using session-only user");
  } catch (persistError) {
    console.error("[Supabase] Failed to persist authenticated user; using session-only user", persistError);
  }
  return buildFallbackUser(authUser, openId, now);
}

// server/_core/context.ts
async function createContext(opts) {
  let user = null;
  const authorization = opts.req.headers.authorization;
  const bearerToken = authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : null;
  if (bearerToken) {
    try {
      user = await authenticateSupabaseToken(bearerToken);
    } catch (error) {
      console.error("[Auth] Supabase bearer authentication failed", error);
      user = null;
    }
  }
  if (!user) {
    try {
      user = await sdk.authenticateRequest(opts.req);
    } catch (error) {
      user = null;
    }
  }
  return {
    req: opts.req,
    res: opts.res,
    user
  };
}

// server/_core/app.ts
function createConfiguredApp(trpcPath) {
  const app2 = express();
  app2.use(express.json({ limit: "50mb" }));
  app2.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app2);
  registerOAuthRoutes(app2);
  app2.use(
    trpcPath,
    createExpressMiddleware({
      router: appRouter,
      createContext
    })
  );
  return app2;
}
function createVercelApiApp() {
  return createConfiguredApp("/");
}

// api/trpc-entry.ts
var app;
function handler(req, res) {
  try {
    app ??= createVercelApiApp();
    const originalUrl = req.url ?? "/";
    req.url = originalUrl.replace(/^\/api\/trpc/, "") || "/";
    return app(req, res);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[Vercel tRPC] App initialization failed", error);
    res.statusCode = 500;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: "Vercel tRPC app initialization failed", message }));
  }
}
export {
  handler as default
};
