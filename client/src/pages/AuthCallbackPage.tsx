import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import type { EmailOtpType } from "@supabase/supabase-js";
import { CircleAlert, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { trpc } from "@/lib/trpc";
import { seedProfileFromSignup } from "@/lib/onboarding";
import { callbackErrorFromLocation, friendlyAuthError, loginHref, safeNextPath } from "@/lib/authRedirects";
import { AuthShell } from "@/pages/LoginPage";

type Status = { state: "verifying" } | { state: "confirmed"; email: string | null } | { state: "failed"; message: string };

const SESSION_WAIT_MS = 6000;

/**
 * Landing page for every email link Supabase sends (confirmation, magic link, invite).
 * Handles the PKCE `?code=`, the `?token_hash=` template form, and the implicit `#access_token`
 * form, then forwards to the page the user originally wanted.
 */
export default function AuthCallbackPage() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const next = safeNextPath(params.get("next"));
  const [status, setStatus] = useState<Status>({ state: "verifying" });
  const utils = trpc.useUtils();

  useEffect(() => {
    let active = true;
    let timer: number | undefined;

    let finished = false;
    const finish = (email: string | null) => {
      if (!active || finished) return;
      finished = true;
      setStatus({ state: "confirmed", email });
      // First session after sign-up: copy the player card from auth metadata into the profile.
      void supabase.auth
        .getSession()
        .then(({ data }) => seedProfileFromSignup(data.session, input => utils.client.dashboard.updateProfile.mutate(input)))
        .catch(() => false)
        .finally(() => {
          if (active) timer = window.setTimeout(() => navigate(next, { replace: true }), 900);
        });
    };
    const fail = (message: string) => {
      if (active) setStatus({ state: "failed", message: friendlyAuthError(message) });
    };

    const linkError = callbackErrorFromLocation();
    if (linkError) {
      fail(linkError.description);
      return () => {
        active = false;
      };
    }

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED")) finish(session.user.email ?? null);
    });

    (async () => {
      const code = params.get("code");
      const tokenHash = params.get("token_hash");
      const type = params.get("type") as EmailOtpType | null;
      try {
        if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) return fail(error.message);
          if (data.session) return finish(data.session.user.email ?? null);
        } else if (tokenHash && type) {
          const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
          if (error) return fail(error.message);
          if (data.session) return finish(data.session.user.email ?? null);
        }
        // Implicit flow: supabase-js parses the URL hash itself; wait for it.
        const { data } = await supabase.auth.getSession();
        if (data.session) return finish(data.session.user.email ?? null);
        timer = window.setTimeout(() => fail("This link has expired or was already used."), SESSION_WAIT_MS);
      } catch (error) {
        fail(error instanceof Error ? error.message : "The link could not be verified.");
      }
    })();

    return () => {
      active = false;
      listener.subscription.unsubscribe();
      if (timer) window.clearTimeout(timer);
    };
  }, [navigate, next, params, utils]);

  return (
    <AuthShell>
      {status.state === "verifying" && (
        <div className="text-center sm:text-left">
          <Loader2 className="h-8 w-8 animate-spin text-lime-300" />
          <h2 className="mt-6 text-3xl font-semibold tracking-[-0.05em]">Verifying your link…</h2>
          <p className="mt-3 text-sm leading-6 text-white/50">Hold on while we confirm the link and open your session.</p>
        </div>
      )}
      {status.state === "confirmed" && (
        <div>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lime-300/10 text-lime-300"><MailCheck className="h-6 w-6" /></span>
          <h2 className="mt-6 text-3xl font-semibold tracking-[-0.05em]">You are in.</h2>
          <p className="mt-3 text-sm leading-6 text-white/50">{status.email ? `${status.email} is confirmed and signed in.` : "Your session is ready."} Taking you to {next === "/dashboard/player" ? "your dashboard" : next}…</p>
          <Button asChild className="mt-6 h-11 rounded-xl bg-lime-300 font-semibold text-black hover:bg-lime-200"><Link href={next}>Continue now</Link></Button>
        </div>
      )}
      {status.state === "failed" && (
        <div>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-red-400/10 text-red-200"><CircleAlert className="h-6 w-6" /></span>
          <h2 className="mt-6 text-3xl font-semibold tracking-[-0.05em]">This link did not work.</h2>
          <p className="mt-3 text-sm leading-6 text-white/50">{status.message}</p>
          <p className="mt-2 text-xs leading-5 text-white/35">Links are single-use and expire. If you already confirmed, just sign in. Otherwise request a fresh link from the sign-in page.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild className="h-11 rounded-xl bg-lime-300 font-semibold text-black hover:bg-lime-200"><Link href={loginHref(next)}>Go to sign in</Link></Button>
            <Button asChild variant="outline" className="h-11 rounded-xl border-white/15 bg-white/[0.03] text-white hover:bg-white/10"><Link href={loginHref(next, "magic")}>Email me a new link</Link></Button>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
