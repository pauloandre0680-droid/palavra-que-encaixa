const fs=require('node:fs'),path=require('node:path'),specs=require('./levels.cjs'),G=require('./engine.js');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function shuffle(a,rand){for(let i=a.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function scramble(word,rand){
  const orig=Array.from(word);
  let best=null,bestSame=orig.length+1;
  for(let t=0;t<12;t++){
    const cand=shuffle(orig.slice(),rand);
    if(cand.join('')===word){cand.push(cand.shift());if(cand.join('')===word&&cand.length>1)[cand[0],cand[cand.length-1]]=[cand[cand.length-1],cand[0]]}
    let same=0;for(let i=0;i<orig.length;i++)if(cand[i]===orig[i])same++;
    if(cand.join('')!==word&&same<bestSame){best=cand;bestSame=same;if(same===0)break}
  }
  return best||shuffle(orig.slice(),rand);
}
function layout(rows,cols,words,rand){
  const used=new Set(),assigned=new Map();
  let steps=0;
  function go(){
    if(++steps>8000)return false;
    if(assigned.size===words.length)return used.size===rows*cols;
    let start=0;while(used.has(start))start++;
    let r=Math.floor(start/cols),c=start%cols,seen=new Set(),choices=[];
    for(let j=0;j<words.length;j++){
      const n=words[j].word.length;
      if(assigned.has(j)||seen.has(n))continue;
      seen.add(n);
      for(let h=1;h<=rows-r;h++){
        let w=n/h;
        if(!Number.isInteger(w)||c+w>cols)continue;
        let ids=G.rect(start,(r+h-1)*cols+c+w-1,cols);
        if(ids.every(i=>!used.has(i)))choices.push([j,ids,h>1&&w>1?1:0]);
      }
    }
    shuffle(choices,rand);
    choices.sort((a,b)=>b[2]-a[2]);
    for(let [j,ids] of choices){
      assigned.set(j,ids);ids.forEach(i=>used.add(i));
      if(go())return true;
      assigned.delete(j);ids.forEach(i=>used.delete(i));
    }
    return false;
  }
  return go()?assigned:null;
}
function is2D(cells,cols){
  let r1=Math.floor(cells[0]/cols),r2=Math.floor(cells[cells.length-1]/cols);
  let c1=cells[0]%cols,c2=cells[cells.length-1]%cols;
  return (r2-r1)>=1&&(c2-c1)>=1;
}
function generate(){
  const all=[];
  for(let ix=0;ix<specs.length;ix++){
    let [title,rows,cols,line]=specs[ix];
    let words=line.split(';').map(s=>{let [word,clue]=s.split('|');return {word,clue}});
    const area=rows*cols,sum=words.reduce((a,p)=>a+p.word.length,0);
    if(sum!==area)throw Error((ix+1)+' '+title+' soma '+sum+' / '+area);
    let best=null,bestScore=-1e9;
    const rand=rng(93451+ix*8591);
    const prog=ix/Math.max(1,specs.length-1);
    const maxTrials=ix===0?1:180;
    for(let trial=0;trial<maxTrials;trial++){
      let pieces,tiles;
      if(ix===0){
        pieces=words.map((p,j)=>({...p,cells:[[0,3,6],[1,2,4,5],[7,8]][j],at:[0,1,7][j]}));
        tiles=Array.from('LTASOGORA');
      }else{
        shuffle(words,rand);
        let m=layout(rows,cols,words,rand);
        if(!m)continue;
        tiles=Array(area);
        pieces=words.map((p,j)=>{
          let cells=m.get(j),at=cells[Math.floor(rand()*cells.length)],letters=scramble(p.word,rand);
          cells.forEach((i,k)=>tiles[i]=letters[k]);
          return {...p,cells,at};
        }).sort((a,b)=>a.at-b.at);
      }
      let l={title,rows,cols,tiles,pieces};
      if(!pieces.every(p=>G.options(l,p,true).length===1))continue;
      l.choices=pieces.reduce((a,p)=>a+G.options(l,p,false).length,0);
      if(ix===0){best=l;break}
      const blocks2d=pieces.filter(p=>is2D(p.cells,cols)).length;
      const targetChoices=Math.round(pieces.length*(1.8+prog*2.8));
      const score=blocks2d*6 - Math.abs(l.choices-targetChoices);
      if(score>bestScore){best=l;bestScore=score}
    }
    if(!best)throw Error('Sem grade única: '+(ix+1)+' '+title);
    all.push(best);
  }
  return all;
}
if(require.main===module){
  const levels=generate();
  fs.writeFileSync(path.join(__dirname,'levels.json'),JSON.stringify(levels));
  const chapters=12;
  for(let c=0;c<chapters;c++){
    const slice=levels.slice(c*10,c*10+10);
    if(!slice.length)break;
    const areas=slice.map(l=>l.rows+'x'+l.cols+'('+(l.rows*l.cols)+')').join(', ');
    const avgChoices=(slice.reduce((a,l)=>a+l.choices,0)/slice.length).toFixed(1);
    console.log('Caderno '+String(c+1).padStart(2,'0')+': '+areas+' | média '+avgChoices+' encaixes');
  }
  console.log('Total gerado: '+levels.length+' níveis.');
}
module.exports=generate;
