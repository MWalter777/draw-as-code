'use client';
import { useEffect, useState } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import { cloudApi } from '../../cloud/client';
import type { CloudProject } from '../../cloud/types';
import type { Diagram } from '../../model/types';
import { Modal } from '../cloud/common';
import { reportError, useRT } from '../site/useSite';

/** Lists the diagrams of the user's projects; choosing one adds a copy of it to the report. */
export function DiagramPicker({ onClose, onPick }: { onClose: () => void; onPick: (d: Diagram, sourceId: string) => void }) {
  const t = useRT();
  const [projects, setProjects] = useState<CloudProject[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    cloudApi.workspace().then((w) => setProjects(w.projects.filter((p) => p.diagrams.length))).catch((e) => { setError(reportError(t, e)); setProjects([]); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = async (id: string) => {
    setBusy(id);
    try {
      const { diagram } = await cloudApi.getDiagram(id);
      onPick(diagram.content, id);
    } catch (e) {
      setError(reportError(t, e));
      setBusy(null);
    }
  };

  return (
    <Modal title={t('rp.pickTitle')} onClose={onClose} width={520} testId="report-diagram-picker" icon={<ImagePlus size={18} className="text-indigo-600" />}>
      <p className="mb-3 text-[12.5px] text-[var(--muted)]">{t('rp.pickHint')}</p>
      {error && <p className="mb-3 text-[13px] text-rose-600" role="alert">{error}</p>}
      {projects === null ? <Loader2 className="animate-spin" size={18} aria-hidden="true" /> : projects.length === 0 ? <p className="text-[13px]">{t('rp.pickNone')}</p> : (
        <div className="grid max-h-[55vh] gap-4 overflow-y-auto">
          {projects.map((p) => (
            <div key={p.id}>
              <h3 className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-[var(--muted)]">{p.name}</h3>
              <ul className="grid gap-1">
                {p.diagrams.map((d) => (
                  <li key={d.id}>
                    <button className="flex w-full items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-left text-[13.5px] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] disabled:opacity-50" disabled={!!busy} onClick={() => void pick(d.id)} data-testid="report-pick-diagram">
                      <span className="min-w-0 flex-1 truncate font-medium">{d.name}</span>
                      {busy === d.id && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
