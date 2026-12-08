'use client';
import { useRef, useState, useTransition } from 'react';
import { useDialog } from '@/components/useDialog';
import { useRouter } from 'next/navigation';
import { renewInvitationLink, setRemoved, type AdminTarget } from './actions';

/** "Remove" (asks to confirm first) or "Restore" for one row of the admin dashboard. */
export function RemoveButton({ target, removed, label, confirmText, disabledReason }: {
  target: AdminTarget; removed: boolean; label: string; confirmText: string; disabledReason?: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (remove: boolean) => start(async () => {
    setError(null);
    const r = await setRemoved(target, remove);
    if (!r.ok) setError(r.error);
    setConfirming(false);
    router.refresh();
  });

  if (disabledReason) return <span className="text-[12px] text-slate-400" title={disabledReason}>—</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {removed ? (
        <button className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[12px] hover:bg-slate-50 disabled:opacity-50" disabled={pending} onClick={() => run(false)} data-testid="admin-restore">Restore</button>
      ) : confirming ? (
        <>
          <span className="text-[12px] text-rose-700">{confirmText}</span>
          <button className="rounded-md bg-rose-600 px-2 py-1 text-[12px] font-medium text-white hover:bg-rose-700 disabled:opacity-50" disabled={pending} onClick={() => run(true)} data-testid="admin-remove-yes">{label}</button>
          <button className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[12px]" disabled={pending} onClick={() => setConfirming(false)}>Cancel</button>
        </>
      ) : (
        <button className="rounded-md border border-rose-300 bg-white px-2 py-1 text-[12px] text-rose-700 hover:bg-rose-50" onClick={() => setConfirming(true)} data-testid="admin-remove">{label}</button>
      )}
      {error && <span className="text-[12px] text-rose-700" role="alert">{error}</span>}
    </span>
  );
}

/** New link for a pending invitation, copied to the clipboard and shown so it can be copied by hand. */
export function CopyInviteButton({ id }: { id: string }) {
  const router = useRouter();
  const [result, setResult] = useState<{ url: string; email: string; copied: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = () => start(async () => {
    setError(null);
    const r = await renewInvitationLink(id);
    if (!r.ok) { setError(r.error); return; }
    let copied = false;
    try { await navigator.clipboard.writeText(r.url); copied = true; } catch { /* shown below to copy by hand */ }
    setResult({ url: r.url, email: r.email, copied });
    router.refresh();
  });
  return (
    <span className="inline-grid gap-1">
      <button className="rounded-md border border-sky-300 bg-white px-2 py-1 text-[12px] text-sky-700 hover:bg-sky-50 disabled:opacity-50" disabled={pending}
        title="Creates a new link and copies it. The earlier link stops working." onClick={run} data-testid="admin-invite-copy">Copy link</button>
      {result && (
        <span className="grid max-w-[320px] gap-1 text-[11.5px] text-slate-600">
          <span>{result.copied ? 'Copied.' : 'Copy it:'} New link for {result.email}; the earlier one no longer works.</span>
          <input className="rounded border border-slate-300 px-1.5 py-1 font-mono text-[11px]" readOnly value={result.url} onFocus={(e) => e.target.select()} data-testid="admin-invite-link" />
        </span>
      )}
      {error && <span className="text-[12px] text-rose-700" role="alert">{error}</span>}
    </span>
  );
}

/** Opens a dialog with the diagram drawn as an image. */
export function PreviewButton({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialog(dialogRef, () => setOpen(false), open);
  return (
    <>
      <button className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[12px] hover:bg-slate-50" onClick={() => { setFailed(false); setOpen(true); }} data-testid="admin-preview">Preview</button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4" onClick={() => setOpen(false)}>
          <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-label={`Preview of ${name}`} ref={dialogRef} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-2.5">
              <h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold">{name}</h2>
              <button className="rounded-md border border-slate-300 px-2 py-1 text-[12px]" onClick={() => setOpen(false)} autoFocus>Close</button>
            </div>
            <div className="min-h-[200px] overflow-auto bg-slate-50 p-3">
              {failed ? <p className="text-[13px] text-slate-500">This diagram could not be drawn.</p>
                : <img src={`/admin/diagrams/${id}/preview`} alt={`Diagram: ${name}`} className="mx-auto h-auto max-w-full" onError={() => setFailed(true)} data-testid="admin-preview-img" />}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
