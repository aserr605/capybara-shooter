/* 不用登入的連線：用 Firebase Realtime Database 交換每個人的最新狀態。
   提供和 Claude room 一樣的介面（window.claude.use('room')），遊戲本體不用改。
   資料放在 rooms/{5 位數房號}/{玩家}/{欄位}，每欄是一段 JSON 文字；離線時由伺服器自動刪除。 */
{
const SEATS=6,RATE=100,GRACE=3000,CHARS='abcdefghijkmnpqrstuvwxyz23456789';
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>CHARS[b%32]).join('');
let db=null,online=false,me=null,mine={},sent={},node=null,ref=null,onVal=null,seen=new Map,hs=[],soon=false,timer=0,lastSend=0,seqs=[];
const snap=()=>[...(me?[{peer:me,sameTab:true,isMe:true,kind:'viewer',presence:mine}]:[]),...[...seen].map(([peer,v])=>({peer,sameTab:false,isMe:false,kind:'viewer',presence:v.p}))];
const fire=()=>{if(soon)return;soon=true;queueMicrotask(()=>{soon=false;for(const h of hs)h({peers:snap()})})};
const wait=(p,ms,why)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(Error(why)),ms)})]).finally(()=>clearTimeout(t))};
const quiet=p=>p?.catch?.(()=>{});
/* 射擊紀錄只送最近幾次更新內的新事件，省流量；接收端用序號去除重複 */
function pack(){const o={};for(const k in mine){let v=mine[k];if(k=='e'&&Array.isArray(v)){const old=seqs[0]??-1;v=v.filter(x=>x[0]>old)}o[k]=JSON.stringify(v)}return o}
function flush(){clearTimeout(timer);timer=0;if(!node||!online)return;lastSend=Date.now();const now=pack(),diff={};let any=false;
  for(const k in now)if(now[k]!==sent[k]){diff[k]=now[k];any=true}
  for(const k in sent)if(!(k in now)){diff[k]=null;any=true}
  const top=Array.isArray(mine.e)&&mine.e.length?mine.e[mine.e.length-1][0]:-1;seqs.push(top);if(seqs.length>3)seqs.shift();
  if(any){sent=now;quiet(node.update(diff))}}
const later=()=>{if(!timer&&node)timer=setTimeout(flush,Math.max(0,RATE-(Date.now()-lastSend)))};
/* 每次連上（包含斷線重連）都重新登記離線刪除，再補送完整狀態 */
function enlist(){if(!node||!online)return;quiet(node.onDisconnect().remove());sent=pack();quiet(node.set(sent))}
/* 斷線重連時，舊的零碎更新可能先到；沒有名字的資料一律當作還沒回來 */
const full=x=>!!x&&typeof x=='object'&&typeof x.n=='string';
function read(s){const v=s.val()||{},now=Date.now();
  for(const id in v){if(id===me||!full(v[id]))continue;const old=seen.get(id),raw=v[id];const p={};let same=!!old&&!old.gone;
    const was=old?.raw||{};for(const k in raw){if(was[k]===raw[k]&&old){p[k]=old.p[k];continue}same=false;try{p[k]=JSON.parse(raw[k])}catch{}}
    if(same&&Object.keys(was).length===Object.keys(raw).length)continue;seen.set(id,{p,raw,gone:0})}
  for(const[id,o]of[...seen])if(!full(v[id])&&!o.gone){if(!o.p.in)seen.delete(id);else{o.gone=now;setTimeout(()=>{if(seen.get(id)===o&&o.gone){seen.delete(id);fire()}},GRACE)}}
  fire()}
function join(code,guest){me=newId();room.code=code;room.guest=guest;sent={};seqs=[];node=db.ref(`rooms/${code}/${me}`);ref=db.ref('rooms/'+code);enlist();
  onVal=ref.on('value',read,()=>{for(const h of hs)h({peers:snap()})})}
const peek=code=>wait(db.ref('rooms/'+code).get(),12000,'連線逾時，請檢查網路').then(s=>s.val(),e=>{throw/逾時/.test(e.message)?e:Error('連線失敗，請檢查網路')});
let closing=0,gen=0;const check=g=>{if(g!==gen)throw Error('已取消')};const open=()=>{clearTimeout(closing);db.goOnline()};
const room={web:true,code:null,busy:false,guest:false,
  async presence(o){mine={...mine};for(const k in o)o[k]===null||o[k]===undefined?delete mine[k]:mine[k]=o[k];later();fire()},
  peers:snap,onPeers(h){hs.push(h);fire();return()=>{hs=hs.filter(x=>x!=h)}},connected:()=>online,
  async host(){room.leave();const g=gen;room.busy=true;open();try{for(let i=0;;i++){const code=String(50000+Math.random()*50000|0);const v=await peek(code);check(g);if(!v){join(code,false);break}if(i>8)throw Error('房間太多了，等一下再試')}}finally{if(g===gen)room.busy=false}},
  async enter(code){room.leave();const g=gen;room.busy=true;open();try{const v=await peek(code);check(g);if(!v||!Object.values(v).some(p=>p.in))throw Error('找不到這個房號');if(Object.values(v).some(p=>p.n&&p.b!==JSON.stringify(mine.b)))throw Error('版本不同，請兩邊都重新整理遊戲');if(Object.keys(v).length>=SEATS)throw Error('這個房間滿了');join(code,true)}finally{if(g===gen)room.busy=false}},
  leave(){gen++;room.busy=false;clearTimeout(timer);timer=0;if(ref)ref.off('value',onVal);if(node){const n=node;quiet(n.child('in').remove());quiet(n.onDisconnect().cancel());setTimeout(()=>quiet(n.remove()),200)}
    node=ref=onVal=me=null;seen=new Map;room.code=null;room.guest=false;clearTimeout(closing);if(db)closing=setTimeout(()=>{if(!node&&!room.busy)db.goOffline()},3000)}};
if(window.firebase&&window.CAPY_DB){firebase.initializeApp({databaseURL:CAPY_DB});db=firebase.database();if(window.CAPY_EMU)db.useEmulator(...CAPY_EMU);
  db.goOffline();db.ref('.info/connected').on('value',s=>{online=s.val()===true;if(online)enlist()});
  addEventListener('pagehide',()=>{if(node)quiet(node.remove())});addEventListener('pageshow',e=>{if(e.persisted&&node)enlist()});
  (window.CAPY_ROOMS||={}).fire=room}
}
