// Run with the local server stopped. Exercise an isolated queue and simulated Elgato host.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { WebSocketServer } from 'ws';
import assert from 'node:assert/strict';

const tmp=mkdtempSync('./.smoke-');
for(const file of ['battle.js','server.js','queue.js','tiktok.js','viewer-reminders.js','index.html'])copyFileSync(file,tmp+'/'+file);
// Exercise the real bridge and both displays without contacting TikTok.
const stub=tmp+'/node_modules/tiktok-live-connector';
mkdirSync(stub,{recursive:true});
writeFileSync(stub+'/index.js',`
  exports.TikTokLiveConnection=class extends require('node:events').EventEmitter {
    constructor(username){super();this.roomId=username}
    connect(){
      this.emit('roomUser',{total:'24',anonymous:'17'});
      if(this.roomId==='viewertest'){
        this.emit('member',{action:1,user:{id:'123',displayId:'alex',nickname:'Alex'}});
        const now=Date.now;
        setTimeout(()=>{Date.now=()=>now()+120000},450);
      }
    }
    disconnect(){}
  };
`);
const app=spawn(process.execPath,[tmp+'/server.js'],{stdio:['ignore','pipe','inherit']});
const host=new WebSocketServer({port:0,host:'127.0.0.1'});
let plugin,browser;
try {
  await Promise.race([once(app.stdout,'data'),once(app,'exit').then(()=>{throw Error('Server unavailable')})]);
  const classic = {id:'classic',type:0,size:{columns:5,rows:3}};
  plugin=spawn(process.execPath,['com.thankdeck.live.sdPlugin/plugin.js','-port',host.address().port,'-registerEvent','registerPlugin','-pluginUUID','mock',
    '-info',JSON.stringify({devices:[classic]})],{stdio:'inherit'});
  const [deck]=await once(host,'connection');
  const images={};
  const sendEvent = message => deck.send(JSON.stringify(message));
  function showKeys(device, prefix = device.id+':') {
    const {columns,rows} = device.size;
    for (let i=0; i<columns*rows; i++) {
      sendEvent({event:'willAppear',device:device.id,context:prefix+i,
        payload:{controller:'Keypad',coordinates:{row:Math.floor(i/columns),column:i%columns}}});
    }
  }
  deck.on('message',raw=>{
    const {event,context,payload}=JSON.parse(raw);
    if(event==='registerPlugin') showKeys(classic,'');
    if(event==='setImage') images[context]=payload.image ? Buffer.from(payload.image.split(',')[1],'base64').toString() : '';
  });
  browser=await chromium.launch({channel:'chrome'});
  const page=await browser.newPage();
  page.setDefaultTimeout(4000);
  await page.goto('http://127.0.0.1:3015/');
  const wait=text=>page.getByText(text,{exact:true}).first().waitFor();
  await wait('● Plugin connected');
  const counter=page.locator('#grid .count');
  await counter.click();
  assert.ok(await page.locator('form input').first().evaluate(el=>el===document.activeElement));
  await page.fill('form input','demo');
  await page.click('form button:first-of-type');
  await counter.getByText('👻 17').waitFor();
  assert.equal(await counter.locator('span').first().textContent(),'👁 24');
  await page.click('#join');
  await page.locator('#grid button').first().getByText('Guest').waitFor();
  await page.click('#gift');
  await wait('2 pending');
  const press=i=>deck.send(JSON.stringify({event:'keyDown',context:String(i)}));
  for(let i=0;i<40 && (!images[0]?.includes('Galaxy') || !images[1]?.includes('Guest'));i++)await new Promise(r=>setTimeout(r,25));
  assert.match(images[0],/Galaxy/);
  assert.match(images[1],/>Guest<.*>Example1</);
  for (const [index,name] of ['DemoViewerTwo02','GuestExample1'].entries()) {
    const lines = [...images[index].matchAll(/<text [^>]*fill="white"[^>]*>(.*?)<\/text>/g)].map(m=>m[1]);
    assert.equal(lines.length,2);
    assert.equal(lines.join(''),name);
    const height = await page.locator('#grid button b').nth(index).evaluate(el=>el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight));
    assert.ok(Math.abs(height-2)<0.1);
  }
  assert.equal(Object.keys(images).length,15);
  assert.match(images[14],/>24<.*>17<.*>2 PENDING</);
  await counter.getByText('2 PENDING').waitFor();
  await page.click('#stop');
  await counter.getByText('👻 —').waitFor();
  for(let i=0;i<40 && !images[14].includes('>—<');i++) await new Promise(r=>setTimeout(r,25));
  assert.match(images[14],/>—<.*>—<.*>2 PENDING</);
  for (const [type,label] of [['target','Target'],['doubles','Doubles'],['triples','Triples']]) {
    await page.click('#'+type);
    await page.locator('#grid button').first().getByText(label).waitFor();
    for(let i=0;i<40 && !images[0]?.includes(label);i++) await new Promise(r=>setTimeout(r,25));
    assert.ok(images[0].includes(label));
    await wait('3 pending');
  }
  press(0);await wait('2 pending');
  press(1);await wait('1 pending');
  press(13);await wait('2 pending');
  await page.click('#grid button');await wait('1 pending');
  await page.click('#panelGift');await wait('2 pending');
  const panelKey=page.locator('#grid .panel');
  await panelKey.getByText('→ Panelist').waitFor();
  assert.equal(await panelKey.evaluate(el=>getComputedStyle(el).borderTopStyle),'dashed');
  for(let i=0;i<40 && !images[0]?.includes('→ Panelist');i++) await new Promise(r=>setTimeout(r,25));
  assert.match(images[0],/stroke-dasharray.*→ Panelist/);
  if(process.env.SMOKE_SHOT){
    await page.click('#gift');await page.click('#panelGift');await page.click('#gift');await wait('5 pending');
    await page.screenshot({path:process.env.SMOKE_SHOT});
    await new Promise(r=>setTimeout(r,200));
    const deckPage=await browser.newPage();
    await deckPage.setContent(Object.values(images).join(' '));
    await deckPage.screenshot({path:process.env.SMOKE_SHOT.replace('.png','-deck.png')});
    await deckPage.close();
    for(const left of [4,3,2]){await page.click('#grid button');await wait(left+' pending');}
  }
  await page.click('#grid button');await wait('1 pending');
  await page.reload();await page.locator('#grid button').first().getByText('Guest').waitFor();
  await page.click('#showJoins');await wait('0 pending');
  assert.equal(await page.locator('#grid .join').count(),0);
  assert.equal(await page.locator('#join').isDisabled(),true);
  await page.click('#gift');await wait('1 pending');
  page.once('dialog',dialog=>dialog.accept());
  await page.click('#clear');await wait('0 pending');
  await page.reload();await wait('● Plugin connected');
  assert.equal(await page.locator('#showJoins').isChecked(),false);
  await page.click('#showJoins');
  await page.click('#join');await wait('1 pending');
  await page.fill('#addReminder [name=text]','Tap, repost, and share');
  await page.fill('#addReminder [name=minutes]','15');
  await page.click('#addReminder button');await wait('2 pending');
  const reminderKey=page.locator('#grid button').first();
  await reminderKey.getByText('Tap, repost, and share').waitFor();
  for(let i=0;i<40 && !images[0]?.includes('REMINDER');i++) await new Promise(r=>setTimeout(r,25));
  assert.match(images[0],/REMINDER.*Tap,.*share/);
  if(process.env.SMOKE_SHOT){
    await page.screenshot({path:process.env.SMOKE_SHOT.replace('.png','-reminder.png'),fullPage:true});
    const deckPage=await browser.newPage();
    await deckPage.setContent(images[0]);
    await deckPage.screenshot({path:process.env.SMOKE_SHOT.replace('.png','-reminder-deck.png'),clip:{x:0,y:0,width:170,height:170}});
    await deckPage.close();
  }
  press(0);await wait('1 pending');
  press(13);await wait('2 pending');
  await page.fill('#reminders input','Follow the host');
  await page.press('#reminders input','Enter');
  await reminderKey.getByText('Follow the host').waitFor();
  await page.reload();await wait('2 pending');
  assert.equal(await page.locator('#reminders input').first().inputValue(),'Follow the host');
  assert.equal(await page.locator('#reminders input').nth(1).inputValue(),'15');
  await page.click('#reminders button');await wait('1 pending');
  assert.equal(await page.locator('#reminders input').count(),0);
  const release=()=>deck.send(JSON.stringify({event:'keyUp',context:'12'}));
  assert.match(images[12],/Clear all/);
  for(let i=0;i<13;i++) await page.click('#join');
  await page.click('#gift');await page.click('#target');
  await wait('16 pending');
  press(12);release();
  await new Promise(r=>setTimeout(r,150));
  assert.equal(await page.locator('#pending').textContent(),'16 pending');
  press(12);
  for(let i=0;i<100 && !images[12]?.includes('RELEASE');i++) await new Promise(r=>setTimeout(r,25));
  assert.match(images[12],/RELEASE/);
  await wait('16 pending');
  release();await wait('0 pending');
  assert.equal(await page.locator('#grid button').nth(13).isDisabled(),true);
  await page.click('#join');await wait('1 pending');
  page.once('dialog',dialog=>dialog.dismiss());
  await page.click('#clear');await wait('1 pending');
  page.on('dialog',dialog=>dialog.accept());
  await page.click('#clear');await wait('0 pending');

  const mini = {id:'mini',type:1,size:{columns:3,rows:2}};
  const plus = {id:'plus',type:7,size:{columns:4,rows:2}};
  const xl = {id:'xl',type:2,size:{columns:8,rows:4}};
  const mobile = {id:'mobile',type:3,size:{columns:8,rows:4}};
  for (const device of [mini, plus, xl, mobile]) {
    sendEvent({event:'deviceDidConnect',device:device.id,deviceInfo:device});
    showKeys(device);
  }
  async function expectImage(context, pattern) {
    for (let i=0; i<100 && !pattern.test(images[context] ?? ''); i++) {
      await new Promise(r=>setTimeout(r,25));
    }
    assert.match(images[context], pattern, context);
  }
  for (let i=0; i<30; i++) await page.click('#join');
  await wait('30 pending');
  await expectImage('mini:4', /Joined/);
  await expectImage('mini:5', /Undo/);
  await expectImage('plus:6', /Joined/);
  await expectImage('plus:7', /Undo/);
  await expectImage('xl:28', /Joined/);
  await expectImage('xl:29', /Clear all/);
  await expectImage('xl:30', /Undo/);
  await expectImage('xl:31', /30 PENDING/);
  press('xl:28');
  await wait('29 pending');
  await expectImage('xl:31', /29 PENDING/);
  await expectImage(14, /29 PENDING/);
  press('mini:5');
  await wait('30 pending');
  await expectImage('xl:31', /30 PENDING/);
  press('mini:4');
  await wait('29 pending');
  press('plus:7');
  await wait('30 pending');

  await expectImage('mobile:29', /Clear all/);
  press('mobile:29');
  await expectImage('mobile:29', /RELEASE/);
  sendEvent({event:'deviceDidChange',device:mobile.id,deviceInfo:{...mobile,size:{columns:4,rows:2}}});
  sendEvent({event:'keyUp',context:'mobile:29'});
  await expectImage('mobile:11', /Undo/);
  assert.equal(images['mobile:29'], '');
  press('mobile:11');
  assert.equal(await page.locator('#pending').textContent(),'30 pending');
  await page.click('#clear');await wait('0 pending');

  showKeys(classic, 'viewer:');
  await page.click('#showJoins');
  await page.fill('form input','viewertest');
  await page.click('form button:first-of-type');
  await wait('2 pending');
  await page.getByText('Daily Heart Me? · Alex',{exact:true}).waitFor();
  await page.getByText('Subscribe? · Alex',{exact:true}).waitFor();
  await expectImage('viewer:0', /Daily.*Heart Me\?.*Alex/);
  await expectImage('viewer:1', /Subscribe\?.*Alex/);
  press('viewer:0');await wait('1 pending');
  await page.getByText('Subscribe? · Alex',{exact:true}).waitFor();
  press('viewer:13');await wait('2 pending');
  await page.click('#stop');await wait('0 pending');
  console.log('Browser and simulated Stream Deck passed');
} finally {
  await browser?.close();
  plugin?.kill();host.close();app.kill();
  if(app.exitCode===null && !app.signalCode) await once(app,'exit');
  rmSync(tmp,{recursive:true,force:true});
}
