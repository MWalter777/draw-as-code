import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Diagram, DNode, NodeKind } from '../../../src/model/types';
import { NODE_H, NODE_W } from '../../../src/model/types';
import { allIds, uniqueId } from '../../../src/model/geometry';
import { autoLayout, mergeLayout, placeNew } from '../../../src/model/layout';
import { buildTimeline, captionAt } from '../../../src/animation/timeline';
import { parse, type Diagnostic } from '../../../src/dsl/parser';
import { serialize } from '../../../src/dsl/serializer';
import { encodeShare } from '../../../src/io/share';
import { SHAPES, CATEGORY_META, type Category } from '../../../src/library/shapes';
import { categoryTitle, shapeDoc, shapeTitle } from '../../../src/i18n';
import { useApp } from '../app-state';
import { loadDoc, saveDoc } from '../storage';
import { DiagramView } from '../DiagramView';
import { Btn, Chip, IconBtn, P, Sheet } from '../ui';
import { Header } from './Header';

const SPEEDS = [0.5, 1, 1.5, 2];

export function EditorScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const { ui, t, theme, palette, locale } = useApp();
  const insets = useSafeAreaInsets();
  const [d, setD] = useState<Diagram | null>(null);
  const history = useRef<Diagram[]>([]);
  const [tab, setTab] = useState<'view' | 'code'>('view');
  const [selected, setSelected] = useState<string | undefined>();
  const [sheet, setSheet] = useState<null | 'node' | 'add' | 'connect' | 'share' | 'rename'>(null);
  const [fitToken, setFitToken] = useState(0);

  // playback
  const [flowId, setFlowId] = useState<string | undefined>();
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [follow, setFollow] = useState(true);
  const [comments, setComments] = useState(true);

  useEffect(() => {
    loadDoc(id).then((x) => {
      if (!x) { onBack(); return; }
      setD(x);
      setFlowId(x.flows[0]?.id);
    });
  }, [id]);

  // Autosave (debounced).
  useEffect(() => {
    if (!d) return;
    const h = setTimeout(() => { saveDoc(d).catch(() => {}); }, 400);
    return () => clearTimeout(h);
  }, [d]);

  /** Apply a change, remembering the previous version for Undo. */
  const commit = useCallback((next: Diagram) => {
    setD((prev) => { if (prev) history.current = [...history.current.slice(-30), prev]; return next; });
    setTime(0); setPlaying(false);
  }, []);
  const undo = () => {
    const prev = history.current.pop();
    if (prev) { setD(prev); setTime(0); setPlaying(false); }
  };

  const flow = d?.flows.find((f) => f.id === flowId) ?? d?.flows[0];
  const tl = useMemo(() => (d && flow ? buildTimeline(d, flow) : undefined), [d, flow]);

  // Animation loop.
  useEffect(() => {
    if (!playing || !tl) return;
    let raf = 0;
    let last = Date.now();
    const tick = () => {
      const now = Date.now();
      const dt = Math.min(now - last, 100) * speed;
      last = now;
      let stop = false;
      setTime((x) => {
        const n = x + dt;
        if (n >= tl.total) { stop = true; return tl.total; }
        return n;
      });
      if (stop) { setPlaying(false); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, tl, speed]);

  const togglePlay = () => {
    if (!tl || !tl.runs.length) { Alert.alert(t('app.noFlows')); return; }
    if (!playing && time >= tl.total) setTime(0.001);
    setPlaying(!playing);
  };
  const jump = (dir: -1 | 1) => {
    if (!tl) return;
    setPlaying(false);
    const ends = tl.phases.map((p) => p.end - 1);
    const next = dir > 0 ? ends.find((e) => e > time + 1) ?? tl.total : [...ends].reverse().find((e) => e < time - 1) ?? 0.001;
    setTime(next);
  };

  const caption = tl && time > 0 ? captionAt(tl, time) : null;
  const node = d && selected ? d.nodes.find((n) => n.id === selected) : undefined;

  if (!d) {
    return <View style={{ flex: 1, backgroundColor: ui.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={ui.accent} /></View>;
  }

  /* ---- editing helpers ---- */
  const patchNode = (nid: string, p: Partial<DNode>) => commit({ ...d, nodes: d.nodes.map((n) => (n.id === nid ? { ...n, ...p } : n)) });
  const deleteNode = (nid: string) => {
    commit({
      ...d,
      nodes: d.nodes.filter((n) => n.id !== nid),
      edges: d.edges.filter((e) => e.from !== nid && e.to !== nid),
      flows: d.flows.map((f) => ({ ...f, steps: f.steps.filter((s) => s.from !== nid && s.to !== nid) })),
    });
    setSelected(undefined); setSheet(null);
  };
  const addNode = (kind: NodeKind) => {
    const nid = uniqueId(kind, allIds(d));
    const n: DNode = { id: nid, kind, label: shapeTitle(kind), x: 0, y: 0, w: NODE_W, h: NODE_H };
    const next = d.nodes.length ? placeNew({ ...d, nodes: [...d.nodes, n] }, [nid]) : { ...d, nodes: [n] };
    commit(next);
    setSelected(nid);
    setSheet(null);
    setFitToken((x) => x + 1);
  };
  const connect = (from: string, to: string, label: string) => {
    const eid = `${from}->${to}`;
    if (from === to || d.edges.some((e) => e.id === eid)) return;
    commit({ ...d, edges: [...d.edges, { id: eid, from, to, style: 'sync', ...(label.trim() ? { label: label.trim() } : {}) }] });
    setSheet(null);
  };

  const share = async (kind: 'text' | 'link') => {
    if (kind === 'text') {
      await Share.share({ title: d.name, message: serialize(d) });
    } else {
      const web = String((Constants.expoConfig?.extra as { webUrl?: string } | undefined)?.webUrl ?? '').replace(/\/$/, '');
      const base = web ? `${web}/app` : 'drawascode://open';
      await Share.share({ title: d.name, message: `${d.name}\n${base}#share=${encodeShare(d)}` });
    }
    setSheet(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: ui.bg }}>
      <Header
        title={d.name}
        subtitle={`${t('lib.nodesCount', { n: d.nodes.length })} · ${d.flows.length === 1 ? t('lib.flow') : t('lib.flows', { count: d.flows.length })}`}
        onBack={onBack}
        right={
          <View style={{ flexDirection: 'row' }}>
            <IconBtn glyph="↶" label={t('top.undo')} onPress={undo} testID="undo" />
            <IconBtn glyph="✎" label={t('app.rename')} onPress={() => setSheet('rename')} testID="rename" />
            <IconBtn glyph="⇪" label={t('top.share')} onPress={() => setSheet('share')} testID="share" />
          </View>
        }
      />

      {/* tabs */}
      <View style={{ flexDirection: 'row', padding: 6, gap: 6, backgroundColor: ui.card, borderBottomWidth: 1, borderBottomColor: ui.border }}>
        {(['view', 'code'] as const).map((x) => (
          <Pressable key={x} onPress={() => setTab(x)} style={{ flex: 1, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: tab === x ? ui.accentSoft : 'transparent' }} accessibilityRole="tab" accessibilityState={{ selected: tab === x }} testID={`tab-${x}`}>
            <Text style={{ fontWeight: '600', color: tab === x ? ui.accent : ui.muted }}>{x === 'view' ? t('app.view') : t('app.code')}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'code' ? (
        <CodeTab diagram={d} onApply={commit} />
      ) : (
        <View style={{ flex: 1 }}>
          <View style={{ flex: 1 }}>
            <DiagramView
              key={`${theme}-${locale}`}
              diagram={d}
              theme={theme}
              palette={palette}
              timeline={tl}
              time={time}
              showComments={comments}
              follow={follow && playing}
              selectedId={selected}
              fitToken={fitToken}
              onTapNode={(nid) => { setSelected(nid); if (nid) setSheet('node'); }}
              onUserMove={() => { if (follow && playing) setFollow(false); }}
            />
            {d.nodes.length === 0 ? (
              <View pointerEvents="none" style={{ position: 'absolute', left: 24, right: 24, top: '35%' }}>
                <P muted style={{ textAlign: 'center' }}>{t('app.emptyCanvas')}</P>
              </View>
            ) : null}
            {/* floating actions */}
            <View style={{ position: 'absolute', right: 12, top: 12, gap: 8 }}>
              <FloatBtn glyph="+" label={t('app.addNode')} onPress={() => setSheet('add')} testID="add-node" primary />
              <FloatBtn glyph="⟶" label={t('app.connect')} onPress={() => setSheet('connect')} testID="connect" disabled={d.nodes.length < 2} />
              <FloatBtn glyph="⤢" label={t('app.fit')} onPress={() => setFitToken((x) => x + 1)} testID="fit" />
            </View>
          </View>

          {caption ? (
            <View style={{ marginHorizontal: 10, marginBottom: 6, padding: 10, borderRadius: 12, backgroundColor: ui.card, borderLeftWidth: 4, borderLeftColor: flow?.color ?? ui.accent, borderWidth: 1, borderColor: ui.border }} testID="caption">
              <Text style={{ fontSize: 11, fontWeight: '700', color: flow?.color ?? ui.accent }}>{t('play.step', { n: caption.step, total: caption.total })}</Text>
              <Text style={{ fontSize: 14.5, lineHeight: 20, color: ui.text, marginTop: 2 }}>{caption.text || '…'}</Text>
            </View>
          ) : null}

          {/* play bar */}
          <View style={{ backgroundColor: ui.card, borderTopWidth: 1, borderTopColor: ui.border, paddingHorizontal: 8, paddingTop: 6, paddingBottom: insets.bottom + 6 }} testID="playbar">
            {d.flows.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
                {d.flows.map((f) => <Chip key={f.id} label={f.name} color={f.color} active={f.id === flow?.id} onPress={() => { setFlowId(f.id); setTime(0); setPlaying(false); }} />)}
              </ScrollView>
            ) : flow ? <Text style={{ fontSize: 12.5, fontWeight: '600', color: ui.muted, marginLeft: 6, marginBottom: 2 }} numberOfLines={1}>● {flow.name}</Text> : null}
            <Progress value={tl ? time / tl.total : 0} color={flow?.color ?? ui.accent} track={ui.border} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
              <IconBtn glyph="⏮" label={t('play.prev')} onPress={() => jump(-1)} />
              <Pressable onPress={togglePlay} accessibilityRole="button" accessibilityLabel={playing ? t('app.pause') : t('app.play')} testID="play" style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: flow?.color ?? ui.accent, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>{playing ? '❚❚' : '▶'}</Text>
              </Pressable>
              <IconBtn glyph="⏭" label={t('play.next')} onPress={() => jump(1)} />
              <IconBtn glyph="◎" label={t('app.follow')} active={follow} onPress={() => { setFollow(!follow); if (follow) setFitToken((x) => x + 1); }} testID="follow" />
              <IconBtn glyph="💬" label={t('app.comments')} active={comments} onPress={() => setComments(!comments)} testID="comments" />
              <Pressable onPress={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])} accessibilityRole="button" accessibilityLabel={t('app.speed')} style={{ minWidth: 44, height: 36, borderRadius: 10, borderWidth: 1, borderColor: ui.border, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontWeight: '700', color: ui.text }}>{speed}×</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* node details */}
      <Sheet visible={sheet === 'node' && !!node} onClose={() => setSheet(null)} title={node?.label} testID="node-sheet">
        {node ? <NodeDetails node={node} onPatch={(p) => patchNode(node.id, p)} onDelete={() => deleteNode(node.id)} /> : null}
      </Sheet>

      <Sheet visible={sheet === 'add'} onClose={() => setSheet(null)} title={t('app.addNodeTitle')} testID="add-sheet">
        <AddNode onAdd={addNode} />
      </Sheet>

      <Sheet visible={sheet === 'connect'} onClose={() => setSheet(null)} title={t('app.connect')} testID="connect-sheet">
        <ConnectForm diagram={d} onConnect={connect} />
      </Sheet>

      <Sheet visible={sheet === 'share'} onClose={() => setSheet(null)} title={t('top.share')}>
        <View style={{ gap: 10 }}>
          <Btn title={t('app.shareLink')} kind="primary" onPress={() => share('link')} testID="share-link" />
          <Btn title={t('app.shareText')} onPress={() => share('text')} testID="share-text" />
          <P muted size={13}>{t('app.shareNote')}</P>
        </View>
      </Sheet>

      <Sheet visible={sheet === 'rename'} onClose={() => setSheet(null)} title={t('app.rename')}>
        <RenameForm name={d.name} onSave={(name) => { commit({ ...d, name }); setSheet(null); }} />
      </Sheet>
    </View>
  );
}

function FloatBtn({ glyph, label, onPress, testID, primary, disabled }: { glyph: string; label: string; onPress: () => void; testID?: string; primary?: boolean; disabled?: boolean }) {
  const { ui } = useApp();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      style={({ pressed }) => ({
        width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center',
        backgroundColor: primary ? ui.accent : ui.card, borderWidth: primary ? 0 : 1, borderColor: ui.border,
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1, elevation: 3, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
      })}
    >
      <Text style={{ fontSize: 22, fontWeight: '700', color: primary ? '#fff' : ui.text }}>{glyph}</Text>
    </Pressable>
  );
}

function Progress({ value, color, track }: { value: number; color: string; track: string }) {
  return (
    <View style={{ height: 4, borderRadius: 2, backgroundColor: track, marginHorizontal: 6, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: 4, backgroundColor: color }} />
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const { ui } = useApp();
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ fontSize: 12.5, fontWeight: '600', color: ui.muted, marginBottom: 5 }}>{label}</Text>
      {children}
    </View>
  );
}

function Input(props: React.ComponentProps<typeof TextInput>) {
  const { ui } = useApp();
  return (
    <TextInput
      placeholderTextColor={ui.muted}
      {...props}
      style={[{ minHeight: 44, borderRadius: 11, borderWidth: 1, borderColor: ui.border, backgroundColor: ui.input, color: ui.text, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 }, props.style]}
    />
  );
}

function NodeDetails({ node, onPatch, onDelete }: { node: DNode; onPatch: (p: Partial<DNode>) => void; onDelete: () => void }) {
  const { ui, t, locale } = useApp();
  const [label, setLabel] = useState(node.label);
  const [comment, setComment] = useState(node.comment ?? '');
  useEffect(() => { setLabel(node.label); setComment(node.comment ?? ''); }, [node.id]);
  const doc = shapeDoc(node.kind, locale);
  const save = () => {
    const c = comment.replace(/\s+/g, ' ').trim();
    if (label.trim() !== node.label || c !== (node.comment ?? '')) onPatch({ label: label.trim() || node.label, comment: c || undefined });
  };
  const color = CATEGORY_META[SHAPES.find((s) => s.kind === node.kind)?.category ?? 'external'].color;
  return (
    <View>
      <View style={{ borderRadius: 14, padding: 12, backgroundColor: ui.accentSoft, borderLeftWidth: 4, borderLeftColor: color, marginBottom: 14 }} testID="node-about">
        <Text style={{ fontSize: 13, fontWeight: '800', color }}>{t('insp.about', { title: shapeTitle(node.kind, locale) })}</Text>
        {([['insp.what', doc.what], ['insp.use', doc.use], ['insp.how', doc.how], ['insp.examples', doc.examples.join(' · ')]] as const).map(([k, v]) => (
          <View key={k} style={{ marginTop: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: ui.muted }}>{t(k)}</Text>
            <Text style={{ fontSize: 14, lineHeight: 20, color: ui.text }}>{v}</Text>
          </View>
        ))}
      </View>
      <Field label={t('app.label')}><Input value={label} onChangeText={setLabel} onEndEditing={save} testID="node-label" /></Field>
      <Field label={t('insp.comment')}>
        <Input value={comment} onChangeText={setComment} onEndEditing={save} multiline placeholder={t('app.commentPh')} style={{ minHeight: 80, textAlignVertical: 'top' }} testID="node-comment" />
      </Field>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn title={t('common.save')} kind="primary" onPress={save} style={{ flex: 1 }} testID="node-save" />
        <Btn title={t('app.deleteNode')} kind="danger" onPress={onDelete} style={{ flex: 1 }} testID="node-delete" />
      </View>
    </View>
  );
}

function AddNode({ onAdd }: { onAdd: (k: NodeKind) => void }) {
  const { ui, locale } = useApp();
  const cats = Object.keys(CATEGORY_META) as Category[];
  const [cat, setCat] = useState<Category>('compute');
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
        {cats.map((c) => <Chip key={c} label={categoryTitle(c, locale)} active={cat === c} onPress={() => setCat(c)} color={CATEGORY_META[c].color} />)}
      </ScrollView>
      {SHAPES.filter((s) => s.category === cat).map((s) => (
        <Pressable key={s.kind} onPress={() => onAdd(s.kind)} accessibilityRole="button" testID={`add-${s.kind}`} style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 10, opacity: pressed ? 0.6 : 1, borderBottomWidth: 1, borderBottomColor: ui.border })}>
          <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: CATEGORY_META[s.category].color }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: ui.text }}>{shapeTitle(s.kind, locale)}</Text>
            <Text style={{ fontSize: 12.5, color: ui.muted }} numberOfLines={2}>{shapeDoc(s.kind, locale).what}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function ConnectForm({ diagram, onConnect }: { diagram: Diagram; onConnect: (a: string, b: string, label: string) => void }) {
  const { t } = useApp();
  const [from, setFrom] = useState<string>();
  const [to, setTo] = useState<string>();
  const [label, setLabel] = useState('');
  const pick = (v: string | undefined, set: (x: string) => void, exclude?: string) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {diagram.nodes.filter((n) => n.id !== exclude).map((n) => <Chip key={n.id} label={n.label} active={v === n.id} onPress={() => set(n.id)} />)}
    </View>
  );
  return (
    <View>
      <P muted size={13} style={{ marginBottom: 10 }}>{t('app.connectHelp')}</P>
      <Field label={t('app.connectFrom')}>{pick(from, setFrom)}</Field>
      <Field label={t('app.connectTo')}>{pick(to, setTo, from)}</Field>
      <Field label={t('insp.edgeLabel')}><Input value={label} onChangeText={setLabel} placeholder={t('insp.edgeLabelPh')} /></Field>
      <Btn title={t('app.connect')} kind="primary" disabled={!from || !to} onPress={() => from && to && onConnect(from, to, label)} testID="connect-do" />
    </View>
  );
}

function RenameForm({ name, onSave }: { name: string; onSave: (n: string) => void }) {
  const { t } = useApp();
  const [v, setV] = useState(name);
  return (
    <View style={{ gap: 12 }}>
      <Input value={v} onChangeText={setV} autoFocus maxLength={120} testID="rename-input" />
      <Btn title={t('common.save')} kind="primary" disabled={!v.trim()} onPress={() => onSave(v.trim())} />
    </View>
  );
}

/** The diagram as text. Valid code is applied (keeping positions); invalid code shows its problems. */
function CodeTab({ diagram, onApply }: { diagram: Diagram; onApply: (d: Diagram) => void }) {
  const { ui, t } = useApp();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState(() => serialize(diagram));
  const [diags, setDiags] = useState<Diagnostic[]>([]);
  const applied = useRef(text);

  useEffect(() => {
    if (text === applied.current) return;
    const h = setTimeout(async () => {
      const r = parse(text);
      setDiags(r.diagnostics);
      if (r.hasErrors) return;
      applied.current = text;
      const merged = mergeLayout(diagram, { ...r.diagram, id: diagram.id });
      const next = merged.unplaced.length > 2 || !diagram.nodes.length ? await autoLayout(merged.diagram) : placeNew(merged.diagram, merged.unplaced);
      onApply({ ...next, name: r.diagram.name && r.diagram.name !== 'Untitled diagram' ? r.diagram.name : diagram.name });
    }, 600);
    return () => clearTimeout(h);
  }, [text]);

  const errors = diags.filter((x) => x.severity === 'error');
  const lineOf = (pos: number) => text.slice(0, pos).split('\n').length;
  return (
    <View style={{ flex: 1, padding: 10, paddingBottom: insets.bottom + 10 }}>
      <P muted size={13}>{t('app.codeHelp')}</P>
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        textAlignVertical="top"
        testID="code-input"
        style={{ flex: 1, marginTop: 8, borderRadius: 12, borderWidth: 1, borderColor: errors.length ? ui.danger : ui.border, backgroundColor: ui.input, color: ui.text, padding: 12, fontFamily: 'monospace', fontSize: 13, lineHeight: 19 }}
      />
      <View style={{ marginTop: 8 }} testID="code-status">
        {errors.length ? (
          <>
            <Text style={{ color: ui.danger, fontWeight: '700' }}>{t('app.codeInvalid', { n: errors.length })}</Text>
            {errors.slice(0, 3).map((e, i) => <Text key={i} style={{ color: ui.danger, fontSize: 12.5 }}>· {t('app.line', { n: lineOf(e.from) })}: {e.message}</Text>)}
          </>
        ) : (
          <Text style={{ color: '#10b981', fontWeight: '600' }}>✓ {t('app.codeValid')}</Text>
        )}
      </View>
    </View>
  );
}
