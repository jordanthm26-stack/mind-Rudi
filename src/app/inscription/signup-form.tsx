'use client';

import { useActionState } from 'react';
import { adminSignupAction, signupAction, type SignupState } from '@/app/actions/auth';

export function SignupForm({ admin = false }: { admin?: boolean }) {
  const [state, action, pending] = useActionState<SignupState, FormData>(admin ? adminSignupAction : signupAction, {});
  return (
    <form action={action} className="card grid gap-4 lg:p-7">
      <h2 className="text-xl font-bold">{admin ? 'Compte administrateur' : 'Inscription'}</h2>
      {admin && (
        <p className="notice notice-info">
          Utilisez l&apos;email administrateur configuré sur la plateforme. Toute autre adresse est refusée ici.
        </p>
      )}
      {state.error && <p className="notice notice-bad" role="alert">{state.error}</p>}
      {!admin && (
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field" htmlFor="familyName">Nom de la famille
          <input className="input" id="familyName" name="familyName" required maxLength={100} autoComplete="family-name" />
        </label>
        <label className="field" htmlFor="childFirstName">Prénom du jeune
          <input className="input" id="childFirstName" name="childFirstName" required maxLength={60} />
        </label>
      </div>
      )}
      <label className="field" htmlFor="email">{admin ? 'Email administrateur' : 'Email du parent'}
        <input className="input" id="email" name="email" type="email" required autoComplete="email" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field" htmlFor="password">Mot de passe ({admin ? 12 : 10} caractères min.)
          <input className="input" id="password" name="password" type="password" minLength={admin ? 12 : 10} required autoComplete="new-password" />
        </label>
        <label className="field" htmlFor="confirm">Confirmer
          <input className="input" id="confirm" name="confirm" type="password" minLength={admin ? 12 : 10} required autoComplete="new-password" />
        </label>
      </div>
      {/* Champ piège anti-robots, invisible pour les personnes */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Site web</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {!admin && (<>
      <label className="flex items-start gap-3 rounded-xl border border-line bg-night p-3 text-sm" htmlFor="consent">
        <input id="consent" name="consent" type="checkbox" value="oui" required className="mt-1 h-5 w-5 shrink-0 accent-[#1E90FF]" />
        <span>
          Je suis le parent ou le représentant légal du jeune. J&apos;accepte que MIND by Rudi&apos;s vision conserve son prénom et sa progression,
          uniquement pour l&apos;accompagnement.
        </span>
      </label>
      <label className="flex items-start gap-3 rounded-xl border border-line bg-night p-3 text-sm" htmlFor="terms">
        <input id="terms" name="terms" type="checkbox" value="oui" required className="mt-1 h-5 w-5 shrink-0 accent-[#1E90FF]" />
        <span>
          J&apos;ai lu les <a href="/cgv" target="_blank" className="text-glow underline">conditions</a> et la{' '}
          <a href="/confidentialite" target="_blank" className="text-glow underline">politique de confidentialité</a>.
        </span>
      </label>
      </>)}
      <button className="btn btn-accent" type="submit" disabled={pending}>{pending ? 'Création…' : admin ? 'Créer le compte administrateur' : 'Créer le compte'}</button>
      <p className="text-center text-sm text-ink-2">
        Déjà un compte ? <a href="/connexion" className="font-semibold text-glow hover:underline">Se connecter</a>
      </p>
      <p className="text-center text-xs text-ink-2">
        {admin
          ? <a href="/inscription" className="hover:underline">Créer plutôt un compte famille</a>
          : <a href="/inscription?compte=admin" className="hover:underline">Vous êtes le formateur ? Créer le compte administrateur</a>}
      </p>
    </form>
  );
}
