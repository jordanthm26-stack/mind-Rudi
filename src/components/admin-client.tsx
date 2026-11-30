'use client';

import { useActionState, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from './icons';
import type { TempPasswordState } from '@/app/actions/admin';

/** Bouton de suppression en deux temps (pas de boîte de dialogue du navigateur). */
export function ConfirmSubmit({
  action, fields, label, confirmLabel = 'Confirmer la suppression', iconOnly = false, warning,
}: {
  action: (fd: FormData) => Promise<void>;
  fields: Record<string, string>;
  label: string;
  confirmLabel?: string;
  iconOnly?: boolean;
  warning?: string;
}) {
  const [armed, setArmed] = useState(false);
  if (!armed) {
    return (
      <button type="button" className={iconOnly ? 'tool tool-danger' : 'btn btn-ghost btn-sm'} aria-label={label} title={label} onClick={() => setArmed(true)}>
        <Icon name="trash" size={17} />{!iconOnly && label}
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-2 rounded-xl border border-bad/50 bg-bad/10 p-2">
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {warning && <span className="px-1 text-sm text-[#ffb3b3]">{warning}</span>}
      <button type="submit" className="btn btn-danger btn-sm" autoFocus>{confirmLabel}</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setArmed(false)}>Annuler</button>
    </form>
  );
}

/** Formulaire qui renvoie un mot de passe provisoire, affiché une seule fois (jamais dans l'URL). */
export function TempPasswordForm({
  action, children, submitLabel, hidden,
}: {
  action: (prev: TempPasswordState, fd: FormData) => Promise<TempPasswordState>;
  children?: React.ReactNode;
  submitLabel: string;
  hidden?: Record<string, string>;
}) {
  const [state, formAction, pending] = useActionState(action, { ok: false, message: '' });
  const formRef = useRef<HTMLFormElement>(null);
  const [copied, setCopied] = useState(false);

  return (
    <div className="grid gap-3">
      <form ref={formRef} action={formAction} className="grid gap-3">
        {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {children}
        <button type="submit" className="btn btn-primary w-fit" disabled={pending}>{pending ? 'Création…' : submitLabel}</button>
      </form>
      {state.message && !state.ok && <p className="notice notice-bad" role="alert">{state.message}</p>}
      {state.ok && state.password && (
        <div className="notice notice-ok grid gap-2" role="status">
          <p className="font-semibold">{state.message}</p>
          <p className="text-sm">Transmettez ces identifiants à la personne. Le mot de passe ne sera plus affiché ensuite ; elle devra le changer à sa première connexion.</p>
          <dl className="grid gap-1 rounded-lg bg-night/60 p-3 font-mono text-sm text-ink">
            <div><dt className="inline text-ink-2">Email : </dt><dd className="inline select-all">{state.email}</dd></div>
            <div><dt className="inline text-ink-2">Mot de passe provisoire : </dt><dd className="inline select-all">{state.password}</dd></div>
          </dl>
          <button
            type="button"
            className="btn btn-ghost btn-sm w-fit"
            onClick={() => {
              navigator.clipboard.writeText(`Email : ${state.email}\nMot de passe provisoire : ${state.password}`).then(() => setCopied(true), () => setCopied(false));
            }}
          >
            {copied ? 'Copié' : 'Copier les identifiants'}
          </button>
        </div>
      )}
    </div>
  );
}

/** Envoi d'une vidéo ou de PDF avec barre de progression. */
export function Uploader({ lessonId, kind, label }: { lessonId: string; kind: 'video' | 'pdf'; label: string }) {
  const router = useRouter();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const inputId = `up-${kind}-${lessonId}`;

  async function sendOne(file: File) {
    return new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const qs = new URLSearchParams({ lessonId, kind, name: file.name });
      xhr.open('POST', `/api/upload?${qs}`);
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      xhr.upload.onprogress = (e) => { if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100)); };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else {
          let msg = 'L’envoi a échoué. Réessayez.';
          try { msg = (JSON.parse(xhr.responseText) as { error?: string }).error ?? msg; } catch { /* réponse non JSON */ }
          reject(new Error(msg));
        }
      };
      xhr.onerror = () => reject(new Error('Connexion interrompue pendant l’envoi. Réessayez.'));
      xhr.send(file);
    });
  }

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    setError('');
    try {
      for (const f of files) {
        setProgress(0);
        await sendOne(f);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'L’envoi a échoué.');
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="grid gap-2">
      <label htmlFor={inputId} className={`btn btn-ghost w-fit ${progress !== null ? 'pointer-events-none opacity-60' : ''}`}>
        <Icon name="upload" />{progress !== null ? `Envoi… ${progress} %` : label}
      </label>
      <input
        id={inputId} type="file" className="sr-only" onChange={onChange} disabled={progress !== null}
        accept={kind === 'video' ? 'video/mp4,video/quicktime,video/webm' : 'application/pdf,image/png,image/jpeg,image/webp,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav'} multiple={kind === 'pdf'}
      />
      {progress !== null && <div className="bar max-w-[320px]"><i style={{ width: `${progress}%` }} /></div>}
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
    </div>
  );
}
