'use client';

import { useEffect, useRef, useState } from 'react';
import { Monogram } from './monogram';

/*
 * Logo officiel MIND by Rudi's vision.
 * Déposez les fichiers fournis par le formateur dans public/brand/ :
 *   - public/brand/logo-complet.png  (logo entier : « M », orbite, joueur, MIND, by Rudi's vision)
 *   - public/brand/m.png             (« M » seul, carré : en-têtes, favicon)
 * Tant qu'un fichier est absent, le monogramme provisoire s'affiche à la place.
 */
/** Détecte aussi une image déjà en échec avant l'hydratation (onError arrivé trop tôt). */
function useImageFallback() {
  const ref = useRef<HTMLImageElement>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setMissing(true);
  }, []);
  return { ref, missing, onError: () => setMissing(true) };
}

export function LogoMark({ size = 40 }: { size?: number }) {
  const { ref, missing, onError } = useImageFallback();
  if (missing) return <Monogram size={size} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/brand/m.png" alt="" width={size} height={size} ref={ref} onError={onError} style={{ width: size, height: size, objectFit: 'contain' }} />
  );
}

export function LogoFull({ width = 320, fallback }: { width?: number; fallback: React.ReactNode }) {
  const { ref, missing, onError } = useImageFallback();
  if (missing) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/brand/logo-complet.png" alt="MIND by Rudi's vision" width={width} ref={ref} onError={onError} style={{ width, height: 'auto', maxWidth: '100%' }} />
  );
}
