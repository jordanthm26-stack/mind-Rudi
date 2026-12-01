import { Monogram } from './monogram';

/*
 * Logo MIND by Rudi's vision. `src` vient de brandAssets() (src/lib/brand-assets.ts) :
 * le fichier officiel s'il a été déposé dans public/brand/, sinon le monogramme provisoire.
 */
export function LogoMark({ size = 40, src }: { size?: number; src?: string | null }) {
  if (!src) return <Monogram size={size} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={size} height={size} style={{ width: size, height: size, objectFit: 'contain' }} />;
}

export function LogoFull({ width = 320, src, fallback }: { width?: number; src?: string | null; fallback: React.ReactNode }) {
  if (!src) return <>{fallback}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="MIND by Rudi's vision" width={width} style={{ width, height: 'auto', maxWidth: '100%', borderRadius: 18 }} />;
}
