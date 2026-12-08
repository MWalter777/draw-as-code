import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addUser, memoryServices, newWorld } from './support/memory-services';
import { authFromClaims, ANONYMOUS } from '../src/modules/shared/auth';
import { PLANS } from '../src/modules/plans/entitlements';
import { REPORT_LIMITS, reportBytes, sanitizeReportContent } from '../src/modules/reports/content';
import {
  acceptReportInvitation, createReport, deleteReport, getReport, inviteToReport, leaveReport, listReportCollaborators, listReports,
  saveReport, updateReport,
} from '../src/modules/reports/use-cases';
import { reportTemplates, REPORT_TEXT } from '../src/i18n/reports';
import { textBlocks } from '../src/components/reports/ReportBody';
import { AppError } from '../src/modules/shared/errors';

const auth = (w: ReturnType<typeof newWorld>, uid: string) => authFromClaims({ sub: uid, email: w.users.get(uid)!.email });
const uuid = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return (e as AppError).code; } };
const blank = reportTemplates('en')[0].content;

describe('report content', () => {
  it('keeps only known fields, cuts texts to their limits and never throws', () => {
    expect(sanitizeReportContent(null)).toEqual({ subtitle: '', sections: [], footer: '' });
    const c = sanitizeReportContent({
      subtitle: 'x'.repeat(5000), evil: '<script>', footer: 7,
      sections: [{ id: 'a', heading: 'H', body: 'b'.repeat(REPORT_LIMITS.body + 10), diagram: { name: 'D', nodes: [{ id: 'n', kind: 'service', label: 'S', x: 0, y: 0, w: 10, h: 10 }] }, diagramSourceId: 'not-a-uuid' },
        { id: 'a', heading: 'dup' }, { id: 'bad id!' }],
    });
    expect(c.subtitle).toHaveLength(REPORT_LIMITS.subtitle);
    expect(c.footer).toBe('');
    expect(c).not.toHaveProperty('evil');
    expect(c.sections.map((s) => s.id)).toEqual(['a', 'a-2', 's3']);
    expect(c.sections[0].body).toHaveLength(REPORT_LIMITS.body);
    expect(c.sections[0].diagram?.nodes).toHaveLength(1);
    expect(c.sections[0].diagramSourceId).toBeNull();
    expect(sanitizeReportContent({ sections: Array.from({ length: 50 }, () => ({})) }).sections).toHaveLength(REPORT_LIMITS.sections);
  });

  it('splits text into paragraphs, bullets and numbered lists', () => {
    expect(textBlocks('One\ntwo\n\n- a\n- b\n1. x\n2. y\n\nEnd')).toEqual([
      { kind: 'p', lines: ['One', 'two'] },
      { kind: 'ul', items: ['a', 'b'] },
      { kind: 'ol', items: ['x', 'y'] },
      { kind: 'p', lines: ['End'] },
    ]);
  });

  it('templates exist in every language with the same ids, and fit the limits', () => {
    const ids = (l: 'en' | 'es') => reportTemplates(l).map((t) => t.id);
    expect(ids('es')).toEqual(ids('en'));
    for (const l of ['en', 'es'] as const) {
      for (const t of reportTemplates(l)) {
        expect(sanitizeReportContent(t.content)).toEqual(t.content);
        expect(t.title.length).toBeLessThanOrEqual(REPORT_LIMITS.title);
      }
    }
    expect(Object.keys(REPORT_TEXT.es).sort()).toEqual(Object.keys(REPORT_TEXT.en).sort());
  });

  it('the database uses the same limits as the plan', () => {
    const sql = readFileSync('supabase/migrations/20261209000000_reports.sql', 'utf8');
    const f = PLANS.free;
    expect(sql).toContain(`octet_length(content::text) <= ${f.maxReportBytes}`);
    expect(sql).toContain(`used >= ${f.maxReports}`);
    expect(sql).toContain(`used >= ${f.maxReportCollaborators}`);
  });
});

describe('report use cases', () => {
  it('create, list, save with versions, and the 5-report limit', async () => {
    const w = newWorld();
    const u = addUser(w, 'ada@example.test');
    const s = memoryServices(w, u);
    const { report } = await createReport(s, auth(w, u), { id: uuid(1), title: 'Plan', visibility: 'private', content: blank });
    expect(report).toMatchObject({ title: 'Plan', role: 'owner', version: 1 });
    // Same id again: idempotent.
    await createReport(s, auth(w, u), { id: uuid(1), title: 'Plan', visibility: 'private', content: blank });
    expect((await listReports(s, auth(w, u))).reports).toHaveLength(1);
    const saved = await saveReport(s, auth(w, u), uuid(1), { baseVersion: 1, mutationId: uuid(90), title: 'Plan v2', content: blank });
    expect(saved).toMatchObject({ status: 'saved', version: 2 });
    expect(await code(saveReport(s, auth(w, u), uuid(1), { baseVersion: 1, mutationId: uuid(91), title: 'X', content: blank }))).toBe('conflict');
    for (let i = 2; i <= 5; i++) await createReport(s, auth(w, u), { id: uuid(i), title: `R${i}`, visibility: 'private', content: blank });
    expect(await code(createReport(s, auth(w, u), { id: uuid(6), title: 'R6', visibility: 'private', content: blank }))).toBe('report_limit');
  });

  it('refuses content over 1 MiB before it reaches the database', async () => {
    const w = newWorld();
    const u = addUser(w, 'big@example.test');
    const s = memoryServices(w, u);
    const sections = Array.from({ length: 30 }, (_, i) => ({ id: `s${i}`, heading: '', description: '', body: 'x'.repeat(REPORT_LIMITS.body) }));
    expect(reportBytes(sanitizeReportContent({ sections }))).toBeGreaterThan(PLANS.free.maxReportBytes / 2);
    const huge = { sections: sections.map((x) => ({ ...x, diagram: { nodes: Array.from({ length: 2000 }, (_, i) => ({ id: `n${i}`, kind: 'service', label: 'L'.repeat(80), x: i, y: i, w: 10, h: 10 })) } })) };
    expect(await code(createReport(s, auth(w, u), { id: uuid(1), title: 'Big', visibility: 'private', content: huge }))).toBe('too_large');
  });

  it('private reports are hidden; public ones are readable by anyone but not editable', async () => {
    const w = newWorld();
    const owner = addUser(w, 'own@example.test');
    const other = addUser(w, 'other@example.test');
    await createReport(memoryServices(w, owner), auth(w, owner), { id: uuid(1), title: 'Secret', visibility: 'private', content: blank });
    expect(await code(getReport(memoryServices(w, other), auth(w, other), uuid(1)))).toBe('not_found');
    expect(await code(getReport(memoryServices(w, ''), ANONYMOUS, uuid(1)))).toBe('unauthenticated');
    await updateReport(memoryServices(w, owner), auth(w, owner), uuid(1), { visibility: 'public' });
    expect((await getReport(memoryServices(w, ''), ANONYMOUS, uuid(1))).report.role).toBe('reader');
    expect(await code(saveReport(memoryServices(w, other), auth(w, other), uuid(1), { baseVersion: 1, mutationId: uuid(9), title: 'X', content: blank }))).toBe('forbidden');
    // Only the owner changes the audience, manages people or deletes.
    expect(await code(updateReport(memoryServices(w, other), auth(w, other), uuid(1), { visibility: 'private' }))).toBe('not_found');
    expect(await code(listReportCollaborators(memoryServices(w, other), auth(w, other), uuid(1)))).toBe('not_found');
    expect(await code(deleteReport(memoryServices(w, other), auth(w, other), uuid(1)))).toBe('not_found');
  });

  it('shares with up to 3 people by email; invitees join with their role and can leave', async () => {
    const w = newWorld();
    const owner = addUser(w, 'own@example.test');
    const ed = addUser(w, 'ed@example.test');
    const so = memoryServices(w, owner);
    await createReport(so, auth(w, owner), { id: uuid(1), title: 'Shared', visibility: 'private', content: blank });
    const { inviteUrl } = await inviteToReport(so, auth(w, owner), uuid(1), { email: 'ed@example.test', role: 'editor' }, 'https://x.test');
    expect(inviteUrl).toMatch(/^https:\/\/x\.test\/invite\/[\w-]+\?kind=report$/);
    await inviteToReport(so, auth(w, owner), uuid(1), { email: 'b@example.test', role: 'viewer' }, 'https://x.test');
    await inviteToReport(so, auth(w, owner), uuid(1), { email: 'c@example.test', role: 'viewer' }, 'https://x.test');
    expect(await code(inviteToReport(so, auth(w, owner), uuid(1), { email: 'd@example.test', role: 'viewer' }, 'https://x.test'))).toBe('collaborator_limit');
    const token = new URL(inviteUrl).pathname.split('/').pop()!;
    const se = memoryServices(w, ed);
    expect(await acceptReportInvitation(se, auth(w, ed), { token })).toEqual({ reportId: uuid(1) });
    expect((await listReports(se, auth(w, ed))).reports[0]).toMatchObject({ role: 'editor', ownerEmail: 'own@example.test' });
    expect((await saveReport(se, auth(w, ed), uuid(1), { baseVersion: 1, mutationId: uuid(5), title: 'Edited', content: blank })).status).toBe('saved');
    await leaveReport(se, auth(w, ed), uuid(1));
    expect(await code(getReport(se, auth(w, ed), uuid(1)))).toBe('not_found');
  });
});
