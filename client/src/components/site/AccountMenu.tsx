import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ArrowUpRight, ChevronDown, LayoutDashboard, LogOut, Shield, ShieldCheck, Trophy, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import { loginHref } from "@/lib/authRedirects";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function initialsFor(name: string | null | undefined, email: string | null | undefined) {
  const source = (name && name.trim()) || (email ? email.split("@")[0] : "") || "MA";
  const parts = source.replace(/[^a-zA-Z0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean);
  const initials = parts.length >= 2 ? parts[0][0] + parts[1][0] : source.slice(0, 2);
  return initials.toUpperCase();
}

/** Avatar stored on the Supabase auth user (set by OAuth providers or profile uploads). */
function useAuthAvatar(enabled: boolean) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled) {
      setAvatarUrl(null);
      return;
    }
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const meta = (data.session?.user.user_metadata ?? {}) as Record<string, unknown>;
      const candidate = [meta.avatar_url, meta.picture].find(value => typeof value === "string" && value.length > 0);
      setAvatarUrl((candidate as string | undefined) ?? null);
    });
    return () => {
      mounted = false;
    };
  }, [enabled]);
  return avatarUrl;
}

const ROLE_LABELS: Record<string, string> = { user: "Player", organizer: "Organizer", sponsor: "Sponsor", admin: "Admin" };

/**
 * Header account control. Signed out: a Sign in button that returns to the current page.
 * Signed in: avatar with a menu of the player's workspaces and sign-out.
 */
export function AccountMenu() {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const [location, navigate] = useLocation();
  const [signingOut, setSigningOut] = useState(false);
  const avatarUrl = useAuthAvatar(isAuthenticated);

  if (loading) return <span className="header-account header-account--pending" aria-hidden="true" />;

  if (!isAuthenticated || !user) {
    return (
      <Button className="header-login" variant="outline" asChild>
        <Link href={loginHref(location)}>Sign in <ArrowUpRight size={15} /></Link>
      </Button>
    );
  }

  async function signOut() {
    setSigningOut(true);
    try {
      await logout();
      toast.success("Signed out. See you in the next bracket.");
      navigate("/");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign out.");
    } finally {
      setSigningOut(false);
    }
  }

  const name = user.name || user.email || "Player";
  const isAdmin = user.role === "admin";
  const initials = initialsFor(user.name, user.email);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="header-account" aria-label={`Account menu for ${name}`} data-testid="account-menu-trigger">
          <Avatar className="header-account__avatar">
            {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
            <AvatarFallback className="header-account__fallback">{initials}</AvatarFallback>
          </Avatar>
          <span className="header-account__name">{name.split(" ")[0]}</span>
          <ChevronDown size={14} className="header-account__chevron" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={10} className="w-64 rounded-xl border-white/10 bg-[#0f1313] p-1.5 text-[#e9ebe6] shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
        <DropdownMenuLabel className="px-2.5 py-2.5 font-normal">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 rounded-xl border border-lime-300/30">
              {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
              <AvatarFallback className="rounded-xl bg-lime-300 text-xs font-black text-black">{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-[11px] text-white/45">{user.email}</p>
              <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-lime-300/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-lime-300">
                {isAdmin ? <ShieldCheck size={10} /> : <UserRound size={10} />}
                {ROLE_LABELS[user.role] ?? user.role}
              </p>
            </div>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-white/10" />
        <DropdownMenuGroup>
          <MenuLink href="/dashboard/player" icon={<LayoutDashboard size={15} />} label="Dashboard" />
          <MenuLink href="/profile" icon={<UserRound size={15} />} label="Player profile" />
          <MenuLink href="/dashboard/team" icon={<Users size={15} />} label="Team operations" />
          <MenuLink href="/dashboard/clan" icon={<Shield size={15} />} label="Clan desk" />
          <MenuLink href="/tournaments" icon={<Trophy size={15} />} label="Tournaments" />
          {isAdmin && <MenuLink href="/dashboard/admin" icon={<ShieldCheck size={15} />} label="Admin console" />}
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="bg-white/10" />
        <DropdownMenuItem
          disabled={signingOut}
          onSelect={event => {
            event.preventDefault();
            void signOut();
          }}
          className="cursor-pointer gap-2.5 rounded-lg px-2.5 py-2 text-sm text-white/70 focus:bg-red-400/10 focus:text-red-200"
        >
          <LogOut size={15} />
          {signingOut ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MenuLink({ href, icon, label }: { href: string; icon: ReactNode; label: string }) {
  return (
    <DropdownMenuItem asChild className="cursor-pointer gap-2.5 rounded-lg px-2.5 py-2 text-sm text-white/75 focus:bg-lime-300/10 focus:text-lime-300">
      <Link href={href}>
        {icon}
        {label}
      </Link>
    </DropdownMenuItem>
  );
}

/** Sign in / sign out entries for the collapsed mobile navigation. */
export function MobileAccountLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const [location, navigate] = useLocation();
  if (loading) return null;
  if (!isAuthenticated || !user) {
    return (
      <>
        <Link href={loginHref(location)} onClick={onNavigate} className="text-lime-300">Sign in</Link>
        <Link href={loginHref(location, "signup")} onClick={onNavigate}>Create account</Link>
      </>
    );
  }
  return (
    <>
      <Link href="/dashboard/player" onClick={onNavigate} className="text-lime-300">Dashboard · {user.name || user.email}</Link>
      <Link href="/profile" onClick={onNavigate}>Player profile</Link>
      <a
        href="/"
        onClick={event => {
          event.preventDefault();
          onNavigate?.();
          void logout().then(() => navigate("/"));
        }}
      >
        Sign out
      </a>
    </>
  );
}
