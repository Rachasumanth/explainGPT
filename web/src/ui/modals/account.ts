import { AuthError, RESEND_COOLDOWN_MS, emailProblem, explainAuthError, passwordProblem, type AuthInfo } from '../../ai/auth';
import { h } from '../dom';
import type { LayerHost } from '../layers';

/** Present when the cloud stack is configured. Each call rejects with an `AuthError` whose message is safe to show. */
export interface AccountActions {
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  /** Confirms the address and signs the new account in with the password typed when it was created (AC-2). */
  confirm(email: string, code: string, password: string): Promise<void>;
  resend(email: string): Promise<void>;
  forgot(email: string): Promise<void>;
  reset(email: string, code: string, newPassword: string): Promise<void>;
  signOut(): Promise<void>;
  /** Removes the account's chats and settings first, then the account (AC-6). */
  deleteAccount(): Promise<void>;
}

type View = 'signin' | 'signup' | 'confirm' | 'forgot' | 'reset' | 'account';

export interface AccountOptions {
  now?: () => number;
}

export function openAccount(layers: LayerHost, opener: HTMLElement | null, info: AuthInfo, actions: AccountActions | undefined, opts: AccountOptions = {}) {
  const now = opts.now ?? (() => Date.now());
  let ticker: ReturnType<typeof setInterval> | undefined;
  layers.open({
    id: 'account',
    kind: 'modal',
    title: 'Account',
    opener,
    // The password only lives in this closure while a flow is open, and the timer stops with the modal (PR-9).
    onClose: () => clearInterval(ticker),
    build(body, layer) {
      if (!actions) {
        body.append(
          h('p', { class: 'set-label' }, 'Guest'),
          h('p', { class: 'set-hint', style: 'margin-top:6px' }, 'Sign-in needs the cloud stack, which is not configured here. Chats stay in this browser.'),
        );
        return;
      }

      let view: View = info.kind === 'user' ? 'account' : 'signin';
      let email = info.email ?? '';
      let password = '';
      let message: { text: string; tone: 'info' | 'error' | 'ok' } | undefined;
      let sentAt: number | undefined;
      let busy = false;
      let confirmingDelete = false;

      // Shows a message without rebuilding the form, so what the student typed stays where it is.
      const say = (text: string, tone: 'info' | 'error' | 'ok' = 'info') => {
        message = { text, tone };
        const line = body.querySelector('.account-msg');
        if (!line) return;
        line.textContent = text;
        line.className = `account-msg${tone === 'error' ? ' error' : tone === 'ok' ? ' ok' : ''}`;
        line.setAttribute('role', tone === 'error' ? 'alert' : 'status');
      };

      // Buttons and fields stay off while a call is out. The two buttons with their own rule get it back afterwards.
      function setBusy(on: boolean) {
        busy = on;
        for (const el of body.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input')) el.disabled = on;
        if (on) return;
        const resend = body.querySelector<HTMLButtonElement>('[data-resend]');
        if (resend) resend.disabled = remaining() > 0;
        const danger = body.querySelector<HTMLButtonElement>('.pill-btn.danger');
        const typed = body.querySelector<HTMLInputElement>('input[aria-label="Type your email to confirm"]');
        if (danger && typed) danger.disabled = !(info.email && typed.value.trim().toLowerCase() === info.email.toLowerCase());
      }
      const go = (next: View, msg?: { text: string; tone?: 'info' | 'error' | 'ok' }) => {
        view = next;
        message = msg ? { text: msg.text, tone: msg.tone ?? 'info' } : undefined;
        confirmingDelete = false;
        if (next === 'signin' || next === 'account') password = '';
        render();
      };

      const input = (attrs: Record<string, string | number | boolean>, value = '') => {
        const el = h('input', { class: 'field', ...attrs });
        el.value = value;
        return el;
      };
      const button = (label: string, cls = 'pill-btn', type: 'button' | 'submit' = 'button') => h('button', { type, class: cls }, label);
      const link = (label: string, onClick: () => void) => {
        const b = h('button', { type: 'button', class: 'link-btn' }, label);
        b.addEventListener('click', onClick);
        return b;
      };

      // Runs one call. Buttons stay off while it is out, and the message says what happened in the form's own words.
      async function run(work: () => Promise<void>, done: () => void) {
        if (busy) return;
        say('');
        setBusy(true);
        try {
          await work();
          setBusy(false);
          done();
        } catch (err) {
          setBusy(false);
          const e = explainAuthError(err);
          if (e.code === 'not_confirmed' && view === 'signin') return go('confirm', { text: e.message });
          say(e.message, 'error');
        }
      }

      const remaining = () => (sentAt === undefined ? 0 : Math.max(0, Math.ceil((sentAt + RESEND_COOLDOWN_MS - now()) / 1000)));

      function resendButton(send: () => Promise<void>) {
        const left = remaining();
        const b = button(left > 0 ? `Resend code (${left}s)` : 'Resend code');
        b.disabled = left > 0;
        b.addEventListener('click', () =>
          void run(send, () => {
            sentAt = now();
            const btn = body.querySelector<HTMLButtonElement>('[data-resend]');
            if (btn) {
              btn.disabled = true;
              btn.textContent = `Resend code (${remaining()}s)`;
            }
            say('A new code is on its way.', 'ok');
            startTicker();
          }),
        );
        return b;
      }

      function statusLine() {
        const p = h('p', { class: `account-msg${message?.tone === 'error' ? ' error' : message?.tone === 'ok' ? ' ok' : ''}`, role: message?.tone === 'error' ? 'alert' : 'status' });
        p.textContent = message?.text ?? '';
        return p;
      }

      // A countdown on the resend button. It ends by itself when the wait is over.
      function startTicker() {
        clearInterval(ticker);
        ticker = undefined;
        if (remaining() <= 0) return;
        ticker = setInterval(() => {
          if (remaining() <= 0) clearInterval(ticker);
          const btn = body.querySelector<HTMLButtonElement>('[data-resend]');
          if (btn) {
            const left = remaining();
            btn.textContent = left > 0 ? `Resend code (${left}s)` : 'Resend code';
            btn.disabled = busy || left > 0;
          }
        }, 1000);
      }

      function render() {
        body.replaceChildren(...build());
        startTicker();
        queueMicrotask(() => body.querySelector<HTMLElement>('input:not([hidden]), .pill-btn.primary')?.focus());
      }

      function build(): HTMLElement[] {
        switch (view) {
          case 'account':
            return accountView();
          case 'signup':
            return signUpView();
          case 'confirm':
            return confirmView();
          case 'forgot':
            return forgotView();
          case 'reset':
            return resetView();
          default:
            return signInView();
        }
      }

      function form(children: Array<HTMLElement | undefined>, onSubmit: () => void) {
        const f = h('form', { class: 'account-form', novalidate: true }, ...children.filter((c): c is HTMLElement => !!c));
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          onSubmit();
        });
        return f;
      }

      function signInView() {
        const em = input({ type: 'email', placeholder: 'Email', 'aria-label': 'Email', autocomplete: 'email', inputmode: 'email' }, email);
        const pw = input({ type: 'password', placeholder: 'Password', 'aria-label': 'Password', autocomplete: 'current-password' });
        const submit = button('Sign in', 'pill-btn primary', 'submit');
        return [
          form(
            [
              h('p', { class: 'set-hint' }, 'Sign in to keep your chats and settings on every device.'),
              em,
              pw,
              h('div', { class: 'btn-row' }, submit),
              statusLine(),
              h('div', { class: 'link-row' }, link('Create account', () => { email = em.value.trim(); go('signup'); }), link('Forgot password', () => { email = em.value.trim(); go('forgot'); })),
            ],
            () => {
              email = em.value.trim();
              password = pw.value;
              if (emailProblem(email) || !password) return say('Enter your email and password.', 'error');
              void run(() => actions!.signIn(email, password), () => layer.close());
            },
          ),
        ];
      }

      function signUpView() {
        const em = input({ type: 'email', placeholder: 'Email', 'aria-label': 'Email', autocomplete: 'email', inputmode: 'email' }, email);
        const pw = input({ type: 'password', placeholder: 'Password (10+ characters)', 'aria-label': 'Password', autocomplete: 'new-password' });
        const submit = button('Create account', 'pill-btn primary', 'submit');
        return [
          form(
            [
              h('p', { class: 'set-hint' }, 'We email you a 6 digit code to confirm the address. The password needs 10 or more characters, a lowercase letter and a digit.'),
              em,
              pw,
              h('div', { class: 'btn-row' }, submit),
              statusLine(),
              h('div', { class: 'link-row' }, link('I already have an account', () => { email = em.value.trim(); go('signin'); })),
            ],
            () => {
              email = em.value.trim();
              password = pw.value;
              const problem = emailProblem(email) ?? passwordProblem(password);
              if (problem) return say(problem, 'error');
              void run(() => actions!.signUp(email, password), () => {
                sentAt = now();
                go('confirm', { text: `We sent a code to ${email}.`, tone: 'ok' });
              });
            },
          ),
        ];
      }

      function confirmView() {
        const code = input({ type: 'text', placeholder: '6 digit code', 'aria-label': 'Confirmation code', autocomplete: 'one-time-code', inputmode: 'numeric', maxlength: 6, pattern: '[0-9]*' });
        const submit = button('Confirm', 'pill-btn primary', 'submit');
        const resend = resendButton(() => actions!.resend(email));
        resend.setAttribute('data-resend', '');
        return [
          form(
            [
              h('p', { class: 'set-hint' }, `Enter the code sent to ${email}. It can take a minute to arrive.`),
              code,
              h('div', { class: 'btn-row' }, submit, resend),
              statusLine(),
              h('div', { class: 'link-row' }, link('Back to sign in', () => go('signin'))),
            ],
            () => {
              const value = code.value.trim();
              if (!/^\d{6}$/.test(value)) return say('The code has 6 digits.', 'error');
              void run(() => actions!.confirm(email, value, password), () => layer.close());
            },
          ),
        ];
      }

      function forgotView() {
        const em = input({ type: 'email', placeholder: 'Email', 'aria-label': 'Email', autocomplete: 'email', inputmode: 'email' }, email);
        const submit = button('Send code', 'pill-btn primary', 'submit');
        return [
          form(
            [
              h('p', { class: 'set-hint' }, 'We email a code that lets you choose a new password.'),
              em,
              h('div', { class: 'btn-row' }, submit),
              statusLine(),
              h('div', { class: 'link-row' }, link('Back to sign in', () => { email = em.value.trim(); go('signin'); })),
            ],
            () => {
              email = em.value.trim();
              const problem = emailProblem(email);
              if (problem) return say(problem, 'error');
              void run(() => actions!.forgot(email), () => {
                sentAt = now();
                // The same words whether or not the address has an account (SEC-802).
                go('reset', { text: `If ${email} has an account, a code is on its way.`, tone: 'ok' });
              });
            },
          ),
        ];
      }

      function resetView() {
        const code = input({ type: 'text', placeholder: '6 digit code', 'aria-label': 'Reset code', autocomplete: 'one-time-code', inputmode: 'numeric', maxlength: 6, pattern: '[0-9]*' });
        const pw = input({ type: 'password', placeholder: 'New password (10+ characters)', 'aria-label': 'New password', autocomplete: 'new-password' });
        const submit = button('Set new password', 'pill-btn primary', 'submit');
        const resend = resendButton(() => actions!.forgot(email));
        resend.setAttribute('data-resend', '');
        return [
          form(
            [
              h('p', { class: 'set-hint' }, `Enter the code sent to ${email} and a new password.`),
              code,
              pw,
              h('div', { class: 'btn-row' }, submit, resend),
              statusLine(),
              h('div', { class: 'link-row' }, link('Back to sign in', () => go('signin'))),
            ],
            () => {
              const value = code.value.trim();
              const problem = /^\d{6}$/.test(value) ? passwordProblem(pw.value) : 'The code has 6 digits.';
              if (problem) return say(problem, 'error');
              void run(() => actions!.reset(email, value, pw.value), () => go('signin', { text: 'Password changed. Sign in with the new one.', tone: 'ok' }));
            },
          ),
        ];
      }

      function accountView() {
        const out = button('Sign out');
        out.addEventListener('click', () => void run(() => actions!.signOut(), () => layer.close()));
        const nodes: HTMLElement[] = [
          h('p', { class: 'set-label' }, info.email ?? email ?? 'Signed in'),
          h('p', { class: 'set-hint', style: 'margin:6px 0 16px' }, 'Your chats and settings are saved to your account and follow you to other devices.'),
          h('div', { class: 'btn-row' }, out),
        ];
        if (!confirmingDelete) {
          const del = link('Delete my account', () => {
            confirmingDelete = true;
            message = undefined;
            render();
          });
          nodes.push(statusLine(), h('div', { class: 'link-row danger-zone' }, del));
          return nodes;
        }
        const typed = input({ type: 'text', placeholder: 'Type your email to confirm', 'aria-label': 'Type your email to confirm', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
        const confirmBtn = button('Delete my account', 'pill-btn danger');
        confirmBtn.disabled = true;
        const matches = () => typed.value.trim().toLowerCase() === (info.email ?? '').toLowerCase() && !!info.email;
        typed.addEventListener('input', () => (confirmBtn.disabled = busy || !matches()));
        confirmBtn.addEventListener('click', () => {
          if (matches()) void run(() => actions!.deleteAccount(), () => layer.close());
        });
        const cancel = button('Cancel');
        cancel.addEventListener('click', () => go('account'));
        nodes.push(
          h('div', { class: 'danger-box' },
            h('p', { class: 'set-label' }, 'Delete your account'),
            h('p', { class: 'set-hint', style: 'margin:6px 0 12px' }, 'This deletes all your chats and settings, then the account itself. It cannot be undone.'),
            typed,
            h('div', { class: 'btn-row', style: 'margin-top:10px' }, confirmBtn, cancel),
          ),
          statusLine(),
        );
        return nodes;
      }

      render();
    },
  });
}

export { AuthError };
