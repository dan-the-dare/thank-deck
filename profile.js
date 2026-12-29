import { zipSync, strToU8 } from 'fflate';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const UUID = 'com.thankdeck.live';
const dir = UUID + '.sdPlugin/';
const Plugin = { Name:'Thank Deck', UUID, Version:'1.8.0.0' };
const action = { UUID: UUID+'.slot', Name:'Thank-you key', Controllers:['Keypad'],
  Tooltip:'Your Stream Deck size and the key position set its function.', Icon:'action', States:[{Image:'key',ShowTitle:false}] };
const profiles = [
  {name:'Thank Deck', deviceType:0, model:'20GBA9901', columns:5, rows:3},
  {name:'Thank Deck (Mini)', deviceType:1, model:'20GAI9901', columns:3, rows:2},
  {name:'Thank Deck (Neo)', deviceType:9, model:'20GBJ9901', columns:4, rows:2},
  {name:'Thank Deck (+)', deviceType:7, model:'20GBD9901', columns:4, rows:2},
  {name:'Thank Deck (XL)', deviceType:2, model:'20GAT9902', columns:8, rows:4},
  {name:'Thank Deck (+ XL)', deviceType:13, model:'20GBX9901', columns:9, rows:4},
];
const manifest = {...Plugin, Author:'Thank Deck', Description:'Thank TikTok LIVE viewers and clear each task with one tap.',
  Category:Plugin.Name,CategoryIcon:'action',SDKVersion:2, CodePath:'plugin.js', Icon:'icon', Nodejs:{Version:'24'},
  OS:[{Platform:'mac',MinimumVersion:'13'},{Platform:'windows',MinimumVersion:'10'}],
  Software:{MinimumVersion:'7.1'}, Actions:[action],
  Profiles:profiles.map(({name, deviceType}) => ({
    Name:name,DeviceType:deviceType,AutoInstall:true,Readonly:false,DontAutoSwitchWhenInstalled:true
  }))};
writeFileSync(dir+'manifest.json', JSON.stringify(manifest,null,2));
const encode = value => strToU8(JSON.stringify(value));
for (const {name, model, columns, rows} of profiles) {
  const root = randomUUID().toUpperCase()+'.sdProfile/';
  const page = randomUUID();
  const Actions = {};
  for (let i=0;i<columns*rows;i++) {
    Actions[[i%columns,Math.floor(i/columns)]] = { ActionID:randomUUID(), LinkedTitle:true, Name:action.Name, Plugin,
      Resources:null,Settings:{}, State:0, States:[{ShowTitle:false}],UUID:action.UUID };
  }
  writeFileSync(dir+name+'.streamDeckProfile', zipSync({
    [root+'manifest.json']:encode({Device:{Model:model},Name:name,
      Pages:{Current:page,Default:page,Pages:[page]},Version:'3.0'}),
    [root+'Profiles/'+page.toUpperCase()+'/manifest.json']:encode({Controllers:[{Actions,Type:'Keypad'}],Icon:'',Name:''})
  }));
}
