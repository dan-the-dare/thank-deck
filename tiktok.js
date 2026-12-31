import { battleTracker } from './battle.js';
import { createHash, randomUUID } from 'node:crypto';

export function normalizeUsername(value) {
  if (typeof value !== 'string') return null;
  const username = value.trim().replace(/^@/, '');
  return /^[A-Za-z0-9_][A-Za-z0-9_.]{0,23}$/.test(username) ? username : null;
}

const text = (value, fallback) => typeof value === 'string' && value.trim() ? value.trim().slice(0, 80) : fallback;
const positive = value => Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Math.min(Number(value), 1_000_000) : 1;
const id = value => value != null && String(value) !== '0' && String(value) !== '' ? String(value) : null;

function audienceCount(value) {
  if (!['number', 'string', 'bigint'].includes(typeof value) || !/^\d+$/.test(String(value))) return null;
  return Number.isSafeInteger(Number(value)) ? Number(value) : null;
}

// Name the panelist who received a gift, or return null when it went to the host.
// Gifts without a recipient go to the host.
function panelist(event, username, owner) {
  const to = event.toUser;
  const account = id(to?.id) || id(event.toMemberIdInt) || id(event.toMemberId);
  const handle = text(to?.displayId || to?.uniqueId, '');
  const nickname = text(to?.nickname || event.toMemberNickname, '');
  if (!account && !handle && !nickname) return null;
  if (handle && handle.toLowerCase() === username.toLowerCase()) return null;
  // Room info can carry the owner ID as a rounded JSON number, so compare at that precision.
  const host = id(owner?.id_str) || id(owner?.id);
  if (account && host && Number(account) === Number(host)) return null;
  return nickname || handle || 'Panelist';
}

export function normalizeGift(event, username = '', owner) {
  if (!event || typeof event !== 'object') return null;
  const gift = { ...event.extendedGiftInfo, ...event.gift };
  const metadataMissing = !event.gift && !event.extendedGiftInfo;
  const streak = Number(gift.type ?? gift.gift_type) === 1 || gift.combo === true
    || (metadataMissing && Boolean(id(event.groupId)) && event.repeatEnd !== undefined);
  // Streak messages contain a cumulative count. Celebrate only the final total.
  if (streak && Number(event.repeatEnd) !== 1) return null;
  const count = positive(event.repeatCount);
  const coins = Number(gift.diamondCount ?? gift.diamond_count);
  const total = Number.isSafeInteger(coins) && coins >= 0 ? Math.min(coins * count, Number.MAX_SAFE_INTEGER) : 0;
  const senderId = id(event.user?.id ?? event.user?.userId) || event.user?.uniqueId || event.user?.displayId || 'viewer';
  const receipt = streak ? id(event.groupId) || id(event.common?.msgId) || id(event.orderId)
    : id(event.common?.msgId) || id(event.orderId) || id(event.groupId);
  const panel = panelist(event, username, owner);
  return {
    id: randomUUID(), giftId: id(event.giftId) || id(gift.id) || '',
    receipt: receipt ? `${senderId}:${event.giftId || gift.id || 'gift'}:${receipt}` : null,
    sender: text(event.user?.nickname || event.user?.uniqueId || event.user?.displayId, 'A viewer'),
    name: text(gift.name, 'a gift'), count, total,
    tier: total >= 1000 ? 'epic' : total >= 100 ? 'big' : 'small',
    ...(panel ? { panel } : {}),
  };
}

export async function createConnection(username) {
  const { TikTokLiveConnection } = await import('tiktok-live-connector');
  return new TikTokLiveConnection(username, {
    processInitialData: false,
    // The optional catalog request requires a paid plan. Use each gift event directly.
    enableExtendedGiftInfo: false,
    ...(process.env.EULER_API_KEY ? { signApiKey: process.env.EULER_API_KEY } : {}),
    webClientOptions: { timeout: { request: 10000 } },
    wsClientOptions: { handshakeTimeout: 10000 },
  });
}

// Values from the pinned connector's v3 member and subscription schema.
const memberJoined = 1;
const memberSubscribed = 3;
const subscriptionSuccess = 0;
const activeSubscriptionStatuses = new Set([1, 2]);
const heartMeGiftId = '7934';

// Never display raw provider errors, which may contain credentials.
function connectionError(error) {
  const cause = error?.exception ?? error;
  if (cause?.name === 'UserOfflineError' || cause?.constructor?.name === 'UserOfflineError') return 'TikTok reports the host is offline.';
  if (cause?.name === 'SignatureMissingTokensError') return 'The signing service denied access. Check your Euler Stream plan or API key.';
  if (cause?.response?.status === 429 || cause?.status === 429) return 'Too many requests.';
  return 'Connection failed. Check your username, LIVE status, and signing-service access.';
}

export function createTikTokBridge({ onStatus, onGift, onJoin, onBattle = () => {},
  onViewerRoom = () => {}, onViewer = () => {}, signingRetryAt = 0, onSigningLimit = () => {}, joinState,
  connectionFactory = createConnection, retryMs = 5 * 60_000, connectTimeoutMs = 25000 }) {
  let status = { state: 'disconnected', username: '', message: 'Enter your TikTok username to connect.' };
  const battles = battleTracker(onBattle);
  let generation = 0;
  let connection;
  let retryTimer;
  let deadline;
  // Join history belongs to the broadcast, independent of pending tasks and gift receipts.
  let room = joinState?.room;
  const viewers = new Set(joinState?.viewers);
  function firstJoin(username, roomId, user, sender) {
    const current = username.toLowerCase() + ':' + (id(roomId) || 'unknown');
    if (room !== current) {
      viewers.clear();
      room = current;
    }
    const account = id(user.id) || id(user.userId) || id(user.secUid);
    const handle = text(user.uniqueId || user.displayId, '').toLowerCase();
    const identity = account ? 'id:' + account : handle ? 'handle:' + handle : 'name:' + sender;
    const key = createHash('sha256').update(current + ':' + identity).digest('base64url');
    if (viewers.has(key)) return false;
    viewers.add(key);
    return true;
  }
  const seen = new Map();
  function duplicate(key) {
    const now = Date.now();
    for (const [k, time] of seen) {
      if (now - time <= 600000) break;
      seen.delete(k);
    }
    if (seen.has(key)) return true;
    seen.set(key, now);
    if (seen.size > 5000) seen.delete(seen.keys().next().value);
    return false;
  }
  function publish(state, username, message) {
    // A room snapshot can arrive before connect() resolves. Never carry it across attempts.
    const audience = state === 'connected' ? status.audience : null;
    status = { state, username, message, audience };
    onStatus(status);
  }
  const disconnect = client => { try { Promise.resolve(client?.disconnect()).catch(() => {}); } catch {} };
  function stop() {
    generation++;
    battles.reset();
    clearTimeout(retryTimer); clearTimeout(deadline);
    const old = connection; connection = undefined; disconnect(old);
    publish('disconnected', status.username, 'Disconnected.');
  }
  function start(username) {
    if (['connecting', 'connected'].includes(status.state) &&
        username.toLowerCase() === status.username.toLowerCase()) return;
    stop();
    if (username !== status.username) seen.clear();
    const token = generation;
    function waitForSigning() {
      const delay = signingRetryAt - Date.now();
      if (!(delay > 0)) return false;
      const when = new Date(signingRetryAt).toLocaleString();
      publish('retrying', username, `Euler Stream connection limit reached. Automatic retry at ${when}.`);
      retryTimer = setTimeout(attempt, Math.min(delay, 2147483647));
      retryTimer.unref?.();
      return true;
    }
    async function attempt() {
      if (waitForSigning()) return;
      publish('connecting', username, `Connecting to @${username}…`);
      let client;
      let connectedRoomId;
      const active = () => token === generation && connection === client;
      const viewerRoom = roomId => {
        const key = id(roomId);
        return key ? username.toLowerCase() + ':' + key : null;
      };
      function viewerEvent(event, evidence) {
        connectedRoomId = id(client.roomId) || connectedRoomId || id(event.common?.roomId);
        const roomKey = viewerRoom(connectedRoomId);
        const user = event.user;
        if (!roomKey || !user) return;
        const account = id(user.id) || id(user.userId) || id(event.userId);
        const handle = text(user.displayId || user.uniqueId, '').toLowerCase();
        const owner = client.roomInfo?.data?.owner;
        const hostId = id(owner?.id_str) || id(owner?.id);
        if (handle === username.toLowerCase() || (account && account === hostId) || event.userIdentity?.isAnchor === true) return;
        const sender = text(user.nickname || user.displayId || user.uniqueId, 'Viewer');
        const subscribed = evidence.subscribed || user.subscribeInfo?.isSubscribedToAnchor === true
          || event.userIdentity?.isSubscriberOfAnchor === true;
        if (evidence.joined || evidence.heart || subscribed) {
          onViewer(roomKey, { account, handle, sender, ...evidence, subscribed });
        }
      }
      const retry = (message, error) => {
        if (!active()) return;
        clearTimeout(deadline);
        battles.reset();
        connection = undefined; disconnect(client);
        const cause = error?.exception ?? error;
        if (cause?.name === 'SignatureRateLimitError') {
          // The connector converts Euler's Retry-After header to milliseconds.
          const delay = Number.isSafeInteger(cause.retryAfter) && cause.retryAfter > 0
            ? cause.retryAfter : 0;
          signingRetryAt = Date.now() + Math.max(retryMs, delay);
          onSigningLimit(signingRetryAt);
          if (waitForSigning()) return;
        }
        const when = new Date(Date.now() + retryMs).toLocaleTimeString();
        publish('retrying', username, message + ' Automatic retry at ' + when + '.');
        retryTimer = setTimeout(attempt, retryMs); retryTimer.unref?.();
      };
      try {
        client = await connectionFactory(username);
        if (token !== generation) { disconnect(client); return; }
        connection = client;
        client.on('error', error => {
          // Connector 2.5 also reports individual dropped messages on the error channel.
          // The socket stays open and a real close emits disconnected separately.
          if (error?.info === 'Websocket message decoding failed' ||
              error?.info === 'Failed to process decoded data') return;
          retry(connectionError(error), error);
        });
        client.on('disconnected', () => retry('Connection lost.'));
        client.on('streamEnd', () => retry('LIVE ended. Waiting for your next stream.'));
        client.on('linkMicBattleTask', event => { if (active()) battles.task(event); });
        client.on('linkMicBattle', event => { if (active()) battles.battle(event); });
        client.on('roomUser', event => {
          if (!active()) return;
          const viewers = audienceCount(event?.total);
          const ghosts = audienceCount(event?.anonymous);
          if (status.audience?.viewers === viewers && status.audience?.ghosts === ghosts) return;
          status = { ...status, audience: { viewers, ghosts } };
          onStatus(status);
        });
        client.on('member', event => {
          if (!active() || !event?.user) return;
          viewerEvent(event, {
            joined: event.action === memberJoined,
            subscribed: event.action === memberSubscribed,
          });
          const sender = text(event.user.nickname || event.user.uniqueId || event.user.displayId, '');
          if (!sender || !firstJoin(username, client.roomId || event.common?.roomId, event.user, sender)) return;
          onJoin({ id: randomUUID(), sender });
        });
        client.on('chat', event => {
          if (active() && event?.user) viewerEvent(event, {});
        });
        client.on('subNotify', event => {
          if (!active() || !event?.user) return;
          const subscribed = event.messageType === subscriptionSuccess
            && activeSubscriptionStatuses.has(event.subscribingStatus) && event.isSend !== true;
          viewerEvent(event, { subscribed });
        });
        client.on('gift', event => {
          if (!active()) return;
          const gift = normalizeGift(event, username, client.roomInfo?.data?.owner);
          if (!gift) return;
          if (gift.receipt && duplicate('gift:' + gift.receipt)) return;
          viewerEvent(event, { heart: !gift.panel && (gift.giftId === heartMeGiftId || gift.name.toLowerCase() === 'heart me') });
          const { receipt, ...alert } = gift;
          onGift(alert);
        });
        deadline = setTimeout(() => retry('Connection timed out.'), connectTimeoutMs); deadline.unref?.();
        const connected = await client.connect();
        if (!active()) { disconnect(client); return; }
        clearTimeout(deadline);
        connectedRoomId = id(client.roomId) || id(connected?.roomId) || connectedRoomId;
        onViewerRoom(viewerRoom(connectedRoomId));
        publish('connected', username, `Listening for battles, joins and gifts on @${username}.`);
      } catch (error) {
        // Do not expose upstream errors: they can contain request URLs and credentials.
        if (token !== generation) return;
        if (!client) {
          publish('retrying', username, 'Could not load the TikTok connector. Run npm install and reconnect.');
          retryTimer = setTimeout(attempt, retryMs); retryTimer.unref?.();
        } else retry(connectionError(error), error);
      }
    }
    void attempt();
  }
  return {
    get status() { return status; },
    get joinState() { return { room, viewers: [...viewers] }; },
    start, stop
  };
}
