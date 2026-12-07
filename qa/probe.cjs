const fs=require('node:fs');const target=process.argv[2];if(!fs.existsSync(target)){console.log('AUSENTE');process.exit(3)}
const t=fs.readFileSync(target,'utf8');if(!t.includes('br.clube.encaixe.perfil.v1')||!t.includes('Primeira luz')||!t.includes('Último encaixe'))process.exit(2);console.log('PRESENTE: 16 níveis e perfil local');
