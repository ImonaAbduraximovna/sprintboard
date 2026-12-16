const KEY = 'sprintboard.v2';

export const LABELS = {
  bug: 'Bug',
  feature: 'Feature',
  design: 'Design',
  chore: 'Chore',
  docs: 'Docs',
};

export const PRIORITIES = ['low', 'normal', 'high'];

const uid = () => Math.random().toString(36).slice(2, 9);

function dayOffset(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function seed() {
  const card = (title, labels, priority, due, description = '') => ({
    id: uid(), title, labels, priority, due, description, created: Date.now(),
  });
  return {
    columns: [
      { id: 'backlog', name: 'Backlog', limit: 0, cards: [
        card('Dark mode for the settings page', ['design'], 'low', null),
        card('Export reports as PDF', ['feature'], 'normal', null, 'Customers keep asking for this in support tickets.'),
        card('Remove the old v1 API endpoints', ['chore'], 'low', null),
      ] },
      { id: 'todo', name: 'To do', limit: 0, cards: [
        card('Password reset email goes to spam', ['bug'], 'high', dayOffset(1), 'Check SPF/DKIM on the new mail domain.'),
        card('Onboarding checklist', ['feature', 'design'], 'normal', dayOffset(6)),
        card('Write API rate limit docs', ['docs'], 'normal', dayOffset(9)),
      ] },
      { id: 'doing', name: 'In progress', limit: 3, cards: [
        card('Search results ignore accents', ['bug'], 'high', dayOffset(-1), 'Searching "cafe" should also find "café".'),
        card('Invoice page redesign', ['design'], 'normal', dayOffset(3)),
        card('Cache dashboard queries', ['feature'], 'normal', dayOffset(4)),
        card('Billing emails show wrong currency', ['bug'], 'high', dayOffset(0)),
      ] },
      { id: 'review', name: 'Review', limit: 2, cards: [
        card('Upgrade to Node 22', ['chore'], 'normal', dayOffset(2)),
      ] },
      { id: 'done', name: 'Done', limit: 0, cards: [
        card('Team invites by link', ['feature'], 'normal', null),
        card('Fix timezone in weekly summary', ['bug'], 'normal', null),
      ] },
    ],
  };
}

let board = load();
const subs = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* fall through to seed */ }
  return seed();
}

function commit() {
  localStorage.setItem(KEY, JSON.stringify(board));
  subs.forEach((fn) => fn(board));
}

export const getBoard = () => board;
export const subscribe = (fn) => subs.add(fn);

export function findCard(id) {
  for (const col of board.columns) {
    const index = col.cards.findIndex((c) => c.id === id);
    if (index !== -1) return { col, index, card: col.cards[index] };
  }
  return null;
}

export function addCard(columnId, title) {
  const col = board.columns.find((c) => c.id === columnId);
  const card = { id: uid(), title, labels: [], priority: 'normal', due: null, description: '', created: Date.now() };
  col.cards.push(card);
  commit();
  return card;
}

export function updateCard(id, patch) {
  const found = findCard(id);
  if (!found) return;
  Object.assign(found.card, patch);
  commit();
}

export function deleteCard(id) {
  const found = findCard(id);
  if (!found) return null;
  found.col.cards.splice(found.index, 1);
  commit();
  return { card: found.card, columnId: found.col.id, index: found.index };
}

export function restoreCard({ card, columnId, index }) {
  const col = board.columns.find((c) => c.id === columnId);
  col.cards.splice(Math.min(index, col.cards.length), 0, card);
  commit();
}

export function moveCard(id, toColumnId, toIndex) {
  const found = findCard(id);
  if (!found) return;
  const target = board.columns.find((c) => c.id === toColumnId);
  found.col.cards.splice(found.index, 1);
  // moving down within the same column: the removal shifted indexes by one
  if (found.col === target && toIndex > found.index) toIndex -= 1;
  target.cards.splice(Math.max(0, Math.min(toIndex, target.cards.length)), 0, found.card);
  commit();
}

export function clearDone() {
  const done = board.columns.find((c) => c.id === 'done');
  const removed = done.cards;
  done.cards = [];
  commit();
  return removed;
}

export function restoreDone(cards) {
  const done = board.columns.find((c) => c.id === 'done');
  done.cards = [...cards, ...done.cards];
  commit();
}

export function reset() {
  board = seed();
  commit();
}
