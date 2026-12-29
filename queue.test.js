import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { deckCapacity, Queue } from './queue.js';
import { createTikTokBridge, createConnection } from './tiktok.js';

test('all 12 keys adapt from joins to gifts and back without losing overflow',()=>{
  const q=new Queue();
  const ids=()=>q.slots.map(item=>item.id);
  const joins=Array.from({length:12},(_,i)=>i+1);
  for(const id of joins) q.add({id});
  assert.deepEqual(ids(),joins);
  for(let id=14;id<=27;id++) {
    q.add({id,name:'Rose'});
    assert.deepEqual(ids(),[...Array.from({length:id-13},(_,i)=>14+i),...joins].slice(0,12));
  }
  assert.equal(q.view().waiting,14);
  assert.equal(q.done(0,1),false);
  assert.equal(q.done(12,26),false);
  for(let id=14;id<=27;id++) assert.equal(q.done(0,id),true);
  assert.deepEqual(ids(),joins);
  assert.equal(q.view().waiting,0);
  q.undo();
  assert.deepEqual(ids(),[27,...joins.slice(0,11)]);
});

test('larger decks can complete overflow without changing the browser slots',()=>{
  const q = new Queue();
  for (let id=1; id<=62; id++) q.add({id});
  const browser = q.view();
  assert.equal(browser.slots.length, 12);
  assert.equal(browser.waiting, 50);
  assert.equal(q.view(deckCapacity).waiting, 1);
  const last = deckCapacity - 1;
  const {id} = q.view(deckCapacity).slots[last];
  assert.equal(q.done(last, id), false);
  q.add({id:63, name:'Rose'});
  assert.equal(q.done(last, id, undefined, deckCapacity), false);
  const visible = q.view(deckCapacity).slots[last];
  assert.equal(q.done(last, visible.id, undefined, deckCapacity), true);
  assert.equal(q.view().total, 62);
  assert.equal(q.undo(), true);
  assert.deepEqual(q.view(deckCapacity).slots[last], visible);
});

test('legacy saves and undo retain priority after new gifts and restart',()=>{
  const q=new Queue({slots:[null,{id:2,name:'Rose'},{id:1},{id:3,name:'Star'}],
    gifts:[{id:4,name:'Rose'}],joins:[{id:5}],history:[{index:2,item:{id:6}}]});
  assert.equal(q.done(3,1),true);
  q.add({id:7,name:'Galaxy'});
  const restored=new Queue(JSON.parse(JSON.stringify(q)));
  restored.undo();
  assert.deepEqual(restored.slots.filter(Boolean).map(i=>i.id),[2,3,4,7,1,5]);
  restored.undo();
  assert.deepEqual(restored.slots.filter(Boolean).map(i=>i.id),[2,3,4,7,6,1,5]);
});

test('joins show by default and can be hidden without losing gifts or waiting joins',()=>{
  let q=new Queue();
  assert.equal(q.view().showJoins,true);
  for(const item of [{id:1},{id:2},{id:3,name:'Rose'}]) q.add(item);
  q.done(0,3);
  q.done(0,1);
  q.showJoins=false;
  q=new Queue(JSON.parse(JSON.stringify(q)));
  q.add({id:4});
  assert.equal(q.view().total,0);
  assert.equal(q.view().undo,3);
  assert.equal(q.undo(),true);
  assert.equal(q.undo(),false);
  assert.deepEqual(q.slots.filter(Boolean).map(i=>i.id),[3]);
  q.showJoins=true;
  assert.equal(q.undo(),true);
  assert.deepEqual(q.slots.filter(Boolean).map(i=>i.id),[3,1,2]);
});

test('reminders reappear after their interval, one button each, and survive clear and restart',()=>{
  const minute=60000;
  let q=new Queue();
  for(const [text,minutes] of [['',5],['  ',5],[7,5],['Tap',0],['Tap',1.5],['Tap',241],['Tap','5']])
    assert.equal(q.addReminder(text,minutes),false);
  q.add({id:1,name:'Rose'});
  assert.equal(q.addReminder(' Tap, repost, and share ',10),true);
  const {id}=q.slots[0];
  assert.equal(q.slots[0].text,'Tap, repost, and share');
  assert.equal(q.slots[1].id,1);
  assert.equal(q.remind(1e15),false);
  assert.equal(q.view().total,2);
  assert.equal(q.done(0,id,0),true);
  assert.equal(q.view().total,1);
  q=new Queue(JSON.parse(JSON.stringify(q)));
  assert.equal(q.remind(10*minute-1),false);
  assert.equal(q.view().undo,id);
  assert.equal(q.remind(10*minute),true);
  assert.equal(q.slots[0].id,id);
  assert.equal(q.undo(),false);
  q.done(0,id,0);
  assert.equal(q.undo(),true);
  assert.equal(q.slots[0].id,id);
  q.done(0,id,0);
  assert.equal(q.editReminder(id,'Share',2,0),true);
  assert.equal(q.editReminder(id,'',2,0),false);
  assert.equal(q.remind(2*minute),true);
  assert.equal(q.slots[0].text,'Share');
  q=q.cleared(0);
  assert.equal(q.view().total,0);
  assert.equal(q.view().reminders.length,1);
  assert.equal(q.remind(2*minute),true);
  q.done(0,id,0);
  assert.equal(q.removeReminder(id),true);
  assert.equal(q.view().undo,undefined);
  assert.equal(q.remind(1e15),false);
  for(let i=0;i<8;i++) assert.equal(q.addReminder('R'+i,1),true);
  assert.equal(q.addReminder('R9',1),false);
});

test('member and gift events stay separate, suppress duplicate messages and partial streaks',async()=>{
  const client=Object.assign(new EventEmitter(),{connect(){},disconnect(){}});
  const items=[];
  const bridge=createTikTokBridge({connectionFactory:()=>client,onStatus(){},
    onJoin:item=>items.push(item),onGift:item=>items.push(item)});
  bridge.start('host');
  await new Promise(resolve=>setImmediate(resolve));
  const event={user:{nickname:'Sam'},common:{msgId:'123'},gift:{type:1,name:'Rose'},repeatCount:5};
  client.emit('member',event);
  client.emit('member',event);
  client.emit('gift',event);
  assert.equal(items.length,1);
  client.emit('gift',{...event,repeatEnd:true});
  client.emit('gift',{...event,repeatEnd:true});
  bridge.stop();
  client.emit('member',{user:{nickname:'Other'}});
  assert.equal(items.length,2);
  assert.equal(items[0].sender,'Sam');
  assert.equal(items[1].count,5);
});

test('public LIVE connection skips the paid catalog and reads inline gifts',async()=>{
  const client=await createConnection('host');
  assert.equal(client.options.enableExtendedGiftInfo,false);
  const items=[];
  client.connect=async()=>{};
  const bridge=createTikTokBridge({connectionFactory:()=>client,onStatus(){},onGift:item=>items.push(item)});
  bridge.start('host');
  await new Promise(resolve=>setImmediate(resolve));
  client.emit('gift',{user:{nickname:'Sam'},gift:{name:'Galaxy',diamondCount:1000,type:2}});
  assert.equal(items[0].name,'Galaxy');
  assert.equal(items[0].tier,'epic');
  client.emit('error',{exception:{name:'SignatureMissingTokensError',message:'private detail'}});
  assert.match(bridge.status.message,/signing service denied/);
  assert.doesNotMatch(bridge.status.message,/private detail/);
  bridge.stop();
});

test('gifts to panelists name the recipient while host gifts stay unmarked',async()=>{
  const client=Object.assign(new EventEmitter(),{connect(){},disconnect(){},
    roomInfo:{data:{owner:{id:Number('7123456789012345678')}}}});
  const items=[];
  const bridge=createTikTokBridge({connectionFactory:()=>client,onStatus(){},onGift:item=>items.push(item)});
  bridge.start('Host');
  await new Promise(resolve=>setImmediate(resolve));
  const recipient=fields=>{
    client.emit('gift',{user:{nickname:'Sam'},gift:{name:'Rose'},...fields});
    return items.at(-1).panel;
  };
  assert.equal(recipient({}),undefined);
  assert.equal(recipient({toMemberId:'',toMemberIdInt:'0',toMemberNickname:''}),undefined);
  assert.equal(recipient({toUser:{id:'5',displayId:'host',nickname:'The Host'}}),undefined);
  assert.equal(recipient({toUser:{id:'7123456789012345678',nickname:'The Host'}}),undefined);
  assert.equal(recipient({toMemberIdInt:'7123456789012345678'}),undefined);
  assert.equal(recipient({toUser:{id:'7999999999999999999',displayId:'mike',nickname:'Mike'}}),'Mike');
  assert.equal(recipient({toMemberIdInt:'7999999999999999999',toMemberNickname:'Mike'}),'Mike');
  assert.equal(recipient({toMemberId:'7999999999999999999'}),'Panelist');
  assert.equal(items.length,8);
  bridge.stop();
});

test('one join per account per LIVE across completion, reconnect and restart, with independent gifts',async()=>{
  const q = new Queue();
  let client;
  const make = joinState => createTikTokBridge({
    joinState, onStatus(){}, onJoin:item=>q.add(item), onGift:item=>q.add(item),
    connectionFactory:()=>client=Object.assign(new EventEmitter(),{roomId:'101',connect(){},disconnect(){}})
  });
  const connect = async bridge => {
    bridge.start('host');
    await new Promise(resolve=>setImmediate(resolve));
  };
  let bridge=make();
  await connect(bridge);
  let msg=0;
  const join = user => client.emit('member',{user,common:{msgId:String(++msg)}});
  const sam={id:'123',nickname:'Sam'};
  join(sam);
  join(sam);
  assert.equal(q.view().total,1);
  q.done(0,q.slots[0].id);
  join({...sam,nickname:'Sammy'});
  bridge.stop();
  await connect(bridge);
  join(sam);
  assert.equal(q.view().total,0);
  bridge.stop();
  bridge=make(JSON.parse(JSON.stringify(bridge.joinState)));
  await connect(bridge);
  join(sam);
  assert.equal(q.view().total,0);
  join({...sam,id:'456'});
  assert.equal(q.view().total,1);
  for(const msgId of ['a','b']) client.emit('gift',{user:sam,common:{msgId},gift:{name:'Rose'}});
  assert.equal(q.view().total,3);
  client.roomId='102';
  join(sam);
  assert.equal(q.view().total,4);
  join({nickname:'Guest',uniqueId:'User1'});
  join({nickname:'Guest',uniqueId:'user1'});
  join({nickname:'Guest',uniqueId:'user2'});
  assert.equal(q.view().total,6);
  bridge.stop();
});

test('room stats keep total and anonymous independent and reset on connection changes',async()=>{
  const clients=[], updates=[];
  const bridge=createTikTokBridge({onStatus:s=>updates.push(s),connectionFactory:()=>{
    const client=Object.assign(new EventEmitter(),{
      connect(){ this.emit('roomUser',{total:'24',anonymous:'17',totalUser:'400'}); },
      disconnect(){}
    });
    clients.push(client);
    return client;
  }});
  bridge.start('host');
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(bridge.status.audience,{viewers:24,ghosts:17});
  const before=updates.length;
  clients[0].emit('roomUser',{total:24,anonymous:17});
  assert.equal(updates.length,before);
  clients[0].emit('roomUser',{total:'0',anonymous:0});
  assert.deepEqual(updates.at(-1).audience,{viewers:0,ghosts:0});
  clients[0].emit('roomUser',{total:9});
  assert.deepEqual(bridge.status.audience,{viewers:9,ghosts:null});
  clients[0].emit('roomUser',{total:'',anonymous:-1});
  assert.deepEqual(bridge.status.audience,{viewers:null,ghosts:null});
  clients[0].emit('disconnected');
  assert.equal(bridge.status.audience,null);
  bridge.start('other');
  await new Promise(resolve=>setImmediate(resolve));
  clients[0].emit('roomUser',{total:50,anonymous:3});
  assert.deepEqual(bridge.status.audience,{viewers:24,ghosts:17});
  bridge.stop();
  assert.equal(bridge.status.audience,null);
});

test('Euler limit pauses retries across reconnects without exposing provider details',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:1_800_000_000_000});
  const clients=[];
  let saved;
  const bridge=createTikTokBridge({onStatus(){},onSigningLimit:until=>saved=until,connectionFactory:()=>{
    const client=Object.assign(new EventEmitter(),{connect(){},disconnect(){}});
    clients.push(client);
    return client;
  }});
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  bridge.start('host');
  await flush();
  clients[0].emit('error',{exception:{name:'SignatureRateLimitError',retryAfter:2091000,message:'private'}});
  assert.equal(saved,Date.now()+2091000);
  assert.match(bridge.status.message,/Euler Stream connection limit.*Automatic retry/);
  assert.doesNotMatch(bridge.status.message,/private/);
  t.mock.timers.tick(30000);
  bridge.start('host');
  t.mock.timers.tick(2060999);
  assert.equal(clients.length,1);
  t.mock.timers.tick(1);
  await flush();
  assert.equal(clients.length,2);
  assert.equal(bridge.status.state,'connected');
  bridge.stop();
});

test('automatic reconnect waits five minutes after a connection loss',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:1_800_000_000_000});
  const clients=[];
  const bridge=createTikTokBridge({onStatus(){},connectionFactory:()=>{
    const client=Object.assign(new EventEmitter(),{connect(){},disconnect(){}});
    clients.push(client);
    return client;
  }});
  bridge.start('host');
  await new Promise(resolve=>setImmediate(resolve));
  clients[0].emit('disconnected');
  assert.match(bridge.status.message,/Automatic retry at/);
  t.mock.timers.tick(299999);
  assert.equal(clients.length,1);
  t.mock.timers.tick(1);
  assert.equal(clients.length,2);
  bridge.stop();
});

test('duplicate Connect and individual message errors leave the current socket open',async()=>{
  const clients=[];
  let disconnects=0;
  const bridge=createTikTokBridge({onStatus(){},connectionFactory:()=>{
    const client=Object.assign(new EventEmitter(),{connect(){},disconnect(){disconnects++}});
    clients.push(client);
    return client;
  }});
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  bridge.start('host');
  bridge.start('HOST');
  await flush();
  bridge.start('host');
  for(const info of ['Websocket message decoding failed','Failed to process decoded data']){
    clients[0].emit('error',{info,exception:new Error('private')});
  }
  clients[0].emit('roomUser',{total:'42',anonymous:'6'});
  assert.equal(clients.length,1);
  assert.equal(disconnects,0);
  assert.equal(bridge.status.state,'connected');
  assert.deepEqual(bridge.status.audience,{viewers:42,ghosts:6});
  bridge.start('other');
  await flush();
  assert.equal(clients.length,2);
  assert.equal(disconnects,1);
  clients[1].emit('disconnected');
  assert.equal(bridge.status.state,'retrying');
  bridge.stop();
});
