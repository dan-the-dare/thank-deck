import { randomUUID } from 'node:crypto';

const browserCapacity = 12;
export const deckCapacity = 61;
const maxReminders = 8;
const reminderText = value => typeof value === 'string' ? Array.from(value.trim()).slice(0, 50).join('') : '';
const validMinutes = value => Number.isInteger(value) && value >= 1 && value <= 240;

export class Queue {
  #viewerPrompts = new Map();
  #dismissedViewerPrompts = new Set();
  #showViewerPrompts = false;

  constructor(saved = {}) {
    // Older saves stored the visible tasks separately from overflow.
    const visible = (saved.slots ?? []).filter(Boolean);
    this.gifts = [...visible.filter(item => item.name), ...(saved.gifts ?? [])];
    this.joins = [...visible.filter(item => !item.name), ...(saved.joins ?? [])];
    this.showJoins = saved.showJoins !== false;
    // Each reminder has one button at most. It is either pending or waiting for dueAt.
    this.reminders = saved.reminders ?? [];
    // Time-sensitive prompts cannot be verified after a restart.
    this.battles = [];
    this.history = (saved.history ?? []).filter(entry => !entry.item.battle && !entry.item.viewerPrompt);
  }

  toJSON() {
    return { ...this, history: this.history.filter(entry => !entry.item.viewerPrompt) };
  }

  setViewerPrompts(items, connected) {
    this.#viewerPrompts = items;
    this.#showViewerPrompts = connected;
    for (const id of this.#dismissedViewerPrompts) {
      if (!items.has(id)) this.#dismissedViewerPrompts.delete(id);
    }
    this.history = this.history.filter(({ item }) => !item.viewerPrompt || items.has(item.id));
  }

  pendingViewerPrompts() {
    if (!this.#showViewerPrompts) return [];
    return [...this.#viewerPrompts.values()].filter(item => !this.#dismissedViewerPrompts.has(item.id));
  }

  get slots() {
    return this.slotsFor(browserCapacity);
  }

  slotsFor(capacity) {
    const keys = this.battles.slice(0, capacity);
    keys.push(...this.reminders.filter(r => r.pending).slice(0, capacity - keys.length)
      .map(({ id, text }) => ({ id, text, reminder: true })));
    keys.push(...this.pendingViewerPrompts().slice(0, capacity - keys.length));
    keys.push(...this.gifts.slice(0, capacity - keys.length));
    if (this.showJoins) keys.push(...this.joins.slice(0, capacity - keys.length));
    while (keys.length < capacity) keys.push(null);
    return keys;
  }

  setBattle(item, test = false) {
    const keep = task => !task.battle || task.test !== test;
    this.battles = this.battles.filter(keep);
    this.history = this.history.filter(entry => keep(entry.item));
    if (item) {
      if (test) this.battles.push(item);
      else this.battles.unshift(item);
    }
  }

  expire(now) {
    const expired = item => item.battle && item.expiresAt <= now;
    if (!this.battles.some(expired) && !this.history.some(entry => expired(entry.item))) return false;
    this.battles = this.battles.filter(item => !expired(item));
    this.history = this.history.filter(entry => !expired(entry.item));
    return true;
  }

  addReminder(text, minutes) {
    text = reminderText(text);
    if (!text || !validMinutes(minutes) || this.reminders.length >= maxReminders) return false;
    this.reminders.push({ id: randomUUID(), text, minutes, pending: true });
    return true;
  }

  editReminder(id, text, minutes, now = Date.now()) {
    const reminder = this.reminders.find(r => r.id === id);
    text = reminderText(text);
    if (!reminder || !text || !validMinutes(minutes)) return false;
    if (minutes !== reminder.minutes && !reminder.pending) reminder.dueAt = now + minutes * 60000;
    Object.assign(reminder, { text, minutes });
    return true;
  }

  removeReminder(id) {
    if (!this.reminders.some(r => r.id === id)) return false;
    this.reminders = this.reminders.filter(r => r.id !== id);
    this.history = this.history.filter(entry => entry.item.id !== id);
    return true;
  }

  // Show every reminder whose wait is over.
  remind(now) {
    const due = this.reminders.filter(r => !r.pending && r.dueAt <= now);
    for (const reminder of due) reminder.pending = true;
    return due.length > 0;
  }

  // Remove pending tasks and history. Keep settings and restart the reminder waits.
  cleared(now = Date.now()) {
    return new Queue({ showJoins: this.showJoins,
      reminders: this.reminders.map(r => ({ ...r, pending: false, dueAt: now + r.minutes * 60000 })) });
  }

  group(item) {
    return item.battle ? this.battles : item.name ? this.gifts : this.joins;
  }

  // With joins off, waiting joins stay saved but hidden, and new joins are skipped.
  visible(item) {
    return this.showJoins || Boolean(item.battle || item.name);
  }

  // A reminder that has already reappeared has nothing to undo.
  undoable(item) {
    if (item.viewerPrompt) return this.#showViewerPrompts && this.#viewerPrompts.has(item.id)
      && this.#dismissedViewerPrompts.has(item.id);
    return item.reminder ? this.reminders.some(r => r.id === item.id && !r.pending) : this.visible(item);
  }

  add(item) {
    if (!this.visible(item)) return;
    (item.name ? this.gifts : this.joins).push(item);
  }

  done(index, id, now = Date.now(), capacity = browserCapacity) {
    if (!Number.isInteger(index) || index < 0 || index >= capacity) return false;
    const item = this.slotsFor(capacity)[index];
    if (!item || item.id !== id) return false;
    if (item.reminder) {
      if (item.viewerPrompt) {
        this.#dismissedViewerPrompts.add(id);
      } else {
        const reminder = this.reminders.find(r => r.id === id);
        reminder.pending = false;
        reminder.dueAt = now + reminder.minutes * 60000;
      }
      this.history = this.history.filter(entry => entry.item.id !== id);
      this.history.push({ item });
      if (this.history.length > 50) this.history.shift();
      return true;
    }
    const list = this.group(item);
    const rank = list.indexOf(item);
    // Remember order within the group, since new gifts can move every join.
    this.history.push({ rank, item });
    if (this.history.length > 50) this.history.shift();
    list.splice(rank, 1);
    return true;
  }

  undo() {
    const at = this.history.findLastIndex(entry => this.undoable(entry.item));
    if (at < 0) return false;
    const [last] = this.history.splice(at, 1);
    if (last.item.viewerPrompt) return this.#dismissedViewerPrompts.delete(last.item.id);
    if (last.item.reminder) {
      this.reminders.find(r => r.id === last.item.id).pending = true;
      return true;
    }
    const list = this.group(last.item);
    list.splice(last.rank ?? 0, 0, last.item);
    return true;
  }

  view(capacity = browserCapacity) {
    const total = this.battles.length + this.reminders.filter(r => r.pending).length + this.pendingViewerPrompts().length
      + this.gifts.length + (this.showJoins ? this.joins.length : 0);
    return { showJoins: this.showJoins,
      reminders: this.reminders.map(({ id, text, minutes }) => ({ id, text, minutes })), slots: this.slotsFor(capacity), waiting: Math.max(0, total - capacity), total,
      undo: this.history.findLast(entry => this.undoable(entry.item))?.item.id };
  }
}
