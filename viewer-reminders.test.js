import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { Queue } from './queue.js';
import { createTikTokBridge } from './tiktok.js';
import { ViewerReminders } from './viewer-reminders.js';

const noon = new Date(2026, 11, 30, 12).getTime();
const twoMinutes = 120_000;
const viewer = account => ({ account, sender: 'Sam' });

test('waits two minutes and creates independent prompts according to observed actions', () => {
  const reminders = new ViewerReminders();
  reminders.enter('host:room');
  reminders.observe({ ...viewer('1'), joined: true }, noon);
  reminders.observe({ ...viewer('1'), joined: true }, noon + 30_000);
  reminders.observe({ ...viewer('2'), joined: true, heart: true }, noon);
  reminders.observe({ ...viewer('3'), subscribed: true, heart: true }, noon - 1000);
  reminders.observe({ ...viewer('3'), joined: true }, noon);
  reminders.observe({ ...viewer('4'), joined: true, subscribed: true }, noon);
  assert.equal(reminders.advance(noon + twoMinutes - 1), false);
  assert.equal(reminders.advance(noon + twoMinutes), true);
  assert.deepEqual([...reminders.items.values()].map(item => item.viewerPrompt),
    ['heart', 'subscribe', 'subscribe', 'heart']);
  assert.equal(reminders.observe({ ...viewer('2'), subscribed: true }, noon + twoMinutes), true);
  assert.equal(reminders.observe({ ...viewer('4'), heart: true }, noon + twoMinutes), true);
  assert.deepEqual([...reminders.items.values()].map(item => item.viewerPrompt), ['heart', 'subscribe']);
  assert.equal(reminders.advance(noon + 2 * twoMinutes), false);
});

test('clear cancels existing timers and room changes reset identity and evidence', () => {
  const reminders = new ViewerReminders();
  reminders.enter('host:room');
  reminders.observe({ ...viewer('1'), joined: true, subscribed: true }, noon);
  reminders.clear();
  assert.equal(reminders.enter('host:room'), false);
  reminders.observe({ ...viewer('1'), joined: true }, noon + 1000);
  assert.equal(reminders.advance(noon + 2 * twoMinutes), false);
  reminders.enter('host:newroom');
  reminders.observe({ ...viewer('1'), joined: true }, noon);
  reminders.advance(noon + twoMinutes);
  assert.equal(reminders.items.size, 2);
});

test('handles can identify a sender and Heart Me evidence uses the local date', () => {
  const reminders = new ViewerReminders();
  reminders.observe({ handle: 'sam', joined: true, sender: 'Sam' }, noon);
  reminders.observe({ account: '1', handle: 'sam', heart: true }, noon - 24 * 60 * 60 * 1000);
  reminders.observe({ account: '1', subscribed: true }, noon);
  reminders.observe({ joined: true, sender: 'Display name only' }, noon);
  reminders.advance(noon + twoMinutes);
  assert.deepEqual([...reminders.items.values()].map(item => item.text), ['Daily Heart Me? · Sam']);
});

test('an account and handle linked after separate events share previously observed evidence', () => {
  const reminders = new ViewerReminders();
  reminders.observe({ account: '1', subscribed: true }, noon);
  reminders.observe({ handle: 'sam', sender: 'Sam', joined: true }, noon + 1000);
  reminders.observe({ account: '1', handle: 'sam', heart: true }, noon + 2000);
  reminders.advance(noon + twoMinutes + 1000);
  assert.equal(reminders.items.size, 0);
});

test('viewer prompts use the shared queue and Undo, never the saved reminder schedule', () => {
  const reminders = new ViewerReminders();
  reminders.observe({ ...viewer('1'), joined: true }, noon);
  reminders.advance(noon + twoMinutes);
  const queue = new Queue({ showJoins: false });
  queue.setViewerPrompts(reminders.items, true);
  assert.equal(queue.view().total, 2);
  const [heart, subscribe] = queue.slots;
  assert.equal(queue.done(0, heart.id), true);
  assert.equal(queue.slots[0], subscribe);
  assert.equal(queue.view().undo, heart.id);
  assert.equal(new Queue(JSON.parse(JSON.stringify(queue))).view().undo, undefined);
  queue.setViewerPrompts(reminders.items, false);
  assert.equal(queue.view().total, 0);
  assert.equal(queue.undo(), false);
  queue.setViewerPrompts(reminders.items, true);
  assert.equal(queue.undo(), true);
  assert.equal(queue.done(0, heart.id), true);
  reminders.observe({ ...viewer('1'), heart: true }, noon + twoMinutes);
  queue.setViewerPrompts(reminders.items, true);
  assert.equal(queue.undo(), false);
  assert.equal(queue.slots[0], subscribe);
  assert.deepEqual(queue.view().reminders, []);
});

test('bridge uses host-specific gift and subscription evidence from the pinned stream schema', async () => {
  const client = Object.assign(new EventEmitter(), { roomId: 'room', connect() {}, disconnect() {} });
  const signals = [];
  const bridge = createTikTokBridge({ connectionFactory: () => client, onStatus() {}, onJoin() {}, onGift() {},
    onViewerRoom: room => signals.push(room), onViewer: (room, signal) => signals.push([room, signal]) });
  bridge.start('host');
  await new Promise(resolve => setImmediate(resolve));
  const user = { id: '1', displayId: 'viewer', nickname: 'Sam' };
  client.emit('member', { user, action: 1 });
  client.emit('member', { user: { displayId: 'host' }, action: 1 });
  client.emit('gift', { user, giftId: '6247', gift: { name: 'Heart' } });
  client.emit('gift', { user, giftId: '7934', toUser: { displayId: 'panelist' } });
  client.emit('gift', { user, giftId: '7934' });
  client.emit('subNotify', { user, messageType: 0, subscribingStatus: 4 });
  client.emit('subNotify', { user, messageType: 0, subscribingStatus: 1, isSend: true });
  client.emit('subNotify', { user, messageType: 0, subscribingStatus: 1 });
  client.emit('chat', { user, userIdentity: { isSubscriberOfAnchor: true } });
  client.emit('member', { user, action: 3 });
  bridge.stop();
  assert.equal(signals.shift(), 'host:room');
  assert.deepEqual(signals.map(([room, { account, joined, heart, subscribed }]) =>
    [room, account, Boolean(joined), Boolean(heart), Boolean(subscribed)]), [
    ['host:room', '1', true, false, false],
    ['host:room', '1', false, true, false],
    ['host:room', '1', false, false, true],
    ['host:room', '1', false, false, true],
    ['host:room', '1', false, false, true],
  ]);
});
