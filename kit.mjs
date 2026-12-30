/* Le kit d'AAO (img/ui/kit-*.webp) : cadres, champs, bulles, montés aux tailles et découpes attendues par refonte.css à partir des
   ornements de l'habillage (img/ui/ao/*.svg). Les boutons n'y sont pas : refonte.css prend ces SVG tels quels.
     node kit.mjs     redessine tout (Playwright, comme essai.mjs) */
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
let chromium;try{({chromium}=await import('playwright'))}catch(e){({chromium}=await import('/opt/node22/lib/node_modules/playwright/index.mjs'))}
const ICI=path.dirname(fileURLToPath(import.meta.url));
const deg=(id,a,b,c)=>`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/>${c?`<stop offset=".5" stop-color="${c}"/>`:''}<stop offset="1" stop-color="${b}"/></linearGradient>`;
const svg=(w,h,d,defs='')=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${defs}</defs>${d}</svg>`;
const losange=(x,y,r,f='#f3d27a',s='#6b4a14')=>`<path d="M${x} ${y-r}L${x+r} ${y}L${x} ${y+r}L${x-r} ${y}Z" fill="${f}" stroke="${s}" stroke-width="1.2"/>`;
/* Un ornement de img/ui/ao/ en neuf zones : coins de s unités, posés sur b px ; t le retouche avant. */
const neuf=(nom,w,h,b,s,op=1,t=x=>x)=>{const f=t(fs.readFileSync(path.join(ICI,'img/ui/ao',nom+'.svg'),'utf8')),[,W,H]=f.match(/width="(\d+)" height="(\d+)"/).map(Number),d=f.replace(/^.*?<svg[^>]*>|<\/svg>\s*$/gs,'');
 const X=[[0,s,0,b],[s,W-2*s,b,w-2*b],[W-s,s,w-b,b]],Y=[[0,s,0,b],[s,H-2*s,b,h-2*b],[H-s,s,h-b,b]];
 return `<g opacity="${op}">`+Y.flatMap(y=>X.map(x=>`<svg x="${x[2]}" y="${y[2]}" width="${x[3]}" height="${y[3]}" viewBox="${x[0]} ${y[0]} ${x[1]} ${y[1]}" preserveAspectRatio="none">${d}</svg>`)).join('')+'</g>'};
const entier=(nom,s)=>{const f=fs.readFileSync(path.join(ICI,'img/ui/ao',nom+'.svg'),'utf8');return f.replace(/<svg ([^>]*?)width="\d+" height="\d+"/,`<svg $1width="${s}" height="${s}"`)};
const diag=(...c)=>`<linearGradient id="f" x1="0" y1=".1" x2="1" y2=".9">${c.map((x,i)=>`<stop offset="${i/(c.length-1)}" stop-color="${x}"/>`).join('')}</linearGradient>`;
/* Une surface : fond en biais, en retrait de i, et le cadre d'argent aux coins de b px. */
const surface=(w,h,b,i,op,c,plus='',defs='')=>svg(w,h,(c?`<rect x="${i}" y="${i}" width="${w-2*i}" height="${h-2*i}" rx="${b*.4}" fill="url(#f)"/>`+plus:'')+neuf('cadre-argent',w,h,b,38,op),(c?diag(...c):'')+defs);
const K={};
K.panneau=surface(522,236,60,12,.81,['#56351eb5','#9c5e2c8a','#472A1Ab5']);
K['panneau-plein']=surface(522,236,60,12,1,['#855028','#895228','#804e27'],'<rect x="12" y="12" width="498" height="212" rx="24" fill="url(#g)"/>','<radialGradient id="g" cx=".94" cy=".12" r=".65"><stop offset="0" stop-color="#dc9343" stop-opacity=".74"/><stop offset="1" stop-color="#dc9343" stop-opacity="0"/></radialGradient>');
K.fenetre=surface(522,236,60,12,1,['#633d22f0','#8e5529e6','#5a371ff0']);
K.carte=surface(251,184,30,4,.6,['#633D22a8','#7b4b2664','#5D3A20a8']);
K['carte-contour']=surface(251,184,30,4,.6);
K.contour=surface(303,124,33,4,.4);
K.champ=svg(330,67,'<rect x="1" y="1" width="328" height="65" rx="9" fill="url(#f)" stroke="#ffecc3" stroke-opacity=".5" stroke-width="2"/>',diag('#331f14b8','#482c1a9e'));
const BRONZE=['#fff2bf','#a87c48'];
{const p=(i)=>`M${i+20} ${i}H${167-i-20}L${167-i} 23.5L${167-i-20} ${47-i}H${i+20}L${i} 23.5Z`;
 K.pilule=svg(167,47,`<path d="${p(2)}" fill="url(#f)"/><path d="${p(3)}" fill="none" stroke="url(#b)" stroke-width="2.2"/>`,deg('f','#5c3820','#372115')+deg('b',...BRONZE));}
{const c=(x)=>`M4 66V18L10 10L18 4H180L188 10L194 18V66`;
 const o=(b,h,l)=>svg(198,66,`<path d="${c()}Z" fill="url(#f)"/><path d="${c()}" fill="none" stroke="${b}" stroke-width="2.4"/>`,deg('f',h,l));
 K.onglet=o('#ffdf9c','#754825','#9c5e2c');K['onglet-on']=o('#fff6da','#fdf0c4','#ebc678');}
K.case=svg(44,45,neuf('bouton-verre',44,45,12,12));
K['case-on']=svg(45,45,neuf('bouton-or',45,45,12,12)+'<path d="M12 23L20 31L34 14" fill="none" stroke="#462d15" stroke-width="5" stroke-linejoin="round"/>');
const rond=(s,f,b,x='')=>svg(s,s,`<circle cx="${s/2}" cy="${s/2}" r="${s/2-3}" fill="url(#f)" stroke="${b}" stroke-width="3"/>`+x,deg('f',...f));
K.radio=rond(43,['#4a2d1b','#5f3b21'],'#d8b57c');K['radio-on']=rond(43,['#4a2d1b','#5f3b21'],'#fff2bf',losange(21.5,21.5,11,'#f6cb73','none'));
K.fleche=svg(24,22,'<path d="M2 5H22L12 18Z" fill="#f6cb73"/>');K.losange=svg(20,20,losange(10,10,8.5,'#f6cb73'));
K['mj-rond']=svg(62,62,'<circle cx="31" cy="31" r="25" fill="url(#f)"/>'+entier('anneau-talent',62),deg('f','#744725','#392216'));
K['mj-pilule']=svg(166,62,`<path d="M24 3H142L163 31L142 59H24L3 31Z" fill="url(#f)" stroke="url(#b)" stroke-width="3"/>`,deg('f','#5c3820','#372115')+deg('b',...BRONZE));
K['mj-barre']=svg(1952,80,neuf('bouton-nuit',1952,80,24,12));
K['xp-fond']=svg(100,36,'<rect width="100" height="36" fill="url(#f)"/>',deg('f','#372115','#5d3a20'));
/* Supports des talents et des objets : un creux sombre bordé de la teinte, qui l'éclaire par le bas (v : la force de cette lueur). */
const support=(w,h,[a,b,l],e,v)=>{const r=w*.09;return svg(w,h,`<rect x="${e/2}" y="${e/2}" width="${w-e}" height="${h-e}" rx="${r}" fill="url(#f)"/><rect x="${e/2}" y="${e/2}" width="${w-e}" height="${h-e}" rx="${r}" fill="url(#g)"/>`
 +`<rect x="${e*1.6}" y="${e*1.6}" width="${w-e*3.2}" height="${h-e*3.2}" rx="${r*.75}" fill="none" stroke="#3d2417" stroke-opacity=".8" stroke-width="${e*.9}"/><rect x="${e/2}" y="${e/2}" width="${w-e}" height="${h-e}" rx="${r}" fill="none" stroke="url(#l)" stroke-width="${e}"/>`,
 deg('f','#432819','#4c2e1b')+deg('l',l,a)+`<radialGradient id="g" cx=".5" cy="1.05" r="1.05"><stop offset="0" stop-color="${a}" stop-opacity="${v}"/><stop offset=".55" stop-color="${b}" stop-opacity="${v*.8}"/><stop offset="1" stop-color="${b}" stop-opacity="${v*.35}"/></radialGradient>`)};
const T={action:['#58a8f2','#1f5fb4','#bfe0ff'],autre:['#5d73ad','#2c3d74','#d3dff5'],bonus:['#3fd0b4','#128070','#c0fff0'],maitrise:['#f7ca4b','#b87e16','#fff0b8'],mouvement:['#c98a58','#7d4a28','#f6d8bb'],
 passif:['#9aa5bd','#566079','#e6ebf5'],reaction:['#b184ee','#6a3fb0','#e8d6ff'],savoir:['#4a8fe0','#1c4c9a','#bcd9ff'],soin:['#4ed873','#168a42','#ccffd8']};
for(const k in T)K['btn-'+k]=support(158,160,T[k],5,.95);
const O={bleu:['#4b93dc','#1b4d94','#bcdcff'],gris:['#8d99b3','#4b556d','#dfe5f0'],orange:['#f0a03f','#a7560f','#ffe1b0'],vert:['#63bd58','#24702e','#d2ffc4'],violet:['#a273dd','#5b329c','#e6d2ff']};
for(const k in O)K['objet-'+k]=support(437,439,O[k],13,.6);
/* La manette de la Table : les anneaux de l'habillage. Le dedans reste libre, teinté par refonte.css. */
K.manette=entier('anneau-talent',200);K['manette-or']=entier('anneau-medaillon',240);K.portrait=entier('anneau-portrait-allie',240);
K['manette-gros']=svg(320,320,'<circle cx="160" cy="160" r="128" fill="url(#f)"/>'+entier('anneau-ultime',320),'<radialGradient id="f"><stop offset="0" stop-color="#a4642f"/><stop offset=".7" stop-color="#6c4324"/><stop offset="1" stop-color="#382116"/></radialGradient>');

const n=await chromium.launch(),p=await n.newPage();
const seul=process.argv.slice(2);
for(const k in K){if(seul.length&&!seul.includes(k))continue;
 const u=await p.evaluate(s=>new Promise((ok,ko)=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);ok(c.toDataURL('image/webp',.92))};i.onerror=ko;i.src='data:image/svg+xml,'+encodeURIComponent(s)}),K[k]);
 fs.writeFileSync(path.join(ICI,'img/ui/kit-'+k+'.webp'),Buffer.from(u.split(',')[1],'base64'))}
await n.close();console.log(Object.keys(K).length+' images du kit');
