import type { Lesson } from '../../lib/schema';
import { libraryGroups, libraryLesson } from '../../lesson/library';
import { h } from '../dom';
import { icon } from '../icons';
import type { LayerHost } from '../layers';

export interface LibraryDeps {
  start(lesson: Lesson, title: string): void;
}

export function openLibrary(layers: LayerHost, opener: HTMLElement | null, deps: LibraryDeps) {
  layers.open({
    id: 'library',
    kind: 'modal',
    wide: true,
    title: 'Showcase lessons',
    opener,
    build(body, layer) {
      for (const group of libraryGroups()) {
        const grid = h('div', { class: 'lesson-grid' });
        for (const item of group.items) {
          const card = h('button', { type: 'button', class: 'lesson-card' },
            h('h3', {}, item.title),
            h('p', {}, item.summary),
            h('span', { class: 'meta' }, `${item.beats} beats`),
          );
          card.querySelector('.meta')!.prepend(icon('play', 14));
          card.addEventListener('click', () => {
            const lesson = libraryLesson(item.id);
            if (!lesson) return;
            layer.close();
            deps.start(lesson, item.title);
          });
          grid.append(card);
        }
        body.append(h('h3', { class: 'section-title' }, group.subject), grid);
      }
    },
  });
}
