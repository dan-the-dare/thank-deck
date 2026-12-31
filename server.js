import { announcement } from './battle.js';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { WebSocketServer } from 'ws';
import { deckCapacity, Queue } from './queue.js';
import { createTikTokBridge, normalizeUsername } from './tiktok.js';
import { ViewerReminders } from './viewer-reminders.js';

const host = '127.0.0.1:3015';
const html = readFileSync(new URL('./index.html', import.meta.url));
const file = new URL('./data/queue.json', import.meta.url);
const temp = new URL('./data/queue.tmp', import.meta.url);
mkdirSync(new URL('./data/', import.meta.url), { recursive: true });
const saved = existsSync(file) ? JSON.parse(readFileSync(file)) : {};
let queue = new Queue(saved.queue);
let username = saved.username || '';
let dirty = false;
function save() {
  if (!dirty) return;
  try {
    writeFileSync(temp, JSON.stringify({username, queue, joinState: live.joinState}), {mode: 0o600});
    renameSync(temp, file);
    dirty = false;
  } catch { console.error('Cannot save pending items. Check the data folder.'); }
}
setInterval(save, 250);
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => { save(); process.exit(); });

const http = createServer((req, res) => {
  if (req.headers.host !== host || req.url !== '/') return res.writeHead(404).end();
  res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
    'X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src ws://" + host});
  res.end(html);
});
const sockets = new WebSocketServer({ server: http, maxPayload: 1024,
  verifyClient: ({origin, req}) => req.headers.host === host && (!origin || origin === 'http://' + host) });
const add = item => { queue.add(item); changed(); };
const viewerReminders = new ViewerReminders();
function syncViewerPrompts(connected = live.status.state === 'connected') {
  queue.setViewerPrompts(viewerReminders.items, connected);
}
// Keep an anonymous connection limit across restarts without blocking a newly supplied key.
const limitFile = new URL('./data/signing-retry-at', import.meta.url);
const signingRetryAt = !process.env.EULER_API_KEY && existsSync(limitFile)
  ? Number(readFileSync(limitFile, 'utf8')) : 0;
const live = createTikTokBridge({joinState: saved.joinState, onGift: add, onJoin: add,
  onStatus(status) {
    syncViewerPrompts(status.state === 'connected');
    broadcast();
  },
  onViewerRoom(room) { viewerReminders.enter(room); },
  onViewer(room, activity) {
    const roomChanged = viewerReminders.enter(room);
    const promptRemoved = viewerReminders.observe(activity);
    if (roomChanged || promptRemoved) {
      syncViewerPrompts();
      broadcast();
    }
  },
  signingRetryAt: Number.isSafeInteger(signingRetryAt) ? signingRetryAt : 0,
  onSigningLimit(until) {
    if (process.env.EULER_API_KEY) return;
    try { writeFileSync(limitFile, String(until), {mode: 0o600}); }
    catch { console.error('Cannot save signing retry time. Check the data folder.'); }
  },
  onBattle(item) { queue.setBattle(item); changed(); }
});
function changed() { dirty = true; broadcast(); }
setInterval(() => {
  const now = Date.now(), expired = queue.expire(now), due = queue.remind(now);
  const viewerDue = live.status.state === 'connected' && viewerReminders.advance(now);
  if (viewerDue) syncViewerPrompts();
  if (expired || due) changed();
  else if (viewerDue) broadcast();
}, 250);
function broadcast() {
  const status = {username, status: live.status, deck: [...sockets.clients].some(client => client.deck)};
  const state = JSON.stringify({...queue.view(), ...status});
  let deckState;
  for (const client of sockets.clients) {
    if (client.readyState !== 1) continue;
    if (client.expandedDeck) {
      deckState ??= JSON.stringify({...queue.view(deckCapacity), ...status});
      client.send(deckState);
    } else {
      client.send(state);
    }
  }
}
let sample = 0;
sockets.on('connection', (client, req) => {
  client.deck = !req.headers.origin;
  client.on('error', () => client.terminate());
  client.on('close', broadcast);
  broadcast();
  client.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg) return;
    if (msg.type === 'deckSlots' && client.deck && !client.expandedDeck) {
      client.expandedDeck = true;
      return broadcast();
    }
    if (msg.type === 'done' && queue.done(msg.index, msg.id, Date.now(), client.expandedDeck ? deckCapacity : undefined)) return changed();
    if (msg.type === 'undo' && msg.id === queue.view().undo && queue.undo()) return changed();
    if (msg.type === 'clear') {
      viewerReminders.clear();
      queue = queue.cleared();
      changed();
      save();
      return;
    }
    if (client.deck) return;
    switch (msg.type) {
      case 'connect': {
        const name = normalizeUsername(msg.username);
        if (!name) return;
        username = name;
        dirty = true;
        live.start(name);
        break;
      }
      case 'showJoins':
        if (typeof msg.on !== 'boolean') return;
        queue.showJoins = msg.on;
        changed();
        break;
      case 'addReminder':
        if (queue.addReminder(msg.text, msg.minutes)) changed();
        break;
      case 'editReminder':
        // Send the saved values back even when an edit is rejected.
        if (queue.editReminder(msg.id, msg.text, msg.minutes)) changed(); else broadcast();
        break;
      case 'removeReminder':
        if (queue.removeReminder(msg.id)) changed();
        break;
      case 'stop': live.stop(); break;
      case 'target':
      case 'doubles':
      case 'triples':
        queue.setBattle(announcement(msg.type === 'target' ? 500 : null,
          msg.type === 'doubles' ? 2 : 3, Date.now()+60000, true), true);
        changed();
        break;
      case 'join':
      case 'gift':
      case 'panelGift': {
        const sender = ['Guest Example1','DemoViewerTwo02','Guest 3','Guest 4','Guest 5','Guest 6','Guest 7'][sample++ % 7];
        add({id:randomUUID(),sender,test:true,...(msg.type === 'panelGift' ? {panel:'Panelist'} : {}),...(msg.type !== 'join' ?
          (sample % 2 ? {name:'Rose',count:5,tier:'small'} : {name:'Galaxy',count:1,tier:'epic'}) : {})});
      }
    }
  });
});
http.listen(3015, '127.0.0.1', () => console.log('Thank Deck • http://' + host));
