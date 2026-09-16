import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

/**
 * Sign-up collects the player card up front, but the profile row can only be written by an
 * authenticated user. So the answers ride along as Supabase auth metadata and are copied to
 * the profile the first time a session exists (immediately, or after email confirmation).
 */

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 20;
export const HANDLE_PATTERN = /^[A-Z0-9_]+$/;

export type AccountType = "player" | "captain" | "organizer" | "sponsor";

export const ACCOUNT_TYPES: ReadonlyArray<{ value: AccountType; label: string; hint: string }> = [
  { value: "player", label: "Player", hint: "Compete, join teams, enter brackets." },
  { value: "captain", label: "Team captain", hint: "Run a roster and register it for tournaments." },
  { value: "organizer", label: "Tournament organizer", hint: "Host events, seed brackets, publish results." },
  { value: "sponsor", label: "Sponsor / brand", hint: "Back events and clans with campaigns." },
];

export const REGION_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "SEA", label: "Southeast Asia" },
  { value: "APAC", label: "Asia Pacific" },
  { value: "MENA", label: "Middle East & North Africa" },
  { value: "EU", label: "Europe" },
  { value: "NA", label: "North America" },
  { value: "SA", label: "South America" },
  { value: "OCE", label: "Oceania" },
];

export type SignupProfile = {
  full_name?: string;
  handle?: string;
  primary_game?: string;
  region?: string;
  account_type?: AccountType;
  organization_clan_id?: number | null;
  organization_name?: string | null;
  profile_seeded?: boolean;
};

/** Upper-case, strip anything outside A-Z 0-9 _, cap the length. */
export function normalizeHandle(raw: string) {
  return raw.toUpperCase().replace(/\s+/g, "_").replace(/[^A-Z0-9_]/g, "").slice(0, HANDLE_MAX);
}

export function handleProblem(handle: string): string | null {
  if (handle.length < HANDLE_MIN) return `At least ${HANDLE_MIN} characters.`;
  if (handle.length > HANDLE_MAX) return `At most ${HANDLE_MAX} characters.`;
  if (!HANDLE_PATTERN.test(handle)) return "Letters, numbers and underscores only.";
  if (/^_+$/.test(handle)) return "Add a letter or a number.";
  return null;
}

/** Suggest a handle from a name or email while the user has not typed one. */
export function suggestHandle(name: string, email: string) {
  const base = name.trim() || email.split("@")[0] || "";
  return normalizeHandle(base).slice(0, HANDLE_MAX);
}

export function readSignupProfile(metadata: Record<string, unknown> | undefined | null): SignupProfile {
  const meta = metadata ?? {};
  const str = (key: string) => (typeof meta[key] === "string" && (meta[key] as string).trim() ? (meta[key] as string).trim() : undefined);
  const accountType = str("account_type");
  return {
    full_name: str("full_name"),
    handle: str("handle"),
    primary_game: str("primary_game"),
    region: str("region"),
    account_type: ACCOUNT_TYPES.some(type => type.value === accountType) ? (accountType as AccountType) : undefined,
    organization_clan_id: typeof meta.organization_clan_id === "number" ? (meta.organization_clan_id as number) : null,
    organization_name: str("organization_name") ?? null,
    profile_seeded: meta.profile_seeded === true,
  };
}

type ProfileWriter = (input: { handle: string; region?: string; primaryGame?: string; bio?: string }) => Promise<unknown>;

/**
 * Copy the sign-up answers into the player profile once, then mark the auth user so it never
 * runs again. Safe to call on every sign-in; a no-op unless there is something to seed.
 * Returns true when a profile was written.
 */
export async function seedProfileFromSignup(session: Session | null, writeProfile: ProfileWriter): Promise<boolean> {
  if (!session) return false;
  const profile = readSignupProfile(session.user.user_metadata as Record<string, unknown>);
  if (profile.profile_seeded || !profile.handle) return false;
  const bioParts: string[] = [];
  if (profile.account_type && profile.account_type !== "player") bioParts.push(ACCOUNT_TYPES.find(type => type.value === profile.account_type)?.label ?? "");
  if (profile.organization_name) bioParts.push(`Represents ${profile.organization_name}`);
  try {
    await writeProfile({
      handle: profile.handle,
      region: profile.region,
      primaryGame: profile.primary_game,
      bio: bioParts.filter(Boolean).join(" · ") || undefined,
    });
  } catch (error) {
    // Most likely the server has no database key yet; leave the metadata in place and retry next sign-in.
    console.warn("[Onboarding] Profile seed skipped:", error instanceof Error ? error.message : error);
    return false;
  }
  const { error } = await supabase.auth.updateUser({ data: { profile_seeded: true } });
  if (error) console.warn("[Onboarding] Could not mark profile as seeded:", error.message);
  return true;
}
