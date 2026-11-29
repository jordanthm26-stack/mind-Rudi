import Link from 'next/link';

/*
 * Monogramme PROVISOIRE (« M » traversé par une orbite).
 * À remplacer par les fichiers officiels : déposez-les dans /public/brand/
 * (logo-complet.png, logo-plat.svg, m-seul.svg) puis remplacez ce composant par un <Image>.
 */
export function Monogram({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="mind-lg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4DB8FF" />
          <stop offset="1" stopColor="#0B5CD6" />
        </linearGradient>
      </defs>
      <path d="M12 52V14l8 4 12 18 12-18 8-4v38l-6-4V28L32 44 18 28v20z" fill="url(#mind-lg)" />
      <path d="M30 6l2 4 2-4v8l-2 3-2-3z" fill="#4DB8FF" />
      <ellipse cx="32" cy="33" rx="29" ry="8" fill="none" stroke="#4DB8FF" strokeWidth="1.6" transform="rotate(-14 32 33)" opacity=".85" />
    </svg>
  );
}

export function Brand({ href = '/', sub = "by Rudi's vision", size = 40 }: { href?: string; sub?: string; size?: number }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 no-underline" aria-label="MIND, accueil">
      <Monogram size={size} />
      <span>
        <span className="block font-[family-name:var(--font-display)] text-[15px] font-bold tracking-[0.32em]">MIND</span>
        <span className="block text-[10.5px] font-medium tracking-[0.08em] text-ink-2">{sub}</span>
      </span>
    </Link>
  );
}

export function ProgressRing({ value, size = 108, label = 'parcours' }: { value: number; size?: number; label?: string }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  const a = (v / 100) * 2 * Math.PI;
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`Progression : ${v} %`}>
      <svg viewBox="0 0 108 108" className="h-full w-full -rotate-90 overflow-visible">
        <defs>
          <linearGradient id="mind-rg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#0B5CD6" />
            <stop offset="1" stopColor="#4DB8FF" />
          </linearGradient>
        </defs>
        <circle cx="54" cy="54" r={r} fill="none" stroke="#12204D" strokeWidth="7" />
        <circle cx="54" cy="54" r={r} fill="none" stroke="url(#mind-rg)" strokeWidth="7" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} />
        {v > 0 && v < 100 && (
          <circle cx={54 + r * Math.cos(a)} cy={54 + r * Math.sin(a)} r="5" fill="#EAF4FF" style={{ filter: 'drop-shadow(0 0 6px #4DB8FF)' }} />
        )}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <b className="font-[family-name:var(--font-display)] text-2xl font-extrabold tabular-nums">{v}%</b>
        <small className="text-[10.5px] uppercase tracking-[0.12em] text-ink-2">{label}</small>
      </div>
    </div>
  );
}
