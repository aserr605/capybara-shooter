/* 不用登入的連線：房主的裝置就是主機，朋友用 WebRTC 直接連過來。
   PeerJS 的免費服務只負責用房號幫雙方找到彼此。介面和 Claude 的 room 一樣，所以遊戲本體不用改。 */
{
const PRE='capy3d-v1-',MAX=5,SILENT=6000;
let me=null,mine={},peer=null,host=null,conns=new Map,seen=new Map,hs=[],soon=false,dirty=false,timer=0;
const wait=(ms,why)=>new Promise((_,no)=>setTimeout(()=>no(Error(why)),ms));
const snap=()=>[...(me?[{peer:me,sameTab:true,isMe:true,kind:'viewer',presence:mine}]:[]),...[...seen].map(([k,v])=>({peer:k,sameTab:false,isMe:false,kind:'viewer',presence:v.p}))];
const fire=()=>{if(soon)return;soon=true;queueMicrotask(()=>{soon=false;for(const h of hs)h({peers:snap()})})};
const put=(c,o)=>{try{if(c.open)c.send(o)}catch{}};
const good=p=>p&&typeof p=='object'&&!Array.isArray(p);
const RATE=66;let fresh=new Set,last=0;
/* 長欄位（例如蓋的方塊）只在剛改變時和每秒補送一次，其他時候只說「沿用」（k），省上傳量 */
let big=new Map;
const slim=(id,p)=>{let o=p,k=null;const now=Date.now();for(const f in p){if(typeof p[f]!='string'||p[f].length<100)continue;const key=id+' '+f,st=big.get(key);
  if(!st||st.v!==p[f])big.set(key,{v:p[f],t:now,f:now});else if(now-st.t>400){if(now-st.f>1000)st.f=now;else{if(!k){k=[];o={...p}}delete o[f];k.push(f)}}}return k?{p:o,k}:{p}};
const merge=(id,d)=>{const p={...d.p},old=seen.get(id)?.p;if(old&&Array.isArray(d.k))for(const f of d.k)if(typeof f=='string'&&Object.hasOwn(old,f))p[f]=old[f];return p};
/* 房主把這段時間內更新過的玩家一次轉送，手機上傳量才不會太大 */
const flush=()=>{dirty=false;last=Date.now();if(!me)return;if(room.guest){host&&put(host,slim(me,mine));return}
  const out=[[me,{i:me,...slim(me,mine)}],...[...fresh].filter(id=>seen.has(id)).map(id=>[id,{i:id,...slim(id,seen.get(id).p)}])];fresh.clear();
  for(const[k,c]of conns)for(const[id,m]of out)if(id!=k)put(c,m)};
const soonFlush=()=>{if(!dirty){dirty=true;setTimeout(flush,Math.max(0,RATE-(Date.now()-last)))}};
const drop=id=>{if(!seen.delete(id))return;const c=conns.get(id);conns.delete(id);try{c?.close()}catch{}if(!room.guest)for(const o of conns.values())put(o,{x:id});fire()};
function beat(){flush();const now=Date.now();if(room.guest){if(host&&now-host.at>SILENT){seen.clear();fire()}}else for(const[id,v]of[...seen])if(now-v.at>SILENT)drop(id)}
const make=id=>new Promise((yes,no)=>{const p=new Peer(id,{...(window.CAPY_PEER||{})});p.on('open',()=>yes(p));p.on('error',e=>{if(e.type=='unavailable-id')no(Error('房號重複了，再試一次'));else if(e.type=='peer-unavailable')no(Error('找不到這個房號'));else no(Error('連線失敗，請檢查網路'));p.fail?.(e)});p.on('disconnected',()=>{if(peer===p)setTimeout(()=>{try{if(peer===p&&!p.destroyed)p.reconnect()}catch{}},1500)})});
function accept(c){if(conns.size>=MAX){c.on('open',()=>{put(c,{full:1});setTimeout(()=>c.close(),500)});return}
  const id=c.peer;conns.set(id,c);
  c.on('open',()=>{put(c,{i:me,p:mine});for(const[k,v]of seen)put(c,{i:k,p:v.p})});
  c.on('data',d=>{if(!good(d)||!good(d.p)||JSON.stringify(d.p).length>4096)return;seen.set(id,{p:merge(id,d),at:Date.now()});fresh.add(id);soonFlush();fire()});
  c.on('close',()=>{conns.delete(id);drop(id)});c.on('error',()=>{})}
let gen=0;const check=(g,p)=>{if(g!==gen){p?.destroy();throw Error('已取消')}};
const room={web:true,code:null,busy:false,guest:false,
  async presence(o){mine={...mine};for(const k in o)o[k]===null?delete mine[k]:mine[k]=o[k];soonFlush();fire()},
  peers:snap,onPeers(h){hs.push(h);fire();return()=>{hs=hs.filter(x=>x!=h)}},connected:()=>!room.guest||!host||(host.open&&Date.now()-host.at<3000),
  async host(){room.leave();const g=gen;room.busy=true;try{let code;for(let i=0;;i++){code=String(10000+Math.random()*40000|0);try{const p=await Promise.race([make(PRE+code),wait(12000,'連線逾時，再試一次')]);check(g,p);peer=p;break}catch(e){if(i>3||!/重複/.test(e.message))throw e}}peer.on('connection',accept);me=peer.id;room.code=code;room.guest=false;timer=setInterval(beat,500)}finally{if(g===gen)room.busy=false}},
  async enter(code){room.leave();const g=gen;room.busy=true;try{const p=await Promise.race([make(),wait(12000,'連線逾時，再試一次')]),early=[];check(g,p);peer=p;const c=p.connect(PRE+code,{reliable:false,serialization:'json'});
      await Promise.race([new Promise((yes,no)=>{p.fail=e=>no(Error(e.type=='peer-unavailable'?'找不到這個房號':'連線失敗，請檢查網路'));c.once('data',d=>{early.push(d);d?.full?no(Error('這個房間滿了')):d?.p&&d.p.b!==mine.b?no(Error('版本不同，請兩邊都重新整理遊戲')):yes()})}),wait(15000,'連不到房主。請兩邊都改用 Wi-Fi 再試')]);
      check(g,p);host=c;c.at=Date.now();me=p.id;room.code=code;room.guest=true;
      const take=d=>{c.at=Date.now();if(!good(d))return;if(d.full){room.full=true;seen.clear();fire();return}if(typeof d.x=='string'){seen.delete(d.x);fire()}else if(typeof d.i=='string'&&good(d.p)&&d.i!==me){seen.set(d.i,{p:merge(d.i,d),at:Date.now()});fire()}};early.forEach(take);c.on('data',take);
      c.on('close',()=>{seen.clear();fire()});timer=setInterval(beat,500);flush()}finally{if(g===gen)room.busy=false}},
  leave(){gen++;room.busy=false;clearInterval(timer);if(room.guest&&host)flush();const p=peer;peer=host=me=null;conns=new Map;seen=new Map;big=new Map;fresh.clear();room.code=null;room.guest=false;if(p)setTimeout(()=>p.destroy(),150)}};
if(window.Peer)(window.CAPY_ROOMS||={}).phone=room;
}
