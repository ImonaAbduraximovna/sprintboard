# Sprintboard

A kanban board for small teams, written in vanilla JavaScript. It focuses on the two things that actually keep a board useful: **work-in-progress limits** and **due dates you can't ignore**.

When a column holds more cards than its limit, it gets a striped background and a short warning. Cards that are late, due today or due tomorrow say so in plain words.

![Board screenshot](screenshot.png)

## Features

- Five columns with optional WIP limits (In progress: 3, Review: 2)
- Drag and drop between and within columns, with a drop placeholder
- Keyboard control: focus a card, <kbd>Enter</kbd> to edit, <kbd>Alt</kbd> + arrows to move it
- Card editor in a native `<dialog>`: title, notes, labels, priority, due date, column
- Search, filter by label, show only overdue cards
- Undo for deleted cards and for clearing the Done column
- Light and dark themes (follows the system setting, remembers your choice)
- Everything is saved in `localStorage`
- Horizontal scroll with snap on phones

## Structure

```
js/store.js   board state, mutations, persistence
js/app.js     rendering, editor dialog, filters, keyboard, toast
js/dnd.js     drag and drop
css/style.css themes via CSS custom properties
```

Drop positions are calculated against the full card list, not just the visible cards, so moving a card while a filter is active puts it where you expect.

## Run locally

```bash
python3 -m http.server
# http://localhost:8000
```

## Known limits

Native HTML5 drag and drop doesn't work with touch. On phones, open a card and change its column in the editor instead.
