// Stream Deck launches this file in its embedded Node runtime.
const arg = key => {
  const index = process.argv.indexOf('-'+key);
  return index < 0 ? undefined : process.argv[index+1];
};
const deck = new WebSocket('ws://127.0.0.1:'+arg('port'));
const devices = new Map();
const keys = new Map();
let state, server;
for (const device of JSON.parse(arg('info') ?? '{}').devices ?? []) {
  setDevice(device.id, device);
}
const send = message => deck.send(JSON.stringify(message));
deck.onopen = () => send({event:arg('registerEvent'),uuid:arg('pluginUUID')});
deck.onclose = () => process.exit();
deck.onerror = () => process.exit(1);
deck.onmessage = ({data}) => {
  const {event,context,device,deviceInfo,payload} = JSON.parse(data);
  if (event === 'deviceDidConnect' || event === 'deviceDidChange' || event === 'deviceDidDisconnect') {
    setDevice(device, deviceInfo);
    render();
    return;
  }
  if (event === 'willDisappear') {
    cancelHold(keys.get(context));
    keys.delete(context);
    return;
  }
  if (event === 'willAppear' && payload?.coordinates && (!payload.controller || payload.controller === 'Keypad')) {
    cancelHold(keys.get(context));
    const key = {device, ...payload.coordinates};
    mapKey(key);
    keys.set(context,key);
    render();
  }
  const key = keys.get(context);
  if (!key?.role) return;
  if (key.role === 'clear') {
    if (event === 'keyDown' && (state?.total || state?.undo) && !key.hold) {
      key.hold = setTimeout(() => { key.ready = true; render(); }, 2000);
      render();
    }
    if (event === 'keyUp') {
      if (key.ready && server.readyState === 1) server.send(JSON.stringify({type:'clear'}));
      cancelHold(key);
      render();
    }
    return;
  }
  if (event !== 'keyDown') return;
  const {index,role} = key;
  if (role === 'audience') return send({event:'openUrl',payload:{url:'http://127.0.0.1:3015/'}});
  if (!state || server.readyState !== 1 || Date.now() < key.lockedUntil) return;
  const id = role === 'undo' ? state.undo : state.slots[index]?.id;
  if (!id) return;
  key.lockedUntil = Date.now()+400;
  server.send(JSON.stringify({type:role === 'undo' ? 'undo':'done',index,id}));
};

function setDevice(id, info) {
  const previous = devices.get(id);
  // G-keys, pedals, and other non-LCD controls can't show the task on the key.
  const size = [4,5,6,8].includes(info?.type) ? undefined : info?.size;
  if (size?.columns === previous?.columns && size?.rows === previous?.rows) return;
  if (size) devices.set(id,size);
  else devices.delete(id);
  for (const key of keys.values()) {
    if (key.device !== id) continue;
    cancelHold(key);
    delete key.lockedUntil;
    mapKey(key);
  }
}

function mapKey(key) {
  const size = devices.get(key.device);
  const {row,column} = key;
  key.role = undefined;
  if (!size || !Number.isInteger(row) || !Number.isInteger(column) ||
      row < 0 || row >= size.rows || column < 0 || column >= size.columns) return;
  const count = size.rows * size.columns;
  const controls = count >= 9 ? ['clear','undo','audience'] : count >= 6 ? ['undo'] : [];
  key.index = row*size.columns+column;
  key.role = controls[key.index - (count - controls.length)] ?? 'task';
}

function cancelHold(key) {
  if (!key?.hold) return;
  clearTimeout(key.hold);
  delete key.hold;
  delete key.ready;
}

function connect() {
  server = new WebSocket('ws://127.0.0.1:3015');
  server.onopen = () => server.send(JSON.stringify({type:'deckSlots'}));
  server.onmessage = ({data}) => { state = JSON.parse(data); render(); };
  server.onerror = () => server.close();
  server.onclose = () => { keys.forEach(cancelHold); state = undefined; render(); setTimeout(connect,2000); };
}
connect();

function label(text,y,size,color,x=72) {
  const safe = text.replace(/[\x00-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  return '<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'">'+safe+'</text>';
}
function short(text,n) {
  const chars = Array.from(text);
  return chars.length > n ? chars.slice(0,n-1).join('')+'…' : text;
}
const graphemes = new Intl.Segmenter(undefined, {granularity:'grapheme'});
// Estimate bold Arial widths in ems. Keep emoji and combining marks together.
function width(char) {
  if (/^[ilIjtfr .!|']$/.test(char)) return 0.4;
  if (/^[mwMW@]$/.test(char)) return 0.98;
  if (/^[a-z0-9_-]$/.test(char)) return 0.61;
  if (/^[A-Z]$/.test(char)) return 0.78;
  return 1.05;
}
function nameLabels(name) {
  const chars = Array.from(graphemes.segment(name.trim()), part => part.segment);
  const widths = chars.map(width);
  const total = widths.reduce((sum,w)=>sum+w,0);
  if (total <= 6.5) return label(name,84,Math.min(36,Math.floor(130/total)),'white');

  // Prefer a natural word break when both lines still fit at a readable size.
  const limit = 130/18;
  let split = 1, best = Infinity, left = 0;
  for (let i=1; i<chars.length; i++) {
    left += widths[i-1];
    if (left > limit) break;
    const score = Math.max(left,total-left) - (/[ _.-]/.test(chars[i-1]) ? 1 : 0);
    if (score < best) { best = score; split = i; }
  }
  const first = chars.slice(0,split).join('').trim();
  const second = chars.slice(split);
  const a = widths.slice(0,split).reduce((sum,w)=>sum+w,0);
  let b = total-a;
  if (b > limit) {
    while (b+1 > limit) b -= width(second.pop());
    second.push('…');
    b += 1;
  }
  const size = Math.min(28,Math.floor(130/Math.max(a,b)));
  return label(first,67,size,'white') + label(second.join('').trim(),97,size,'white');
}
// Wrap reminder text at the largest size that fits below the heading.
function wrap(text, limit) {
  const lines = [];
  let line = '', used = 0;
  for (const word of text.split(/\s+/)) {
    const chars = Array.from(graphemes.segment(word), part => part.segment);
    const size = chars.reduce((sum,c)=>sum+width(c),0);
    if (line && used+0.4+size <= limit) { line += ' '+word; used += 0.4+size; continue; }
    if (line) lines.push(line);
    line = ''; used = 0;
    for (const char of chars) {
      if (line && used+width(char) > limit) { lines.push(line); line = ''; used = 0; }
      line += char; used += width(char);
    }
  }
  return [...lines,line];
}
function reminderLabels(text,color) {
  const longest = Math.max(...text.split(/\s+/).map(word =>
    Array.from(graphemes.segment(word), part => width(part.segment)).reduce((a,b)=>a+b,0)));
  let size = 32, lines;
  for (; size >= 15; size--) {
    lines = wrap(text,130/size);
    // Split a word across lines only at the smallest size.
    if (lines.length*size*1.12 <= 98 && (longest*size <= 130 || size === 15)) break;
  }
  size = Math.max(size,15);
  if (lines.length > 5) lines = [...lines.slice(0,4),lines[4]+'…'];
  const step = size*1.12, top = 88-(lines.length-1)*step/2+size*0.35;
  return lines.map((line,i)=>label(line,Math.round(top+i*step),size,color)).join('');
}
function content({index,role,hold,ready}) {
  if (!state) return ['#232939','#abb6ce','START','Server','OFFLINE'];
  if (role === 'audience') return ['#16305a','#81cbff','','',state.total+' PENDING'];
  if (role === 'clear') {
    if (ready) return ['#951d36','#ffffff','RELEASE','Clear all','NOW'];
    if (hold) return ['#602434','#ffa6ad','KEEP','Holding',''];
    return ['#361b24','#ffa6ad','HOLD 2s','Clear all',''];
  }
  if (role === 'undo') return ['#26233f',state.undo?'#c5afff':'#75748b','','Undo',''];
  const item = state.slots[index];
  if (!item) return ['#101621','#485265','','·',''];
  if (item.battle) return ['#521c2b','#ffadb9',item.test?'TEST':'ANNOUNCE',item.title,item.detail];
  if (item.reminder) return ['#ffe27a','#3a2c00','REMINDER',item.text,''];
  const colors = !item.name ? ['#063630','#60f7c6'] :
    item.tier === 'small' ? ['#352050','#e2a5ff'] : ['#492411','#ffb367'];
  // Host gifts fill the key. Panelist gifts use a dark key with a colored outline.
  if (item.panel) return ['#101621',colors[1],'→ '+short(item.panel,10),item.sender,
    short(item.name,9)+' ×'+item.count];
  return [...colors,item.test?'TEST':item.name?'GIFT':'JOIN',item.sender,
    item.name?short(item.name,9)+' ×'+item.count:'Joined'];
}
// Draw the icons directly because Stream Deck SVG renderers may lack emoji fonts.
function audienceLabels(audience) {
  const count = (value,y) => {
    const text = String(value ?? '—');
    return label(text,y,Math.min(34,Math.floor(142/text.length)),'white',92);
  };
  return '<path fill="#81cbff" d="M9 32Q28 5 47 32Q28 59 9 32Z"/>'+
    '<circle cx="28" cy="32" r="8" fill="#16305a"/>'+
    '<path fill="#dec0ff" d="M12 94V76a16 16 0 0 1 32 0v18l-8-6-8 6-8-6Z"/>'+
    '<g fill="#16305a"><circle cx="22" cy="75" r="3"/><circle cx="34" cy="75" r="3"/></g>'+
    count(audience?.viewers,44)+count(audience?.ghosts,89);
}
function render() {
  for (const [context,key] of keys) {
    if (!key.role) {
      if (key.svg) sendImage(context, '');
      delete key.svg;
      continue;
    }
    const [bg,accent,top,main,bottom] = content(key);
    const item = key.role === 'task' ? state?.slots[key.index] : undefined;
    const middle = state && key.role === 'audience' ? audienceLabels(state.status.audience)
      : item?.reminder ? reminderLabels(main,accent)
      : item?.sender && !item.battle ? nameLabels(main)
      : label(main,84,Math.min(36,Math.floor(186/main.length)),top?'white':accent);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" text-anchor="middle" font-family="Arial" font-weight="bold">'+
      '<rect width="144" height="144" rx="14" fill="'+bg+'"/>'+
      (item?.panel ? '<rect x="5" y="5" width="134" height="134" rx="12" fill="none" stroke="'+accent+'" stroke-width="6" stroke-dasharray="14 8"/>' : '')+
      label(top,31,19,accent)+middle+
      label(bottom,127,Math.min(21,Math.floor(206/bottom.length)),accent)+'</svg>';
    if (key.svg === svg) continue;
    key.svg = svg;
    sendImage(context, 'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64'));
  }
}

function sendImage(context,image) {
  send({event:'setImage',context,payload:{image,target:0}});
}
