import type { ThreadMeta, ThreadStore } from '../../ai/threads';
import type { ChatSession } from '../../lesson/chat-session';
import { h, iconButton } from '../dom';
import { icon } from '../icons';
import type { LayerHost } from '../layers';

export interface ChatsDeps {
  threads: Pick<ThreadStore, 'list' | 'rename' | 'remove' | 'subscribe' | 'refresh' | 'hasMore' | 'loadMore' | 'problem'>;
  session: Pick<ChatSession, 'get' | 'newChat' | 'openThread' | 'threadRenamed' | 'threadRemoved'>;
}

export function threadSubtitle(t: Pick<ThreadMeta, 'count' | 'updatedAt'>, locale?: string): string {
  const date = new Date(t.updatedAt).toLocaleDateString(locale, { month: 'short', day: 'numeric' });
  return `${t.count} ${t.count === 1 ? 'message' : 'messages'} · ${date}`;
}

export function filterThreads(items: readonly ThreadMeta[], query: string): ThreadMeta[] {
  const q = query.trim().toLowerCase();
  return q ? items.filter((t) => t.title.toLowerCase().includes(q)) : [...items];
}

export function openChats(layers: LayerHost, opener: HTMLElement | null, deps: ChatsDeps) {
  let off: (() => void) | undefined;
  layers.open({
    id: 'chats',
    kind: 'drawer',
    title: 'Chats',
    opener,
    onClose: () => off?.(),
    build(body, layer) {
      const newBtn = h('button', { type: 'button', class: 'pill-btn primary' }, 'New chat');
      newBtn.prepend(icon('plus', 16));
      newBtn.style.alignSelf = 'flex-start';
      newBtn.addEventListener('click', () => {
        deps.session.newChat();
        layer.close();
      });
      const query = h('input', { type: 'search', class: 'field', placeholder: 'Search chats', 'aria-label': 'Search chats', autocomplete: 'off' });
      const search = h('div', { class: 'search' }, icon('search', 18), query);
      const list = h('div', { class: 'list' });
      // What the server said last: a short line above the list, never a blocking error (AC-14).
      const note = h('p', { class: 'list-note', role: 'status' });
      const more = h('button', { type: 'button', class: 'pill-btn' }, 'Load more');
      more.hidden = true;
      body.append(newBtn, search, note, list, more);
      let closed = false;
      let offline = false;
      let loading = false;
      // A background update (the server list arriving, a save finishing) must not rebuild the row the student is typing in.
      // The row is rebuilt when the edit ends, so nothing is lost by skipping.
      const renderSoon = () => {
        if (!editing) render();
      };

      let editing: string | undefined;
      let confirming: string | undefined;
      let confirmTimer: ReturnType<typeof setTimeout> | undefined;

      function row(t: ThreadMeta): HTMLElement {
        const current = deps.session.get().threadId === t.id;
        const el = h('div', { class: `row${current ? ' current' : ''}${editing === t.id ? ' editing' : ''}` });
        if (editing === t.id) {
          const input = h('input', { type: 'text', class: 'field rename', maxlength: 60, 'aria-label': 'Chat title', 'data-handles-escape': '' });
          input.value = t.title;
          const done = (save: boolean) => {
            if (editing !== t.id) return;
            editing = undefined;
            const next = input.value;
            if (save && next.trim() && next.trim() !== t.title) {
              void deps.threads.rename(t.id, next);
              deps.session.threadRenamed(t.id, next.trim());
            }
            render();
          };
          input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); done(true); }
            else if (e.key === 'Escape') { e.preventDefault(); done(false); }
          });
          input.addEventListener('blur', () => done(true));
          el.append(h('div', { class: 'row-main' }, input));
          queueMicrotask(() => { input.focus(); input.select(); });
          return el;
        }
        const main = h('button', { type: 'button', class: 'row-main' },
          h('div', { class: 'row-title' }, t.title),
          h('div', { class: 'row-sub' }, threadSubtitle(t)),
          t.problem ? h('div', { class: 'row-problem' }, t.problem) : undefined,
          t.unsynced && !t.problem ? h('div', { class: 'row-mark' }, 'not saved yet') : undefined,
        );
        main.addEventListener('click', () => {
          void deps.session.openThread(t.id).then((ok) => {
            if (ok) return layer.close();
            // Not on this device and the server did not answer.
            note.textContent = 'Could not open that chat. Check your connection and try again.';
            note.classList.add('error');
          });
        });
        const rename = iconButton(`Rename ${t.title}`, icon('pencil', 16));
        rename.addEventListener('click', () => { editing = t.id; render(); });
        const del = confirming === t.id
          ? h('button', { type: 'button', class: 'pill-btn confirm', 'aria-label': `Confirm delete ${t.title}` }, 'Delete?')
          : iconButton(`Delete ${t.title}`, icon('trash', 16));
        del.addEventListener('click', () => {
          if (confirming === t.id) {
            confirming = undefined;
            void deps.threads.remove(t.id);
            deps.session.threadRemoved(t.id);
            return;
          }
          confirming = t.id;
          clearTimeout(confirmTimer);
          confirmTimer = setTimeout(() => { confirming = undefined; render(); }, 3000);
          render();
        });
        el.append(main, h('div', { class: 'row-actions' }, rename, del));
        return el;
      }

      function render() {
        if (!note.classList.contains('error')) note.textContent = offline ? 'Could not reach the server. Showing the chats on this device.' : (deps.threads.problem() ?? '');
        more.hidden = !deps.threads.hasMore();
        more.disabled = loading;
        const all = deps.threads.list();
        const items = filterThreads(all, query.value);
        list.replaceChildren(
          ...(items.length > 0
            ? items.map(row)
            : [h('p', { class: 'empty' }, all.length === 0 ? 'No saved chats yet. Start a conversation and it shows up here.' : 'No chat matches that search.')]),
        );
      }
      query.addEventListener('input', render);
      more.addEventListener('click', () => {
        loading = true;
        render();
        void deps.threads.loadMore().finally(() => {
          loading = false;
          if (!closed) renderSoon();
        });
      });
      off = deps.threads.subscribe(renderSoon);
      const prevClose = off;
      off = () => { closed = true; prevClose(); clearTimeout(confirmTimer); };
      render();
      void deps.threads.refresh().then((r) => {
        if (closed) return;
        offline = r === 'offline';
        renderSoon();
      });
    },
  });
}
