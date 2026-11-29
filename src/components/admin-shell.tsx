'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from './icons';
import { Brand } from './brand';

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: '/admin', label: 'Tableau de bord', icon: 'grid' },
  { href: '/admin/cours', label: 'Cours', icon: 'book' },
  { href: '/admin/familles', label: 'Familles', icon: 'users' },
  { href: '/admin/administrateurs', label: 'Administrateurs', icon: 'shield' },
  { href: '/admin/compte', label: 'Mon compte', icon: 'key' },
];

const active = (p: string, href: string) => (href === '/admin' ? p === '/admin' : p.startsWith(href) || (href === '/admin/cours' && p.startsWith('/admin/lecons')));

/** Espace formateur : menu latéral sur ordinateur, menu horizontal défilant sur mobile. */
export function AdminShell({ email, logout, children }: { email: string; logout: () => Promise<void>; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[256px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 border-r border-line bg-[#03041f]/70 px-5 py-7 lg:flex" aria-label="Navigation admin">
        <Brand href="/admin" sub="Espace formateur" size={48} />
        <nav>
          <ul className="grid gap-1">
            {NAV.map((n) => {
              const on = active(pathname, n.href);
              return (
                <li key={n.href}>
                  <Link href={n.href} aria-current={on ? 'page' : undefined}
                    className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 font-semibold transition-colors ${on ? 'bg-primary/12 text-glow' : 'text-ink-2 hover:bg-card hover:text-ink'}`}>
                    <Icon name={n.icon} />{n.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-auto grid gap-2 rounded-2xl border border-line bg-card p-4 text-sm">
          <span className="pill pill-info w-fit">Administrateur</span>
          <span className="truncate text-ink-2">{email}</span>
          <form action={logout}>
            <button type="submit" className="inline-flex min-h-9 items-center gap-2 font-semibold text-ink-2 hover:text-glow"><Icon name="logout" size={16} />Se déconnecter</button>
          </form>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="border-b border-line px-4 pt-[max(14px,env(safe-area-inset-top))] lg:hidden">
          <div className="flex items-center justify-between pb-3">
            <Brand href="/admin" sub="Espace formateur" size={36} />
            <form action={logout}><button type="submit" className="tool" aria-label="Se déconnecter"><Icon name="logout" size={18} /></button></form>
          </div>
          <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-3" aria-label="Navigation admin">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={active(pathname, n.href) ? 'page' : undefined}
                className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${active(pathname, n.href) ? 'border-primary text-glow' : 'border-line text-ink-2'}`}>
                <Icon name={n.icon} size={16} />{n.label}
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-[1480px] px-4 py-6 lg:px-10 lg:py-9">{children}</main>
      </div>
    </div>
  );
}
