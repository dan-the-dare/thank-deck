// Run with the local server stopped. Exercise an isolated queue and simulated Elgato host.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { WebSocketServer } from 'ws';
import assert from 'node:assert/strict';

const tmp=mkdtempSync('./.smoke-');
for(const file of ['battle.js','server.js','queue.js','tiktok.js','index.html'])copyFileSync(file,tmp+'/'+file);
// Exercise the real bridge and both displays without contacting TikTok.
const stub=tmp+'/node_modules/tiktok-live-connector';
mkdirSync(stub,{recursive:true});
writeFileSync(stub+'/index.js',`
  exports.TikTokLiveConnection=class extends require('node:events').EventEmitter {
    connect(){this.emit('roomUser',{total:'24',anonymous:'17'})}
    disconnect(){}
  };
`);
const app=spawn(process.execPath,[tmp+'/server.js'],{stdio:['ignore','pipe','inherit']});
const host=new WebSocketServer({port:0,host:'127.0.0.1'});
let plugin,browser;
try {
  await Promise.race([once(app.stdout,'data'),once(app,'exit').then(()=>{throw Error('Server unavailable')})]);
  plugin=spawn(process.execPath,['com.thankdeck.live.sdPlugin/plugin.js','-port',host.address().port,'-registerEvent','registerPlugin','-pluginUUID','mock'],{stdio:'inherit'});
  const [deck]=await once(host,'connection');
  const images={};
  deck.on('message',raw=>{
    const {event,context,payload}=JSON.parse(raw);
    if(event==='registerPlugin') for(let i=0;i<15;i++) deck.send(JSON.stringify({event:'willAppear',context:String(i),payload:{coordinates:{row:Math.floor(i/5),column:i%5}}}));
    if(event==='setImage') images[context]=Buffer.from(payload.image.split(',')[1],'base64').toString();
  });
  browser=await chromium.launch({channel:'chrome'});
  const page=await browser.newPage();
  page.setDefaultTimeout(4000);
  await page.goto('http://127.0.0.1:3015/');
  const wait=text=>page.getByText(text,{exact:true}).first().waitFor();
  await wait('● Plugin connected');
  const counter=page.locator('#grid .count');
  await counter.click();
  assert.ok(await page.locator('input').evaluate(el=>el===document.activeElement));
  await page.fill('input','demo');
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
  await page.reload();await page.locator('#grid button').first().getByText('Guest').waitFor();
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
  console.log('Browser and simulated Stream Deck passed');
} finally {
  await browser?.close();
  plugin?.kill();host.close();app.kill();
  if(app.exitCode===null && !app.signalCode) await once(app,'exit');
  rmSync(tmp,{recursive:true,force:true});
}
