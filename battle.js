import { randomUUID } from 'node:crypto';

// Use absolute times only. Relative battle offsets are not wall-clock times.
function timestamp(...values) {
  for (const value of values) {
    const n = Number(value);
    if (n >= 1e12) return n;
    if (n >= 1e9) return n * 1000;
  }
}
function duration(value) {
  const n = Number(value);
  return n > 0 && n <= 600 ? n * 1000 : n >= 1000 && n <= 600000 ? n : 60000;
}

export function announcement(target, multiple, expiresAt, test = false) {
  const bonus = [2,3].includes(multiple);
  if (!target && !bonus) return null;
  return {
    id: randomUUID(), battle:true, test, expiresAt,
    title: target ? 'Target' : multiple === 2 ? 'Doubles' : 'Triples',
    detail: target ? String(target) + (bonus ? ' → '+multiple+'×' : '') : multiple+'× now'
  };
}

// A start message can preview a conditional reward. Wait for task success
// before announcing that multiplier. Progress updates never create tasks.
export function battleTracker(show) {
  let current, timer;
  const seen = new Set();
  function reset() {
    clearTimeout(timer);
    if (current) show(null);
    current = undefined;
  }
  function display(target, multiple, start, length) {
    clearTimeout(timer);
    const now = Date.now();
    const at = start ?? now;
    const end = at + duration(length);
    if (end <= now || at > now + 600000) return;
    const publish = () => {
      if (Date.now() < end) show(announcement(target, multiple, end));
    };
    if (at > now) {
      timer = setTimeout(publish, at - now);
      timer.unref();
    } else publish();
  }
  function task(event) {
    const battle = String(event.battleId || '0');
    const config = event.start?.config;
    if (config) {
      const target = config.targetConfig;
      const reward = config.rewardConfig;
      const multiple = Number(reward?.rewardMultiple);
      const goal = Number(target?.progressTarget);
      const start = timestamp(target?.targetStartTimestamp, target?.targetStartTime);
      const rewardAt = timestamp(reward?.rewardStartTimestamp, reward?.rewardStartTime);
      const key = battle + ':' + (start || rewardAt || event.common?.msgId || JSON.stringify(config));
      if (seen.has(key)) return;
      seen.add(key);
      if (seen.size > 100) seen.delete(seen.values().next().value);
      reset();
      current = {battle, multiple, rewardAt, duration:reward?.duration};
      if (target) {
        display(Number.isSafeInteger(goal) && goal > 0 ? goal : 'Check LIVE', multiple, start, target.duration);
      } else if (rewardAt) {
        display(null, multiple, rewardAt, reward.duration);
      }
      return;
    }
    if (!current || current.battle !== battle) return;
    if (event.reward || event.taskMessageType === 3) return reset();
    const result = event.taskSettle;
    if (!result || current.settled) return;
    current.settled = true;
    clearTimeout(timer);
    show(null);
    // TikTok's BattleTaskSettleResult uses 0 for success and 2 for both sides succeeding.
    if (result.result === 0 || result.result === 2) {
      const at = timestamp(result.rewardStartTimestamp, result.rewardStartTime) ?? current.rewardAt;
      display(null, current.multiple, at, current.duration);
    }
  }
  function battle(event) {
    if (!current || (event.battleId && String(event.battleId) !== current.battle)) return;
    if ([3,5,6,11].includes(event.action) || [2,3,4].includes(event.battleSettings?.status)) reset();
  }
  return {task, battle, reset};
}
