import 'server-only';
import { existsSync } from 'node:fs';
import path from 'node:path';

/*
 * Fichiers officiels du logo, déposés dans public/brand/ :
 *   logo-complet.(png|jpg|jpeg|webp)  logo entier, affiché sur les pages de connexion et d'inscription
 *   m.(png|jpg|jpeg|webp|svg)         « M » seul, carré, affiché dans les menus
 * Tant qu'un fichier manque, le monogramme provisoire est utilisé (aucune image cassée, aucune requête inutile).
 */
function find(base: string, exts: string[]) {
  for (const ext of exts) {
    if (existsSync(path.join(process.cwd(), 'public', 'brand', `${base}.${ext}`))) return `/brand/${base}.${ext}`;
  }
  return null;
}

let cache: { full: string | null; mark: string | null } | null = null;

export function brandAssets() {
  if (!cache || process.env.NODE_ENV !== 'production') {
    cache = {
      full: find('logo-complet', ['png', 'jpg', 'jpeg', 'webp']),
      mark: find('m', ['png', 'svg', 'jpg', 'jpeg', 'webp']),
    };
  }
  return cache;
}
