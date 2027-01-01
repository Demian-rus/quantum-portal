const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const root=process.env.QUIP_ROOT||path.resolve(__dirname,'../../party-game');
const raw=fs.readFileSync(path.join(__dirname,'catalog.json'));
const digest=crypto.createHash('sha256').update(raw).digest('hex');
let script=fs.readFileSync(path.join(__dirname,'prototype.js'),'utf8').replace('@@DECK@@',fs.readFileSync(path.join(root,'assets/neon/home-deck.svg')).toString('base64'));
let template=fs.readFileSync(path.join(__dirname,'prototype.html'),'utf8').replace('@@REG@@',fs.readFileSync(path.join(root,'assets/neon/fonts/manrope-regular.woff')).toString('base64')).replace('@@BOLD@@',fs.readFileSync(path.join(root,'assets/neon/fonts/manrope-bold.woff')).toString('base64')).replace('@@DATA@@',zlib.gzipSync(raw,{level:9}).toString('base64')).replace('@@JS@@',()=>script);
const out=path.join(__dirname,'QUIP-Words-01.html');fs.writeFileSync(out,template);console.log({catalog:digest,bytes:fs.statSync(out).size,sha256:crypto.createHash('sha256').update(template).digest('hex')});
