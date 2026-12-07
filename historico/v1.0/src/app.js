(()=>{
'use strict';
const $=id=>document.getElementById(id), E=(tag,cls,txt)=>{let el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el};
const icon=k=>'<svg aria-hidden="true"><use href="#i-'+k+'"/></svg>',pad=n=>String(n).padStart(2,'0');
const CH=['Primeiros passos','Olhar atento','Mente curiosa','Mestre do encaixe'];
const colors=[['#f6d991','#624511'],['#c8e2bd','#315737'],['#cee4e8','#325b67'],['#f5d0bb','#754b39'],['#dcd6ed','#554b71'],['#efe4b9','#63572a'],['#c8e4d9','#315f50'],['#f1d3da','#764652'],['#d6dfbd','#465b33']];
const paint=(el,k)=>{el.style.setProperty('--bg',colors[k%colors.length][0]);el.style.setProperty('--fg',colors[k%colors.length][1])};
const tag=(p,k)=>String.fromCharCode(65+k)+'·'+p.word.length;
const KEY='br.clube.encaixe.perfil.v1';let state=null,active=null,drag=null,first=null,cursor=0,hinted=[],hintStep=0,modalKind='',returnFocus=null,timer=0,winTimer=0,modalToken=0;
function clean(o){if(!o||typeof o.name!=='string'||!o.name.trim())return null;let s={name:o.name.trim().slice(0,24),cleared:Number.isInteger(o.cleared)?Math.min(LEVELS.length,Math.max(0,o.cleared)):0,idx:0,boards:{}};s.idx=Number.isInteger(o.idx)?Math.max(0,Math.min(LEVELS.length-1,s.cleared,o.idx)):0;LEVELS.forEach((l,i)=>{let a=o.boards&&o.boards[i];s.boards[i]=Array.isArray(a)?Array.from(new Set(a.filter(k=>Number.isInteger(k)&&k>=0&&k<l.pieces.length))):[]});return s}
try{state=clean(JSON.parse(localStorage.getItem(KEY)))}catch(e){$('storage').hidden=false}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){$('storage').hidden=false}}
const solved=()=>state.boards[state.idx],full=()=>solved().length===active.pieces.length;
function toast(msg){let t=$('toast');clearTimeout(timer);t.textContent=msg;t.classList.add('show');timer=setTimeout(()=>t.classList.remove('show'),2700)}
function resetTouch(){drag=null;first=null;document.querySelectorAll('.selecting').forEach(el=>el.classList.remove('selecting'))}
function showLevel(scroll){active=LEVELS[state.idx];resetTouch();hinted=[];hintStep=0;cursor=0;clearTimeout(winTimer);
$('home').hidden=true;$('play').hidden=false;$('who').textContent=state.name;
$('chapter').textContent='CADERNO '+pad(1+Math.floor(state.idx/4))+' / '+CH[Math.floor(state.idx/4)].toUpperCase();$('levelTitle').textContent=active.title;$('levelNo').textContent=pad(state.idx+1);
$('dims').textContent=active.rows+' × '+active.cols+' casas';if(scroll)window.scrollTo(0,0);render();if(full())winTimer=setTimeout(()=>win(false),120)}
function render(newly){let l=active,d=solved(),cells=$('board');cells.innerHTML='';cells.style.setProperty('--n',l.cols);cells.style.setProperty('--bw',Math.min(408,l.cols*73)+'px');cells.style.setProperty('--letter',(l.cols<=4?32:l.cols===5?28:25)+'px');
let coaching=state.idx===0&&d.length===0;
l.tiles.forEach((letter,i)=>{let b=E('button','cell');b.type='button';b.dataset.i=i;b.tabIndex=i===cursor?0:-1;let k=l.pieces.findIndex(p=>p.at===i),who=d.find(j=>l.pieces[j].cells.includes(i));
if(k>=0){paint(b,k);b.appendChild(E('small','',tag(l.pieces[k],k)))}
if(who!==undefined){paint(b,who);b.classList.add('solved');if(who===newly)b.classList.add('pop')}
if(hinted.includes(i))b.classList.add('hinted');if(coaching&&(i===0||i===6))b.classList.add('coach');
b.appendChild(E('span','letter',letter));b.setAttribute('aria-label','Linha '+(1+Math.floor(i/l.cols))+', coluna '+(1+i%l.cols)+': '+letter+(k<0?'':', pista '+tag(l.pieces[k],k))+(who===undefined?'':', encaixada'));cells.appendChild(b)});
$('count').textContent=d.length+' de '+l.pieces.length;$('undo').disabled=!d.length;
$('track').innerHTML='';LEVELS.forEach((_,i)=>$('track').appendChild(E('i',i===state.idx?'now':i<state.cleared?'past':'')));$('track').setAttribute('aria-label',state.cleared+' de '+LEVELS.length+' níveis concluídos');
$('clues').innerHTML='';l.pieces.forEach((p,k)=>{let found=d.includes(k),row=E('div','clue'+(found?' found':'')),badge=E('span','tag',tag(p,k)),desc=E('span');paint(badge,k);row.appendChild(badge);if(found){let word=E('strong','word');word.innerHTML=icon('check');word.firstChild.setAttribute('class','miniCheck');word.appendChild(document.createTextNode(p.word+' · '));desc.appendChild(word)}desc.appendChild(document.createTextNode(p.clue));row.appendChild(desc);$('clues').appendChild(row)});
$('guide').textContent=full()?'Tabuleiro completo. Todas as palavras encontraram seu lugar.':coaching?'Primeiro encaixe: na coluna da esquerda, arraste do L até o O. As letras L, S e O formam SOL.':('Arraste entre dois cantos ou toque em um canto e depois no outro. '+(state.idx===0?'A etiqueta B·4 pede quatro casas.':'Cada bloco leva uma só etiqueta.'));
$('hint').innerHTML=full()?icon('spark')+' Ver conquista':icon('bulb')+' Pedir uma dica'}
function mark(ids){const set=new Set(ids);Array.from($('board').children).forEach((b,i)=>b.classList.toggle('selecting',set.has(i)))}
function startTap(i){first=i;mark([i]);$('guide').textContent='Primeiro canto marcado. Toque agora no canto oposto do retângulo.'}
function commit(a,b){let ids=GameCore.rect(a,b,active.cols);resetTouch();let res=GameCore.check(active,ids,solved());if(res.k===undefined){render();$('guide').textContent=res.msg;toast(res.msg);return}
solved().push(res.k);hintStep=0;hinted=[];if(full())state.cleared=Math.max(state.cleared,state.idx+1);save();render(res.k);
if(full()){clearTimeout(timer);$('toast').classList.remove('show');winTimer=setTimeout(()=>win(true),440)}else toast(active.pieces[res.k].word+' encaixou!')}
function atPoint(x,y){let el=document.elementFromPoint(x,y);if(!el)return null;el=el.closest('.cell');return el&&el.parentNode===$('board')?Number(el.dataset.i):null}
let board=$('board');
board.addEventListener('pointerdown',e=>{if(e.button!==0||drag||!e.isPrimary||full())return;const i=atPoint(e.clientX,e.clientY);if(i===null)return;e.preventDefault();drag={id:e.pointerId,a:first===null?i:first,from:i,pending:first!==null};board.setPointerCapture(e.pointerId);mark(GameCore.rect(drag.a,i,active.cols))});
board.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;let i=atPoint(e.clientX,e.clientY);mark(i===null?[]:GameCore.rect(drag.a,i,active.cols))});
board.addEventListener('pointerup',e=>{if(!drag||e.pointerId!==drag.id)return;let d=drag,i=atPoint(e.clientX,e.clientY);drag=null;if(board.hasPointerCapture(e.pointerId))board.releasePointerCapture(e.pointerId);
if(i===null){resetTouch();render();return}if(!d.pending&&d.from===i)startTap(i);else commit(d.a,i)});
board.addEventListener('pointercancel',()=>{resetTouch();render()});
board.addEventListener('click',e=>{if(e.detail!==0||full())return;const b=e.target.closest('.cell');if(!b)return;let i=Number(b.dataset.i);cursor=i;if(first===null)startTap(i);else{commit(first,i);board.children[cursor].focus()}});
board.addEventListener('keydown',e=>{const b=e.target.closest('.cell');if(!b)return;let i=Number(b.dataset.i);let dx={ArrowRight:1,ArrowLeft:-1,ArrowDown:active.cols,ArrowUp:-active.cols}[e.key];if(dx){e.preventDefault();cursor=Math.max(0,Math.min(active.tiles.length-1,i+dx));b.tabIndex=-1;board.children[cursor].tabIndex=0;board.children[cursor].focus()}else if(e.key==='Escape'){resetTouch();render();board.children[cursor].focus()}});
$('intro').addEventListener('submit',e=>{e.preventDefault();let name=$('name').value.trim();if(!name){$('name').setCustomValidity('Escreva seu nome ou apelido.');$('name').reportValidity();return}state=clean({name});save();showLevel(true)});$('name').oninput=()=>$('name').setCustomValidity('');
$('undo').onclick=()=>{if(!solved().length)return;clearTimeout(winTimer);resetTouch();let k=solved().pop();hinted=[];hintStep=0;save();render();toast(active.pieces[k].word+' voltou ao tabuleiro.')};
$('hint').onclick=()=>{if(full()){win(false);return}resetTouch();let k=active.pieces.findIndex((p,j)=>!solved().includes(j)),p=active.pieces[k];hintStep++;hinted=hintStep===1?[p.at]:p.cells;render();$('guide').textContent=hintStep===1?'Pista '+tag(p,k)+': começa com '+p.word[0]+' e tem '+p.word.length+' letras. A casa da etiqueta está marcada.':'Pista '+tag(p,k)+': o contorno pontilhado mostra onde essa palavra cabe. Marque os dois cantos.'};
function modal(kind,html,close=true){clearTimeout(winTimer);if(!modalKind)returnFocus=document.activeElement;modalKind=kind;modalToken++;$('modalBody').innerHTML=html;$('closeModal').hidden=!close;$('shade').hidden=false;document.body.style.overflow='hidden';$('modal').scrollTop=0;$('modal').focus()}
function dismiss(){if(!modalKind)return false;modalKind='';modalToken++;$('shade').hidden=true;document.body.style.overflow='';if(returnFocus&&returnFocus.isConnected)returnFocus.focus({preventScroll:true});returnFocus=null;return true}
$('closeModal').onclick=dismiss;$('shade').onclick=e=>{if(e.target===$('shade'))dismiss()};
document.addEventListener('keydown',e=>{if(!modalKind)return;if(e.key==='Escape'){e.preventDefault();dismiss()}if(e.key==='Tab'){let all=Array.from($('modal').querySelectorAll('button:not(:disabled):not([hidden])'));if(!all.length)return;let a=all[0],z=all[all.length-1];if(e.shiftKey&&(document.activeElement===a||document.activeElement===$('modal'))){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}});
window.backInGame=()=>{if(modalKind)return dismiss();if(first!==null){resetTouch();render();return true}return false};
$('help').onclick=()=>modal('help','<span class="eyebrow">GUIA DE BOLSO</span><h2 id="modalTitle">Como encaixar</h2><ol><li>Leia uma pista. Na etiqueta <b>A·3</b>, A identifica a pista e 3 é o número de casas.</li><li>Encontre um retângulo com essa etiqueta e com as letras da resposta. Elas podem estar fora de ordem.</li><li>Arraste de um canto ao canto oposto, ou toque nos dois cantos. Cada bloco aceita só uma etiqueta.</li><li>Cubra o tabuleiro para subir de nível. Você pode pedir dicas e desfazer sem perder pontos.</li></ol>');
function openMap(){modal('map','<span class="eyebrow">SEU CADERNO DE CONQUISTAS</span><h2 id="modalTitle">Meus níveis</h2><p>'+state.cleared+' de 16 concluídos. Os níveis abrem em sequência.</p><div id="mapRows"></div>');let rows=$('mapRows');CH.forEach((name,j)=>{rows.appendChild(E('div','chapter-tag',pad(j+1)+' / '+name));let g=E('div','levelsGrid');for(let i=j*4;i<j*4+4;i++){let b=E('button','mapCell'+(i===state.idx?' current':''));b.disabled=i>state.cleared;b.innerHTML=pad(i+1)+(b.disabled?icon('lock'):i<state.cleared?icon('check'):'');b.setAttribute('aria-label','Nível '+(i+1)+', '+LEVELS[i].title+(b.disabled?', bloqueado':i<state.cleared?', concluído':''));b.onclick=()=>enter(i,true);g.appendChild(b)}rows.appendChild(g)})}
function enter(i,replay){dismiss();if(replay&&state.boards[i].length===LEVELS[i].pieces.length)state.boards[i]=[];state.idx=i;save();showLevel(true)}
$('openMap').onclick=openMap;
function win(animate){if(!full())return;const last=state.idx===LEVELS.length-1;modal('win','<div class="seal" id="seal">'+icon('spark')+'</div><span class="eyebrow">NÍVEL '+pad(state.idx+1)+' CONCLUÍDO</span><h2 id="modalTitle">'+(last?'Caderno completo!':'Tudo se encaixou!')+'</h2><p id="winText"></p><div class="winWords" id="winWords"></div><button class="primary" id="next">'+(last?'Explorar meus níveis':'Ir para o nível '+pad(state.idx+2))+icon('arrow')+'</button><button class="secondary" id="repeat">Jogar este nível de novo</button>');
$('winText').textContent=last?state.name+', você completou os 16 tabuleiros. Todos os níveis estão livres para jogar de novo.':state.name+', você fechou este tabuleiro. O próximo desafio é “'+LEVELS[state.idx+1].title+'”.';active.pieces.forEach((p,k)=>{let el=E('span','tag',p.word);paint(el,k);$('winWords').appendChild(el)});$('next').onclick=last?openMap:()=>enter(state.idx+1,true);$('repeat').onclick=()=>enter(state.idx,true);
if(animate){for(let i=0;i<14;i++){let el=E('i','confetti'),a=i*2.4;el.style.setProperty('--x',Math.cos(a)*(35+i*2)+'px');el.style.setProperty('--y',Math.sin(a)*46-8+'px');el.style.setProperty('--c',['#d4a34e','#669276','#b58a92'][i%3]);$('seal').appendChild(el)}}}
// Handle a deliberate control tap even when WebView suppresses its synthetic click after a board drag.
let controlTap=null;
document.addEventListener('touchstart',e=>{let t=e.touches[0],b=e.target.closest&&e.target.closest('button:not(.cell)');controlTap=e.touches.length===1&&b&&!b.disabled?{b,x:t.clientX,y:t.clientY,id:t.identifier}:null},{passive:true});
document.addEventListener('touchcancel',()=>{controlTap=null},{passive:true});
document.addEventListener('touchmove',e=>{if(!controlTap)return;let t=e.touches[0];if(!t||e.touches.length!==1||Math.hypot(t.clientX-controlTap.x,t.clientY-controlTap.y)>12)controlTap=null},{passive:true});
document.addEventListener('touchend',e=>{let a=controlTap;controlTap=null;if(!a||!e.cancelable)return;let t=e.changedTouches[0];if(!t||t.identifier!==a.id||Math.hypot(t.clientX-a.x,t.clientY-a.y)>12)return;let end=document.elementFromPoint(t.clientX,t.clientY);if(!end||!a.b.contains(end)||a.b.disabled)return;e.preventDefault();a.b.click()},{passive:false});
if(state)showLevel(false);
})();
