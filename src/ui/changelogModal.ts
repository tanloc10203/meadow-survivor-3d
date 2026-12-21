import { CHANGELOG } from '../game/changelog';
import type { GameEngine } from '../game/engine';
import type { ChangelogItemType } from '../types/game';
import { $, createModalController } from './components/dom';

const CL_GROUPS: { key: ChangelogItemType; title: string }[] = [
  { key: 'new', title: '✨ Tính năng mới' },
  { key: 'balance', title: '⚖️ Cân bằng' },
  { key: 'fix', title: '🛠️ Sửa lỗi & Tối ưu' },
];

/**
 * 2-column Patch Notes modal reusing the shared modal controller.
 */
export function createChangelogModal(engine: GameEngine, onVisibilityChange: (open: boolean) => void) {
  const overlay = $('overlay-changelog');
  const closeBtn = $('btn-changelog-close');
  const sidebar = $('changelog-sidebar');
  const detail = $('changelog-detail');

  let rendered = false;

  const selectVersion = (index: number) => {
    const entry = CHANGELOG[index] || CHANGELOG[0];
    sidebar.querySelectorAll('.cl-ver-btn').forEach((btn, i) => {
      btn.classList.toggle('active', i === index);
    });

    const sections = CL_GROUPS.map((g) => {
      const list = entry.items.filter((it) => it.type === g.key);
      if (list.length === 0) return '';
      return `
        <div class="cl-group">
          <div class="cl-group-title ${g.key}">${g.title}</div>
          <ul class="cl-items">
            ${list.map((it) => `<li>${it.text}</li>`).join('')}
          </ul>
        </div>
      `;
    }).join('');

    detail.innerHTML = `
      <div class="cl-detail-title">${entry.title}</div>
      <div class="cl-detail-meta">Phiên bản <strong>v${entry.version}</strong> · ${entry.date}</div>
      ${sections}
    `;
    detail.scrollTop = 0;
  };

  const renderOnce = () => {
    if (rendered) return;
    rendered = true;
    sidebar.innerHTML = CHANGELOG.map(
      (entry, idx) => `
        <button class="cl-ver-btn${idx === 0 ? ' active' : ''}" type="button" data-cl-idx="${idx}">
          <strong>v${entry.version}${entry.latest ? '<span class="cl-new-dot">MỚI</span>' : ''}</strong>
          <span>${entry.date}</span>
        </button>
      `
    ).join('');

    sidebar.querySelectorAll<HTMLButtonElement>('.cl-ver-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        engine.sound.click();
        selectVersion(Number(btn.dataset.clIdx));
      });
    });

    selectVersion(0);
  };

  return createModalController({
    overlay,
    closeBtn,
    onSoundClick: () => engine.sound.click(),
    onOpen: renderOnce,
    onVisibilityChange,
  });
}
