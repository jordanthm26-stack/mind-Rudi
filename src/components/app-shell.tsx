'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from './icons';
import { Brand } from './brand';

/*
 * Coquille unique de la plateforme (familles ET administrateur).
 * - Mobile (< 1024 px) : en-tête compact + barre de navigation en bas.
 * - Ordinateur (>= 1024 px) : menu latéral fixe, bandeau supérieur, contenu pleine largeur.
 * L'administrateur a la même interface, plus une section « Administration » dans le menu.
 */
type NavItem = { href: string; label: string; icon: IconName; badge?: number };

const NAV: NavItem[] = [
  { href: '/', label: 'Accueil', icon: 'home' },
  { href: '/cours', label: 'Cours', icon: 'book' },
  { href: '/calendrier', label: 'Calendrier', icon: 'cal' },
  { href: '/cohorte', label: 'Cohorte', icon: 'users' },
  { href: '/compte', label: 'Compte', icon: 'user' },
];

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  if (href === '/admin') return pathname === '/admin' || pathname.startsWith('/admin/familles');
  if (href === '/admin/cours') return pathname.startsWith('/admin/cours') || pathname.startsWith('/admin/lecons');
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({
  displayName, subtitle, isAdmin, pendingCount = 0, markSrc, logout, children,
}: {
  displayName: string; subtitle: string; isAdmin: boolean; pendingCount?: number; markSrc?: string | null;
  logout: () => Promise<void>; children: React.ReactNode;
}) {
  const pathname = usePathname();
  const today = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }).format(new Date());
  const adminNav: NavItem[] = [
    { href: '/admin', label: 'Utilisateurs', icon: 'grid', badge: pendingCount },
    { href: '/admin/cours', label: 'Gérer les cours', icon: 'edit' },
    { href: '/admin/cohortes', label: 'Gérer les cohortes', icon: 'users' },
    { href: '/admin/administrateurs', label: 'Administrateurs', icon: 'shield' },
  ];

  const sideLink = (n: NavItem) => {
    const active = isActive(pathname, n.href);
    return (
      <li key={n.href}>
        <Link
          href={n.href}
          aria-current={active ? 'page' : undefined}
          className={`relative flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 font-semibold transition-colors ${
            active ? 'bg-primary/12 text-glow' : 'text-ink-2 hover:bg-card hover:text-ink'
          }`}
        >
          {active && <span className="absolute -left-5 top-2.5 bottom-2.5 w-[3px] rounded bg-glow shadow-[0_0_10px_#FFD84D]" />}
          <Icon name={n.icon} />
          <span className="flex-1">{n.label}</span>
          {n.badge ? <span className="pill pill-warn">{n.badge}</span> : null}
        </Link>
      </li>
    );
  };

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[272px_minmax(0,1fr)]">
      {/* Menu latéral (ordinateur) */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-7 overflow-y-auto border-r border-line bg-[#081226]/70 px-5 py-7 backdrop-blur lg:flex" aria-label="Navigation">
        <Brand size={52} markSrc={markSrc} />
        <nav aria-label="Plateforme">
          <ul className="grid gap-1">{NAV.map(sideLink)}</ul>
        </nav>
        {isAdmin && (
          <nav aria-label="Administration" className="grid gap-2">
            <p className="px-3.5 text-[11px] font-bold uppercase tracking-[0.18em] text-ink-2">Administration</p>
            <ul className="grid gap-1">{adminNav.map(sideLink)}</ul>
          </nav>
        )}
        <div className="mt-auto grid gap-3 rounded-2xl border border-line bg-card p-4">
          <div>
            {isAdmin && <span className="pill pill-info mb-1 inline-block">Administrateur</span>}
            <p className="text-sm font-bold first-letter:uppercase">{displayName}</p>
            <p className="text-[12.5px] text-ink-2">{subtitle}</p>
          </div>
          <form action={logout}>
            <button type="submit" className="inline-flex min-h-9 items-center gap-2 text-[13px] font-semibold text-ink-2 hover:text-glow">
              <Icon name="logout" size={16} />
              Se déconnecter
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Bandeau supérieur (ordinateur) */}
        <header className="sticky top-0 z-10 hidden h-16 items-center justify-between border-b border-line bg-night/85 px-10 backdrop-blur lg:flex">
          <p className="text-sm text-ink-2 first-letter:uppercase">{today}</p>
          <p className="text-sm text-ink-2">
            Connecté : <span className="font-semibold text-ink">{displayName}</span>
          </p>
        </header>

        {/* En-tête mobile (+ accès administration) */}
        <header className="px-4 pt-[max(18px,env(safe-area-inset-top))] pb-2 lg:hidden">
          <div className="flex items-center justify-between">
            <Brand markSrc={markSrc} />
            {isAdmin && <span className="pill pill-info">Admin</span>}
          </div>
          {isAdmin && (
            <nav className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Administration">
              {adminNav.map((n) => (
                <Link key={n.href} href={n.href} aria-current={isActive(pathname, n.href) ? 'page' : undefined}
                  className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${isActive(pathname, n.href) ? 'border-primary text-glow' : 'border-line text-ink-2'}`}>
                  <Icon name={n.icon} size={16} />{n.label}{n.badge ? <span className="pill pill-warn">{n.badge}</span> : null}
                </Link>
              ))}
            </nav>
          )}
        </header>

        <main className="mx-auto w-full max-w-[1480px] px-4 pt-2 pb-[calc(104px+env(safe-area-inset-bottom))] lg:px-10 lg:pt-8 lg:pb-16">
          {children}
        </main>
      </div>

      {/* Barre de navigation basse (mobile) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-night/92 px-2 pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] backdrop-blur lg:hidden"
        aria-label="Navigation principale"
      >
        <ul className="mx-auto grid max-w-[480px] grid-cols-5">
          {NAV.map((n) => {
            const active = isActive(pathname, n.href);
            return (
              <li key={n.href}>
                <Link
                  href={n.href}
                  aria-current={active ? 'page' : undefined}
                  className={`relative grid min-h-[52px] justify-items-center gap-0.5 pt-1.5 text-[11px] font-semibold ${active ? 'text-glow' : 'text-ink-2'}`}
                >
                  {active && <span className="absolute -top-2 h-[3px] w-7 rounded-b bg-glow shadow-[0_0_12px_#FFD84D]" />}
                  <Icon name={n.icon} />
                  {n.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
