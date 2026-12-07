const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),L=JSON.parse(fs.readFileSync(path.join(root,'src','levels.json'),'utf8')),G=require('../src/engine.js');let prev=0,n=0;
assert.equal(L.length,16);for(let [idx,l] of L.entries()){
assert(l.choices>prev,'dificuldade estritamente crescente no nível '+(idx+1));prev=l.choices;
assert.equal(l.tiles.length,l.rows*l.cols);const union=new Set(),done=[];
for(const [k,p] of l.pieces.entries()){const opts=G.options(l,p,true);assert.equal(opts.length,1,'encaixe único');assert.deepEqual(opts[0],p.cells);assert.equal(p.cells.length,p.word.length);assert.deepEqual(G.check(l,p.cells,done),{k});p.cells.forEach(i=>{assert(!union.has(i));union.add(i)});done.push(k);assert(G.check(l,p.cells,done).msg);n++}
assert.equal(union.size,l.rows*l.cols);assert(G.check(l,[0],[]).msg);
}
console.log('OK: 16 níveis; '+n+' pistas com encaixe único; cobertura integral; dificuldade crescente de '+L[0].choices+' a '+prev+' posições geométricas; sobreposições e tamanho incorreto rejeitados.');
