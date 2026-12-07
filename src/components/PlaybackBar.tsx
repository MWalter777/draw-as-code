import { MessageSquareText, Pause, Play, Repeat, ScanEye, SkipBack, SkipForward, Square } from 'lucide-react';
import { useReactFlow } from '@xyflow/react';
import { useMemo } from 'react';
import { useStore } from '../store/diagram';
import { setFollow, usePlayback } from '../store/playback';
import { buildTimeline, captionAt } from '../animation/timeline';
import { Dropdown } from './Dropdown';
import { tr } from '../i18n';
import { useT } from '../store/locale';

const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 4];

/** Toggle "follow the flow"; turning it on starts playback, turning it off zooms back out. */
export function toggleFollow(fitAll: () => void) {
  const on = !usePlayback.getState().follow;
  setFollow(on, fitAll);
  if (on && !usePlayback.getState().playing) togglePlay();
}

export function togglePlay() {
  const pb = usePlayback.getState();
  const flow = useStore.getState().diagram.flows.find((f) => f.id === useStore.getState().activeFlowId);
  if (!flow?.steps.length) { useStore.getState().toast(tr('toast.addStepsFirst'), 'info'); return; }
  if (!pb.playing && pb.time >= pb.total) pb.set({ time: 0 });
  // Playing ends recording, so clicks on the canvas don't add steps under a running animation.
  if (!pb.playing && useStore.getState().recording) useStore.getState().set({ recording: false });
  pb.set({ playing: !pb.playing });
}

export function PlaybackBar() {
  const d = useStore((s) => s.diagram);
  const activeId = useStore((s) => s.activeFlowId);
  const set = useStore((s) => s.set);
  const { playing, time, total, speed, loop, follow, comments } = usePlayback();
  const hasComments = useStore((s) => s.diagram.nodes.some((n) => n.comment));
  const rf = useReactFlow();
  const t = useT();
  const pb = usePlayback.getState();
  const flow = d.flows.find((f) => f.id === activeId);
  const tl = useMemo(() => (flow ? buildTimeline(d, flow) : undefined), [d, flow]);
  const caption = tl ? captionAt(tl, time) : null;

  if (!d.flows.length) return null;

  const jump = (dir: -1 | 1) => {
    if (!tl) return;
    const starts = tl.phases.map((p) => p.start);
    const cur = usePlayback.getState().time;
    const next = dir > 0 ? starts.find((s) => s > cur + 1) ?? tl.total : [...starts].reverse().find((s) => s < cur - 50) ?? 0;
    // Land a little into the phase so the packet is visible.
    pb.set({ playing: false, time: Math.min(next + (dir > 0 && next < tl.total ? 350 : 0), tl.total) || 0.001 });
  };

  return (
    <div className="dac-playbar" data-testid="playbar">
      {caption && (playing || time > 0) && (
        <div key={caption.step} className="dac-caption" data-testid="caption" style={{ ['--c' as string]: flow?.color ?? '#6366f1' }}>
          <span className="dac-caption-step">{t('play.step', { n: caption.step, total: caption.total })}</span>
          <span>{caption.text || <span className="text-[var(--muted)]">…</span>}</span>
        </div>
      )}
      <Dropdown
        value={activeId}
        items={d.flows.map((f) => ({ value: f.id, label: f.name, color: f.color, hint: t('play.steps', { n: f.steps.length, s: (buildTimeline(d, f).total / 1000).toFixed(1) }) }))}
        onChange={(id) => set({ activeFlowId: id })}
        title={t('play.pick')}
        header={t('studio.flows')}
        testId="flow-picker"
      />
      <div className="mx-0.5 h-5 w-px bg-[var(--border)]" />
      <button className="dac-icon-btn" onClick={() => jump(-1)} title={t('play.prev')}><SkipBack size={15} /></button>
      <button
        className="grid h-9 w-9 place-items-center rounded-full text-white shadow-lg transition hover:scale-105"
        style={{ background: flow?.color ?? '#6366f1', boxShadow: `0 6px 20px -6px ${flow?.color ?? '#6366f1'}` }}
        onClick={togglePlay}
        title={t('play.toggle')}
        data-testid="play"
      >
        {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
      </button>
      <button className="dac-icon-btn" onClick={() => jump(1)} title={t('play.next')}><SkipForward size={15} /></button>
      <button className="dac-icon-btn dac-pb-stop" onClick={() => pb.set({ playing: false, time: 0 })} title={t('play.stop')}><Square size={13} /></button>
      <div className="dac-pb-track relative mx-1 w-44">
        <input
          type="range"
          min={0}
          max={Math.max(total, 1)}
          step={10}
          value={time}
          onChange={(e) => pb.set({ time: Number(e.target.value) || 0.001, playing: false })}
          className="dac-range w-full"
          style={{ ['--p' as string]: `${(time / Math.max(total, 1)) * 100}%`, ['--c' as string]: flow?.color ?? '#6366f1' }}
          aria-label={t('play.timeline')}
        />
        {tl && (
          <div className="pointer-events-none absolute inset-x-0 top-[13px] h-0">
            {tl.phases.map((p, i) => (
              <span key={i} className="absolute h-1 w-1 -translate-x-1/2 rounded-full bg-[var(--muted)] opacity-60" style={{ left: `${(p.start / Math.max(total, 1)) * 100}%` }} />
            ))}
          </div>
        )}
      </div>
      <span className="dac-pb-time w-[74px] text-right font-mono text-[11px] tabular-nums text-[var(--muted)]">{(time / 1000).toFixed(1)}s / {(total / 1000).toFixed(1)}s</span>
      <Dropdown compact value={speed} items={SPEEDS.map((s) => ({ value: s, label: `${s}×` }))} onChange={(s) => pb.set({ speed: s })} title={t('play.speed')} header={t('play.speedHeader')} />
      <button className={`dac-icon-btn ${loop ? '!text-[var(--accent)]' : ''}`} onClick={() => pb.set({ loop: !loop })} title={t('play.loop')}><Repeat size={14} /></button>
      <button
        className={`dac-icon-btn ${follow ? '!bg-[var(--accent-soft)] !text-[var(--accent)]' : ''}`}
        onClick={() => toggleFollow(() => rf.fitView({ padding: 0.15, duration: 600, maxZoom: 1.2 }))}
        title={follow ? t('play.unfollow') : t('play.follow')}
        aria-pressed={follow}
        data-testid="follow-btn"
      >
        <ScanEye size={15} />
      </button>
      {hasComments && (
        <button
          className={`dac-icon-btn ${comments ? '!text-[var(--accent)]' : ''}`}
          onClick={() => pb.set({ comments: !comments })}
          title={comments ? t('play.hideComments') : t('play.showComments')}
          aria-pressed={comments}
          data-testid="comments-btn"
        >
          <MessageSquareText size={15} />
        </button>
      )}
    </div>
  );
}
