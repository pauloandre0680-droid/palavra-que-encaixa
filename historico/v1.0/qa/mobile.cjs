const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),cache='E:/AI/caches/builds/palavra-android',tmp=fs.mkdtempSync(path.join(cache,'qa-edge-')),shots=path.join(root,'qa','capas');fs.mkdirSync(shots,{recursive:true});
const levels=JSON.parse(fs.readFileSync(path.join(root,'src','levels.json'),'utf8')),edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',sleep=ms=>new Promise(r=>setTimeout(r,ms));
const env={...process.env,TEMP:path.join(cache,'tmp'),TMP:path.join(cache,'tmp')};
const proc=spawn(edge,['--headless=new','--disable-gpu','--disable-extensions','--disable-sync','--no-first-run','--disable-background-networking','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+tmp,'about:blank'],{env,windowsHide:true,stdio:'ignore'});let ws,cdp;
(async()=>{
let port;for(let i=0;i<140;i++){await sleep(150);try{port=fs.readFileSync(path.join(tmp,'DevToolsActivePort'),'utf8').split(/\s/)[0];break}catch{}}
assert(port,'inicialização do navegador');let list=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json(),page=list.find(x=>x.type==='page');ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no});let seq=0,jobs=new Map(),errors=[];ws.onmessage=e=>{let d=JSON.parse(e.data);if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.text);let cb=jobs.get(d.id);if(cb){jobs.delete(d.id);if(d.error)cb[1](Error(d.error.message));else cb[0](d.result)}};
cdp=(method,params={})=>new Promise((ok,no)=>{let id=++seq;jobs.set(id,[ok,no]);ws.send(JSON.stringify({id,method,params}))});
const ev=async expression=>{let r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
const wait=async(ex)=>{for(let j=0;j<150;j++){if(await ev(ex))return;await sleep(35)}console.log(await ev('({level:document.querySelector("#levelNo")?.textContent,modal:document.querySelector("#modalTitle")?.textContent,hidden:document.querySelector("#shade")?.hidden, events:window.QAlog,scale:visualViewport.scale,offset:visualViewport.offsetTop})'));await snap("falha");throw Error('Esperado: '+ex)};
const layout=async(w,h)=>{await cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,mobile:true,deviceScaleFactor:1});await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1})};
const pos=async(selector,scroll=true)=>{let r=await ev('(()=>{let b=document.querySelector('+JSON.stringify(selector)+');if(!b)throw Error("Elemento ausente");'+(scroll?'b.scrollIntoView({block:"nearest"});':'')+'let r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');return r};
const touch=(type,p)=>cdp('Input.dispatchTouchEvent',{type,touchPoints:p?[{...p,id:1}]:[]});
const tap=async(sel)=>{await sleep(150);let p=await pos(sel);await sleep(60);p=await pos(sel,false);await touch('touchStart',p);await sleep(40);await touch('touchEnd');await sleep(180);};
const cell=i=>'#board [data-i="'+i+'"]';
const drag=async(a,b)=>{await ev('document.getElementById("board").scrollIntoView({block:"center"})');let x=await pos(cell(a),false),y=await pos(cell(b),false);await touch('touchStart',x);await touch('touchMove',{x:(x.x+y.x)/2,y:(x.y+y.y)/2});await touch('touchMove',y);await touch('touchEnd')};
const snap=async(f)=>{let d=await cdp('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(shots,f+'.png'),Buffer.from(d.data,'base64'))};
await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"window.QAlog=[]; for(const type of ['pointerup','click']) document.addEventListener(type,e=>{window.QAlog.push([type,e.target.id||e.target.parentElement.id,e.clientX,e.clientY]);if(window.QAlog.length>12)window.QAlog.shift()},true);"});await cdp('Page.enable');await cdp('Runtime.enable');await layout(390,844);await cdp('Page.navigate',{url:pathToFileURL(path.join(root,'entrega','Palavra-que-Encaixa.html')).href});await wait('document.getElementById("intro")!=null && document.readyState==="complete"');
await snap('01-boas-vindas');await tap('#name');await cdp('Input.insertText',{text:'Ana'});await tap('#intro button');await wait('document.querySelector("#who").textContent==="Ana"');await ev('window.scrollTo(0,0)');await snap('02-primeira-fase');
await tap(cell(0));await tap(cell(1));assert.equal(await ev('document.querySelectorAll(".clue.found").length'),0);
await tap('#help');await wait('!document.getElementById("shade").hidden');await tap('#closeModal');
await tap('#hint');assert(await ev('document.querySelectorAll(".hinted").length===1'));await drag(0,6);assert.equal(await ev('document.querySelectorAll(".clue.found").length'),1);
await tap('#undo');await wait('document.querySelectorAll(".clue.found").length===0');assert.equal(await ev('document.querySelectorAll(".clue.found").length'),0);
await tap(cell(0));await tap(cell(6));await cdp('Page.reload');await wait('document.getElementById("who")?.textContent==="Ana" && document.querySelectorAll(".clue.found").length===1');console.log('OK: nome, toque em dois cantos, arraste, erro, ajuda, dica, desfazer e retomada parcial após recarregar.');
for(let n=0;n<levels.length;n++){
 let l=levels[n];if(n===1){await tap('#openMap');assert.equal(await ev('document.querySelectorAll(".mapCell:disabled").length'),14);await tap('#closeModal')}
 for(let j=n===0?1:0;j<l.pieces.length;j++){let a=l.pieces[j].cells;await drag(a[0],a[a.length-1]);assert.equal(await ev('document.querySelectorAll(".clue.found").length'),j+1,'nível '+(n+1)+' peça '+j)}
 await wait('!document.getElementById("shade").hidden && !!document.getElementById("next")');await sleep(300);if(n===0){await sleep(160);await snap('03-conquista')}
 if(n===14){await layout(320,700)}
 if(n!==15){await tap('#next');await wait('document.getElementById("levelNo").textContent==="'+String(n+2).padStart(2,'0')+'"');assert(await ev('document.documentElement.scrollWidth<=window.innerWidth'),'sem estouro horizontal')}
}
await tap('#next');assert.equal(await ev('document.querySelectorAll(".mapCell:disabled").length'),0);await tap('.mapCell');await wait('document.getElementById("levelNo").textContent==="01"');assert.equal(await ev('document.querySelectorAll(".clue.found").length'),0);
await layout(1000,800);await ev('window.scrollTo(0,0)');await snap('04-tabuleiro-desktop');assert.deepEqual(errors,[]);console.log('OK: 16 níveis concluídos por toque; desbloqueios, conclusão final e rejogar; sem estouro a 320 px; sem exceções do navegador.');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(async()=>{try{if(cdp)await Promise.race([cdp('Browser.close'),sleep(700)])}catch{}if(ws)ws.close();proc.kill();});
