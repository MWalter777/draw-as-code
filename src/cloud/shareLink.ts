import type { ActiveCloudDoc } from './store';
import type { Visibility } from './types';

export type ShareLink =
  | { kind: 'snapshot' }
  | { kind: 'cloud'; url: string; visibility: Visibility }
  | { kind: 'not_saved' };

/**
 * Which link "Copy share link" gives. A diagram saved in a project gets a link to the diagram
 * itself (/app?d=<id>): the server checks the project's visibility each time it is opened, so
 * a private diagram only opens for its team, and making a project private also closes old
 * links. Only diagrams kept in this browser get the snapshot link (the diagram inside the URL).
 * A cloud diagram that is not on the server yet gets no link at all, never a snapshot.
 */
/**
 * True when the open diagram comes from a private project (or one this account cannot see the
 * settings of, other than someone's public diagram). A copy of it must never be saved into a
 * public project without the user choosing so.
 */
export function isPrivateSource(active: ActiveCloudDoc | null, projectVisibility: Visibility | undefined): boolean {
  if (!active) return false;
  if (projectVisibility) return projectVisibility === 'private';
  return active.role !== 'reader';
}

export function shareLinkFor(active: ActiveCloudDoc | null, projectVisibility: Visibility | undefined, origin: string): ShareLink {
  if (!active) return { kind: 'snapshot' };
  if (!active.exists) return { kind: 'not_saved' };
  // Unknown project (someone else's public diagram): readable means public.
  const visibility: Visibility = projectVisibility ?? (active.role === 'reader' ? 'public' : 'private');
  return { kind: 'cloud', url: `${origin}/app?d=${active.id}`, visibility };
}
