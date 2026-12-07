const Sons=(()=>{
'use strict';
const KEY='br.clube.encaixe.som';
let ctx=null,master=null,on=true;
try{on=localStorage.getItem(KEY)!=='0'}catch(e){}
function ac(){
  if(!on)return null;
  try{
    if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ctx=new C();master=ctx.createGain();master.gain.value=.55;master.connect(ctx.destination)}
    if(ctx.state==='suspended')ctx.resume();
    return ctx;
  }catch(e){return null}
}
// nota suave tipo marimba/sininho
function tone(freq,start,dur,{type='sine',vol=.32,attack=.008,bend=0}={}){
  const c=ac();if(!c)return;
  const t=c.currentTime+start,o=c.createOscillator(),g=c.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);
  if(bend)o.frequency.exponentialRampToValueAtTime(freq*bend,t+dur);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+attack);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.05);
}
function bell(freq,start,dur=.5,vol=.28){tone(freq,start,dur,{vol});tone(freq*2,start,dur*.6,{vol:vol*.35});tone(freq*3.01,start,dur*.3,{vol:vol*.12})}
const N={C5:523.25,D5:587.33,E5:659.25,F5:698.46,G5:783.99,A5:880,B5:987.77,C6:1046.5,D6:1174.66,E6:1318.51,G6:1567.98,C4:261.63,G4:392,E4:329.63};
return {
  get on(){return on},
  toggle(){on=!on;try{localStorage.setItem(KEY,on?'1':'0')}catch(e){}if(on)this.tap();return on},
  unlock(){ac()},
  tap(){tone(N.G5,0,.07,{type:'triangle',vol:.12})},
  select(){tone(N.E5,0,.05,{type:'triangle',vol:.06})},
  // palavra encontrada: arpejo alegre que sobe
  word(n=0){const s=[N.C5,N.E5,N.G5,N.C6].map(f=>f*Math.pow(1.0595,(n%5)*2));s.forEach((f,i)=>bell(f,i*.075,.42,.26))},
  // erro: dois tons graves e curtos
  error(){tone(N.E4,0,.13,{type:'triangle',vol:.16,bend:.85});tone(N.C4,.11,.18,{type:'triangle',vol:.14,bend:.85})},
  hint(){tone(N.A5,0,.25,{vol:.18,bend:1.5});tone(N.E6,.12,.35,{vol:.12})},
  // moedas tilintando
  coins(){[N.E6,N.G6,N.E6,N.G6,2093].forEach((f,i)=>tone(f,i*.06,.18,{type:'square',vol:.045}))},
  undo(){tone(N.G5,0,.12,{type:'triangle',vol:.12,bend:.6})},
  // fanfarra de fase completa
  win(){
    const mel=[[N.C5,0],[N.E5,.12],[N.G5,.24],[N.C6,.36],[N.G5,.52],[N.C6,.64]];
    mel.forEach(([f,t])=>bell(f,t,.55,.27));
    [N.C4,N.G4,N.C5].forEach(f=>tone(f,.64,1.1,{type:'triangle',vol:.10}));
    bell(N.E6,.82,.9,.2);
    setTimeout(()=>this.coins(),900);
  },
  bigWin(){this.win();setTimeout(()=>{[N.C6,N.E6,N.G6,2093].forEach((f,i)=>bell(f,i*.1,.8,.22))},1500)}
};
})();
