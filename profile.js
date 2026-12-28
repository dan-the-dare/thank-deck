import { zipSync, strToU8 } from 'fflate';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const UUID = 'com.thankdeck.live';
const dir = UUID + '.sdPlugin/';
const Plugin = { Name:'Thank Deck', UUID, Version:'1.4.0.0' };
const action = { UUID: UUID+'.slot', Name:'Thank-you key', Controllers:['Keypad'],
  Tooltip:'Position sets the function on a 5 × 3 deck.', Icon:'action', States:[{Image:'key',ShowTitle:false}] };
const manifest = {...Plugin, Author:'Thank Deck', Description:'Thank TikTok LIVE viewers and clear each task with one tap.',
  Category:Plugin.Name,CategoryIcon:'action',SDKVersion:2, CodePath:'plugin.js', Icon:'icon', Nodejs:{Version:'24'},
  OS:[{Platform:'mac',MinimumVersion:'13'},{Platform:'windows',MinimumVersion:'10'}],
  Software:{MinimumVersion:'7.1'}, Actions:[action],
  Profiles:[{Name:Plugin.Name,DeviceType:0,AutoInstall:true,Readonly:false,DontAutoSwitchWhenInstalled:true}]};
writeFileSync(dir+'manifest.json', JSON.stringify(manifest,null,2));
const root = randomUUID().toUpperCase()+'.sdProfile/';
const page = randomUUID();
const Actions = {};
for (let i=0;i<15;i++) {
  Actions[[i%5,Math.floor(i/5)]] = { ActionID:randomUUID(), LinkedTitle:true, Name:action.Name, Plugin,
    Resources:null,Settings:{}, State:0, States:[{ShowTitle:false}],UUID:action.UUID };
}
const encode = value => strToU8(JSON.stringify(value));
writeFileSync(dir+'Thank Deck.streamDeckProfile', zipSync({
  [root+'manifest.json']:encode({Device:{Model:'20GBA9901'},Name:Plugin.Name,
    Pages:{Current:page,Default:page,Pages:[page]},Version:'3.0'}),
  [root+'Profiles/'+page.toUpperCase()+'/manifest.json']:encode({Controllers:[{Actions,Type:'Keypad'}],Icon:'',Name:''})
}));
