import { describe, expect, it } from 'vitest';
import { parse } from '../src/dsl/parser';
import { resolveNodeKind, resolveGroupKind } from '../src/library/shapes';
import { DAC, DAC_EXAMPLE, DAC_TEMPLATES } from '../src/i18n/diagramAsCode';
import { TEMPLATES } from '../src/library/templates';
import { LOCALES } from '../src/i18n';

describe('diagram-as-code guide', () => {
  it('the live example parses without errors or warnings, with one flow', () => {
    for (const l of LOCALES) {
      const r = parse(DAC_EXAMPLE[l.id]);
      expect(r.diagnostics).toEqual([]);
      expect(r.diagram.flows).toHaveLength(1);
      expect(r.diagram.groups).toHaveLength(1);
    }
  });

  it('every syntax row is valid code', () => {
    const ctx = 'service orders\ndatabase db\nbrowser web\ngateway api\nqueue queue\nloadbalancer lb\nserver app\nserver app1\nserver app2\nserver app3\ncache cache\nuser users\n';
    for (const l of LOCALES) {
      for (const row of DAC[l.id].syntax) {
        let line = row.code.replace(' { … }', ' {\n}');
        if (line.startsWith('flow ')) line = line.replace('{\n}', '{\n web -> api\n}');
        else if (/^(&|web -> api "|users -> db note|web <- api)/.test(line)) line = `flow "f" {\n${line.startsWith('&') ? 'web -> api\n' : ''}${line}\n}`;
        const head = /^(service|database) /.test(line) ? '' : ctx;
        const r = parse(head + line);
        expect(r.diagnostics.filter((d) => d.severity === 'error'), `${l.id}: ${row.code}`).toEqual([]);
      }
    }
  });

  it('names only shape keywords that exist, and real templates', () => {
    for (const k of ['browser', 'mobile', 'user', 'dns', 'cdn', 'gateway', 'loadbalancer', 'service', 'server', 'function', 'database', 'cache', 'queue', 'worker', 'storage']) {
      expect(resolveNodeKind(k), k).toBeDefined();
    }
    expect(resolveGroupKind('vpc')).toBeDefined();
    for (const id of DAC_TEMPLATES) expect(TEMPLATES.some((t) => t.id === id), id).toBe(true);
  });

  it('titles and descriptions fit search snippets', () => {
    for (const l of LOCALES) {
      expect(DAC[l.id].metaTitle.length).toBeLessThanOrEqual(60);
      expect(DAC[l.id].metaDesc.length).toBeLessThanOrEqual(170);
    }
  });
});
