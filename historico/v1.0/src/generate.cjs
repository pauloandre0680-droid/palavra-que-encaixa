const fs=require('node:fs'),path=require('node:path'),specs=require('./levels.cjs'),G=require('./engine.js');
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function shuffle(a,rand){for(let i=a.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function layout(rows,cols,words,rand){
const used=new Set(), assigned=new Map();
function go(){if(assigned.size===words.length)return used.size===rows*cols;let start=0;while(used.has(start))start++;let r=Math.floor(start/cols),c=start%cols,seen=new Set(),choices=[];
for(let j=0;j<words.length;j++){const n=words[j].word.length;if(assigned.has(j)||seen.has(n))continue;seen.add(n);for(let h=1;h<=rows-r;h++){let w=n/h;if(!Number.isInteger(w)||c+w>cols)continue;let ids=G.rect(start,(r+h-1)*cols+c+w-1,cols);if(ids.every(i=>!used.has(i)))choices.push([j,ids])}}
for(let [j,ids] of shuffle(choices,rand)){assigned.set(j,ids);ids.forEach(i=>used.add(i));if(go())return true;assigned.delete(j);ids.forEach(i=>used.delete(i))}return false}
return go()?assigned:null}
function generate(){const all=[];let prev=-1;
for(let ix=0;ix<specs.length;ix++){let [title,rows,cols,line]=specs[ix];let words=line.split(';').map(s=>{let [word,clue]=s.split('|');return {word,clue}});if(words.reduce((a,p)=>a+p.word.length,0)!==rows*cols)throw Error(title+' soma '+words.reduce((a,p)=>a+p.word.length,0)+' / '+rows*cols);
let best=null;const rand=rng(93451+ix*8591);
for(let trial=0;trial<500;trial++){let pieces,tiles;
if(ix===0){pieces=words.map((p,j)=>({...p,cells:[[0,3,6],[1,2,4,5],[7,8]][j],at:[0,1,7][j]}));tiles=Array.from('LTASOGORA')}
else{shuffle(words,rand);let m=layout(rows,cols,words,rand);if(!m)throw Error('Sem mosaico: '+title);tiles=Array(rows*cols);pieces=words.map((p,j)=>{let cells=m.get(j),at=cells[Math.floor(rand()*cells.length)],letters=shuffle(Array.from(p.word),rand);if(letters.join('')===p.word)letters.push(letters.shift());cells.forEach((i,k)=>tiles[i]=letters[k]);return {...p,cells,at}}).sort((a,b)=>a.at-b.at)}
let l={title,rows,cols,tiles,pieces};
if(!pieces.every(p=>G.options(l,p,true).length===1))continue;
l.choices=pieces.reduce((a,p)=>a+G.options(l,p,false).length,0);
if(!best||Math.abs(l.choices-(prev+2))<Math.abs(best.choices-(prev+2)))best=l;if(ix===0||l.choices===prev+2)break}
if(!best)throw Error('Sem grade única: '+title);prev=best.choices;all.push(best);
}return all}if(require.main===module){const levels=generate();fs.writeFileSync(path.join(__dirname,'levels.json'),JSON.stringify(levels));console.log(levels.map((l,i)=>(i+1)+'. '+l.title+' '+l.rows+'x'+l.cols+' | '+l.choices+' encaixes geométricos').join('\n'))}module.exports=generate;
