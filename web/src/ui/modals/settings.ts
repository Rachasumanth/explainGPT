import { h } from '../dom';
import type { LayerHost } from '../layers';
import { BYOK_PROVIDERS } from '../../../../backend/src/lib/byok';
import { POLICIES, POLICY_LABEL, RATE, type PrefsStore } from '../prefs';
import type { VoiceHook } from '../voice-hook';
import { buildByokSection, type ByokSettingsDeps } from './settings-byok';

export interface SettingsDeps {
  prefs: PrefsStore;
  voice: VoiceHook;
  /** Resolves true when /health answers. */
  checkBackend(): Promise<boolean>;
  /** Provider that answered last, or undefined. */
  lastProvider(): string | undefined;
  /** Render quality tier of the scene, for example `high` or `low shadows, scaled 0.7x`. */
  renderQuality?(): string;
  /** Whether the browser can listen. When it cannot, the mic button is gone and the status block says why. */
  voiceInputSupported?: boolean;
  /** The "Use my own API key" section (BY-1). Left out, the section is not shown. */
  byok?: ByokSettingsDeps;
}

export interface SettingsOptions {
  /** Scroll to the key section and put the cursor in it, for "Fix my key" (BY-6). */
  section?: 'byok';
}

// The tier and the voice engine change while the modal is open (a slow frame, a fallback), so the block is re-read.
const STATUS_REFRESH_MS = 1000;

function toggle(label: string, on: boolean, set: (v: boolean) => void, hint?: string): HTMLElement {
  const sw = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': label });
  sw.addEventListener('click', () => {
    const next = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', String(next));
    set(next);
  });
  return h('div', { class: 'set-row' }, h('div', {}, h('div', { class: 'set-label' }, label), hint ? h('div', { class: 'set-hint' }, hint) : undefined), h('div', { class: 'set-control' }, sw));
}

function slider(label: string, value: number, min: number, max: number, step: number, fmt: (v: number) => string, set: (v: number) => void): HTMLElement {
  const input = h('input', { type: 'range', class: 'range', min, max, step, 'aria-label': label });
  input.value = String(value);
  const out = h('span', { class: 'range-val' }, fmt(value));
  input.addEventListener('input', () => {
    const v = Number(input.value);
    out.textContent = fmt(v);
    set(v);
  });
  return h('div', { class: 'set-row' }, h('div', { class: 'set-label' }, label), h('div', { class: 'set-control' }, input, out));
}

export function openSettings(layers: LayerHost, opener: HTMLElement | null, deps: SettingsDeps, options: SettingsOptions = {}) {
  const { prefs, voice } = deps;
  let refreshTimer: ReturnType<typeof setInterval> | undefined;
  let byokSection: ReturnType<typeof buildByokSection> | undefined;
  layers.open({
    id: 'settings',
    kind: 'modal',
    title: 'Settings',
    opener,
    onClose() {
      if (refreshTimer !== undefined) clearInterval(refreshTimer);
      refreshTimer = undefined;
      byokSection?.destroy();
      byokSection = undefined;
    },
    build(body) {
      const p = prefs.get();

      const select = h('select', { class: 'select', 'aria-label': 'Voice' });
      for (const e of voice.engines()) {
        const o = h('option', { value: e.id, disabled: !e.available }, e.label);
        if (e.id === p.voice) o.selected = true;
        select.append(o);
      }
      select.addEventListener('change', () => {
        const id = select.value === 'local' ? 'local' : 'browser';
        prefs.set({ voice: id });
        voice.choose(id);
        refreshStatus();
      });
      const preview = h('button', { type: 'button', class: 'pill-btn' }, 'Preview');
      preview.addEventListener('click', () => voice.preview());

      const routing = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'AI routing' });
      for (const policy of POLICIES) {
        const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(p.policy === policy) }, POLICY_LABEL[policy]);
        b.addEventListener('click', () => {
          prefs.set({ policy });
          for (const other of routing.querySelectorAll('button')) other.setAttribute('aria-checked', String(other === b));
        });
        routing.append(b);
      }

      body.append(
        h(
          'div',
          { class: 'set-group' },
          h('div', { class: 'set-row' }, h('div', { class: 'set-label' }, 'Voice'), h('div', { class: 'set-control' }, select, preview)),
          slider('Speaking rate', p.rate, RATE.min, RATE.max, 0.05, (v) => `${v.toFixed(2)}x`, (rate) => prefs.set({ rate })),
          slider('Music volume', p.musicVolume, 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`, (musicVolume) => prefs.set({ musicVolume })),
          slider('Effects volume', p.effectsVolume, 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`, (effectsVolume) => prefs.set({ effectsVolume })),
          toggle('Mute', p.muted, (muted) => prefs.set({ muted })),
          toggle('Captions', p.captions, (captions) => prefs.set({ captions })),
          h('div', { class: 'set-row' }, h('div', {}, h('div', { class: 'set-label' }, 'AI routing'), h('div', { class: 'set-hint' }, 'Auto picks for you')), h('div', { class: 'set-control' }, routing)),
        ),
      );

      if (deps.byok) {
        byokSection = buildByokSection(deps.byok);
        body.append(byokSection.el);
      }

      const backend = h('dd', { class: 'wait' }, 'checking…');
      const aiKey = h('dd', {});
      const provider = h('dd', {});
      const engine = h('dd', {});
      const credit = h('dd', {});
      const quality = h('dd', {});
      const voiceInput = h('dd', {}, deps.voiceInputSupported === false ? 'off: this browser has no speech recognition' : 'on');
      body.append(
        h(
          'dl',
          { class: 'status-block', 'aria-label': 'Status' },
          h('dt', {}, 'Backend reachable'), backend,
          h('dt', {}, 'Provider'), provider,
          ...(deps.byok ? [h('dt', {}, 'AI key'), aiKey] : []),
          h('dt', {}, 'Voice engine'), engine,
          h('dt', {}, 'Voice credit'), credit,
          h('dt', {}, 'Render quality'), quality,
          ...(deps.voiceInputSupported === undefined ? [] : [h('dt', {}, 'Voice input'), voiceInput]),
        ),
      );

      function refreshStatus() {
        provider.textContent = deps.lastProvider() ?? 'none yet';
        const mine = deps.byok?.store.active();
        aiKey.textContent = mine ? `your own (${BYOK_PROVIDERS[mine.provider].label})` : 'shared service';
        const s = voice.status();
        engine.textContent = s.detail ? `${s.engine} (${s.detail})` : s.engine;
        // The voice license requires this credit wherever the voice speaks.
        credit.textContent = s.credit ?? 'none';
        quality.textContent = deps.renderQuality?.() ?? 'unknown';
      }
      refreshStatus();
      refreshTimer = setInterval(refreshStatus, STATUS_REFRESH_MS);
      void deps.checkBackend().then((ok) => {
        if (!backend.isConnected) return;
        backend.textContent = ok ? 'yes' : 'no';
        backend.className = ok ? 'ok' : 'bad';
      });
    },
  });
  // The layer focuses its first field after build, so this has to come after it.
  if (options.section === 'byok') byokSection?.focus();
}
