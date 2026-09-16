/**
 * Helpers for the email-based auth flows (confirmation, magic link, password reset).
 * Every link Supabase sends must land on an allow-listed URL, so all flows return to
 * /auth/callback (or /auth/reset) on the current origin and carry the page the user
 * wanted as a `next` query parameter.
 */

export type LoginMode = "signin" | "signup" | "magic" | "forgot";

/** Only allow same-origin, path-only redirects so `next` cannot bounce users off-site. */
export function safeNextPath(raw: string | null | undefined, fallback = "/dashboard/player") {
  if (!raw) return fallback;
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    return fallback;
  }
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/auth/") || value === "/login" || value === "/register") return fallback;
  return value;
}

export function currentOrigin() {
  return typeof window === "undefined" ? "" : window.location.origin;
}

/** Where confirmation and magic-link emails send the user back to. */
export function authCallbackUrl(next?: string) {
  const url = new URL("/auth/callback", currentOrigin());
  if (next && next !== "/dashboard/player") url.searchParams.set("next", next);
  return url.toString();
}

/** Where password-reset emails send the user back to. */
export function passwordResetUrl() {
  return new URL("/auth/reset", currentOrigin()).toString();
}

/** Build a /login link that returns to `next` after a successful sign-in. */
export function loginHref(next?: string, mode?: LoginMode) {
  const params = new URLSearchParams();
  if (next && next !== "/" && !next.startsWith("/login") && !next.startsWith("/register") && !next.startsWith("/auth/")) params.set("next", next);
  if (mode && mode !== "signin") params.set("mode", mode);
  const query = params.toString();
  return query ? `/login?${query}` : "/login";
}

/** Human-readable message for the Supabase auth errors users actually hit. */
export function friendlyAuthError(message: string | undefined) {
  const text = (message ?? "").toLowerCase();
  if (text.includes("invalid login credentials")) return "That email and password do not match. Check both and try again.";
  if (text.includes("email not confirmed")) return "Your email is not confirmed yet. Open the link we sent you, or request a new one.";
  if (text.includes("user already registered") || text.includes("already been registered")) return "An account with this email already exists. Sign in instead, or reset your password.";
  if (text.includes("rate limit") || text.includes("too many requests") || text.includes("security purposes")) return "Too many attempts for now. Wait a minute and try again.";
  if (text.includes("password should be") || text.includes("weak password")) return "Choose a stronger password: at least 8 characters with letters and numbers.";
  if (text.includes("signups not allowed") || text.includes("signup is disabled")) return "New sign-ups are currently closed for this arena.";
  if (text.includes("expired")) return "That link has expired. Request a new one.";
  return message || "Something went wrong. Try again.";
}

/** Read the error Supabase appends to a callback URL (query or hash form). */
export function callbackErrorFromLocation() {
  if (typeof window === "undefined") return null;
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const description = query.get("error_description") ?? hash.get("error_description");
  const code = query.get("error_code") ?? hash.get("error_code") ?? query.get("error") ?? hash.get("error");
  if (!description && !code) return null;
  return { code: code ?? "unknown", description: (description ?? "The link could not be verified.").replace(/\+/g, " ") };
}

/** Password guidance shown while the user types. Supabase's floor is 6 characters. */
export function passwordStrength(password: string): { score: 0 | 1 | 2 | 3; label: string } {
  if (!password) return { score: 0, label: "" };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^a-zA-Z0-9]/.test(password)) score += 1;
  if (password.length < 6) return { score: 0, label: "Too short" };
  if (score <= 1) return { score: 1, label: "Weak" };
  if (score === 2) return { score: 2, label: "Good" };
  return { score: 3, label: "Strong" };
}
