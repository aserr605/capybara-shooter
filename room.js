/* 把兩種連線合成一個 room。房號第一碼決定方式：1–4 是房主手機，5–9 是 Firebase，朋友不用自己選。 */
{
const R=window.CAPY_ROOMS||{},kinds=['fire','phone'].filter(k=>R[k]),$=id=>document.getElementById(id);
let want='';try{want=localStorage.getItem('capy3d-way')}catch{}
if(!kinds.includes(want))want=kinds[0];
let cur=R[want];
const TXT={fire:'朋友在哪裡都能加入，房主離線也能打完這一場。',phone:'你的手機當主機，朋友連你的熱點或同一個 Wi-Fi。請別關掉或切走遊戲。'};
const use=k=>{if(cur!==R[k])cur.leave();cur=R[k]};
/* 玩家中途返回或改加入別間時，舊的那次連線不可以再影響畫面 */
let turn=0;const only=p=>{const t=++turn,stale=()=>new Promise(()=>{});return p.then(v=>t===turn?v:stale(),e=>{if(t===turn)throw e;return stale()})};
const room={web:true,get code(){return cur.code},get busy(){return cur.busy},get guest(){return cur.guest},
  presence:o=>Promise.all(kinds.map(k=>R[k].presence(o))),peers:()=>cur.peers(),connected:()=>cur.connected(),
  onPeers(h){const off=kinds.map(k=>R[k].onPeers(e=>{if(cur===R[k])h(e)}));return()=>off.forEach(f=>f())},
  host(){use(want);return only(cur.host())},
  enter(code){const k=code[0]<'5'?'phone':'fire';if(!R[k])return Promise.reject(Error('找不到這個房號'));use(k);return only(cur.enter(code))},
  leave(){turn++;cur.leave()},
  way(hide){$('way').hidden=hide||kinds.length<2;$('wayT').textContent=TXT[want];for(const i of document.getElementsByName('way')){i.checked=i.value==want;i.onchange=()=>{want=i.value;try{localStorage.setItem('capy3d-way',want)}catch{}$('wayT').textContent=TXT[want]}}}};
/* 版本不同時地圖對不上，所以加入時會比對版本 */
room.presence({b:window.CAPY_BUILD||''});
if(kinds.length)window.claude={use:async n=>n=='room'?room:null};
}
