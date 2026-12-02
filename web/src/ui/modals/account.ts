import type { AuthInfo } from '../../ai/auth';
import { h } from '../dom';
import type { LayerHost } from '../layers';

/** Present when the cloud stack is configured. Each call rejects with a message to show. */
export interface AccountActions {
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  confirm(email: string, code: string): Promise<void>;
  signOut(): void;
}

export function openAccount(layers: LayerHost, opener: HTMLElement | null, info: AuthInfo, actions: AccountActions | undefined) {
  layers.open({
    id: 'account',
    kind: 'modal',
    title: 'Account',
    opener,
    build(body, layer) {
      if (!actions) {
        body.append(
          h('p', { class: 'set-label' }, 'Guest'),
          h('p', { class: 'set-hint', style: 'margin-top:6px' }, 'Sign-in needs the cloud stack, which is not configured here. Chats stay in this browser.'),
        );
        return;
      }
      if (info.kind === 'user') {
        const out = h('button', { type: 'button', class: 'pill-btn' }, 'Sign out');
        out.addEventListener('click', () => {
          actions.signOut();
          layer.close();
        });
        body.append(h('p', { class: 'set-label' }, info.email ?? 'Signed in'), h('p', { class: 'set-hint', style: 'margin:6px 0 16px' }, 'Your chats are saved to your account.'), out);
        return;
      }
      const email = h('input', { type: 'email', class: 'field', placeholder: 'Email', 'aria-label': 'Email', autocomplete: 'email', required: true });
      const pass = h('input', { type: 'password', class: 'field', placeholder: 'Password (10+ characters)', 'aria-label': 'Password', autocomplete: 'current-password', required: true });
      const code = h('input', { type: 'text', class: 'field', placeholder: 'Code from your email', 'aria-label': 'Confirmation code', autocomplete: 'one-time-code', hidden: true });
      const msg = h('p', { class: 'account-msg', role: 'status' });
      const signIn = h('button', { type: 'submit', class: 'pill-btn primary' }, 'Sign in');
      const signUp = h('button', { type: 'button', class: 'pill-btn' }, 'Create account');
      const confirm = h('button', { type: 'button', class: 'pill-btn', hidden: true }, 'Confirm');
      const form = h('form', { class: 'account-form' }, email, pass, code, h('div', { class: 'btn-row' }, signIn, signUp, confirm), msg);
      body.append(form);
      const run = async (work: () => Promise<void>, done?: () => void) => {
        msg.textContent = '';
        msg.classList.remove('error');
        try {
          await work();
          done?.();
        } catch (err) {
          msg.classList.add('error');
          msg.textContent = err instanceof Error ? err.message : 'Something went wrong.';
        }
      };
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        void run(() => actions.signIn(email.value.trim(), pass.value), () => layer.close());
      });
      signUp.addEventListener('click', () =>
        void run(() => actions.signUp(email.value.trim(), pass.value), () => {
          code.hidden = false;
          confirm.hidden = false;
          msg.textContent = 'Check your email for a code, then confirm.';
        }),
      );
      confirm.addEventListener('click', () =>
        void run(() => actions.confirm(email.value.trim(), code.value.trim()), () => {
          code.hidden = true;
          confirm.hidden = true;
          msg.textContent = 'Confirmed. You can sign in now.';
        }),
      );
    },
  });
}
