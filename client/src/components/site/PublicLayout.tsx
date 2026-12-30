import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Menu, X } from "lucide-react";
import { AccountMenu, MobileAccountLinks } from "@/components/site/AccountMenu";

export const PUBLIC_NAV = [
  { label: "Tournaments", href: "/tournaments" },
  { label: "Games", href: "/games" },
  { label: "Teams", href: "/teams" },
  { label: "Clans", href: "/clans" },
  { label: "Media", href: "/media" },
  { label: "Store", href: "/store" },
  { label: "Sponsors", href: "/sponsors" },
] as const;

export function Logo() {
  return (
    <Link href="/" className="brand-mark" aria-label="Meno Arena home">
      <img src="/logo.svg" alt="" width={34} height={34} />
      <span className="brand-mark__type">Meno Arena</span>
    </Link>
  );
}

export function SiteHeader({ actions }: { actions?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [location] = useLocation();
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="site-header">
      <div className="header-inner">
        <Logo />
        <nav id="primary-nav" className="main-nav" data-open={open} aria-label="Primary navigation">
          {PUBLIC_NAV.map(item => (
            <Link key={item.href} href={item.href} onClick={close} aria-current={location.startsWith(item.href) ? "page" : undefined}>
              {item.label}
            </Link>
          ))}
          <div className="main-nav__account">
            <MobileAccountLinks onNavigate={close} />
          </div>
        </nav>
        <div className="header-actions">
          {actions}
          <AccountMenu />
          <button type="button" className="menu-button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="primary-nav" onClick={() => setOpen(value => !value)}>
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="page-shell site-footer__inner">
        <Logo />
        <span className="footer-copy">© {new Date().getFullYear()}</span>
        <div className="footer-links">
          <Link href="/tournaments">Tournaments</Link>
          <Link href="/clans">Clans</Link>
          <Link href="/arena">Community</Link>
          <Link href="/sponsors">Sponsors</Link>
          <Link href="/store">Store</Link>
          <a href="mailto:hello@menoarena.gg">Contact</a>
        </div>
      </div>
    </footer>
  );
}

/**
 * Shell for every public (non-dashboard) page: fixed header, padded main, footer.
 * Pages render their own hero/banner as the first child when they need one.
 */
export default function PublicLayout({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className="app-shell">
      <SiteHeader />
      <main className={`page-enter pt-[var(--header-h)] ${className}`}>{children}</main>
      <SiteFooter />
    </div>
  );
}
