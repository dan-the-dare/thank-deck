// Stream Deck launches this file in its embedded Node runtime.
const arg = key => process.argv[process.argv.indexOf('-'+key)+1];
const deck = new WebSocket('ws://127.0.0.1:'+arg('port'));
const keys = new Map();
let state, server;
const send = message => deck.send(JSON.stringify(message));
deck.onopen = () => send({event:arg('registerEvent'),uuid:arg('pluginUUID')});
deck.onclose = () => process.exit();
deck.onerror = () => process.exit(1);
deck.onmessage = ({data}) => {
  const {event,context,payload} = JSON.parse(data);
  if (event === 'willDisappear') {
    cancelHold(keys.get(context));
    keys.delete(context);
  }
  if (event === 'willAppear' && payload.coordinates) {
    const {column,row} = payload.coordinates;
    keys.set(context,{index:row*5+column});
    render();
  }
  const key = keys.get(context);
  if (!key) return;
  if (key.index === 12) {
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
  const index = key.index;
  if (index === 14) return send({event:'openUrl',payload:{url:'http://127.0.0.1:3015/'}});
  if (!state || server.readyState !== 1 || Date.now() < key.lockedUntil) return;
  const id = index === 13 ? state.undo : state.slots[index]?.id;
  if (!id) return;
  key.lockedUntil = Date.now()+400;
  server.send(JSON.stringify({type:index === 13 ? 'undo':'done',index,id}));
};

function cancelHold(key) {
  if (!key?.hold) return;
  clearTimeout(key.hold);
  delete key.hold;
  delete key.ready;
}

function connect() {
  server = new WebSocket('ws://127.0.0.1:3015');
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
function content({index,hold,ready}) {
  if (!state) return ['#232939','#abb6ce','START','Server','OFFLINE'];
  if (index === 14) return ['#16305a','#81cbff','','',state.total+' PENDING'];
  if (index === 12) {
    if (ready) return ['#951d36','#ffffff','RELEASE','Clear all','NOW'];
    if (hold) return ['#602434','#ffa6ad','KEEP','Holding',''];
    return ['#361b24','#ffa6ad','HOLD 2s','Clear all',''];
  }
  if (index === 13) return ['#26233f',state.undo?'#c5afff':'#75748b','','Undo',''];
  const item = state.slots[index];
  if (!item) return ['#101621','#485265','','·',''];
  if (item.battle) return ['#521c2b','#ffadb9',item.test?'TEST':'ANNOUNCE',item.title,item.detail];
  const colors = !item.name ? ['#063630','#60f7c6'] :
    item.tier === 'small' ? ['#352050','#e2a5ff'] : ['#492411','#ffb367'];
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
    const [bg,accent,top,main,bottom] = content(key);
    const item = state?.slots[key.index];
    const middle = state && key.index === 14 ? audienceLabels(state.status.audience)
      : item?.sender && !item.battle ? nameLabels(main)
      : label(main,84,Math.min(36,Math.floor(186/main.length)),top?'white':accent);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" text-anchor="middle" font-family="Arial" font-weight="bold">'+
      '<rect width="144" height="144" rx="14" fill="'+bg+'"/>'+
      label(top,31,19,accent)+middle+
      label(bottom,127,Math.min(21,Math.floor(206/bottom.length)),accent)+'</svg>';
    if (key.svg === svg) continue;
    key.svg = svg;
    send({event:'setImage',context,payload:{image:'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64'),target:0}});
  }
}
