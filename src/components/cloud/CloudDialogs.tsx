'use client';
import { useCloud } from '../../cloud/store';
import { AccountDialog, MoveDialog, SignInDialog, TermsDialog } from './Account';
import { GuestLimitDialog } from './GuestLimitDialog';
import { MigrationDialog } from './MigrationDialog';
import { CollaboratorsDialog } from './ProjectsPanel';

/** The one cloud dialog open at a time (sign in, terms, migration, guest limit, collaborators…). */
export function CloudDialogs() {
  const dialog = useCloud((s) => s.dialog);
  const set = useCloud((s) => s.set);
  const close = () => set({ dialog: null });
  if (!dialog) return null;
  switch (dialog.kind) {
    case 'signin': return <SignInDialog next={dialog.next} onClose={close} />;
    case 'terms': return <TermsDialog onClose={close} />;
    case 'account': return <AccountDialog onClose={close} />;
    case 'migrate': return <MigrationDialog onClose={close} />;
    case 'guestLimit': return <GuestLimitDialog onClose={close} />;
    case 'collaborators': return <CollaboratorsDialog projectId={dialog.projectId} onClose={close} />;
    case 'move': return <MoveDialog reason={dialog.reason} onClose={close} />;
    default: return null;
  }
}
