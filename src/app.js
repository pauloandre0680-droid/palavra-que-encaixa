(()=>{
'use strict';
const $=id=>document.getElementById(id),E=(tag,cls,txt)=>{let el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el};
const icon=k=>'<svg aria-hidden="true"><use href="#i-'+k+'"/></svg>',sprite=k=>'<svg class="sprite" aria-hidden="true"><use href="#s-'+k+'"/></svg>',pad=n=>String(n).padStart(2,'0');
const fmtPts=n=>Number(n||0).toLocaleString('pt-BR')+' pts';
const fmtClock=s=>{s=Math.max(0,Math.floor(s||0));return pad(Math.floor(s/60))+':'+pad(s%60)};
const CH=['Primeiros passos','Casa acolhedora','Jardim em flor','Mesa posta','Ninho de afeto','Brisa do mar','Fios e cores','Música no ar','Caminhos calmos','Páginas vivas','Quatro estações','Mestre do encaixe'],PER_CH=10;
const HINT_COST=25,START_COINS=30;
const colors=[['#f6d991','#5e410d'],['#c5e2b9','#284f2e'],['#c8e3e8','#26515d'],['#f5ceba','#6d4230'],['#dad3ed','#4b4068'],['#efe2b2','#5c5021'],['#c4e4d8','#275647'],['#f1d0d8','#6e3d49'],['#d3deba','#3f542c'],['#f4ddc3','#664528'],['#cbe0f4','#274868'],['#e5d1ea','#55375e']];
const paint=(el,k)=>{el.style.setProperty('--bg',colors[k%colors.length][0]);el.style.setProperty('--fg',colors[k%colors.length][1])};
const tag=(p,k)=>String.fromCharCode(65+k)+'·'+p.word.length;
const maxHints=()=>1;
const makeUid=()=>{let s='';for(let i=0;i<10;i++)s+=Math.floor(Math.random()*36).toString(36);return 'p_'+s};
function calcPoints(l,sec,hintsCount){
  const area=l.rows*l.cols,base=100+area*5,par=10+area*3.2;
  const speed=Math.round(Math.max(0,1-Math.max(0,sec)/(par*1.7))*(90+area*4));
  const cleanBonus=hintsCount===0?50:0;
  return {total:base+speed+cleanBonus,base,speed,cleanBonus};
}
function calcCoins(l,hintsCount){
  return 10+Math.floor((l.rows*l.cols)/7)+(hintsCount===0?5:0);
}
const KEY='br.clube.encaixe.perfil.v1';
let state=null,active=null,drag=null,first=null,cursor=0,focusClue=-1,located=-1,modalKind='',returnFocus=null,timer=0,winTimer=0,modalToken=0,pcBridgeOk=false;

function cleanPeer(p){
  if(!p||typeof p.id!=='string'||!p.id||typeof p.name!=='string'||!p.name.trim())return null;
  return {
    id:p.id.slice(0,28),
    name:p.name.trim().slice(0,24),
    score:Number.isFinite(p.score)?Math.max(0,Math.min(999999,Math.floor(p.score))):0,
    cleared:Number.isInteger(p.cleared)?Math.max(0,Math.min(LEVELS.length,p.cleared)):0,
    level:Number.isInteger(p.level)?Math.max(1,Math.min(LEVELS.length,p.level)):1,
    seq:Number.isInteger(p.seq)?Math.max(0,p.seq):1,
    seenAt:Number.isFinite(p.seenAt)?p.seenAt:Date.now()
  };
}
function clean(o){
  if(!o||typeof o.name!=='string'||!o.name.trim())return null;
  const clr=Number.isInteger(o.cleared)?Math.min(LEVELS.length,Math.max(0,o.cleared)):0;
  let s={
    uid:(typeof o.uid==='string'&&o.uid.length>=4)?o.uid.slice(0,28):makeUid(),
    name:o.name.trim().slice(0,24),
    cleared:clr,
    coins:Number.isFinite(o.coins)&&o.coins>=0?Math.min(99999,Math.floor(o.coins)):(START_COINS+clr*14),
    seq:Number.isInteger(o.seq)?Math.max(1,o.seq):1,
    idx:0,boards:{},hints:{},elapsed:{},best:{},peers:{}
  };
  LEVELS.forEach((l,i)=>{
    let a=o.boards&&o.boards[i],h=o.hints&&o.hints[i],el=o.elapsed&&o.elapsed[i],bs=o.best&&o.best[i];
    s.boards[i]=Array.isArray(a)?Array.from(new Set(a.filter(k=>Number.isInteger(k)&&k>=0&&k<l.pieces.length))):[];
    s.hints[i]=Array.isArray(h)?Array.from(new Set(h.filter(k=>Number.isInteger(k)&&k>=0&&k<l.pieces.length))).slice(0,l.pieces.length):[];
    s.elapsed[i]=Number.isFinite(el)&&el>=0?Math.min(35999,Math.floor(el)):0;
    s.best[i]=Number.isFinite(bs)&&bs>0?Math.min(5000,Math.floor(bs)):(i<s.cleared?100+l.rows*l.cols*5:0);
  });
  if(o.peers&&typeof o.peers==='object'){
    Object.values(o.peers).forEach(p=>{let cp=cleanPeer(p);if(cp&&cp.id!==s.uid)s.peers[cp.id]=cp});
  }
  s.idx=Number.isInteger(o.idx)?Math.max(0,Math.min(LEVELS.length-1,s.cleared,o.idx)):0;
  if(s.idx<LEVELS.length-1&&s.boards[s.idx].length===LEVELS[s.idx].pieces.length){
    s.cleared=Math.max(s.cleared,s.idx+1);s.idx=Math.min(LEVELS.length-1,s.idx+1);
    if(s.boards[s.idx].length===LEVELS[s.idx].pieces.length){s.boards[s.idx]=[];s.hints[s.idx]=[];s.elapsed[s.idx]=0}
  }
  return s;
}
try{state=clean(JSON.parse(localStorage.getItem(KEY)))}catch(e){$('storage').hidden=false}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){$('storage').hidden=false}}
const totalScore=()=>state?Object.values(state.best).reduce((a,v)=>a+(v||0),0):0;
const solved=()=>state.boards[state.idx],usedHints=()=>state.hints[state.idx],full=()=>solved().length===active.pieces.length;
function myEntry(){return {id:state.uid,name:state.name,score:totalScore(),cleared:state.cleared,level:state.idx+1,seq:state.seq,seenAt:Date.now()}}
function hasAndroidWifi(){return Boolean(window.EncaixeWifi&&typeof window.EncaixeWifi.sync==='function')}
function updateHeaderStats(){
  if(!state)return;
  if($('avatar'))$('avatar').textContent=Array.from(state.name.trim())[0].toUpperCase();
  if($('myScore'))$('myScore').textContent=fmtPts(totalScore());
  if($('coinVal'))$('coinVal').textContent=String(state.coins);
  if($('clockTxt'))$('clockTxt').textContent=fmtClock(state.elapsed[state.idx]||0);
  const nPeers=Object.keys(state.peers).length;
  if($('peerCount')){$('peerCount').hidden=!nPeers;$('peerCount').textContent=String(nPeers+1)}
}
function syncWifi(requestReply){
  if(!state)return;
  const pkt=JSON.stringify({encaixe:3,req:requestReply?1:0,list:[myEntry(),...Object.values(state.peers).slice(0,8)]});
  if(hasAndroidWifi()){try{window.EncaixeWifi.sync(pkt,Boolean(requestReply))}catch(e){}}
  else if(typeof fetch==='function'){
    fetch('http://127.0.0.1:48522/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:pkt})
      .then(r=>r.ok?r.text():'')
      .then(txt=>{if(txt){pcBridgeOk=true;window.onLanSync(txt)}})
      .catch(()=>{pcBridgeOk=false});
  }
}
window.onLanSync=raw=>{
  if(!state||typeof raw!=='string')return;
  try{
    const pkt=JSON.parse(raw);
    if(!pkt||!Array.isArray(pkt.list))return;
    let changed=false;
    for(const item of pkt.list){
      const cp=cleanPeer(item);
      if(!cp||cp.id===state.uid)continue;
      const old=state.peers[cp.id];
      if(!old){state.peers[cp.id]=cp;changed=true;toast('🏆 '+cp.name+' entrou no Ranking da Família!')}
      else if(cp.seq>=old.seq&&(cp.score!==old.score||cp.cleared!==old.cleared||cp.name!==old.name||cp.level!==old.level)){
        state.peers[cp.id]=cp;changed=true;
      }else if(cp.score>old.score||cp.cleared>old.cleared){
        state.peers[cp.id]={...cp,seq:Math.max(cp.seq,old.seq)};changed=true;
      }
    }
    if(changed){save();updateHeaderStats();if(modalKind==='rank')renderRankModalBody()}
  }catch(e){}
};
setInterval(()=>{
  if(!state||$('play').hidden)return;
  if(!full()&&!modalKind&&!document.hidden){
    state.elapsed[state.idx]=(state.elapsed[state.idx]||0)+1;
    if($('clockTxt'))$('clockTxt').textContent=fmtClock(state.elapsed[state.idx]);
    if(state.elapsed[state.idx]%5===0)save();
  }
},1000);
setInterval(()=>{if(state&&!hasAndroidWifi()&&!document.hidden)syncWifi(false)},6000);

function setGuide(text){
  if(text)toast(text,1800);
}
function toast(msg,ms=2500){let t=$('toast');clearTimeout(timer);t.textContent=msg;t.classList.add('show');timer=setTimeout(()=>t.classList.remove('show'),ms)}
function burstOn(host){if(!host)return;host.querySelectorAll('.confetti').forEach(n=>n.remove());for(let i=0;i<14;i++){let el=E('i','confetti'),a=i*2.4;el.style.setProperty('--x',Math.cos(a)*(30+i*1.8)+'px');el.style.setProperty('--y',Math.sin(a)*36-6+'px');el.style.setProperty('--c',['#d4a34e','#669276','#b58a92'][i%3]);host.appendChild(el)}}
function resetTouch(){drag=null;first=null;document.querySelectorAll('.selecting').forEach(el=>el.classList.remove('selecting'))}
function showLevel(scroll){active=LEVELS[state.idx];resetTouch();focusClue=-1;located=-1;cursor=0;clearTimeout(winTimer);
const chIdx=Math.min(CH.length-1,Math.floor(state.idx/PER_CH)),chNo=pad(chIdx+1);
document.body.classList.add('playing');
$('home').hidden=true;$('play').hidden=false;$('who').textContent=state.name;
if($('editionNo'))$('editionNo').textContent=chNo;
$('chapter').textContent='CADERNO '+chNo+' / '+CH[chIdx].toUpperCase();$('levelTitle').textContent=active.title;$('levelNo').textContent=pad(state.idx+1);
$('dims').textContent=(active.rows*active.cols)+' quadros ('+active.rows+' × '+active.cols+')';
updateHeaderStats();if(scroll)window.scrollTo(0,0);render();syncWifi(true);if(full()&&state.idx===LEVELS.length-1)winTimer=setTimeout(()=>win(false),150)}
function showHome(){
  document.body.classList.remove('playing');
  $('home').hidden=false;$('play').hidden=true;
  $('intro').hidden=Boolean(state);$('resumeActions').hidden=!state;
  if(!state)return;
  $('homeKickerText').textContent='SUA PARTIDA SALVA';
  $('homeLead').textContent='Continue sua jornada de onde parou.';
  $('resumeMessage').textContent='Olá, '+state.name+'! Você parou na fase '+pad(state.idx+1)+'.';
  window.scrollTo(0,0);
}
function updateIdleGuide(){}
function render(newly){let l=active,d=solved(),u=usedHints(),cells=$('board');cells.innerHTML='';cells.classList.toggle('cleared',full());cells.dataset.dense=l.cols>=7?'1':'0';
cells.style.setProperty('--n',l.cols);cells.style.setProperty('--bw',(l.cols<=3?224:l.cols===4?288:l.cols===5?340:Math.min(468,l.cols*(l.cols>=7?58:68)))+'px');cells.style.setProperty('--letter',(l.cols<=4?29:l.cols===5?26:l.cols===6?23:l.cols===7?20:18)+'px');
const hintedSet=new Set(u.filter(k=>!d.includes(k)).flatMap(k=>l.pieces[k].cells));
l.tiles.forEach((letter,i)=>{let b=E('button','cell');b.type='button';b.dataset.i=i;b.tabIndex=i===cursor?0:-1;let k=l.pieces.findIndex(p=>p.at===i),who=d.find(j=>l.pieces[j].cells.includes(i));
let shown=who!==undefined?Array.from(l.pieces[who].word)[l.pieces[who].cells.indexOf(i)]:letter;
if(k>=0){paint(b,k);b.classList.add('tagged');b.appendChild(E('small','',tag(l.pieces[k],k)))}
if(who!==undefined){paint(b,who);b.classList.add('solved');if(who===newly)b.classList.add('pop')}
else if(hintedSet.has(i))b.classList.add('hinted');
else if(i===located)b.classList.add('located');
b.appendChild(E('span','letter',shown));b.setAttribute('aria-label','Linha '+(1+Math.floor(i/l.cols))+', coluna '+(1+i%l.cols)+': '+shown+(k<0?'':', pista '+tag(l.pieces[k],k))+(who===undefined?'':', encaixada'));cells.appendChild(b)});
$('count').textContent=d.length+' de '+l.pieces.length;$('undo').disabled=!d.length;
const chStart=Math.floor(state.idx/PER_CH)*PER_CH,chEnd=Math.min(LEVELS.length,chStart+PER_CH);
$('track').innerHTML='';for(let i=chStart;i<chEnd;i++)$('track').appendChild(E('i',i===state.idx?'now':i<state.cleared?'past':''));$('track').setAttribute('aria-label',state.cleared+' de '+LEVELS.length+' níveis concluídos');
$('clues').innerHTML='';l.pieces.forEach((p,k)=>{
  let found=d.includes(k),row=E('div','clue'+(found?' found':k===focusClue?' active':'')),badge=E('span','tag',tag(p,k)),desc=E('div','clueBody'),meta=E('span','clueSize',found?'✓ ok':p.word.length+' casas');
  paint(badge,k);paint(row,k);row.appendChild(badge);
  if(found){
    let word=E('strong','word');word.innerHTML=icon('check');word.firstChild.setAttribute('class','miniCheck');
    word.appendChild(document.createTextNode(p.word));desc.appendChild(word);
  }else{
    row.onclick=()=>{if(full())return;focusClue=k;located=p.at;render();setGuide('📍 Etiqueta '+tag(p,k)+' destacada no tabuleiro.')};
  }
  desc.appendChild(document.createTextNode(p.clue));
  row.appendChild(desc);row.appendChild(meta);$('clues').appendChild(row);
});
updateIdleGuide();
updateHeaderStats();
const limit=maxHints(l),left=Math.max(0,limit-u.length),unhinted=l.pieces.some((_,j)=>!d.includes(j)&&!u.includes(j));
$('hint').classList.remove('buyMode');
if(full()){$('hint').disabled=false;$('hint').innerHTML=state.idx<LEVELS.length-1?'Nível '+pad(state.idx+2)+' '+icon('arrow'):icon('spark')+' Conquista'}
else if(!unhinted){$('hint').disabled=true;$('hint').innerHTML=icon('bulb')+' Dica ativa'}
else if(left>0){$('hint').disabled=false;$('hint').innerHTML=icon('bulb')+' Pedir dica <span class="hintBadge">'+left+'/'+limit+'</span>'}
else if(state.coins>=HINT_COST){$('hint').disabled=false;$('hint').classList.add('buyMode');$('hint').innerHTML=sprite('coin')+' +1 Dica <span class="hintBadge">'+HINT_COST+'</span>'}
else{$('hint').disabled=true;$('hint').innerHTML=sprite('coin')+' Sem dicas <span class="hintBadge">'+state.coins+'/'+HINT_COST+'</span>'}}
let lastMarkN=0;
function mark(ids){const set=new Set(ids);Array.from($('board').children).forEach((b,i)=>b.classList.toggle('selecting',set.has(i)));if(ids.length>1&&ids.length!==lastMarkN)Sons.select();lastMarkN=ids.length}
function startTap(i){first=i;mark([i]);Sons.tap();toast('Primeiro canto marcado. Toque no canto oposto.',1700)}
function commit(a,b){let ids=GameCore.rect(a,b,active.cols);resetTouch();let res=GameCore.check(active,ids,solved());if(res.k===undefined){render();Sons.error();toast(res.msg,2400);return}
solved().push(res.k);if(focusClue===res.k){focusClue=-1;located=-1}
let ptsMsg='';
if(full()){
  const wasNew=state.idx>=state.cleared;
  state.cleared=Math.max(state.cleared,state.idx+1);
  const sec=state.elapsed[state.idx]||0,pts=calcPoints(active,sec,usedHints().length),prev=state.best[state.idx]||0;
  if(pts.total>prev)state.best[state.idx]=pts.total;
  const gain=Math.max(0,pts.total-prev);
  const earnedCoins=wasNew?calcCoins(active,usedHints().length):(gain>0?8:0);
  state.coins=(state.coins||0)+earnedCoins;
  state.seq=(state.seq||1)+1;
  const coinTxt=earnedCoins>0?' · +'+earnedCoins+' moedas':'';
  ptsMsg=wasNew?'+'+pts.total+' pts'+coinTxt+' ('+fmtClock(sec)+')':(gain>0?'Novo recorde! +'+gain+' pts'+coinTxt:'Concluído em '+fmtClock(sec));
}
save();render(res.k);
if(full()){clearTimeout(timer);burstOn($('levelNo').parentNode);syncWifi(true);if(state.idx<LEVELS.length-1)Sons.win();else Sons.bigWin();
if(state.idx<LEVELS.length-1){toast('⚡ '+ptsMsg+'!',1400);winTimer=setTimeout(()=>enter(state.idx+1,true),1350)}
else{$('toast').classList.remove('show');winTimer=setTimeout(()=>win(true),650)}}
else{Sons.word(solved().length-1);toast(active.pieces[res.k].word+' encaixou!')}}
function cellAt(x,y,clamp){
  const r=board.getBoundingClientRect();
  if(!clamp&&(x<r.left-14||x>r.right+14||y<r.top-14||y>r.bottom+14))return null;
  const p=4,cw=(r.width-p*2)/active.cols,ch=(r.height-p*2)/active.rows;
  if(cw<=0||ch<=0)return null;
  const c=Math.max(0,Math.min(active.cols-1,Math.floor((x-r.left-p)/cw)));
  const row=Math.max(0,Math.min(active.rows-1,Math.floor((y-r.top-p)/ch)));
  return row*active.cols+c;
}
let board=$('board');
board.addEventListener('touchmove',e=>{if(drag&&e.cancelable)e.preventDefault()},{passive:false});
board.addEventListener('pointerdown',e=>{
  if((e.pointerType==='mouse'&&e.button!==0)||drag||!e.isPrimary||full())return;
  const i=cellAt(e.clientX,e.clientY,false);if(i===null)return;
  e.preventDefault();
  drag={id:e.pointerId,from:i,cur:i,moved:false};
  try{board.setPointerCapture(e.pointerId)}catch{}
  mark(first!==null?GameCore.rect(first,i,active.cols):[i]);
});
board.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const i=cellAt(e.clientX,e.clientY,true);if(i===null)return;
  drag.cur=i;
  if(i!==drag.from){drag.moved=true;first=null}
  mark(drag.moved?GameCore.rect(drag.from,i,active.cols):(first!==null?GameCore.rect(first,i,active.cols):[i]));
});
board.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag;drag=null;
  try{if(board.hasPointerCapture(e.pointerId))board.releasePointerCapture(e.pointerId)}catch{}
  const end=cellAt(e.clientX,e.clientY,true);
  const i=end!==null?end:d.cur;
  if(d.moved||i!==d.from){first=null;commit(d.from,i)}
  else if(first===null){startTap(i)}
  else if(first===i){resetTouch();render()}
  else{commit(first,i)}
});
board.addEventListener('pointercancel',()=>{resetTouch();render()});
board.addEventListener('click',e=>{if(e.detail!==0||full())return;const b=e.target.closest('.cell');if(!b)return;let i=Number(b.dataset.i);cursor=i;if(first===null)startTap(i);else{commit(first,i);board.children[cursor].focus()}});
board.addEventListener('keydown',e=>{const b=e.target.closest('.cell');if(!b)return;let i=Number(b.dataset.i);let dx={ArrowRight:1,ArrowLeft:-1,ArrowDown:active.cols,ArrowUp:-active.cols}[e.key];if(dx){e.preventDefault();cursor=Math.max(0,Math.min(active.tiles.length-1,i+dx));b.tabIndex=-1;board.children[cursor].tabIndex=0;board.children[cursor].focus()}else if(e.key==='Escape'){resetTouch();render();board.children[cursor].focus()}});
$('intro').addEventListener('submit',e=>{e.preventDefault();let name=$('name').value.trim();if(!name){$('name').setCustomValidity('Digite seu nome.');$('name').reportValidity();return}state=clean({name});save();showLevel(true)});$('name').oninput=()=>$('name').setCustomValidity('');
$('playGame').addEventListener('click',()=>showLevel(true));
$('undo').onclick=()=>{if(!solved().length)return;clearTimeout(winTimer);resetTouch();let k=solved().pop();located=-1;save();render();Sons.undo();toast(active.pieces[k].word+' voltou ao tabuleiro.')};
$('hint').onclick=()=>{if(full()){clearTimeout(winTimer);if(state.idx<LEVELS.length-1)enter(state.idx+1,true);else win(false);return}
resetTouch();const d=solved(),u=usedHints(),limit=maxHints(active);
let k=(focusClue>=0&&!d.includes(focusClue)&&!u.includes(focusClue))?focusClue:active.pieces.findIndex((_,j)=>!d.includes(j)&&!u.includes(j));
if(k<0){toast('Todas as palavras restantes já estão destacadas!');return}
let bought=false;
if(u.length>=limit){
  if(state.coins<HINT_COST){toast('Precisa de '+HINT_COST+' moedas para dica extra. Passe de fase para ganhar mais!');return}
  state.coins-=HINT_COST;bought=true;
}
u.push(k);focusClue=k;located=-1;save();render();if(bought)Sons.coins();else Sons.hint();
let p=active.pieces[k];
$('board').scrollIntoView({block:'nearest',behavior:'smooth'});
if(bought)toast('🪙 -'+HINT_COST+' moedas! Dica extra da pista '+tag(p,k)+' ativada!');
else toast('💡 Dica da pista '+tag(p,k)+' destacada em dourado!')};
function modal(kind,html,close=true){clearTimeout(winTimer);if(!modalKind)returnFocus=document.activeElement;modalKind=kind;modalToken++;$('modalBody').innerHTML=html;$('closeModal').hidden=!close;$('shade').hidden=false;document.body.style.overflow='hidden';$('modal').scrollTop=0;$('modal').focus()}
function dismiss(){if(!modalKind)return false;modalKind='';modalToken++;$('shade').hidden=true;document.body.style.overflow='';if(returnFocus&&returnFocus.isConnected)returnFocus.focus({preventScroll:true});returnFocus=null;return true}
$('closeModal').onclick=dismiss;$('shade').onclick=e=>{if(e.target===$('shade'))dismiss()};
document.addEventListener('keydown',e=>{if(!modalKind)return;if(e.key==='Escape'){e.preventDefault();dismiss()}if(e.key==='Tab'){let all=Array.from($('modal').querySelectorAll('button:not(:disabled):not([hidden]),input:not(:disabled):not([hidden])'));if(!all.length)return;let a=all[0],z=all[all.length-1];if(e.shiftKey&&(document.activeElement===a||document.activeElement===$('modal'))){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}});
window.backInGame=()=>{if(modalKind)return dismiss();if(first!==null){resetTouch();render();return true}return false};
$('help').onclick=()=>modal('help','<span class="eyebrow">REGRAS DO JOGO</span><h2 id="modalTitle">Como jogar</h2><ol><li><b>Leia uma pista</b> abaixo do tabuleiro. A etiqueta (ex.: <b>A·4</b>) mostra qual é a pista e quantos quadros a palavra ocupa.</li><li><b>Feche o bloco no tabuleiro:</b> arraste de um canto ao canto oposto (ou toque nos dois cantos) formando um retângulo que contenha <b>apenas aquela etiqueta</b> e todas as letras da resposta.</li><li><b>As letras se alinham sozinhas</b> quando você acerta, e o jogo avança para a próxima fase ao completar o tabuleiro.</li><li><b>Pontos, Dicas e Moedas:</b> cada fase tem <b>1 dica grátis</b>. Fechar rápido e sem dicas rende mais pontos no <b>Ranking da Família</b> e moedas para comprar dicas extras (<b>'+HINT_COST+' moedas</b>).</li></ol>');

function renderRankModalBody(){
  const body=$('modalBody');
  const all=[myEntry(),...Object.values(state.peers)].sort((a,b)=>(b.score-a.score)||(b.cleared-a.cleared)||a.name.localeCompare(b.name,'pt-BR'));
  const isApk=hasAndroidWifi();
  body.innerHTML='<span class="eyebrow">PLACAR EM CASA</span><h2 id="modalTitle">Ranking da Família</h2>'
    +'<div class="wifiBox'+(isApk||pcBridgeOk?'':' pc')+'"><span id="wifiLabel"></span><button type="button" class="wifiSyncBtn" id="syncNowBtn">Atualizar</button></div>'
    +'<div class="rankList" id="rankList"></div>'
    +'<div class="scoreRule">⚡ <b>Pontuação:</b> termine rápido e sem usar dicas (+50 pts de bônus limpo) para subir no placar!</div>'
    +'<form class="renameRow" id="renameForm"><input type="text" id="renameInput" maxlength="24" aria-label="Seu nome no ranking"><button type="submit">Salvar nome</button></form>';
  const nPeers=Object.keys(state.peers).length;
  $('wifiLabel').textContent=isApk
    ?('🟢 Wi-Fi ativo · '+(nPeers?nPeers+' familiar(es) sincronizado(s)':'abra o jogo nos outros celulares no mesmo Wi-Fi'))
    :(pcBridgeOk?'🟢 PC conectado ao Wi-Fi da família':'💻 Modo PC · Nos celulares (APK), o ranking sincroniza direto pelo Wi-Fi de casa!');
  $('syncNowBtn').onclick=()=>{syncWifi(true);toast('Procurando celulares da família no Wi-Fi...')};
  const listEl=$('rankList');
  const medals=['🥇','🥈','🥉'];
  all.forEach((p,idx)=>{
    const isMe=p.id===state.uid;
    const card=E('div','rankCard'+(idx===0?' top1':'')+(isMe?' me':''));
    card.appendChild(E('div','rankPos',medals[idx]||(idx+1)+'º'));
    const info=E('div','rankInfo');
    const nm=E('div','rankName',p.name);
    if(isMe)nm.appendChild(E('span','rankYou','você'));
    info.appendChild(nm);
    info.appendChild(E('div','rankMeta',p.cleared+' de '+LEVELS.length+' fases concluídas · Nível '+pad(p.level)));
    card.appendChild(info);
    const pts=E('div','rankPts');
    pts.appendChild(document.createTextNode(Number(p.score).toLocaleString('pt-BR')));
    pts.appendChild(E('small','','pontos'));
    card.appendChild(pts);
    listEl.appendChild(card);
  });
  $('renameInput').value=state.name;
  $('renameForm').onsubmit=e=>{
    e.preventDefault();
    const nv=$('renameInput').value.trim();
    if(!nv)return;
    state.name=nv.slice(0,24);state.seq=(state.seq||1)+1;save();
    $('who').textContent=state.name;updateHeaderStats();syncWifi(true);renderRankModalBody();toast('Nome atualizado no Ranking!');
  };
}
function openRank(){syncWifi(true);modal('rank','');renderRankModalBody()}
$('openRank').onclick=openRank;

function openMap(){modal('map','<span class="eyebrow">SEU CADERNO DE CONQUISTAS</span><h2 id="modalTitle">Meus níveis</h2><p>'+state.cleared+' de '+LEVELS.length+' concluídos · <b>'+fmtPts(totalScore())+'</b> · <b>'+state.coins+' moedas</b></p><div id="mapRows"></div>');let rows=$('mapRows'),curEl=null;CH.forEach((name,j)=>{let start=j*PER_CH,end=Math.min(LEVELS.length,start+PER_CH);if(start>=LEVELS.length)return;let hdr=E('div','chapter-tag',pad(j+1)+' / '+name);rows.appendChild(hdr);let g=E('div','levelsGrid');for(let i=start;i<end;i++){let b=E('button','mapCell'+(i===state.idx?' current':''));b.disabled=i>state.cleared;b.innerHTML=pad(i+1)+(b.disabled?icon('lock'):i<state.cleared?icon('check'):'');b.setAttribute('aria-label','Nível '+(i+1)+', '+LEVELS[i].title+(b.disabled?', bloqueado':i<state.cleared?', concluído ('+(state.best[i]||0)+' pts)':'' ));b.onclick=()=>enter(i,true);if(i===state.idx)curEl=hdr;g.appendChild(b)}rows.appendChild(g)});if(curEl)setTimeout(()=>curEl.scrollIntoView({block:'start'}),20)}
function enter(i,replay){clearTimeout(winTimer);dismiss();if(replay&&state.boards[i].length===LEVELS[i].pieces.length){state.boards[i]=[];state.hints[i]=[];state.elapsed[i]=0}state.idx=i;save();showLevel(true)}
$('openMap').onclick=openMap;
function win(animate){if(!full())return;const last=state.idx===LEVELS.length-1;modal('win','<div class="seal" id="seal">'+icon('spark')+'</div><span class="eyebrow">NÍVEL '+pad(state.idx+1)+' CONCLUÍDO</span><h2 id="modalTitle">'+(last?'Todos os cadernos completos!':'Tudo se encaixou!')+'</h2><p id="winText"></p><div class="winWords" id="winWords"></div><button class="primary" id="next">'+(last?'Ver Ranking da Família':'Ir para o nível '+pad(state.idx+2))+icon('arrow')+'</button><button class="secondary" id="repeat">Jogar este nível de novo</button>');
$('winText').textContent=last?state.name+', você completou todos os '+LEVELS.length+' tabuleiros com '+fmtPts(totalScore())+'!':state.name+', você fechou este tabuleiro. O próximo desafio é “'+LEVELS[state.idx+1].title+'”.';active.pieces.forEach((p,k)=>{let el=E('span','tag',p.word);paint(el,k);$('winWords').appendChild(el)});$('next').onclick=last?openRank:()=>enter(state.idx+1,true);$('repeat').onclick=()=>enter(state.idx,true);
if(animate)burstOn($('seal'))}
// Handle a deliberate control tap even when WebView suppresses its synthetic click after a board drag.
let controlTap=null;
document.addEventListener('touchstart',e=>{let t=e.touches[0],b=e.target.closest&&e.target.closest('button:not(.cell),.clue:not(.found)');controlTap=e.touches.length===1&&b&&!b.disabled?{b,x:t.clientX,y:t.clientY,id:t.identifier}:null},{passive:true});
document.addEventListener('touchcancel',()=>{controlTap=null},{passive:true});
document.addEventListener('touchmove',e=>{if(!controlTap)return;let t=e.touches[0];if(!t||e.touches.length!==1||Math.hypot(t.clientX-controlTap.x,t.clientY-controlTap.y)>12)controlTap=null},{passive:true});
document.addEventListener('touchend',e=>{let a=controlTap;controlTap=null;if(!a||!e.cancelable)return;let t=e.changedTouches[0];if(!t||t.identifier!==a.id||Math.hypot(t.clientX-a.x,t.clientY-a.y)>12)return;let end=document.elementFromPoint(t.clientX,t.clientY);if(!end||!a.b.contains(end)||a.b.disabled)return;e.preventDefault();a.b.click()},{passive:false});
const paintSound=()=>{$('soundBtn').textContent=Sons.on?'🔊':'🔇';$('soundBtn').setAttribute('aria-pressed',String(Sons.on))};
$('soundBtn').onclick=()=>{Sons.toggle();paintSound();toast(Sons.on?'🔊 Som ligado':'🔇 Som desligado',1300)};paintSound();
document.addEventListener('pointerdown',()=>Sons.unlock(),{once:true,capture:true});
window.onUpdateReady=version=>{
  if(!Number.isInteger(version)||version<1)return;
  if(modalKind){toast('A atualização v'+version+' está pronta. Feche e abra o jogo para aplicar.',4000);return}
  modal('update','<span class="eyebrow">ATUALIZAÇÃO DISPONÍVEL</span><h2 id="modalTitle">Versão v'+version+' pronta</h2><p>A atualização foi baixada. Quer recarregar o jogo agora? Seu progresso será salvo.</p><button class="primary" type="button" id="applyUpdateNow">Atualizar agora '+icon('arrow')+'</button><button class="secondary" type="button" id="updateLater">Depois</button>');
  $('applyUpdateNow').onclick=()=>{
    if(state)save();
    const bridge=window.EncaixeWifi;
    if(bridge&&typeof bridge.applyUpdate==='function')bridge.applyUpdate();
    else{dismiss();toast('A atualização será aplicada na próxima vez que abrir o jogo.',4000)}
  };
  $('updateLater').onclick=()=>{dismiss();toast('A atualização será aplicada na próxima abertura.',3500)};
};
if(state)showHome();
})();
