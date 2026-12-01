import { useId } from 'react';

/*
 * Monogramme PROVISOIRE (« M » traversé par une orbite).
 * Toujours en bleu électrique (couleur du logo officiel), quel que soit le thème.
 * Affiché seulement tant que les fichiers officiels manquent dans public/brand/ (voir logo.tsx).
 */
export function Monogram({ size = 40 }: { size?: number }) {
  // Identifiant unique : la page contient plusieurs logos (menu ordinateur masqué + en-tête mobile) ;
  // avec un identifiant partagé, le dégradé du logo visible pointait vers celui du logo masqué et disparaissait.
  const gid = `mind-lg-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4DB8FF" />
          <stop offset="1" stopColor="#0B5CD6" />
        </linearGradient>
      </defs>
      <path d="M12 52V14l8 4 12 18 12-18 8-4v38l-6-4V28L32 44 18 28v20z" fill={`url(#${gid})`} />
      <path d="M30 6l2 4 2-4v8l-2 3-2-3z" fill="#4DB8FF" />
      <ellipse cx="32" cy="33" rx="29" ry="8" fill="none" stroke="#4DB8FF" strokeWidth="1.6" transform="rotate(-14 32 33)" opacity=".85" />
    </svg>
  );
}
