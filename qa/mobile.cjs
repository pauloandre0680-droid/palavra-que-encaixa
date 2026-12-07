const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),cache='E:/AI/caches/builds/palavra-android',tmp=fs.mkdtempSync(path.join(cache,'qa-edge-')),shots=path.join(tmp,'capas');fs.mkdirSync(shots,{recursive:true});
const levels=JSON.parse(fs.readFileSync(path.join(root,'src','levels.json'),'utf8')),edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',sleep=ms=>new Promise(r=>setTimeout(r,ms));
const env={...process.env,TEMP:path.join(cache,'tmp'),TMP:path.join(cache,'tmp')};
const proc=spawn(edge,['--headless=new','--disable-gpu','--disable-extensions','--disable-sync','--no-first-run','--disable-background-networking','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+tmp,'about:blank'],{env,windowsHide:true,stdio:'ignore'});let ws,cdp;
(async()=>{
let port;for(let i=0;i<140;i++){await sleep(150);try{port=fs.readFileSync(path.join(tmp,'DevToolsActivePort'),'utf8').split(/\s/)[0];break}catch{}}
assert(port,'inicialização do navegador');let list=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json(),page=list.find(x=>x.type==='page');ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no});let seq=0,jobs=new Map(),errors=[];ws.onmessage=e=>{let d=JSON.parse(e.data);if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.text);let cb=jobs.get(d.id);if(cb){jobs.delete(d.id);if(d.error)cb[1](Error(d.error.message));else cb[0](d.result)}};
cdp=(method,params={})=>new Promise((ok,no)=>{let id=++seq;jobs.set(id,[ok,no]);ws.send(JSON.stringify({id,method,params}))});
const ev=async expression=>{let r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
const wait=async(ex,max=180)=>{for(let j=0;j<max;j++){if(await ev(ex))return;await sleep(35)}console.log(await ev('({level:document.querySelector("#levelNo")?.textContent,modal:document.querySelector("#modalTitle")?.textContent,hidden:document.querySelector("#shade")?.hidden})'));await snap("falha");throw Error('Esperado: '+ex)};
const layout=async(w,h)=>{await cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,mobile:true,deviceScaleFactor:1});await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1})};
const pos=async(selector,scroll=true)=>{let r=await ev('(()=>{let b=document.querySelector('+JSON.stringify(selector)+');if(!b)throw Error("Elemento ausente: "+'+JSON.stringify(selector)+');'+(scroll?'b.scrollIntoView({block:"nearest"});':'')+'let r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');return r};
const touch=(type,p)=>cdp('Input.dispatchTouchEvent',{type,touchPoints:p?[{...p,id:1}]:[]});
const tap=async(sel)=>{await sleep(120);let p=await pos(sel);await sleep(50);p=await pos(sel,false);await touch('touchStart',p);await sleep(35);await touch('touchEnd');await sleep(140)};
const cell=i=>'#board [data-i="'+i+'"]';
const drag=async(a,b)=>{await ev('document.getElementById("board").scrollIntoView({block:"center"})');let x=await pos(cell(a),false),y=await pos(cell(b),false);await touch('touchStart',x);await touch('touchMove',{x:(x.x+y.x)/2,y:(x.y+y.y)/2});await touch('touchMove',y);await touch('touchEnd')};
const snap=async(f)=>{let d=await cdp('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(shots,f+'.png'),Buffer.from(d.data,'base64'))};

await cdp('Page.enable');await cdp('Runtime.enable');await layout(390,844);
await cdp('Page.navigate',{url:pathToFileURL(path.join(root,'entrega','Palavra-que-Encaixa.html')).href});
await wait('document.getElementById("intro")!=null && document.readyState==="complete"');
await snap('01-boas-vindas');
await tap('#name');await cdp('Input.insertText',{text:'Ana'});await tap('#intro button');
await wait('document.querySelector("#who").textContent==="Ana"');
await ev('window.EncaixeWifi={applyUpdate:()=>{window.__appliedRemoteUpdate=true}};window.onUpdateReady(15)');
await wait('!document.getElementById("shade").hidden && document.getElementById("modalTitle").textContent==="Versão v15 pronta"');
assert.equal(await ev('document.getElementById("applyUpdateNow").textContent.includes("Atualizar agora")'),true);
await tap('#updateLater');
assert.equal(await ev('document.getElementById("shade").hidden'),true);
await ev('window.onUpdateReady(15)');
await tap('#applyUpdateNow');
assert.equal(await ev('window.__appliedRemoteUpdate'),true);
await tap('#closeModal');
await ev('window.scrollTo(0,0)');await snap('02-primeira-fase');

// Verify scrambled letters initially: L, S, O at [0, 3, 6]
assert.equal(await ev('[0,3,6].map(i=>document.querySelector(\'#board [data-i="\'+i+\'"] .letter\').textContent).join("")'),'LSO');
await drag(0,6);
await wait('document.querySelectorAll(".clue.found").length===1');
// Verify letters automatically aligned to S, O, L!
assert.equal(await ev('[0,3,6].map(i=>document.querySelector(\'#board [data-i="\'+i+\'"] .letter\').textContent).join("")'),'SOL');

// Undo restores scrambled L, S, O
await tap('#undo');
await wait('document.querySelectorAll(".clue.found").length===0');
assert.equal(await ev('[0,3,6].map(i=>document.querySelector(\'#board [data-i="\'+i+\'"] .letter\').textContent).join("")'),'LSO');

// Tap clue locates tag cell (.located) without spending a hint
await tap('#clues .clue:nth-child(2)');
assert.equal(await ev('document.querySelectorAll(".located").length'),1);
assert.equal(await ev('document.querySelector("#coinVal").textContent'),'30');

// Spend the 1 free hint of level 1 (3 words => limit 1): highlights 4-cell rectangle of GATO, switches button to Buy Mode (25 moedas)!
await tap('#hint');
assert.equal(await ev('document.querySelectorAll(".hinted").length'),4);
assert.equal(await ev('document.querySelector("#hint").classList.contains("buyMode")'),true);
assert.equal(await ev('document.querySelector("#coinVal").textContent'),'30');
await ev('window.scrollTo(0,0)');await snap('02b-dica-destaque');

// Buy +1 extra hint with 25 coins -> coins go 30 -> 5, 2nd word also highlights, button disables (only 5 coins left < 25)!
await tap('#hint');
assert.equal(await ev('document.querySelector("#coinVal").textContent'),'5');
assert(await ev('document.querySelectorAll(".hinted").length')>=6);
assert.equal(await ev('document.querySelector("#hint").disabled'),true);

// Partial reload check: coins, hint limit, and partial board stay saved
await drag(0,6);
await cdp('Page.reload');
await wait('!document.getElementById("home").hidden && !document.getElementById("resumeActions").hidden && document.getElementById("intro").hidden && document.getElementById("play").hidden');
assert.equal(await ev('document.getElementById("resumeMessage").textContent'),'Olá, Ana! Você parou na fase 01.');
await tap('#playGame');
await wait('document.getElementById("who")?.textContent==="Ana" && document.querySelectorAll(".clue.found").length===1');
assert.equal(await ev('document.querySelector("#coinVal").textContent'),'5');
assert.equal(await ev('document.querySelector("#hint").disabled'),true);

// Finish level 1 and verify AUTO-ADVANCE to level 2 without clicking any modal!
for(let j=1;j<levels[0].pieces.length;j++){
  let a=levels[0].pieces[j].cells;
  await drag(a[0],a[a.length-1]);
  await sleep(60);
}
await sleep(250);await snap('03-palavras-alinhadas');
// Wait for automatic transition to level 02 (no tap on #next!)
await wait('document.getElementById("levelNo").textContent==="02" && document.getElementById("shade").hidden',220);

// Finish level 2 and verify AUTO-ADVANCE to level 03 (4x4 = 16 quadros!)
for(let j=0;j<levels[1].pieces.length;j++){
  let a=levels[1].pieces[j].cells;
  await drag(a[0],a[a.length-1]);
  await sleep(60);
}
await wait('document.getElementById("levelNo").textContent==="03" && document.querySelectorAll("#board .cell").length===16',220);
await ev('window.scrollTo(0,0)');await snap('04-fase-16-quadros');

// Test map with 120 levels and verify speed points AND earned coins!
const scoreAfter2=await ev('Number(document.querySelector("#myScore").textContent.replace(/\\D/g,""))');
assert(scoreAfter2>=450,'pontos ganhos com bônus de velocidade: '+scoreAfter2);
const coinsAfter2=await ev('Number(document.querySelector("#coinVal").textContent)');
assert(coinsAfter2>=30,'moedas ganhas ao passar as fases 1 e 2: '+coinsAfter2);

// Simulate Wi-Fi sync from Pai & Filha and verify 3-player Family Ranking modal!
await ev('window.onLanSync(JSON.stringify({encaixe:3,req:0,list:[{id:"p_pai",name:"Pai",score:1420,cleared:5,level:6,seq:3},{id:"p_filha",name:"Filha",score:980,cleared:3,level:4,seq:2}]}))');
assert.equal(await ev('document.querySelector("#peerCount").textContent'),'3');
await tap('#openRank');
await wait('!document.getElementById("shade").hidden && document.querySelectorAll(".rankCard").length===3');
assert.equal(await ev('document.querySelector(".rankCard.top1 .rankName").textContent'),'Pai');
await snap('07-ranking-familia');
await tap('#closeModal');

await tap('#openMap');
await wait('!document.getElementById("shade").hidden');
assert.equal(await ev('document.querySelectorAll(".mapCell").length'),120);
assert.equal(await ev('document.querySelectorAll(".mapCell:disabled").length'),117);
await tap('#closeModal');

// Test 8x8 (64 quadros) level 120 at both 320px narrow mobile and 1000px desktop, plus final win!
await ev('(()=>{let s=JSON.parse(localStorage.getItem("br.clube.encaixe.perfil.v1"));s.cleared=119;s.idx=119;localStorage.setItem("br.clube.encaixe.perfil.v1",JSON.stringify(s));location.reload()})()');
await wait('!document.getElementById("home").hidden && !document.getElementById("resumeActions").hidden && document.getElementById("play").hidden');
await tap('#playGame');
await wait('document.getElementById("levelNo")?.textContent==="120" && document.querySelectorAll("#board .cell").length===64');
await layout(320,700);await sleep(120);
assert(await ev('document.documentElement.scrollWidth<=window.innerWidth'),'sem estouro horizontal em 8x8 a 320px');
await snap('05-tabuleiro-64-quadros-mobile');

await layout(390,844);await sleep(100);
for(let j=0;j<levels[119].pieces.length;j++){
  let a=levels[119].pieces[j].cells;
  await drag(a[0],a[a.length-1]);
  await sleep(50);
}
await wait('!document.getElementById("shade").hidden && !!document.getElementById("next")');
await layout(1000,820);await tap('#closeModal');await ev('window.scrollTo(0,0)');
await snap('06-tabuleiro-64-quadros-desktop');
assert.deepEqual(errors,[]);
console.log('OK: alinhamento automático das letras, avanço automático sem modal, mapa de 120 fases, tabuleiro 8x8 (64 quadros) a 320px sem estouro e conclusão da fase 120.');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(async()=>{try{if(cdp)await Promise.race([cdp('Browser.close'),sleep(700)])}catch{}if(ws)ws.close();proc.kill();await sleep(250);try{fs.rmSync(tmp,{recursive:true,force:true})}catch{}});
