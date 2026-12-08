'use client';
import { FolderOpen } from 'lucide-react';
import { useCloud } from '../../cloud/store';
import { useStore } from '../../store/diagram';
import { useCT } from './common';

/** Top-bar shortcut to the "My projects" panel, for signed-in users. */
export function MyProjectsButton() {
  const signedIn = useCloud((s) => s.auth === 'signed_in');
  const showing = useStore((s) => s.leftTab === 'docs');
  const ct = useCT();
  if (!signedIn) return null;
  const open = () => useStore.getState().set({ leftTab: 'docs', leftOpen: true, rightOpen: false, codeOpen: false });
  return (
    <button className={`dac-btn ${showing ? '!border-[var(--accent)] !text-[var(--accent)]' : ''}`} onClick={open} title={ct('pj.myProjectsHint')} aria-label={ct('pj.myProjects')} data-testid="my-projects-btn">
      <FolderOpen size={14} /> <span className="dac-label">{ct('pj.myProjects')}</span>
    </button>
  );
}
