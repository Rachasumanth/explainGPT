import './byok-notice.css';
import type { ByokStore } from '../ai/byok-store';
import { FIX_KEY_LABEL, SWITCH_SHARED_LABEL, userKeyMessage } from '../lesson/friendly';
import { h } from './dom';

export interface ByokNotice {
  el: HTMLElement;
  destroy(): void;
}

export interface ByokNoticeDeps {
  store: ByokStore;
  /** Opens Settings at the key section. */
  onFix(): void;
  /** Runs after the key was switched off, so the call that failed can go again on the shared service. */
  onSwitched(): void;
}

/**
 * BY-6: shown above the composer after a request with the student's own key failed. It names the cause and offers the
 * two ways out. The shared service is only used after the student presses the button, never on its own.
 */
export function createByokNotice({ store, onFix, onSwitched }: ByokNoticeDeps): ByokNotice {
  const text = h('p', { class: 'byok-notice-text' });
  const switchBtn = h('button', { type: 'button', class: 'pill-btn' }, SWITCH_SHARED_LABEL);
  const fixBtn = h('button', { type: 'button', class: 'pill-btn primary' }, FIX_KEY_LABEL);
  const el = h('div', { class: 'byok-notice', role: 'alert', hidden: true }, text, h('div', { class: 'byok-notice-actions' }, fixBtn, switchBtn));

  function render() {
    const f = store.failure();
    el.hidden = !f;
    // Model and provider text never reach here. The cause is one of a fixed list (SEC-705).
    if (f) text.textContent = userKeyMessage(f);
  }
  switchBtn.addEventListener('click', () => {
    store.setEnabled(false);
    store.clearFailure();
    onSwitched();
  });
  fixBtn.addEventListener('click', onFix);
  const off = store.subscribe(render);
  render();
  return { el, destroy: off };
}
