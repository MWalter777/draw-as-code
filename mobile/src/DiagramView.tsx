import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { Diagram, Rect } from '../../src/model/types';
import { renderToSvg, contentBounds, commentBubbleMarkup, BUBBLE_ROOM } from '../../src/render/svg';
import { packetMarkup, pulseMarkup } from '../../src/render/primitives';
import { commentsAt, sampleTimeline, type Timeline } from '../../src/animation/timeline';
import type { Palette, ThemeName } from '../../src/render/theme';

/**
 * Diagram canvas for phones: the static diagram is rendered once by the shared SVG
 * renderer; packets, pulses and comment bubbles are drawn on a light overlay built from
 * the same markup helpers, so the app looks exactly like the web studio and exports.
 * Pinch to zoom, drag to pan, tap a node to select it, double-tap to fit.
 */

interface Props {
  diagram: Diagram;
  theme: ThemeName;
  palette: Palette;
  timeline?: Timeline;
  time: number;
  showComments: boolean;
  follow: boolean;
  selectedId?: string;
  onTapNode: (id: string | undefined) => void;
  onUserMove: () => void;
  fitToken: number;
}

interface Xf { s: number; tx: number; ty: number }

// Removes the blurred drop shadows (SVG filters are not reliably supported on every device).
const stripShadows = (svg: string) => svg.replace(/<rect [^>]*filter="url\(#[^)]*\)"\/>/g, '');

function frameFor(d: Diagram): Rect {
  const b = contentBounds(d);
  const pad = 40;
  const top = 24 + BUBBLE_ROOM;
  return { x: b.x - pad, y: b.y - pad - top, w: Math.max(b.w + pad * 2, 200), h: Math.max(b.h + pad * 2 + top, 200) };
}

const Base = memo(function Base({ xml, w, h }: { xml: string; w: number; h: number }) {
  return <SvgXml xml={xml} width={w} height={h} />;
});

export function DiagramView(p: Props) {
  const { diagram, theme, palette, timeline, time } = p;
  const frame = useMemo(() => frameFor(diagram), [diagram]);
  const base = useMemo(
    () => stripShadows(renderToSvg(diagram, { theme, frame, idPrefix: 'm', background: false }).svg),
    // Re-render when the language changes too (node subtitles), via the parent's key.
    [diagram, theme, frame],
  );
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [xf, setXf] = useState<Xf>({ s: 1, tx: 0, ty: 0 });
  const xfRef = useRef(xf);
  xfRef.current = xf;
  const propsRef = useRef(p);
  propsRef.current = p;

  const fit = (w = size.w, h = size.h): Xf => {
    if (!w || !h) return xfRef.current;
    const s = Math.min(w / frame.w, h / frame.h) * 0.96;
    return { s, tx: (w - frame.w * s) / 2, ty: (h - frame.h * s) / 2 };
  };

  // Fit whenever the diagram, the screen size or the "fit" button changes.
  useEffect(() => { if (size.w) setXf(fit()); }, [size.w, size.h, frame.x, frame.y, frame.w, frame.h, p.fitToken]);

  /* ---- follow the flow: glide the camera towards the running step ---- */
  const fr = useMemo(() => (timeline && time > 0 ? sampleTimeline(timeline, time) : undefined), [timeline, time]);
  useEffect(() => {
    if (!p.follow || !fr || !size.w) return;
    const pts: Rect[] = [...fr.pulses.map((x) => x.rect), ...fr.packets.map((k) => ({ x: k.x - 60, y: k.y - 60, w: 120, h: 120 }))];
    if (!pts.length) return;
    const x0 = Math.min(...pts.map((r) => r.x)) - 60, y0 = Math.min(...pts.map((r) => r.y)) - 110;
    const x1 = Math.max(...pts.map((r) => r.x + r.w)) + 60, y1 = Math.max(...pts.map((r) => r.y + r.h)) + 40;
    const fitAll = fit();
    const s = Math.max(fitAll.s, Math.min(1.5, Math.min(size.w / (x1 - x0), size.h / (y1 - y0))));
    const cx = (x0 + x1) / 2 - frame.x, cy = (y0 + y1) / 2 - frame.y;
    const target = { s, tx: size.w / 2 - cx * s, ty: size.h / 2 - cy * s };
    const cur = xfRef.current;
    const k = 0.14;
    setXf({ s: cur.s + (target.s - cur.s) * k, tx: cur.tx + (target.tx - cur.tx) * k, ty: cur.ty + (target.ty - cur.ty) * k });
  }, [fr, p.follow]);

  /* ---- overlay (packets, pulses, active edges, comment bubbles) ---- */
  const overlay = useMemo(() => {
    if (!timeline || !fr) return '';
    const color = timeline.flow.color;
    const glow = timeline.runs
      .filter((r) => r.geom && time >= r.start && time <= r.start + r.duration)
      .map((r) => `<path d="${r.geom!.d}" fill="none" stroke="${color}" stroke-opacity="0.28" stroke-width="9" stroke-linecap="round"/>`)
      .join('');
    const bubbles = p.showComments ? commentsAt(diagram, timeline, time).map((c) => commentBubbleMarkup(c, color, palette)).join('') : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${frame.w}" height="${frame.h}" viewBox="${frame.x} ${frame.y} ${frame.w} ${frame.h}">${glow}${fr.pulses.map(pulseMarkup).join('')}${fr.packets.map(packetMarkup).join('')}${bubbles}</svg>`;
  }, [fr, timeline, time, p.showComments, diagram, palette, frame]);

  const selection = useMemo(() => {
    const n = p.selectedId ? diagram.nodes.find((x) => x.id === p.selectedId) : undefined;
    if (!n) return '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${frame.w}" height="${frame.h}" viewBox="${frame.x} ${frame.y} ${frame.w} ${frame.h}"><rect x="${n.x - 4}" y="${n.y - 4}" width="${n.w + 8}" height="${n.h + 8}" rx="17" fill="none" stroke="${palette.accent}" stroke-width="3"/></svg>`;
  }, [p.selectedId, diagram, frame, palette]);

  /* ---- gestures: one finger pans (or taps), two fingers pinch-zoom ---- */
  const g = useRef({ start: { s: 1, tx: 0, ty: 0 } as Xf, dist: 0, mid: { x: 0, y: 0 }, moved: false, lastTap: 0, x0: 0, y0: 0, pinch: false });
  const responder = useMemo(() => {
    const touches = (e: GestureResponderEvent) => e.nativeEvent.touches;
    const begin = (e: GestureResponderEvent) => {
      const t = touches(e);
      g.current.start = xfRef.current;
      if (t.length >= 2) {
        g.current.pinch = true;
        g.current.dist = Math.hypot(t[0].locationX - t[1].locationX, t[0].locationY - t[1].locationY) || 1;
        g.current.mid = { x: (t[0].locationX + t[1].locationX) / 2, y: (t[0].locationY + t[1].locationY) / 2 };
      } else {
        g.current.pinch = false;
        g.current.x0 = e.nativeEvent.locationX;
        g.current.y0 = e.nativeEvent.locationY;
      }
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => { g.current.moved = false; begin(e); },
      onPanResponderMove: (e, gs) => {
        const t = touches(e);
        if (t.length >= 2) {
          if (!g.current.pinch) begin(e);
          const dist = Math.hypot(t[0].locationX - t[1].locationX, t[0].locationY - t[1].locationY) || 1;
          const st = g.current.start;
          const s = Math.min(4, Math.max(0.15, st.s * (dist / g.current.dist)));
          const m = g.current.mid;
          // Keep the point under the fingers' midpoint fixed while zooming.
          const lx = (m.x - st.tx) / st.s, ly = (m.y - st.ty) / st.s;
          setXf({ s, tx: m.x - lx * s, ty: m.y - ly * s });
          g.current.moved = true;
          propsRef.current.onUserMove();
        } else if (!g.current.pinch) {
          if (Math.abs(gs.dx) + Math.abs(gs.dy) > 6) {
            g.current.moved = true;
            propsRef.current.onUserMove();
          }
          if (g.current.moved) setXf({ ...g.current.start, tx: g.current.start.tx + gs.dx, ty: g.current.start.ty + gs.dy });
        }
      },
      onPanResponderRelease: () => {
        if (g.current.moved || g.current.pinch) return;
        const now = Date.now();
        if (now - g.current.lastTap < 280) { setXf(fit()); g.current.lastTap = 0; return; }
        g.current.lastTap = now;
        // Tap: find the node under the finger.
        const cur = xfRef.current;
        const fx = (g.current.x0 - cur.tx) / cur.s + frame.x;
        const fy = (g.current.y0 - cur.ty) / cur.s + frame.y;
        const hit = [...propsRef.current.diagram.nodes].reverse().find((n) => fx >= n.x && fx <= n.x + n.w && fy >= n.y && fy <= n.y + n.h);
        propsRef.current.onTapNode(hit?.id);
      },
      onPanResponderTerminationRequest: () => true,
    });
  }, [frame, size.w, size.h]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  return (
    <View style={styles.root} onLayout={onLayout} {...responder.panHandlers} testID="diagram-view">
      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left: 0, top: 0, width: frame.w, height: frame.h,
          transformOrigin: 'top left',
          transform: [{ translateX: xf.tx }, { translateY: xf.ty }, { scale: xf.s }],
        }}
      >
        <Base xml={base} w={frame.w} h={frame.h} />
        {selection ? <View style={StyleSheet.absoluteFill}><SvgXml xml={selection} width={frame.w} height={frame.h} /></View> : null}
        {overlay ? <View style={StyleSheet.absoluteFill}><SvgXml xml={overlay} width={frame.w} height={frame.h} /></View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, overflow: 'hidden' } });
