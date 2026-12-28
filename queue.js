const capacity = 12;

export class Queue {
  constructor(saved = {}) {
    // Older saves stored the visible tasks separately from overflow.
    const visible = (saved.slots ?? []).filter(Boolean);
    this.gifts = [...visible.filter(item => item.name), ...(saved.gifts ?? [])];
    this.joins = [...visible.filter(item => !item.name), ...(saved.joins ?? [])];
    // Time-sensitive prompts cannot be verified after a restart.
    this.battles = [];
    this.history = (saved.history ?? []).filter(entry => !entry.item.battle);
  }

  get slots() {
    const keys = this.battles.slice();
    keys.push(...this.gifts.slice(0, capacity - keys.length));
    keys.push(...this.joins.slice(0, capacity - keys.length));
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

  group(item) {
    return item.battle ? this.battles : item.name ? this.gifts : this.joins;
  }

  add(item) {
    (item.name ? this.gifts : this.joins).push(item);
  }

  done(index, id) {
    if (!Number.isInteger(index) || index < 0 || index >= capacity) return false;
    const item = this.slots[index];
    if (!item || item.id !== id) return false;
    const list = this.group(item);
    const rank = list.indexOf(item);
    // Remember order within the group, since new gifts can move every join.
    this.history.push({ rank, item });
    if (this.history.length > 50) this.history.shift();
    list.splice(rank, 1);
    return true;
  }

  undo() {
    const last = this.history.pop();
    if (!last) return false;
    const list = this.group(last.item);
    list.splice(last.rank ?? 0, 0, last.item);
    return true;
  }

  view() {
    const total = this.battles.length + this.gifts.length + this.joins.length;
    return { slots: this.slots, waiting: Math.max(0, total - capacity), total,
      undo: this.history.at(-1)?.item.id };
  }
}
