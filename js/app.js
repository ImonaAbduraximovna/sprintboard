import * as store from './store.js';
import { LABELS, PRIORITIES } from './store.js';
import { enableDragAndDrop } from './dnd.js';

const boardEl = document.getElementById('board');
const dialog = document.getElementById('cardDialog');
const editForm = document.getElementById('cardForm');
const filters = { q: '', label: 'all', overdue: false };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ------------------------------------------------------------ due dates

function today() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function dueInfo(due) {
  if (!due) return null;
  const [y, m, d] = due.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const days = Math.round((date - today()) / 86400000);
  if (days < 0) return { text: days === -1 ? '1 day late' : `${-days} days late`, state: 'late' };
  if (days === 0) return { text: 'Due today', state: 'soon' };
  if (days === 1) return { text: 'Due tomorrow', state: 'soon' };
  return { text: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), state: '' };
}

// ------------------------------------------------------------ render

function matches(card, column) {
  const q = filters.q.toLowerCase();
  if (q && !`${card.title} ${card.description}`.toLowerCase().includes(q)) return false;
  if (filters.label !== 'all' && !card.labels.includes(filters.label)) return false;
  if (filters.overdue && (column.id === 'done' || dueInfo(card.due)?.state !== 'late')) return false;
  return true;
}

function cardHtml(card, column) {
  const due = column.id === 'done' ? null : dueInfo(card.due);
  return `
    <li class="card prio-${card.priority}" draggable="true" tabindex="0" data-id="${card.id}"
        aria-label="${esc(card.title)}. Press Enter to edit, Alt and arrow keys to move.">
      ${card.labels.length ? `<div class="labels">${card.labels.map((l) => `<span class="label l-${l}">${LABELS[l]}</span>`).join('')}</div>` : ''}
      <p class="card-title">${esc(card.title)}</p>
      ${due || card.description || card.priority === 'high' ? `
        <div class="card-meta">
          ${card.priority === 'high' ? '<span class="high">High priority</span>' : ''}
          ${due ? `<span class="due ${due.state}">${due.text}</span>` : ''}
          ${card.description ? '<span class="has-notes" title="Has notes">Notes</span>' : ''}
        </div>` : ''}
    </li>`;
}

function render() {
  const { columns } = store.getBoard();
  const focusedId = document.activeElement?.dataset?.id;

  boardEl.innerHTML = columns.map((col) => {
    const visible = col.cards.filter((c) => matches(c, col));
    const over = col.limit && col.cards.length > col.limit;
    const hidden = col.cards.length - visible.length;
    return `
      <section class="column ${over ? 'over-limit' : ''}" data-column="${col.id}" aria-labelledby="h-${col.id}">
        <header class="column-head">
          <h2 id="h-${col.id}">${col.name}</h2>
          <span class="count" title="${col.limit ? `Limit of ${col.limit} cards at a time` : ''}">
            ${col.cards.length}${col.limit ? ` / ${col.limit}` : ''}
          </span>
          ${col.id === 'done' && col.cards.length ? '<button class="ghost small" data-action="clear-done">Clear</button>' : ''}
        </header>
        ${over ? `<p class="limit-note">Over the limit of ${col.limit}. Finish something before starting more.</p>` : ''}
        <ol class="cards" data-column="${col.id}">
          ${visible.map((c) => cardHtml(c, col)).join('')}
        </ol>
        ${hidden ? `<p class="hidden-note">${hidden} hidden by filters</p>` : ''}
        <form class="add-card" data-column="${col.id}">
          <textarea name="title" rows="2" placeholder="What needs doing?" aria-label="New card in ${col.name}"></textarea>
          <div class="add-actions">
            <button class="primary small" type="submit">Add card</button>
            <button class="ghost small" type="button" data-action="cancel-add">Cancel</button>
          </div>
        </form>
        <button class="add-toggle" data-action="open-add">Add a card</button>
      </section>`;
  }).join('');

  if (focusedId) boardEl.querySelector(`[data-id="${focusedId}"]`)?.focus();
  updateStats();
}

function updateStats() {
  const { columns } = store.getBoard();
  const open = columns.filter((c) => c.id !== 'done').reduce((n, c) => n + c.cards.length, 0);
  const late = columns.filter((c) => c.id !== 'done')
    .flatMap((c) => c.cards).filter((c) => dueInfo(c.due)?.state === 'late').length;
  document.getElementById('stats').textContent =
    `${open} open${late ? `, ${late} overdue` : ''}`;
}

// ------------------------------------------------------------ adding cards

boardEl.addEventListener('click', (e) => {
  const action = e.target.closest('[data-action]')?.dataset.action;
  const column = e.target.closest('.column');

  if (action === 'open-add') {
    boardEl.querySelectorAll('.column.adding').forEach((c) => c.classList.remove('adding'));
    column.classList.add('adding');
    column.querySelector('textarea').focus();
  } else if (action === 'cancel-add') {
    column.classList.remove('adding');
  } else if (action === 'clear-done') {
    const removed = store.clearDone();
    const n = removed.length;
    toast(`Cleared ${n} finished ${n === 1 ? 'card' : 'cards'}`, () => store.restoreDone(removed));
  } else {
    const card = e.target.closest('.card');
    if (card && !card.classList.contains('dragging')) openEditor(card.dataset.id);
  }
});

boardEl.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  const title = form.title.value.trim();
  if (!title) return;
  store.addCard(form.dataset.column, title.slice(0, 140));
  // keep the composer open for quick entry of several cards
  const column = boardEl.querySelector(`.column[data-column="${form.dataset.column}"]`);
  column.classList.add('adding');
  column.querySelector('textarea').focus();
});

boardEl.addEventListener('keydown', (e) => {
  if (e.target.matches('.add-card textarea')) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.form.requestSubmit(); }
    if (e.key === 'Escape') e.target.closest('.column').classList.remove('adding');
    return;
  }

  const card = e.target.closest('.card');
  if (!card) return;
  if (e.key === 'Enter') { openEditor(card.dataset.id); return; }
  if (!e.altKey) return;

  const { col, index } = store.findCard(card.dataset.id);
  const cols = store.getBoard().columns;
  const ci = cols.indexOf(col);
  const moves = {
    ArrowLeft: () => ci > 0 && store.moveCard(card.dataset.id, cols[ci - 1].id, cols[ci - 1].cards.length),
    ArrowRight: () => ci < cols.length - 1 && store.moveCard(card.dataset.id, cols[ci + 1].id, cols[ci + 1].cards.length),
    ArrowUp: () => index > 0 && store.moveCard(card.dataset.id, col.id, index - 1),
    ArrowDown: () => index < col.cards.length - 1 && store.moveCard(card.dataset.id, col.id, index + 2),
  };
  if (moves[e.key]) { e.preventDefault(); moves[e.key](); boardEl.querySelector(`[data-id="${card.dataset.id}"]`)?.focus(); }
});

// ------------------------------------------------------------ edit dialog

let editingId = null;

function openEditor(id) {
  const found = store.findCard(id);
  if (!found) return;
  const { card, col } = found;
  editingId = id;

  editForm.title.value = card.title;
  editForm.description.value = card.description;
  editForm.due.value = card.due || '';
  editForm.priority.value = card.priority;
  editForm.column.innerHTML = store.getBoard().columns
    .map((c) => `<option value="${c.id}" ${c === col ? 'selected' : ''}>${c.name}</option>`).join('');
  editForm.querySelectorAll('input[name="labels"]').forEach((box) => { box.checked = card.labels.includes(box.value); });
  dialog.querySelector('.created').textContent =
    `Created ${new Date(card.created).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  dialog.showModal();
  editForm.title.focus();
}

editForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = editForm.title.value.trim();
  if (!title) { editForm.title.focus(); return; }
  store.updateCard(editingId, {
    title,
    description: editForm.description.value.trim(),
    due: editForm.due.value || null,
    priority: editForm.priority.value,
    labels: [...editForm.querySelectorAll('input[name="labels"]:checked')].map((b) => b.value),
  });
  const target = editForm.column.value;
  if (store.findCard(editingId).col.id !== target) {
    const col = store.getBoard().columns.find((c) => c.id === target);
    store.moveCard(editingId, target, col.cards.length);
  }
  dialog.close();
});

document.getElementById('deleteCard').addEventListener('click', () => {
  const removed = store.deleteCard(editingId);
  dialog.close();
  toast('Card deleted', () => store.restoreCard(removed));
});

document.getElementById('closeDialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => {
  boardEl.querySelector(`[data-id="${editingId}"]`)?.focus();
});

// fill static parts of the dialog once
document.getElementById('labelChoices').innerHTML = Object.entries(LABELS)
  .map(([k, v]) => `<label class="label-choice l-${k}"><input type="checkbox" name="labels" value="${k}"> ${v}</label>`).join('');
editForm.priority.innerHTML = PRIORITIES.map((p) => `<option value="${p}">${p[0].toUpperCase() + p.slice(1)}</option>`).join('');

// ------------------------------------------------------------ toolbar

document.getElementById('search').addEventListener('input', (e) => { filters.q = e.target.value.trim(); render(); });
document.getElementById('labelFilter').innerHTML =
  '<option value="all">All labels</option>' + Object.entries(LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
document.getElementById('labelFilter').addEventListener('change', (e) => { filters.label = e.target.value; render(); });
document.getElementById('overdueOnly').addEventListener('change', (e) => { filters.overdue = e.target.checked; render(); });

const themeBtn = document.getElementById('themeToggle');
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeBtn.setAttribute('aria-pressed', theme === 'dark');
  themeBtn.textContent = theme === 'dark' ? 'Light theme' : 'Dark theme';
}
themeBtn.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('sprintboard.theme', next);
  applyTheme(next);
});
applyTheme(localStorage.getItem('sprintboard.theme')
  || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

// ------------------------------------------------------------ toast

const toastEl = document.getElementById('toast');
let toastTimer, undoFn;

function toast(text, undo) {
  undoFn = undo;
  toastEl.querySelector('span').textContent = text;
  toastEl.querySelector('button').hidden = !undo;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; undoFn = null; }, 6000);
}
toastEl.querySelector('button').addEventListener('click', () => {
  undoFn?.();
  undoFn = null;
  toastEl.hidden = true;
});

// ------------------------------------------------------------ start

enableDragAndDrop(boardEl, (id, columnId, index) => store.moveCard(id, columnId, index));
store.subscribe(render);
render();
