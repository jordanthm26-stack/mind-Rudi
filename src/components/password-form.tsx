import { changePasswordAction } from '@/app/actions/auth';

const errors: Record<string, string> = {
  court: 'Le nouveau mot de passe doit faire au moins 10 caractères.',
  different: 'Les deux nouveaux mots de passe ne sont pas identiques.',
  actuel: 'Le mot de passe actuel est incorrect.',
};

export function PasswordForm({ erreur, ok }: { erreur?: string; ok?: boolean }) {
  return (
    <form action={changePasswordAction} className="grid gap-3">
      {ok && <p className="notice notice-ok" role="status">Mot de passe modifié.</p>}
      {erreur && errors[erreur] && <p className="notice notice-bad" role="alert">{errors[erreur]}</p>}
      <label className="field" htmlFor="current">Mot de passe actuel
        <input className="input" id="current" name="current" type="password" autoComplete="current-password" required />
      </label>
      <label className="field" htmlFor="password">Nouveau mot de passe (10 caractères minimum)
        <input className="input" id="password" name="password" type="password" minLength={10} autoComplete="new-password" required />
      </label>
      <label className="field" htmlFor="confirm">Confirmer
        <input className="input" id="confirm" name="confirm" type="password" minLength={10} autoComplete="new-password" required />
      </label>
      <button type="submit" className="btn btn-primary w-fit">Enregistrer</button>
    </form>
  );
}
