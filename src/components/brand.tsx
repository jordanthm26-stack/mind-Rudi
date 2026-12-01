import { useId } from 'react';
import Link from 'next/link';
import { LogoMark } from './logo';
export { Monogram } from './monogram';

export function Brand({ href = '/', sub = "by Rudi's vision", size = 40, markSrc }: { href?: string; sub?: string; size?: number; markSrc?: string | null }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 no-underline" aria-label="MIND, accueil">
      <LogoMark size={size} src={markSrc} />
      <span>
        <span className="block font-[family-name:var(--font-display)] text-[15px] font-bold tracking-[0.32em]">MIND</span>
        <span className="block text-[10.5px] font-medium tracking-[0.08em] text-ink-2">{sub}</span>
      </span>
    </Link>
  );
}

export function ProgressRing({ value, size = 108, label = 'parcours' }: { value: number; size?: number; label?: string }) {
  const gid = `mind-rg-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const r = 44;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  const a = (v / 100) * 2 * Math.PI;
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`Progression : ${v} %`}>
      <svg viewBox="0 0 108 108" className="h-full w-full -rotate-90 overflow-visible">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#C99700" />
            <stop offset="1" stopColor="#FFD84D" />
          </linearGradient>
        </defs>
        <circle cx="54" cy="54" r={r} fill="none" stroke="#22385F" strokeWidth="7" />
        <circle cx="54" cy="54" r={r} fill="none" stroke={`url(#${gid})`} strokeWidth="7" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} />
        {v > 0 && v < 100 && (
          <circle cx={54 + r * Math.cos(a)} cy={54 + r * Math.sin(a)} r="5" fill="#F2F5FA" style={{ filter: 'drop-shadow(0 0 6px #FFD84D)' }} />
        )}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <b className="font-[family-name:var(--font-display)] text-2xl font-extrabold tabular-nums">{v}%</b>
        <small className="text-[10.5px] uppercase tracking-[0.12em] text-ink-2">{label}</small>
      </div>
    </div>
  );
}
