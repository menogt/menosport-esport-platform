import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { CircleAlert, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { callbackErrorFromLocation, friendlyAuthError, loginHref, passwordStrength } from "@/lib/authRedirects";
import { AuthShell } from "@/pages/LoginPage";

type Status = "checking" | "ready" | "missing" | "failed";

const SESSION_WAIT_MS = 6000;

/** Target of the password-reset email. Supabase opens a recovery session; the user picks a new password here. */
export default function ResetPasswordPage() {
  const [, navigate] = useLocation();
  const [status, setStatus] = useState<Status>("checking");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const error = callbackErrorFromLocation();
    if (error) {
      setLinkError(friendlyAuthError(error.description));
      setStatus("failed");
      return;
    }
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (session && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN" || event === "INITIAL_SESSION")) setStatus("ready");
    });
    (async () => {
      const code = new URLSearchParams(window.location.search).get("code");
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError && active) {
          setLinkError(friendlyAuthError(exchangeError.message));
          setStatus("failed");
          return;
        }
      }
      const { data } = await supabase.auth.getSession();
      if (active && data.session) setStatus("ready");
    })();
    const timer = window.setTimeout(() => {
      if (active) setStatus(current => (current === "checking" ? "missing" : current));
    }, SESSION_WAIT_MS);
    return () => {
      active = false;
      listener.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  const strength = passwordStrength(password);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (password.length < 6) return setFormError("Use at least 6 characters. 8 or more with numbers is safer.");
    if (password !== confirm) return setFormError("The two passwords do not match.");
    setPending(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) return setFormError(friendlyAuthError(error.message));
      toast.success("Password updated. You are signed in.");
      navigate("/dashboard/player", { replace: true });
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthShell>
      {status === "checking" && (
        <div>
          <Loader2 className="h-8 w-8 animate-spin text-lime-300" />
          <h2 className="mt-6 text-3xl font-semibold tracking-[-0.05em]">Opening your recovery link…</h2>
          <p className="mt-3 text-sm leading-6 text-white/50">One moment while we verify the link from your email.</p>
        </div>
      )}
      {(status === "missing" || status === "failed") && (
        <div>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-red-400/10 text-red-200"><CircleAlert className="h-6 w-6" /></span>
          <h2 className="mt-6 text-3xl font-semibold tracking-[-0.05em]">{status === "failed" ? "This reset link did not work." : "No recovery session found."}</h2>
          <p className="mt-3 text-sm leading-6 text-white/50">{linkError ?? "Open this page from the link in your password-reset email. Links are single-use and expire after a short while."}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild className="h-11 rounded-xl bg-lime-300 font-semibold text-black hover:bg-lime-200"><Link href={loginHref(undefined, "forgot")}>Request a new link</Link></Button>
            <Button asChild variant="outline" className="h-11 rounded-xl border-white/15 bg-white/[0.03] text-white hover:bg-white/10"><Link href="/login">Back to sign in</Link></Button>
          </div>
        </div>
      )}
      {status === "ready" && (
        <div>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lime-300/10 text-lime-300"><KeyRound className="h-6 w-6" /></span>
          <h2 className="mt-6 text-3xl font-semibold tracking-[-0.05em]">Choose a new password.</h2>
          <p className="mt-3 text-sm leading-6 text-white/50">Your recovery link is verified. Set a new password and you will be signed in straight away.</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="new-password" className="text-xs uppercase tracking-[0.16em] text-white/55">New password</Label>
              <div className="relative">
                <Input id="new-password" type={show ? "text" : "password"} autoComplete="new-password" required minLength={6} value={password} onChange={event => setPassword(event.target.value)} placeholder="At least 8 characters" className="h-12 rounded-xl border-white/10 bg-white/[0.04] pr-12 text-white placeholder:text-white/25" />
                <button type="button" onClick={() => setShow(value => !value)} aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-white/40 transition-colors hover:text-lime-300">
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {password && (
                <div className="flex items-center gap-2" aria-live="polite">
                  <span className="flex flex-1 gap-1">
                    {[1, 2, 3].map(step => <i key={step} className={`h-1 flex-1 rounded-full ${strength.score >= step ? (strength.score === 1 ? "bg-red-300" : strength.score === 2 ? "bg-amber-300" : "bg-lime-300") : "bg-white/10"}`} />)}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">{strength.label}</span>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-new-password" className="text-xs uppercase tracking-[0.16em] text-white/55">Confirm password</Label>
              <Input id="confirm-new-password" type={show ? "text" : "password"} autoComplete="new-password" required minLength={6} value={confirm} onChange={event => setConfirm(event.target.value)} placeholder="Repeat your new password" className="h-12 rounded-xl border-white/10 bg-white/[0.04] text-white placeholder:text-white/25" aria-invalid={confirm.length > 0 && confirm !== password} />
            </div>
            {formError && <p role="alert" className="rounded-xl border border-red-300/25 bg-red-400/10 px-4 py-3 text-sm text-red-100">{formError}</p>}
            <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl bg-lime-300 font-semibold text-black hover:bg-lime-200">
              {pending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</> : "Save new password"}
            </Button>
          </form>
        </div>
      )}
    </AuthShell>
  );
}
