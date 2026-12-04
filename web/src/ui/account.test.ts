// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError } from '../ai/auth';
import { createLayerHost, type LayerHost } from './layers';
import { openAccount, type AccountActions } from './modals/account';

let root: HTMLElement;
let layers: LayerHost;

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 });
  document.body.innerHTML = '<button id="opener">o</button><div id="root"></div>';
  root = document.getElementById('root')!;
  layers = createLayerHost(root);
});
afterEach(() => vi.useRealTimers());

const actions = (over: Partial<AccountActions> = {}): AccountActions => ({
  signIn: vi.fn(async () => undefined),
  signUp: vi.fn(async () => undefined),
  confirm: vi.fn(async () => undefined),
  resend: vi.fn(async () => undefined),
  forgot: vi.fn(async () => undefined),
  reset: vi.fn(async () => undefined),
  signOut: vi.fn(async () => undefined),
  deleteAccount: vi.fn(async () => undefined),
  ...over,
});

const open = (a: AccountActions | undefined, info: { kind: 'guest' | 'user' | 'local'; email?: string } = { kind: 'guest' }) =>
  openAccount(layers, document.getElementById('opener'), info, a, { now: () => Date.now() });
const q = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
const settle = () => vi.advanceTimersByTimeAsync(0);
const type = (sel: string, value: string) => {
  const el = q<HTMLInputElement>(sel);
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
};
const submit = () => q('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
const linkNamed = (name: string) => [...root.querySelectorAll<HTMLButtonElement>('.link-btn')].find((b) => b.textContent === name)!;
const msg = () => q('.account-msg').textContent;

describe('without the cloud stack', () => {
  it('says chats stay in this browser', () => {
    open(undefined);
    expect(root.textContent).toContain('Chats stay in this browser');
    expect(root.querySelector('form')).toBeNull();
  });
});

describe('sign in', () => {
  it('sends the trimmed email and the password, then closes', async () => {
    const a = actions();
    open(a);
    type('input[type=email]', '  me@example.com ');
    type('input[type=password]', 'passw0rd-long');
    submit();
    await settle();
    expect(a.signIn).toHaveBeenCalledWith('me@example.com', 'passw0rd-long');
    expect(layers.currentId()).toBeUndefined();
  });

  it('asks for both fields before calling', async () => {
    const a = actions();
    open(a);
    submit();
    await settle();
    expect(a.signIn).not.toHaveBeenCalled();
    expect(msg()).toContain('Enter your email and password');
  });

  it('shows the same message that auth gave for an unknown email and a wrong password (SEC-802)', async () => {
    const a = actions({ signIn: vi.fn(async () => { throw new AuthError('bad_credentials', 'Email or password is incorrect.'); }) });
    open(a);
    type('input[type=email]', 'me@example.com');
    type('input[type=password]', 'x');
    submit();
    await settle();
    expect(msg()).toBe('Email or password is incorrect.');
    expect(q('.account-msg').classList.contains('error')).toBe(true);
    expect(layers.currentId()).toBe('account');
  });

  it('shows error text as text, never as markup (SEC-201)', async () => {
    const a = actions({ signIn: vi.fn(async () => { throw new AuthError('unknown', '<img src=x onerror=alert(1)>'); }) });
    open(a);
    type('input[type=email]', 'me@example.com');
    type('input[type=password]', 'x');
    submit();
    await settle();
    expect(root.querySelector('img')).toBeNull();
    expect(msg()).toBe('<img src=x onerror=alert(1)>');
  });

  it('goes to the code form when the account is not confirmed yet', async () => {
    const a = actions({ signIn: vi.fn(async () => { throw new AuthError('not_confirmed', 'This account is not confirmed yet.'); }) });
    open(a);
    type('input[type=email]', 'me@example.com');
    type('input[type=password]', 'passw0rd-long');
    submit();
    await settle();
    expect(q('input[autocomplete=one-time-code]')).toBeTruthy();
    expect(msg()).toContain('not confirmed');
    expect(q<HTMLButtonElement>('[data-resend]').disabled).toBe(false);
  });

  it('uses password inputs that the browser may fill but that never echo', () => {
    open(actions());
    const pw = q<HTMLInputElement>('input[type=password]');
    expect(pw.getAttribute('autocomplete')).toBe('current-password');
  });
});

describe('create account (AC-1, AC-2)', () => {
  async function toSignUp(a: AccountActions) {
    open(a);
    linkNamed('Create account').click();
    await settle();
  }

  it('checks the password rules before calling', async () => {
    const a = actions();
    await toSignUp(a);
    type('input[type=email]', 'me@example.com');
    type('input[type=password]', 'short1');
    submit();
    await settle();
    expect(a.signUp).not.toHaveBeenCalled();
    expect(msg()).toContain('10 or more characters');
    type('input[type=email]', 'nope');
    type('input[type=password]', 'passw0rd-long');
    submit();
    await settle();
    expect(msg()).toContain('valid email');
  });

  it('creates the account and asks for the code', async () => {
    const a = actions();
    await toSignUp(a);
    type('input[type=email]', 'me@example.com');
    type('input[type=password]', 'passw0rd-long');
    submit();
    await settle();
    expect(a.signUp).toHaveBeenCalledWith('me@example.com', 'passw0rd-long');
    expect(root.textContent).toContain('me@example.com');
    expect(q('input[autocomplete=one-time-code]')).toBeTruthy();
  });

  it('confirms with the code and the password typed before, then closes', async () => {
    const a = actions();
    await toSignUp(a);
    type('input[type=email]', 'me@example.com');
    type('input[type=password]', 'passw0rd-long');
    submit();
    await settle();
    type('input[autocomplete=one-time-code]', '12345');
    submit();
    await settle();
    expect(a.confirm).not.toHaveBeenCalled();
    expect(msg()).toContain('6 digits');
    type('input[autocomplete=one-time-code]', '123456');
    submit();
    await settle();
    expect(a.confirm).toHaveBeenCalledWith('me@example.com', '123456', 'passw0rd-long');
    expect(layers.currentId()).toBeUndefined();
  });

  it('shows a wrong code as an error and stays on the form', async () => {
    const a = actions({ confirm: vi.fn(async () => { throw new AuthError('bad_code', 'That code is not right.'); }) });
    await toSignUp(a);
    type('input[type=email]', 'me@example.com');
    type('input[type=password]', 'passw0rd-long');
    submit();
    await settle();
    type('input[autocomplete=one-time-code]', '000000');
    submit();
    await settle();
    expect(msg()).toBe('That code is not right.');
    expect(layers.currentId()).toBe('account');
  });

  it('offers a new code at most once per 30 seconds, with a countdown (AC-2)', async () => {
    const a = actions();
    await toSignUp(a);
    type('input[type=email]', 'me@example.com');
    type('input[type=password]', 'passw0rd-long');
    submit();
    await settle();
    const resend = () => q<HTMLButtonElement>('[data-resend]');
    expect(resend().disabled).toBe(true);
    expect(resend().textContent).toBe('Resend code (30s)');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(resend().textContent).toBe('Resend code (20s)');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(resend().disabled).toBe(false);
    resend().click();
    await settle();
    expect(a.resend).toHaveBeenCalledWith('me@example.com');
    // Asking again starts a new wait.
    expect(resend().disabled).toBe(true);
    expect(msg()).toContain('new code');
  });

  it('stops the countdown timer when the modal closes (PR-9)', async () => {
    const a = actions();
    await toSignUp(a);
    type('input[type=email]', 'me@example.com');
    type('input[type=password]', 'passw0rd-long');
    submit();
    await settle();
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    layers.close();
    await vi.advanceTimersByTimeAsync(500);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('forgot password (AC-4)', () => {
  it('asks for the email, says the same thing for any address, then takes the code and a new password', async () => {
    const a = actions();
    open(a);
    type('input[type=email]', 'me@example.com');
    linkNamed('Forgot password').click();
    await settle();
    expect(q<HTMLInputElement>('input[type=email]').value).toBe('me@example.com');
    submit();
    await settle();
    expect(a.forgot).toHaveBeenCalledWith('me@example.com');
    expect(msg()).toBe('If me@example.com has an account, a code is on its way.');

    type('input[autocomplete=one-time-code]', '654321');
    type('input[type=password]', 'weak');
    submit();
    await settle();
    expect(a.reset).not.toHaveBeenCalled();
    type('input[type=password]', 'new-passw0rd-long');
    submit();
    await settle();
    expect(a.reset).toHaveBeenCalledWith('me@example.com', '654321', 'new-passw0rd-long');
    // Back on sign in, with the address kept and no password.
    expect(msg()).toContain('Password changed');
    expect(q<HTMLInputElement>('input[type=email]').value).toBe('me@example.com');
    expect(q<HTMLInputElement>('input[type=password]').value).toBe('');
  });

  it('lets the student ask for the reset code again after the wait', async () => {
    const a = actions();
    open(a);
    type('input[type=email]', 'me@example.com');
    linkNamed('Forgot password').click();
    await settle();
    submit();
    await settle();
    expect(q<HTMLButtonElement>('[data-resend]').disabled).toBe(true);
    await vi.advanceTimersByTimeAsync(31_000);
    q<HTMLButtonElement>('[data-resend]').click();
    await settle();
    expect(a.forgot).toHaveBeenCalledTimes(2);
  });
});

describe('signed in', () => {
  const user = { kind: 'user' as const, email: 'me@example.com' };

  it('shows the address and signs out', async () => {
    const a = actions();
    open(a, user);
    expect(root.textContent).toContain('me@example.com');
    root.querySelector<HTMLButtonElement>('.btn-row .pill-btn')!.click();
    await settle();
    expect(a.signOut).toHaveBeenCalled();
    expect(layers.currentId()).toBeUndefined();
  });

  it('keeps the delete button off until the email is typed, in any case (AC-6)', async () => {
    const a = actions();
    open(a, user);
    expect(root.textContent).not.toContain('cannot be undone');
    linkNamed('Delete my account').click();
    await settle();
    const del = q<HTMLButtonElement>('.pill-btn.danger');
    expect(del.disabled).toBe(true);
    type('input[aria-label="Type your email to confirm"]', 'other@example.com');
    expect(del.disabled).toBe(true);
    type('input[aria-label="Type your email to confirm"]', ' ME@Example.com ');
    expect(del.disabled).toBe(false);
    del.click();
    await settle();
    expect(a.deleteAccount).toHaveBeenCalledTimes(1);
    expect(layers.currentId()).toBeUndefined();
  });

  it('shows why a deletion failed and leaves the account open', async () => {
    const a = actions({ deleteAccount: vi.fn(async () => { throw new AuthError('network', 'Could not delete your chats just now.'); }) });
    open(a, user);
    linkNamed('Delete my account').click();
    await settle();
    type('input[aria-label="Type your email to confirm"]', 'me@example.com');
    q<HTMLButtonElement>('.pill-btn.danger').click();
    await settle();
    expect(msg()).toBe('Could not delete your chats just now.');
    expect(layers.currentId()).toBe('account');
  });

  it('cancels the delete step', async () => {
    open(actions(), user);
    linkNamed('Delete my account').click();
    await settle();
    [...root.querySelectorAll<HTMLButtonElement>('.pill-btn')].find((b) => b.textContent === 'Cancel')!.click();
    await settle();
    expect(root.querySelector('.danger-box')).toBeNull();
  });
});
