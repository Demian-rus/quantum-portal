'use strict';
// Deterministic, network-free packaging of design-only demo. No runtime game source is modified.
const fs=require('node:fs'),path=require('node:path');
const dir=__dirname,assets=path.resolve(dir,'../../party-game/assets/neon/fonts');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const font=(name,weight)=>'@font-face{font-family:"Quip Manrope";font-style:normal;font-weight:'+weight+';font-display:swap;src:url(data:font/woff;base64,'+fs.readFileSync(path.join(assets,'manrope-'+name+'.woff')).toString('base64')+') format("woff")}';
const css=font('regular',400)+'\n'+font('bold',700)+'\n/*\n'+fs.readFileSync(path.join(assets,'OFL-Manrope.txt'),'utf8').replace(/\*\//g,'* /')+'\n*/\n'+read('styles.css');
const fontFallback=`(async()=>{if(!document.fonts||typeof FontFace==='undefined')return;try{await Promise.all([document.fonts.load('400 16px "Quip Manrope"','КВИП'),document.fonts.load('700 16px "Quip Manrope"','КВИП')]);return;}catch{}try{const rules=Array.from(document.styleSheets[0].cssRules).filter(r=>r.type===CSSRule.FONT_FACE_RULE&&r.style.fontFamily.includes('Quip Manrope'));for(const r of rules){const b64=r.style.src.match(/base64,([A-Za-z0-9+/=]+)/)?.[1];if(!b64)continue;const face=new FontFace('Quip Manrope Offline',Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),{weight:r.style.fontWeight});await face.load();document.fonts.add(face);}const family='"Quip Manrope Offline","Quip Manrope",system-ui,sans-serif';document.documentElement.style.fontFamily=family;document.documentElement.style.setProperty('--font',family);}catch{}})();`;
const scripts=['catalog.js','icons.js','app.js'].map(x=>read(x).replace(/<\/script/gi,'<\\/script')).concat(fontFallback).join('\n;\n');
let html=read('template.html');
if(!html.includes('<!--INLINE_CSS-->')||!html.includes('<!--INLINE_SCRIPTS-->'))throw Error('Missing inline placeholders');
html=html.replace('<!--INLINE_CSS-->',()=>html.includes('<style><!--INLINE_CSS--></style>')?'\n'+css+'\n':'<style>\n'+css+'\n</style>').replace('<!--INLINE_SCRIPTS-->',()=>html.includes('<script><!--INLINE_SCRIPTS--></script>')?'\n'+scripts+'\n':'<script>\n'+scripts+'\n</script>');
fs.writeFileSync(path.join(dir,'QUIP-Player-Cards-02-NEON.html'),html);
console.log('Packaged',Buffer.byteLength(html),'bytes; Manrope license and both font weights embedded.');
