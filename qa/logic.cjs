const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),L=JSON.parse(fs.readFileSync(path.join(root,'src','levels.json'),'utf8')),G=require('../src/engine.js');
assert.equal(L.length,120,'esperados 120 níveis');
const allWords=new Set();
let n=0;
for(let [idx,l] of L.entries()){
  assert.equal(l.tiles.length,l.rows*l.cols,'tamanho da grade no nível '+(idx+1));
  const union=new Set(),done=[];
  for(const [k,p] of l.pieces.entries()){
    assert(!allWords.has(p.word),'palavra repetida: '+p.word);
    allWords.add(p.word);
    const opts=G.options(l,p,true);
    assert.equal(opts.length,1,'encaixe único no nível '+(idx+1)+' ('+p.word+')');
    assert.deepEqual(opts[0],p.cells);
    assert.equal(p.cells.length,p.word.length);
    assert.deepEqual(G.check(l,p.cells,done),{k});
    p.cells.forEach(i=>{assert(!union.has(i));union.add(i)});
    done.push(k);
    assert(G.check(l,p.cells,done).msg);
    n++;
  }
  assert.equal(union.size,l.rows*l.cols,'cobertura integral no nível '+(idx+1));
  assert(G.check(l,[0],[]).msg);
}
let prevAvg=0;
for(let c=0;c<12;c++){
  const slice=L.slice(c*10,c*10+10);
  const avg=slice.reduce((a,l)=>a+l.choices,0)/slice.length;
  assert(avg>prevAvg,'progressão crescente de encaixes no caderno '+(c+1));
  prevAvg=avg;
}
console.log('OK: 120 níveis; '+n+' palavras 100% únicas com encaixe único; cobertura integral até 8x8 (64 quadros); progressão crescente nos 12 cadernos.');
