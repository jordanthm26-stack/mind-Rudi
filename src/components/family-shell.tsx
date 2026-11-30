'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from './icons';
import { Brand } from './brand';

/*
 * Coquille de l'espace famille : deux mises en page distinctes.
 * - Mobile (< 1024 px) : en-tête compact + barre de navigation en bas.
 * - Ordinateur (>= 1024 px) : menu latéral fixe, bandeau supérieur, contenu pleine largeur.
 */
const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: '/', label: 'Accueil', icon: 'home' },
  { href: '/cours', label: 'Cours', icon: 'book' },
  { href: '/calendrier', label: 'Calendrier', icon: 'cal' },
  { href: '/cohorte', label: 'Cohorte', icon: 'users' },
  { href: '/compte', label: 'Compte', icon: 'user' },
];

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export function FamilyShell({
  familyName, childFirstName, logout, children,
}: { familyName: string; childFirstName: string; logout: () => Promise<void>; children: React.ReactNode }) {
  const pathname = usePathname();
  const today = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }).format(new Date());

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[264px_minmax(0,1fr)]">
      {/* Menu latéral (ordinateur) */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 border-r border-line bg-[#081226]/70 px-5 py-7 backdrop-blur lg:flex" aria-label="Navigation">
        <Brand size={52} />
        <nav>
          <ul className="grid gap-1">
            {NAV.map((n) => {
              const active = isActive(pathname, n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    aria-current={active ? 'page' : undefined}
                    className={`relative flex min-h-[46px] items-center gap-3 rounded-xl px-3.5 font-semibold transition-colors ${
                      active ? 'bg-primary/12 text-glow' : 'text-ink-2 hover:bg-card hover:text-ink'
                    }`}
                  >
                    {active && <span className="absolute -left-5 top-2.5 bottom-2.5 w-[3px] rounded bg-glow shadow-[0_0_10px_#FFD84D]" />}
                    <Icon name={n.icon} />
                    {n.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-auto grid gap-3 rounded-2xl border border-line bg-card p-4">
          <div>
            <p className="text-sm font-bold">Famille {familyName}</p>
            <p className="text-[12.5px] text-ink-2">Parcours de {childFirstName}</p>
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
            Connecté : <span className="font-semibold text-ink">famille {familyName}</span>
          </p>
        </header>

        {/* En-tête mobile */}
        <header className="flex items-center justify-between px-4 pt-[max(18px,env(safe-area-inset-top))] pb-2 lg:hidden">
          <Brand />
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
