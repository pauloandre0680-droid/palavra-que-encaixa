// Ponte opcional para caso alguém jogue pelo navegador no PC e queira aparecer no Ranking Wi-Fi dos celulares!
const dgram=require('node:dgram'),http=require('node:http'),os=require('node:os');
const UDP_PORT=48521,HTTP_PORT=48522,sock=dgram.createSocket({type:'udp4',reuseAddr:true});
let peers=new Map(),latestPc=null;
function bcastAddrs(){
  const out=['255.255.255.255'];
  for(const list of Object.values(os.networkInterfaces())){
    for(const i of list||[])if(i.family==='IPv4'&&!i.internal&&i.netmask){
      const ip=i.address.split('.').map(Number),nm=i.netmask.split('.').map(Number);
      out.push(ip.map((b,k)=>(b|(~nm[k]&255))).join('.'));
    }
  }
  return Array.from(new Set(out));
}
function mergedPacket(req=0){
  const list=[...(latestPc?[latestPc]:[]),...peers.values()].slice(0,10);
  return JSON.stringify({encaixe:3,req,list});
}
sock.on('message',(msg,rinfo)=>{
  try{
    const pkt=JSON.parse(msg.toString('utf8'));
    if(!pkt||!Array.isArray(pkt.list))return;
    for(const p of pkt.list)if(p&&p.id&&(!latestPc||p.id!==latestPc.id))peers.set(p.id,p);
    if(pkt.req===1&&(latestPc||peers.size)){
      const reply=Buffer.from(mergedPacket(0));
      sock.send(reply,UDP_PORT,rinfo.address);
    }
  }catch{}
});
sock.bind(UDP_PORT,()=>{sock.setBroadcast(true);console.log('Ponte Wi-Fi ativa na porta UDP '+UDP_PORT+' e HTTP 127.0.0.1:'+HTTP_PORT)});
http.createServer((req,res)=>{
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS'){res.writeHead(204);res.end();return}
  let body='';req.on('data',c=>body+=c);req.on('end',()=>{
    try{
      const pkt=JSON.parse(body);
      if(pkt&&Array.isArray(pkt.list)&&pkt.list[0]){
        latestPc=pkt.list[0];
        for(const p of pkt.list.slice(1))if(p&&p.id)peers.set(p.id,p);
        const buf=Buffer.from(mergedPacket(pkt.req?1:0));
        for(const addr of bcastAddrs())sock.send(buf,UDP_PORT,addr);
      }
    }catch{}
    res.writeHead(200,{'Content-Type':'application/json'});
    res.end(mergedPacket(0));
  });
}).listen(HTTP_PORT,'127.0.0.1');
