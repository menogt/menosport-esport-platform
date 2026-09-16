import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowLeft, ArrowRight, AtSign, Building2, Check, CircleAlert, Eye, EyeOff, Gamepad2, Globe2, KeyRound, Loader2, LockKeyhole, MailCheck, Sparkles, UserRound, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { GAMES } from "@shared/games";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { authCallbackUrl, friendlyAuthError, passwordResetUrl, passwordStrength, safeNextPath, type LoginMode } from "@/lib/authRedirects";
import { ACCOUNT_TYPES, HANDLE_MAX, REGION_OPTIONS, handleProblem, normalizeHandle, seedProfileFromSignup, suggestHandle, type AccountType, type SignupProfile } from "@/lib/onboarding";

type SentKind = "confirm" | "magic" | "reset";
type SignupStep = 1 | 2;

const MODE_COPY: Record<LoginMode, { eyebrow: string; title: string; body: string }> = {
  signin: { eyebrow: "Secure access", title: "Enter the arena.", body: "Sign in to manage your teams, matches, and tournament commitments." },
  signup: { eyebrow: "New player", title: "Create your player seat.", body: "One account for your profile, teams, clans, and every bracket you enter." },
  magic: { eyebrow: "Passwordless", title: "Sign in with a link.", body: "We email you a one-time sign-in link. No password to remember." },
  forgot: { eyebrow: "Account recovery", title: "Reset your password.", body: "Enter your email and we send a secure link to choose a new password." },
};

const SENT_COPY: Record<SentKind, { title: string; body: string }> = {
  confirm: { title: "Confirm your email.", body: "We sent a confirmation link. Open it on this device to activate your account; your player card is ready and waiting." },
  magic: { title: "Your sign-in link is on its way.", body: "Open the link from your inbox to sign in. It works once and expires after a short while." },
  reset: { title: "Check your inbox.", body: "If an account exists for that email, a password reset link is on its way." },
};

const RESEND_COOLDOWN_SECONDS = 60;
const INDEPENDENT = "independent";

function isKnownMode(value: string | null): value is LoginMode {
  return value === "signin" || value === "signup" || value === "magic" || value === "forgot";
}

export default function LoginPage({ initialMode }: { initialMode?: LoginMode } = {}) {
  const [, navigate] = useLocation();
  const search = useSearch();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const next = safeNextPath(params.get("next"));
  const modeParam = params.get("mode");
  const { isAuthenticated, loading: authLoading, user } = useAuth();
  const utils = trpc.useUtils();

  const [mode, setMode] = useState<LoginMode>(initialMode ?? (isKnownMode(modeParam) ? modeParam : "signin"));
  const [step, setStep] = useState<SignupStep>(1);
  const [sent, setSent] = useState<{ kind: SentKind; email: string } | null>(null);

  // Account
  const [fullName, setFullName] = useState("");
  const [handle, setHandle] = useState("");
  const [handleTouched, setHandleTouched] = useState(false);
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  // Player card
  const [primaryGame, setPrimaryGame] = useState("");
  const [region, setRegion] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("player");
  const [organization, setOrganization] = useState<string>(INDEPENDENT);

  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  // Already signed in: there is nothing to do here, go where the user wanted.
  useEffect(() => {
    if (!authLoading && isAuthenticated && !pending) navigate(next, { replace: true });
  }, [authLoading, isAuthenticated, navigate, next, pending]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown(value => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    setFormError(null);
  }, [mode, step]);

  // Suggest a username from the name or email until the user edits it.
  useEffect(() => {
    if (mode !== "signup" || handleTouched) return;
    setHandle(suggestHandle(fullName, email));
  }, [fullName, email, handleTouched, mode]);

  const handleIssue = handle ? handleProblem(handle) : null;
  const debouncedHandle = useDebounced(handle, 400);
  const availability = trpc.dashboard.handleAvailable.useQuery(
    { handle: debouncedHandle },
    { enabled: mode === "signup" && debouncedHandle.length >= 3 && !handleProblem(debouncedHandle), staleTime: 30_000, retry: false },
  );
  const handleState: "idle" | "checking" | "available" | "taken" | "invalid" =
    !handle ? "idle" : handleIssue ? "invalid" : debouncedHandle !== handle || availability.isFetching ? "checking" : !availability.data?.checked ? "idle" : availability.data.available ? "available" : "taken";

  const clans = trpc.clans.directory.useQuery({ limit: 100 }, { enabled: mode === "signup" && step === 2, staleTime: 5 * 60_000 });
  const clanOptions = (clans.data ?? []) as Array<{ id: number; name: string; tag: string }>;

  const strength = passwordStrength(password);
  const copy = MODE_COPY[mode];

  function switchMode(target: LoginMode) {
    setMode(target);
    setStep(1);
    setSent(null);
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setUnconfirmedEmail(null);
  }

  function validateAccountStep(): string | null {
    if (!fullName.trim()) return "Tell us your name so teammates recognise you.";
    if (!handle) return "Choose a username.";
    if (handleIssue) return `Username: ${handleIssue}`;
    if (handleState === "taken") return "That username is taken. Pick another.";
    if (!email.trim()) return "Enter your email address.";
    if (password.length < 6) return "Use at least 6 characters. 8 or more with numbers is safer.";
    if (password !== confirmPassword) return "The two passwords do not match.";
    return null;
  }

  function continueToPlayerCard(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validateAccountStep();
    if (problem) return setFormError(problem);
    setFormError(null);
    setStep(2);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setUnconfirmedEmail(null);
    const trimmedEmail = email.trim().toLowerCase();

    setPending(true);
    try {
      if (mode === "signin") {
        const { data, error } = await supabase.auth.signInWithPassword({ email: trimmedEmail, password });
        if (error) {
          if (error.message.toLowerCase().includes("email not confirmed")) setUnconfirmedEmail(trimmedEmail);
          setFormError(friendlyAuthError(error.message));
          return;
        }
        // Players who confirmed on another device still have their sign-up answers waiting.
        await seedProfileFromSignup(data.session, input => utils.client.dashboard.updateProfile.mutate(input));
        toast.success("Welcome back to Meno Arena.");
        navigate(next, { replace: true });
        return;
      }

      if (mode === "signup") {
        const problem = validateAccountStep();
        if (problem) {
          setStep(1);
          return setFormError(problem);
        }
        if (!primaryGame) return setFormError("Pick the game you mainly compete in.");
        if (!region) return setFormError("Pick your region.");
        const chosenClan = organization === INDEPENDENT ? null : clanOptions.find(clan => String(clan.id) === organization) ?? null;
        const metadata: SignupProfile = {
          full_name: fullName.trim(),
          handle,
          primary_game: primaryGame,
          region,
          account_type: accountType,
          organization_clan_id: chosenClan?.id ?? null,
          organization_name: chosenClan ? `${chosenClan.name} [${chosenClan.tag}]` : null,
          profile_seeded: false,
        };
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { data: metadata, emailRedirectTo: authCallbackUrl(next) },
        });
        if (error) return setFormError(friendlyAuthError(error.message));
        // Supabase returns a placeholder user with no identities when the email is already registered.
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setStep(1);
          setFormError("An account with this email already exists. Sign in instead, or reset your password.");
          return;
        }
        if (data.session) {
          await seedProfileFromSignup(data.session, input => utils.client.dashboard.updateProfile.mutate(input));
          toast.success(`Welcome to Meno Arena, ${handle}.`);
          navigate(next, { replace: true });
          return;
        }
        setSent({ kind: "confirm", email: trimmedEmail });
        setCooldown(RESEND_COOLDOWN_SECONDS);
        return;
      }

      if (mode === "magic") {
        const { error } = await supabase.auth.signInWithOtp({ email: trimmedEmail, options: { emailRedirectTo: authCallbackUrl(next), shouldCreateUser: false } });
        if (error) return setFormError(friendlyAuthError(error.message));
        setSent({ kind: "magic", email: trimmedEmail });
        setCooldown(RESEND_COOLDOWN_SECONDS);
        return;
      }

      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, { redirectTo: passwordResetUrl() });
        if (error) return setFormError(friendlyAuthError(error.message));
        setSent({ kind: "reset", email: trimmedEmail });
        setCooldown(RESEND_COOLDOWN_SECONDS);
      }
    } finally {
      setPending(false);
    }
  }

  async function resend(kind: SentKind, target: string) {
    if (cooldown > 0) return;
    setPending(true);
    try {
      const { error } =
        kind === "confirm"
          ? await supabase.auth.resend({ type: "signup", email: target, options: { emailRedirectTo: authCallbackUrl(next) } })
          : kind === "magic"
            ? await supabase.auth.signInWithOtp({ email: target, options: { emailRedirectTo: authCallbackUrl(next), shouldCreateUser: false } })
            : await supabase.auth.resetPasswordForEmail(target, { redirectTo: passwordResetUrl() });
      if (error) {
        toast.error(friendlyAuthError(error.message));
        return;
      }
      toast.success(`Sent again to ${target}.`);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      if (!sent) setSent({ kind, email: target });
    } finally {
      setPending(false);
    }
  }

  if (!authLoading && isAuthenticated && user && !pending) {
    return (
      <AuthShell>
        <div className="grid min-h-[40vh] place-items-center text-center">
          <div>
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-lime-300" />
            <p className="mt-4 text-sm text-white/55">Signed in as {user.email}. Taking you to {next === "/dashboard/player" ? "your dashboard" : next}…</p>
          </div>
        </div>
      </AuthShell>
    );
  }

  if (sent) {
    const sentCopy = SENT_COPY[sent.kind];
    return (
      <AuthShell>
        <div className="mb-8">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lime-300/10 text-lime-300"><MailCheck className="h-6 w-6" /></span>
          <h2 className="mt-6 text-4xl font-semibold tracking-[-0.05em]">{sentCopy.title}</h2>
          <p className="mt-4 text-sm leading-6 text-white/50">{sentCopy.body}</p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 font-mono text-xs text-white/70">{sent.email}</p>
        </div>
        {sent.kind === "confirm" && (
          <div className="mb-6 rounded-2xl border border-lime-300/15 bg-lime-300/[0.05] p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-lime-300">Your player card</p>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <dt className="text-white/40">Username</dt><dd className="font-semibold text-white">{handle}</dd>
              <dt className="text-white/40">Name</dt><dd className="text-white/80">{fullName}</dd>
              <dt className="text-white/40">Game</dt><dd className="text-white/80">{primaryGame}</dd>
              <dt className="text-white/40">Region</dt><dd className="text-white/80">{REGION_OPTIONS.find(option => option.value === region)?.label ?? region}</dd>
              <dt className="text-white/40">Joining as</dt><dd className="text-white/80">{ACCOUNT_TYPES.find(type => type.value === accountType)?.label}</dd>
              <dt className="text-white/40">Organization</dt><dd className="text-white/80">{organization === INDEPENDENT ? "Independent" : clanOptions.find(clan => String(clan.id) === organization)?.name ?? "—"}</dd>
            </dl>
          </div>
        )}
        <ol className="space-y-3 text-sm text-white/55">
          <li className="flex gap-3"><span className="font-mono text-[10px] text-lime-300">01</span>Look for an email from Meno Arena. Check spam or promotions if it is not in your inbox after a minute.</li>
          <li className="flex gap-3"><span className="font-mono text-[10px] text-lime-300">02</span>Open the link on this device so your session lands here.</li>
          {sent.kind === "confirm" && <li className="flex gap-3"><span className="font-mono text-[10px] text-lime-300">03</span>Already confirmed? Sign in with your password below.</li>}
        </ol>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button type="button" variant="outline" disabled={pending || cooldown > 0} onClick={() => void resend(sent.kind, sent.email)} className="h-11 rounded-xl border-white/15 bg-white/[0.03] text-white hover:bg-white/10">
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend email"}
          </Button>
          <Button type="button" onClick={() => { setSent(null); switchMode("signin"); }} className="h-11 rounded-xl bg-lime-300 font-semibold text-black hover:bg-lime-200">
            <ArrowLeft className="mr-2 h-4 w-4" />Back to sign in
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-lime-300">{copy.eyebrow}</p>
        <h2 className="mt-4 text-4xl font-semibold tracking-[-0.05em]">{copy.title}</h2>
        <p className="mt-4 text-sm leading-6 text-white/50">{copy.body}</p>
      </div>

      {(mode === "signin" || mode === "signup") && (
        <div className="mb-6 grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.03] p-1 text-xs font-semibold" role="tablist" aria-label="Sign in or create account">
          <button type="button" role="tab" aria-selected={mode === "signin"} onClick={() => switchMode("signin")} className={`h-9 rounded-lg transition-colors ${mode === "signin" ? "bg-lime-300 text-black" : "text-white/55 hover:text-white"}`}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === "signup"} onClick={() => switchMode("signup")} className={`h-9 rounded-lg transition-colors ${mode === "signup" ? "bg-lime-300 text-black" : "text-white/55 hover:text-white"}`}>Create account</button>
        </div>
      )}

      {mode === "signup" && (
        <ol className="mb-6 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.16em]" aria-label="Sign-up progress">
          <StepPill index={1} label="Account" active={step === 1} done={step > 1} />
          <span className="h-px flex-1 bg-white/10" />
          <StepPill index={2} label="Player card" active={step === 2} done={false} />
        </ol>
      )}

      {mode === "signup" && step === 1 && (
        <form onSubmit={continueToPlayerCard} className="space-y-5">
          <Field id="full-name" label="Full name" icon={<UserRound className="h-3.5 w-3.5" />}>
            <Input id="full-name" autoComplete="name" required maxLength={60} value={fullName} onChange={event => setFullName(event.target.value)} placeholder="Your real or stage name" className={inputClass} />
          </Field>
          <Field id="handle" label="Username" icon={<AtSign className="h-3.5 w-3.5" />} trailing={<HandleStatus state={handleState} />}>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center font-mono text-sm text-white/30">@</span>
              <Input id="handle" autoComplete="username" required maxLength={HANDLE_MAX} value={handle} onChange={event => { setHandleTouched(true); setHandle(normalizeHandle(event.target.value)); }} placeholder="YOUR_TAG" spellCheck={false} className={`${inputClass} pl-9 font-mono uppercase tracking-[0.08em]`} aria-invalid={handleState === "invalid" || handleState === "taken"} aria-describedby="handle-hint" />
            </div>
            <p id="handle-hint" className={`text-[11px] leading-5 ${handleIssue && handleTouched ? "text-red-200" : "text-white/35"}`}>{handleIssue && handleTouched ? handleIssue : "3 to 20 letters, numbers or underscores. This is how teammates and brackets identify you."}</p>
          </Field>
          <Field id="email" label="Email address">
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="captain@yourorg.gg" className={inputClass} />
          </Field>
          <Field id="password" label="Password">
            <PasswordInput id="password" value={password} onChange={setPassword} show={showPassword} onToggle={() => setShowPassword(value => !value)} autoComplete="new-password" placeholder="At least 8 characters" />
            {password && <StrengthMeter score={strength.score} label={strength.label} />}
          </Field>
          <Field id="confirm-password" label="Confirm password">
            <Input id="confirm-password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={6} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} placeholder="Repeat your password" className={inputClass} aria-invalid={confirmPassword.length > 0 && confirmPassword !== password} />
          </Field>
          <FormError message={formError} />
          <Button type="submit" className="h-12 w-full rounded-xl bg-lime-300 font-semibold text-black transition-transform hover:bg-lime-200 active:scale-[0.98]">
            Continue to player card <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </form>
      )}

      {mode === "signup" && step === 2 && (
        <form onSubmit={submit} className="space-y-5">
          <Field id="primary-game" label="Primary game" icon={<Gamepad2 className="h-3.5 w-3.5" />}>
            <select id="primary-game" required value={primaryGame} onChange={event => setPrimaryGame(event.target.value)} className={selectClass}>
              <option value="" disabled>Select the game you mainly compete in</option>
              {GAMES.map(game => <option key={game.slug} value={game.name}>{game.name}</option>)}
            </select>
          </Field>
          <Field id="region" label="Region" icon={<Globe2 className="h-3.5 w-3.5" />}>
            <select id="region" required value={region} onChange={event => setRegion(event.target.value)} className={selectClass}>
              <option value="" disabled>Where do you play from?</option>
              {REGION_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label} ({option.value})</option>)}
            </select>
          </Field>
          <fieldset>
            <legend className="mb-2 text-xs uppercase tracking-[0.16em] text-white/55">Joining as</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {ACCOUNT_TYPES.map(type => (
                <label key={type.value} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors ${accountType === type.value ? "border-lime-300/60 bg-lime-300/[0.07]" : "border-white/10 bg-white/[0.02] hover:border-white/25"}`}>
                  <input type="radio" name="account-type" value={type.value} checked={accountType === type.value} onChange={() => setAccountType(type.value)} className="sr-only" />
                  <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${accountType === type.value ? "border-lime-300 bg-lime-300 text-black" : "border-white/25"}`}>{accountType === type.value && <Check className="h-3 w-3" />}</span>
                  <span><span className="block text-sm font-semibold text-white">{type.label}</span><span className="block text-[11px] leading-4 text-white/45">{type.hint}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <Field id="organization" label="Organization" icon={<Building2 className="h-3.5 w-3.5" />} trailing={<span className="text-[11px] text-white/35">Optional</span>}>
            <select id="organization" value={organization} onChange={event => setOrganization(event.target.value)} className={selectClass} disabled={clans.isLoading}>
              <option value={INDEPENDENT}>{clans.isLoading ? "Loading organizations…" : "Independent (no organization yet)"}</option>
              {clanOptions.map(clan => <option key={clan.id} value={String(clan.id)}>{clan.name} [{clan.tag}]</option>)}
            </select>
            <p className="text-[11px] leading-5 text-white/35">{organization === INDEPENDENT ? "You can create or join a clan any time from your dashboard." : "We record the affiliation on your player card. The clan owner can invite your username to make it official."}</p>
          </Field>
          <FormError message={formError} />
          <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={() => setStep(1)} className="h-12 rounded-xl border-white/15 bg-white/[0.03] px-4 text-white hover:bg-white/10"><ArrowLeft className="h-4 w-4" /></Button>
            <Button type="submit" disabled={pending} className="h-12 flex-1 rounded-xl bg-lime-300 font-semibold text-black transition-transform hover:bg-lime-200 active:scale-[0.98]">
              {pending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating your seat…</> : "Create account"}
            </Button>
          </div>
          <p className="text-[11px] leading-5 text-white/35">You will receive a confirmation email before your first sign-in. Everything here can be changed later from your profile.</p>
        </form>
      )}

      {mode !== "signup" && (
        <form onSubmit={submit} className="space-y-5">
          <Field id="email" label="Email address">
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="captain@yourorg.gg" className={inputClass} />
          </Field>
          {mode === "signin" && (
            <Field id="password" label="Password" trailing={<button type="button" onClick={() => switchMode("forgot")} className="text-[11px] text-white/45 transition-colors hover:text-lime-300">Forgot password?</button>}>
              <PasswordInput id="password" value={password} onChange={setPassword} show={showPassword} onToggle={() => setShowPassword(value => !value)} autoComplete="current-password" placeholder="Your password" />
            </Field>
          )}
          <FormError message={formError}>
            {unconfirmedEmail && (
              <button type="button" disabled={pending || cooldown > 0} onClick={() => void resend("confirm", unconfirmedEmail)} className="mt-1 block text-xs font-semibold text-lime-300 hover:underline disabled:opacity-50">
                {cooldown > 0 ? `Resend confirmation in ${cooldown}s` : "Resend the confirmation email"}
              </button>
            )}
          </FormError>
          <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl bg-lime-300 font-semibold text-black transition-transform hover:bg-lime-200 active:scale-[0.98]">
            {pending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Connecting…</> : mode === "signin" ? "Sign in" : mode === "magic" ? "Email me a sign-in link" : "Send reset link"}
          </Button>
        </form>
      )}

      <div className="mt-6 space-y-3 border-t border-white/[0.08] pt-6 text-sm">
        {mode === "signin" && (
          <button type="button" onClick={() => switchMode("magic")} className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-left text-white/65 transition-colors hover:border-lime-300/40 hover:text-white">
            <WandSparkles className="h-4 w-4 text-lime-300" /><span><span className="block font-semibold text-white">Sign in with an email link</span><span className="text-xs text-white/45">Skip the password. We email you a one-time link.</span></span>
          </button>
        )}
        {(mode === "magic" || mode === "forgot") && (
          <button type="button" onClick={() => switchMode("signin")} className="flex items-center gap-2 text-white/45 transition-colors hover:text-lime-300"><ArrowLeft className="h-4 w-4" />Back to password sign in</button>
        )}
        {mode === "magic" && <p className="flex items-start gap-2 text-xs leading-5 text-white/40"><Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-300" />Links only work for existing accounts. New here? <button type="button" onClick={() => switchMode("signup")} className="text-lime-300 hover:underline">Create an account first.</button></p>}
        {mode === "forgot" && <p className="flex items-start gap-2 text-xs leading-5 text-white/40"><KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-300" />The reset link opens a page where you choose a new password, then you are signed in.</p>}
      </div>
    </AuthShell>
  );
}

const inputClass = "h-12 rounded-xl border-white/10 bg-white/[0.04] text-white placeholder:text-white/25";
const selectClass = "h-12 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-lime-300/60 disabled:opacity-60 [&>option]:bg-[#101510]";

function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function Field({ id, label, icon, trailing, children }: { id: string; label: string; icon?: ReactNode; trailing?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id} className="flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] text-white/55">{icon && <span className="text-lime-300">{icon}</span>}{label}</Label>
        {trailing}
      </div>
      {children}
    </div>
  );
}

function PasswordInput({ id, value, onChange, show, onToggle, autoComplete, placeholder }: { id: string; value: string; onChange: (value: string) => void; show: boolean; onToggle: () => void; autoComplete: string; placeholder: string }) {
  return (
    <div className="relative">
      <Input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} required minLength={6} value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} className={`${inputClass} pr-12`} />
      <button type="button" onClick={onToggle} aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-white/40 transition-colors hover:text-lime-300">
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function StrengthMeter({ score, label }: { score: number; label: string }) {
  return (
    <div className="flex items-center gap-2" aria-live="polite">
      <span className="flex flex-1 gap-1">
        {[1, 2, 3].map(step => <i key={step} className={`h-1 flex-1 rounded-full ${score >= step ? (score === 1 ? "bg-red-300" : score === 2 ? "bg-amber-300" : "bg-lime-300") : "bg-white/10"}`} />)}
      </span>
      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">{label}</span>
    </div>
  );
}

function HandleStatus({ state }: { state: "idle" | "checking" | "available" | "taken" | "invalid" }) {
  if (state === "idle" || state === "invalid") return null;
  if (state === "checking") return <span className="flex items-center gap-1 text-[11px] text-white/40"><Loader2 className="h-3 w-3 animate-spin" />Checking</span>;
  if (state === "taken") return <span className="flex items-center gap-1 text-[11px] text-red-200"><CircleAlert className="h-3 w-3" />Taken</span>;
  return <span className="flex items-center gap-1 text-[11px] text-lime-300"><Check className="h-3 w-3" />Available</span>;
}

function StepPill({ index, label, active, done }: { index: number; label: string; active: boolean; done: boolean }) {
  return (
    <li className={`flex items-center gap-2 ${active ? "text-lime-300" : done ? "text-white/70" : "text-white/30"}`} aria-current={active ? "step" : undefined}>
      <span className={`grid h-6 w-6 place-items-center rounded-full border font-mono text-[10px] ${active ? "border-lime-300 bg-lime-300 text-black" : done ? "border-lime-300/50 text-lime-300" : "border-white/15"}`}>{done ? <Check className="h-3 w-3" /> : index}</span>
      {label}
    </li>
  );
}

function FormError({ message, children }: { message: string | null; children?: ReactNode }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-xl border border-red-300/25 bg-red-400/10 px-4 py-3 text-sm leading-6 text-red-100">
      {message}
      {children}
    </div>
  );
}

/** Split layout shared by the sign-in, callback, and reset screens. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-[100dvh] bg-[#070907] text-white">
      <div className="grid min-h-[100dvh] lg:grid-cols-[1.1fr_0.9fr]">
        <section className="relative hidden overflow-hidden border-r border-white/10 px-12 py-12 lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_22%_20%,rgba(183,255,58,0.18),transparent_35%),linear-gradient(135deg,#10170d_0%,#070907_58%)]" />
          <Link href="/" className="relative flex items-center gap-3" aria-label="Meno Arena home">
            <img src="/logo.svg" alt="" width={44} height={44} className="h-11 w-11 rounded-2xl" />
            <div>
              <p className="text-xs font-black tracking-[0.24em]">MENO ARENA</p>
              <p className="mt-1 text-[10px] tracking-[0.2em] text-white/40">PLAYER NETWORK</p>
            </div>
          </Link>
          <div className="relative max-w-xl">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.3em] text-lime-300">The room is live</p>
            <h1 className="text-5xl font-semibold leading-[0.95] tracking-[-0.06em] text-white xl:text-7xl">Your next series starts here.</h1>
            <p className="mt-6 max-w-md text-sm leading-7 text-white/55">Keep your roster, brackets, match evidence, and organization signal in one competitive workspace.</p>
            <ul className="mt-8 grid max-w-md gap-3 text-sm text-white/60">
              <li className="flex items-center gap-3"><span className="grid h-7 w-7 place-items-center rounded-lg bg-lime-300/10 text-lime-300"><AtSign className="h-3.5 w-3.5" /></span>A username that follows you into every bracket.</li>
              <li className="flex items-center gap-3"><span className="grid h-7 w-7 place-items-center rounded-lg bg-lime-300/10 text-lime-300"><Gamepad2 className="h-3.5 w-3.5" /></span>Game hubs, leaderboards and match rooms tuned to your title.</li>
              <li className="flex items-center gap-3"><span className="grid h-7 w-7 place-items-center rounded-lg bg-lime-300/10 text-lime-300"><Building2 className="h-3.5 w-3.5" /></span>Teams, clans and organizations under one roof.</li>
            </ul>
          </div>
          <p className="relative flex items-center gap-2 text-xs text-white/35"><LockKeyhole className="h-3.5 w-3.5" />Accounts are secured by Supabase Auth. Email confirmation is required.</p>
        </section>

        <section className="flex items-center px-6 py-10 sm:px-10 lg:px-16">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-10 flex items-center justify-between lg:hidden">
              <Link href="/" className="flex items-center gap-3" aria-label="Meno Arena home">
                <img src="/logo.svg" alt="" width={40} height={40} className="h-10 w-10 rounded-2xl" />
                <span className="text-xs font-black tracking-[0.24em]">MENO ARENA</span>
              </Link>
              <Link href="/" className="text-xs text-white/45 hover:text-lime-300">Back to arena</Link>
            </div>
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
