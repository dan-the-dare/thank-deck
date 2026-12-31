import { randomUUID } from 'node:crypto';

const waitMs = 120_000;
const day = timestamp => new Date(timestamp).toDateString();
const labels = { heart: 'Daily Heart Me?', subscribe: 'Subscribe?' };

export class ViewerReminders {
  room = null;
  accounts = new Map();
  handles = new Map();
  waiting = new Set();
  items = new Map();

  enter(room) {
    if (room === this.room) return false;
    this.room = room;
    this.accounts.clear();
    this.handles.clear();
    this.clear();
    return true;
  }

  clear() {
    this.waiting.clear();
    this.items.clear();
  }

  mergeAccount(accountViewer, handleViewer) {
    // Prefer the record with the earlier join so linking an ID never restarts its timer.
    const keepAccount = (accountViewer.joinedAt ?? Infinity) <= (handleViewer.joinedAt ?? Infinity);
    const viewer = keepAccount ? accountViewer : handleViewer;
    const duplicate = keepAccount ? handleViewer : accountViewer;
    viewer.heartAt = Math.max(viewer.heartAt ?? -Infinity, duplicate.heartAt ?? -Infinity);
    viewer.subscribed ||= duplicate.subscribed;
    for (const [handle, entry] of this.handles) {
      if (entry === duplicate) this.handles.set(handle, viewer);
    }
    this.waiting.delete(duplicate);
    this.items.delete(duplicate.prompts.heart);
    this.items.delete(duplicate.prompts.subscribe);
    return viewer;
  }

  observe({ account, handle, sender, joined, heart, subscribed }, now = Date.now()) {
    if (!account && !handle) return false;
    const byHandle = handle && this.handles.get(handle);
    let viewer = account && this.accounts.get(account);
    const linked = viewer && byHandle && !byHandle.account && viewer !== byHandle;
    if (linked) viewer = this.mergeAccount(viewer, byHandle);
    if (!viewer && byHandle && (!account || !byHandle.account)) viewer = byHandle;
    viewer ??= { prompts: {} };
    if (account) {
      viewer.account = account;
      this.accounts.set(account, viewer);
    }
    if (handle) this.handles.set(handle, viewer);
    if (joined && viewer.joinedAt === undefined) {
      viewer.joinedAt = now;
      viewer.sender = sender;
      this.waiting.add(viewer);
    }
    if (heart) viewer.heartAt = now;
    if (subscribed) viewer.subscribed = true;
    const heartRemoved = (heart || linked) && day(viewer.heartAt) === day(now)
      && this.items.delete(viewer.prompts.heart);
    const subscriptionRemoved = viewer.subscribed && this.items.delete(viewer.prompts.subscribe);
    return Boolean(heartRemoved || subscriptionRemoved || linked);
  }

  advance(now) {
    let changed = false;
    for (const viewer of this.waiting) {
      if (now - viewer.joinedAt < waitMs) break;
      this.waiting.delete(viewer);
      const missing = { heart: day(viewer.heartAt) !== day(now), subscribe: !viewer.subscribed };
      for (const [task, needed] of Object.entries(missing)) {
        if (!needed) continue;
        const id = randomUUID();
        viewer.prompts[task] = id;
        this.items.set(id, { id, reminder: true, viewerPrompt: task, text: labels[task] + ' · ' + viewer.sender });
        changed = true;
      }
    }
    return changed;
  }
}
