'use client';
import { create } from 'zustand';
import type { Health } from './health';
import type { SyncStatus } from './sync';
import type { CloudProject, Workspace } from './types';

/** disabled: cloud not configured · guest: no account (browser storage) · signed_in: cloud storage. */
export type AuthState = 'unknown' | 'disabled' | 'guest' | 'signed_in';

export interface ActiveCloudDoc {
  id: string;
  projectId: string;
  role: 'owner' | 'editor' | 'viewer' | 'reader';
  /** False until the diagram exists on the server. */
  exists: boolean;
}

/** A diagram the user left with changes the server does not have yet; it keeps saving in the background. */
export interface BackgroundDoc { id: string; name: string; status: SyncStatus }

export type CloudDialog =
  | null
  | { kind: 'signin'; reason?: 'save' | 'migrate'; next?: string }
  | { kind: 'terms' }
  | { kind: 'migrate' }
  | { kind: 'guestLimit' }
  | { kind: 'projects' }
  | { kind: 'collaborators'; projectId: string }
  | { kind: 'account' }
  | { kind: 'move'; reason: 'full' | 'copy' };

interface CloudState {
  auth: AuthState;
  workspace: Workspace | null;
  workspaceError: string | null;
  health: Health;
  sync: SyncStatus;
  active: ActiveCloudDoc | null;
  background: BackgroundDoc[];
  /** Project new diagrams go to, and the one shown in the panel. */
  projectId: string | null;
  dialog: CloudDialog;
  /** Guest mode: diagrams in this browser, and whether the open one could not be saved (limit reached). */
  guestCount: number;
  guestBlocked: boolean;
  set: (patch: Partial<Omit<CloudState, 'set'>>) => void;
}

export const useCloud = create<CloudState>((set) => ({
  auth: 'unknown',
  workspace: null,
  workspaceError: null,
  health: 'unknown',
  sync: { state: 'idle', unsynced: false },
  active: null,
  background: [],
  projectId: null,
  dialog: null,
  guestCount: 0,
  guestBlocked: false,
  set: (patch) => set(patch),
}));

export function projectById(id: string | null | undefined): CloudProject | undefined {
  return useCloud.getState().workspace?.projects.find((p) => p.id === id);
}

/** Projects the user may add diagrams to, with a free slot first. */
export function writableProjects(): CloudProject[] {
  return (useCloud.getState().workspace?.projects ?? []).filter((p) => p.role !== 'viewer');
}

export const hasRoom = (p: CloudProject) => p.diagrams.length < p.diagramLimit;
