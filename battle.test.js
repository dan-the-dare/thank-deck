import test from 'node:test';
import assert from 'node:assert/strict';
import * as proto from 'tiktok-live-proto/v3';
import { createTikTokBridge, createConnection } from './tiktok.js';
import { announcement, battleTracker } from './battle.js';
import { Queue } from './queue.js';

const defaults = type => type.decode(new Uint8Array());
function start(multiple, battleId='42') {
  return { battleId, start:{config:{
    ...defaults(proto.BattleBonusConfig),
    targetConfig:{...defaults(proto.TaskPeriodConfig),progressTarget:'500',duration:'30'},
    rewardConfig:{...defaults(proto.RewardPeriodConfig),rewardMultiple:multiple,duration:'20'}
  }}};
}

test('connector dispatches encoded battle tasks, one target then one earned multiplier',async t=>{
  const q=new Queue();
  q.add({id:'join'});
  for(let i=0;i<13;i++) q.add({id:String(i),name:'Rose'});
  const client=await createConnection('host');
  client.connect=async()=>{};
  client.disconnect=()=>{};
  const bridge=createTikTokBridge({connectionFactory:()=>client,onStatus(){},onBattle:item=>q.setBattle(item)});
  t.after(()=>bridge.stop());
  bridge.start('host');
  await new Promise(resolve=>setImmediate(resolve));
  const type='WebcastLinkmicBattleTaskMessage';
  const codec=proto[type];
  async function emit(fields) {
    const bytes=codec.encode({...defaults(codec),battleId:'42',...fields}).finish();
    await client.processDecodedData({type,data:codec.decode(bytes)});
  }
  await emit(start(3));
  assert.equal(q.slots[0].detail,'500 → 3×');
  assert.equal(q.slots[1].id,'0');
  assert.equal(q.view().waiting,3);
  q.done(0,q.slots[0].id);
  await emit(start(3));
  await emit({taskMessageType:1,taskUpdate:{...defaults(proto.BattleTaskUpdate),progress:'450'}});
  assert.equal(q.slots[0].id,'0');
  const success={taskMessageType:2,taskSettle:defaults(proto.BattleTaskSettle)};
  await emit(success);
  assert.equal(q.slots[0].title,'Triples');
  assert.equal(q.undo(),false);
  q.done(0,q.slots[0].id);
  await emit(success);
  assert.equal(q.slots[0].id,'0');
  assert.equal(q.undo(),true);
  await emit({taskMessageType:3,reward:defaults(proto.BattleRewardSettle)});
  assert.equal(q.slots[0].id,'0');
  assert.equal(q.view().total,14);
  await emit(start(2,'43'));
  bridge.stop();
  assert.equal(q.battles.length,0);
});

test('failed and unrelated results cannot activate a reward, finish cancels delayed doubles',async()=>{
  const q=new Queue();
  const tracker=battleTracker(item=>q.setBattle(item));
  tracker.task(start(2));
  tracker.task({battleId:'other',taskSettle:{result:0}});
  assert.equal(q.slots[0].title,'Target');
  tracker.task({battleId:'42',taskSettle:{result:1}});
  assert.equal(q.view().total,0);
  tracker.task(start(2,'43'));
  tracker.task({battleId:'43',taskSettle:{result:2,rewardStartTimestamp:String(Date.now()+50)}});
  assert.equal(q.view().total,0);
  tracker.battle({battleId:'43',action:5});
  await new Promise(resolve=>setTimeout(resolve,75));
  assert.equal(q.view().total,0);
  tracker.task(start(2,'44'));
  tracker.task({battleId:'44',taskSettle:{result:2}});
  assert.equal(q.slots[0].title,'Doubles');
  tracker.battle({battleId:'44',battleSettings:{status:2}});
  assert.equal(q.view().total,0);
});

test('expiry also removes stale undo entries, tests cannot displace real alerts',()=>{
  const q=new Queue();
  q.add({id:'join'});
  q.setBattle(announcement(null,2,100));
  q.setBattle(announcement(null,3,200,true),true);
  assert.equal(q.slots[0].title,'Doubles');
  q.done(0,q.slots[0].id);
  q.expire(100);
  assert.equal(q.undo(),false);
  assert.equal(q.slots[0].title,'Triples');
  assert.equal(new Queue(JSON.parse(JSON.stringify(q))).slots[0].id,'join');
  q.expire(200);
  assert.equal(q.slots[0].id,'join');
});
