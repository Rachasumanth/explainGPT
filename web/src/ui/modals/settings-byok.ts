import './settings-byok.css';
import { BYOK_PROVIDERS, BYOK_PROVIDER_IDS, UserLlmSchema, type ByokProviderId, type UserLlm } from '../../../../backend/src/lib/byok';
import { checkHttpsUrl, URL_REFUSAL_TEXT } from '../../../../backend/src/lib/url-policy';
import { describeStored, maskKey, type ByokStore } from '../../ai/byok-store';
import type { KeyTestOutcome } from '../../ai/byok-test';
import { h } from '../dom';

export interface ByokSettingsDeps {
  store: ByokStore;
  /** One tiny request through the backend with this key (BY-3). */
  test(userLlm: UserLlm): Promise<KeyTestOutcome>;
}

export interface ByokSection {
  el: HTMLElement;
  /** Moves the cursor to the key field, for "Fix my key". */
  focus(): void;
  destroy(): void;
}

type Msg = { kind: 'ok' | 'bad' | 'wait'; text: string } | undefined;

function field(label: string, control: HTMLElement, hint?: HTMLElement): HTMLElement {
  return h('label', { class: 'byok-field' }, h('span', { class: 'byok-label' }, label), control, hint);
}

export function buildByokSection(deps: ByokSettingsDeps): ByokSection {
  const { store } = deps;

  // --- saved key ---
  const savedKey = h('code', { class: 'byok-masked' });
  const savedInfo = h('div', { class: 'set-hint' });
  const where = h('span', { class: 'byok-where' });
  const useSwitch = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-label': 'Use my key for lessons', 'aria-checked': 'false' });
  const testSaved = h('button', { type: 'button', class: 'pill-btn byok-btn' }, 'Test key');
  const replaceBtn = h('button', { type: 'button', class: 'pill-btn byok-btn' }, 'Replace');
  const removeBtn = h('button', { type: 'button', class: 'pill-btn byok-btn' }, 'Remove');
  const saved = h(
    'div',
    { class: 'byok-saved' },
    h('div', { class: 'byok-saved-top' }, h('div', { class: 'byok-saved-id' }, savedKey, where), savedInfo),
    h('div', { class: 'set-row' }, h('div', {}, h('div', { class: 'set-label' }, 'Use my key for lessons'), h('div', { class: 'set-hint' }, 'Off sends requests to the shared service')), h('div', { class: 'set-control' }, useSwitch)),
    h('div', { class: 'byok-actions' }, testSaved, replaceBtn, removeBtn),
  );

  // --- form ---
  const provider = h('select', { class: 'select byok-input', 'aria-label': 'Provider' });
  for (const id of BYOK_PROVIDER_IDS) provider.append(h('option', { value: id }, BYOK_PROVIDERS[id].label));
  const keyLink = h('a', { class: 'byok-link', target: '_blank', rel: 'noopener noreferrer' }, 'Get a key');
  const accountId = h('input', { type: 'text', class: 'field byok-input', autocomplete: 'off', spellcheck: 'false', placeholder: '32 character account id', 'aria-label': 'Cloudflare account id' });
  const baseUrl = h('input', { type: 'url', class: 'field byok-input', autocomplete: 'off', spellcheck: 'false', placeholder: 'https://api.example.com/v1', 'aria-label': 'Base URL' });
  const baseHint = h('span', { class: 'set-hint byok-hint' });
  const model = h('input', { type: 'text', class: 'field byok-input', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Model' });
  // SEC-706: a password input, no autofill, and the value never leaves this element except in a request body.
  const apiKey = h('input', { type: 'password', class: 'field byok-input', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', placeholder: 'Paste your API key', 'aria-label': 'API key' });
  const remember = h('input', { type: 'checkbox', id: 'byok-remember' });
  const rememberRow = h('label', { class: 'byok-check', for: 'byok-remember' }, remember, h('span', {}, 'Remember on this device'));
  const rememberHint = h('div', { class: 'set-hint' }, 'Off keeps the key in this tab only, and it is gone when you close it.');
  const testBtn = h('button', { type: 'button', class: 'pill-btn byok-btn' }, 'Test key');
  const saveBtn = h('button', { type: 'button', class: 'pill-btn primary byok-btn' }, 'Save key');
  const cancelBtn = h('button', { type: 'button', class: 'pill-btn byok-btn', hidden: true }, 'Cancel');
  const accountRow = field('Account id', accountId);
  const baseRow = field('Base URL', baseUrl, baseHint);
  const form = h(
    'div',
    { class: 'byok-form' },
    field('Provider', provider),
    accountRow,
    baseRow,
    field('Model', model),
    field('API key', apiKey, keyLink),
    rememberRow,
    rememberHint,
    h('div', { class: 'byok-actions' }, testBtn, saveBtn, cancelBtn),
  );

  const message = h('p', { class: 'byok-msg', role: 'status', 'aria-live': 'polite' });
  const el = h(
    'section',
    { class: 'byok', 'aria-labelledby': 'byok-title' },
    h('h3', { id: 'byok-title', class: 'section-title' }, 'Use my own API key'),
    h('p', { class: 'set-hint byok-intro' }, 'Your key stays in this browser. It goes with each AI request, the server uses it for that request and forgets it, and it is never saved to your account.'),
    saved,
    form,
    message,
  );

  let replacing = false;
  let msg: Msg;
  let busy = false;

  const info = (): (typeof BYOK_PROVIDERS)[ByokProviderId] => BYOK_PROVIDERS[provider.value as ByokProviderId];

  function say(next: Msg) {
    msg = next;
    message.textContent = next?.text ?? '';
    message.className = `byok-msg${next ? ` ${next.kind}` : ''}`;
  }

  function syncProvider(resetModel: boolean) {
    const p = info();
    accountRow.hidden = !p.needsAccountId;
    baseRow.hidden = p.id !== 'custom';
    keyLink.hidden = p.id === 'custom';
    if (p.id !== 'custom') {
      keyLink.setAttribute('href', p.keyUrl);
      keyLink.textContent = `Get a ${p.label} key`;
    }
    model.placeholder = p.id === 'custom' ? 'Model name, required' : p.defaultModel;
    if (resetModel) model.value = p.defaultModel;
    syncBase();
  }

  function syncBase() {
    if (baseRow.hidden || !baseUrl.value.trim()) {
      baseHint.textContent = baseRow.hidden ? '' : 'Must be https, on port 443, with a public host name.';
      baseHint.classList.remove('bad');
      return;
    }
    const checked = checkHttpsUrl(baseUrl.value.trim());
    baseHint.textContent = checked.ok ? '' : URL_REFUSAL_TEXT[checked.reason];
    baseHint.classList.toggle('bad', !checked.ok);
  }

  /** The key as the form has it, or the first thing wrong with it in words. */
  function readForm(): { ok: true; userLlm: UserLlm } | { ok: false; message: string } {
    const p = info();
    const typed = model.value.trim();
    const parsed = UserLlmSchema.safeParse({
      provider: p.id,
      apiKey: apiKey.value,
      // The default is not stored, so a later change of default reaches everyone who never picked a model.
      model: p.id !== 'custom' && typed === p.defaultModel ? undefined : typed,
      baseUrl: baseUrl.value,
      accountId: accountId.value,
    });
    if (parsed.success) return { ok: true, userLlm: parsed.data };
    const issue = parsed.error.issues[0];
    return { ok: false, message: issue?.message ?? 'Check the details and try again.' };
  }

  function render() {
    const s = store.get();
    const showForm = !s || replacing;
    saved.hidden = !s;
    form.hidden = !showForm;
    cancelBtn.hidden = !(s && replacing);
    if (s) {
      savedKey.textContent = maskKey(s.userLlm.apiKey);
      where.textContent = s.remember ? 'Saved on this device' : 'This tab only';
      savedInfo.textContent = describeStored(s);
      useSwitch.setAttribute('aria-checked', String(s.enabled));
    }
  }

  function setBusy(on: boolean) {
    busy = on;
    for (const b of [testBtn, saveBtn, testSaved, replaceBtn, removeBtn]) b.disabled = on;
  }

  async function runTest(userLlm: UserLlm) {
    if (busy) return;
    setBusy(true);
    say({ kind: 'wait', text: 'Testing the key…' });
    try {
      const out = await deps.test(userLlm);
      if (!el.isConnected) return;
      say(out.ok ? { kind: 'ok', text: `It works. ${BYOK_PROVIDERS[userLlm.provider].label} answered with ${out.model} in ${out.latencyMs} ms.` } : { kind: 'bad', text: out.message });
    } catch {
      // The client turns failures into results, so reaching here means something unexpected. The text is fixed on purpose.
      if (el.isConnected) say({ kind: 'bad', text: 'The test could not run. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  provider.addEventListener('change', () => {
    say(undefined);
    syncProvider(true);
  });
  baseUrl.addEventListener('input', syncBase);
  testBtn.addEventListener('click', () => {
    const r = readForm();
    if (!r.ok) return say({ kind: 'bad', text: r.message });
    void runTest(r.userLlm);
  });
  saveBtn.addEventListener('click', () => {
    const r = readForm();
    if (!r.ok) return say({ kind: 'bad', text: r.message });
    try {
      store.save(r.userLlm, remember.checked);
    } catch (err) {
      return say({ kind: 'bad', text: err instanceof Error ? err.message : 'This browser did not let me save the key.' });
    }
    apiKey.value = '';
    replacing = false;
    say({ kind: 'ok', text: 'Saved. Your next lesson uses this key.' });
    render();
  });
  cancelBtn.addEventListener('click', () => {
    apiKey.value = '';
    replacing = false;
    say(undefined);
    render();
  });
  testSaved.addEventListener('click', () => {
    const s = store.get();
    if (s) void runTest(s.userLlm);
  });
  replaceBtn.addEventListener('click', () => {
    const s = store.get();
    replacing = true;
    say(undefined);
    if (s) {
      provider.value = s.userLlm.provider;
      syncProvider(false);
      model.value = s.userLlm.model ?? BYOK_PROVIDERS[s.userLlm.provider].defaultModel;
      baseUrl.value = s.userLlm.baseUrl ?? '';
      accountId.value = s.userLlm.accountId ?? '';
      remember.checked = s.remember;
      syncBase();
    }
    apiKey.value = '';
    render();
    apiKey.focus();
  });
  removeBtn.addEventListener('click', () => {
    store.remove();
    apiKey.value = '';
    replacing = false;
    say({ kind: 'ok', text: 'Removed. Lessons use the shared service.' });
    render();
  });
  useSwitch.addEventListener('click', () => store.setEnabled(useSwitch.getAttribute('aria-checked') !== 'true'));

  const off = store.subscribe(() => {
    // A failure notice elsewhere can switch the key off or the other tab can change it.
    render();
  });

  provider.value = 'groq';
  syncProvider(true);
  render();
  say(msg);

  return {
    el,
    focus() {
      el.scrollIntoView?.({ block: 'center' });
      if (!store.get()) apiKey.focus();
      else replaceBtn.focus();
    },
    destroy: off,
  };
}
