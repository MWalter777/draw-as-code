import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Check, ChevronDown, KeyRound, Loader2, X } from 'lucide-react';
import { useStore } from '../store/diagram';
import { renderToSvg } from '../render/svg';
import type { Diagram } from '../model/types';

// Building blocks shared by the "Ask AI" and "From GitHub" dialogs.

export type Provider = 'anthropic' | 'openai';
export interface AiSettings { provider: Provider; model: string; baseUrl: string; apiKey: string; remember: boolean }
export interface DialogResult { diagram: Diagram; note: string }

export const CLAUDE_MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (best)' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (faster)' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (cheapest)' },
];
const STORAGE_KEY = 'dac:ai';

function loadSettings(): AiSettings {
  const base: AiSettings = { provider: 'anthropic', model: 'claude-opus-5-5', baseUrl: 'https://api.openai.com/v1', apiKey: '', remember: false };
  try { return { ...base, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') }; } catch { return base; }
}

/** AI provider settings, persisted in localStorage (the key only when "remember" is ticked). */
export function useAiSettings() {
  const [settings, setSettings] = useState<AiSettings>(loadSettings);
  const [serverKey, setServerKey] = useState(false);
  useEffect(() => {
    fetch('/api/ai/status').then((r) => r.json()).then((j) => setServerKey(Boolean(j.serverClaudeKey))).catch(() => {});
  }, []);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings.remember ? settings : { ...settings, apiKey: '' })); } catch { /* storage unavailable */ }
  }, [settings]);
  const configured = settings.provider === 'openai' ? Boolean(settings.model) : Boolean(settings.apiKey || serverKey);
  const patch = (p: Partial<AiSettings>) => setSettings((s) => ({ ...s, ...p }));
  const body = () => ({ provider: settings.provider, model: settings.model, apiKey: settings.apiKey || undefined, baseUrl: settings.provider === 'openai' ? settings.baseUrl : undefined });
  return { settings, patch, configured, serverKey, body };
}

export function AiSettingsPanel({ ai, open, onToggle }: { ai: ReturnType<typeof useAiSettings>; open: boolean; onToggle: () => void }) {
  const { settings, patch, configured, serverKey } = ai;
  return (
    <div className="rounded-xl border border-[var(--border)]">
      <button className="flex w-full items-center gap-2 px-3 py-2 text-[12px] font-medium" onClick={onToggle} data-testid="ai-settings-toggle">
        <KeyRound size={13} className="text-[var(--muted)]" />
        <span className="flex-1 text-left">
          {settings.provider === 'anthropic' ? CLAUDE_MODELS.find((m) => m.id === settings.model)?.label ?? settings.model : `OpenAI-compatible · ${settings.model || 'no model'}`}
        </span>
        <span className={`text-[11px] ${configured ? 'text-emerald-500' : 'text-amber-500'}`}>
          {configured ? (settings.apiKey ? 'key set' : settings.provider === 'anthropic' ? 'server key' : 'ready') : 'needs a key'}
        </span>
        <ChevronDown size={13} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-2.5 border-t border-[var(--border)] p-3 text-[12px]">
          <div className="dac-seg w-full">
            <button className={settings.provider === 'anthropic' ? 'on' : ''} onClick={() => patch({ provider: 'anthropic', model: 'claude-opus-5-5' })}>Claude</button>
            <button className={settings.provider === 'openai' ? 'on' : ''} onClick={() => patch({ provider: 'openai', model: '' })} data-testid="ai-provider-openai">Other (OpenAI-compatible)</button>
          </div>
          {settings.provider === 'anthropic' ? (
            <select className="dac-input w-full" value={settings.model} onChange={(e) => patch({ model: e.target.value })}>
              {CLAUDE_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          ) : (
            <>
              <input className="dac-input w-full" placeholder="Base URL, e.g. https://api.openai.com/v1 or http://localhost:11434/v1" value={settings.baseUrl} onChange={(e) => patch({ baseUrl: e.target.value })} />
              <input className="dac-input w-full" placeholder="Model, e.g. gpt-5, llama3.1, mistral-large" value={settings.model} onChange={(e) => patch({ model: e.target.value })} />
            </>
          )}
          <input
            className="dac-input w-full font-mono"
            type="password"
            placeholder={settings.provider === 'anthropic' ? (serverKey ? 'Using ANTHROPIC_API_KEY from the server' : 'sk-ant-… (Claude API key)') : 'API key (leave empty for local models)'}
            value={settings.apiKey}
            onChange={(e) => patch({ apiKey: e.target.value })}
            data-testid="ai-key"
          />
          <label className="flex items-center gap-2 text-[11.5px] text-[var(--muted)]">
            <input type="checkbox" checked={settings.remember} onChange={(e) => patch({ remember: e.target.checked })} />
            Remember the key in this browser
          </label>
          <p className="text-[11px] leading-4 text-[var(--muted)]">The key goes only to this app's own server route, which calls the provider. Or set <code>ANTHROPIC_API_KEY</code> in <code>.env.local</code>.</p>
        </div>
      )}
    </div>
  );
}

/**
 * Modal with a scrollable form on the left, a fixed action bar under it, and a
 * live preview on the right. Always fits the viewport.
 */
export function DiagramDialog({
  testId, title, subtitle, icon, iconBg, onClose, children, actions, error, busy, busyText, idleText, result, applyLabel, onApply,
}: {
  testId: string; title: string; subtitle: string; icon: ReactNode; iconBg: string; onClose: () => void;
  children: ReactNode; actions: ReactNode; error: string | null; busy: boolean; busyText: string; idleText: string;
  result: DialogResult | null; applyLabel: string; onApply: () => void;
}) {
  const theme = useStore((s) => s.theme);
  const preview = useMemo(() => (result ? renderToSvg(result.diagram, { theme, padding: 24, idPrefix: 'dlg' }).svg : ''), [result, theme]);
  return (
    <div className="dac-modal-backdrop p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dac-modal flex max-h-full w-[900px] max-w-full flex-col overflow-hidden" role="dialog" aria-label={title} data-testid={testId}>
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white" style={{ background: iconBg }}>{icon}</span>
            <div>
              <div className="text-[15px] font-semibold">{title}</div>
              <div className="text-[12px] text-[var(--muted)]">{subtitle}</div>
            </div>
          </div>
          <button className="dac-icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-2">
          <div className="flex min-h-0 flex-col border-[var(--border)] md:border-r">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" data-testid={`${testId}-scroll`}>{children}</div>
            <div className="shrink-0 space-y-2 border-t border-[var(--border)] bg-[var(--panel)] px-4 py-3">
              {error && <div className="max-h-28 overflow-y-auto whitespace-pre-wrap rounded-lg bg-red-500/10 px-3 py-2 text-[12px] text-red-500" data-testid="ai-error">{error}</div>}
              <div className="flex flex-wrap items-center gap-2">{actions}</div>
            </div>
          </div>

          <div className="flex min-h-0 flex-col p-4">
            <div className="dac-checker grid min-h-[200px] flex-1 place-items-center overflow-hidden rounded-xl border border-[var(--border)]">
              {result ? (
                <div className="h-full max-h-[420px] w-full p-3 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: preview }} data-testid="ai-preview" />
              ) : (
                <div className="px-8 text-center text-[12.5px] text-[var(--muted)]">
                  {busy && <Loader2 size={22} className="mx-auto mb-2 animate-spin" />}
                  {busy ? busyText : idleText}
                </div>
              )}
            </div>
            {result && (
              <div className="mt-3 flex shrink-0 items-center gap-2">
                <div className="min-w-0 flex-1 text-[11.5px] text-[var(--muted)]">
                  {result.diagram.nodes.length} nodes · {result.diagram.flows.length} flow{result.diagram.flows.length === 1 ? '' : 's'}{result.note ? ` · ${result.note}` : ''}
                </div>
                <button className="dac-btn dac-btn-primary shrink-0" onClick={onApply} data-testid="ai-apply"><Check size={14} /> {applyLabel}</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
