const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const html=read('game.html').replace('/*STYLE*/',()=>read('style.css')).replace('/*ENGINE*/',()=>read('engine.js')+'\n'+read('sound.js')).replace('/*LEVELS*/',()=>read('levels.json')).replace('/*APP*/',()=>read('app.js'));
fs.mkdirSync(path.join(root,'entrega'),{recursive:true});fs.writeFileSync(path.join(root,'entrega','Palavra-que-Encaixa.html'),html);console.log('HTML offline gerado.');
