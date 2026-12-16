// Native HTML5 drag and drop with a placeholder that shows where the card will land.
// The index passed to onDrop is counted in the column's full card list, so it stays
// correct even when filters hide some cards.

import { getBoard } from './store.js';

export function enableDragAndDrop(root, onDrop) {
  let draggedId = null;
  const placeholder = document.createElement('li');
  placeholder.className = 'placeholder';

  root.addEventListener('dragstart', (e) => {
    const card = e.target.closest('.card');
    if (!card) return;
    draggedId = card.dataset.id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', draggedId);
    placeholder.style.height = `${card.offsetHeight}px`;
    // let the browser grab the drag image before we restyle the card
    requestAnimationFrame(() => card.classList.add('dragging'));
  });

  root.addEventListener('dragend', () => {
    root.querySelector('.dragging')?.classList.remove('dragging');
    root.querySelectorAll('.drop-target').forEach((el) => el.classList.remove('drop-target'));
    placeholder.remove();
    draggedId = null;
  });

  root.addEventListener('dragover', (e) => {
    if (!draggedId) return;
    const column = e.target.closest('.column');
    if (!column) return;
    e.preventDefault();
    const list = column.querySelector('.cards');

    root.querySelectorAll('.drop-target').forEach((el) => el !== column && el.classList.remove('drop-target'));
    column.classList.add('drop-target');

    const after = [...list.querySelectorAll('.card:not(.dragging)')].find((card) => {
      const box = card.getBoundingClientRect();
      return e.clientY < box.top + box.height / 2;
    });
    if (after) list.insertBefore(placeholder, after);
    else list.appendChild(placeholder);
  });

  root.addEventListener('drop', (e) => {
    if (!draggedId) return;
    const column = e.target.closest('.column');
    if (!column) return;
    e.preventDefault();

    const columnId = column.dataset.column;
    const next = placeholder.nextElementSibling;
    const cards = getBoard().columns.find((c) => c.id === columnId).cards;
    let index = cards.length;
    if (next && next.classList.contains('card')) {
      index = cards.findIndex((c) => c.id === next.dataset.id);
      if (next.dataset.id === draggedId) index = cards.findIndex((c) => c.id === draggedId);
    }
    const id = draggedId;
    placeholder.remove();
    onDrop(id, columnId, index);
  });
}
