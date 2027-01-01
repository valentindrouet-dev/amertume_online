/* L'essai avant publication : le jeu est lancé dans un vrai navigateur (Chromium, sans écran) et joué quelques secondes.
   checks.cjs lit le code ; ici on regarde s'il marche : la page se charge, un combat se joue, un socle se glisse, chaque
   onglet s'ouvre, la partie s'enregistre et se relit telle quelle — y compris une partie enregistrée par une version
   d'avant. Une erreur de page, où qu'elle sorte, fait échouer l'essai.
     node essai.mjs            l'essai complet
   Sans Playwright sur la machine, l'essai échoue : ESSAI=non sh publie.sh … le saute, en connaissance de cause. */
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
const RACINE=path.dirname(fileURLToPath(import.meta.url));
let chromium;
try{({chromium}=await import('playwright'))}catch(e){try{({chromium}=await import('/opt/node22/lib/node_modules/playwright/index.mjs'))}
 catch(e2){console.error('✗ essai : Playwright introuvable sur cette machine.');process.exit(2)}}

const TYPES={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const serveur=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(RACINE,p);
 if(!f.startsWith(RACINE)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
 r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f))});
await new Promise(ok=>serveur.listen(0,'127.0.0.1',ok));
const URL_PAGE='http://127.0.0.1:'+serveur.address().port+'/index.html';

const soucis=[];let etape='';
const dit=(ok,quoi,detail)=>{console.log((ok?'  ✓ ':'  ✗ ')+quoi+(detail?' — '+detail:''));if(!ok)soucis.push(etape+' : '+quoi+(detail?' — '+detail:''))};
const profil=fs.mkdtempSync(path.join(os.tmpdir(),'amertume-essai-'));
// Un profil gardé d'une page à l'autre : c'est lui qui porte la partie enregistrée, comme le navigateur du MJ.
const ctx=await chromium.launchPersistentContext(profil,{viewport:{width:1500,height:900}});
const erreurs=[];
const ouvre=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>erreurs.push(etape+' : '+String(e.message).slice(0,200)));p.on('dialog',d=>d.accept().catch(()=>{}));
 await p.goto(URL_PAGE);await p.waitForFunction(()=>{const c=document.getElementById('busy-cover');return !c||c.hidden},{timeout:20000});await p.waitForTimeout(600);return p};
// Ce qui doit se retrouver à l'identique après un enregistrement : fiches, catalogue, cartes et leurs images.
const empreinte=p=>p.evaluate(()=>{const s=snapshot();const h=t=>{let a=0;for(let i=0;i<t.length;i++)a=(a*31+t.charCodeAt(i))|0;return a};
 return JSON.stringify({acteurs:s.actors.map(a=>[a.id,a.name,a.hp,a.max,a.notes||'']),cartes:s.maps.map(m=>[m.id,m.name,m.image?m.image.length+':'+h(m.image):0,(m.matiere||[]).length]),
  carte:s.currentMapId,objets:s.catalog.items.length,monstres:s.catalog.monsters.length,talents:(s.catalog.talents||[]).length,titre:s.title,domaine:s.domaine?[s.domaine.nom,(s.domaine.batiments||[]).map(b=>b.id+':'+b.nom)]:null})});
const enregistre=p=>p.evaluate(()=>new Promise(ok=>{saveNow();setTimeout(ok,700)}));
// Ce que la base de l'appareil contient : les clés, et pour une clé donnée, le poids de ses images restées dedans.
const base=p=>p.evaluate(()=>new Promise(ok=>{const st=db.transaction('state').objectStore('state'),k=st.getAllKeys();k.onsuccess=()=>ok(k.result.map(String))}));
const lis=(p,cle)=>p.evaluate(cle=>new Promise(ok=>{const g=db.transaction('state').objectStore('state').get(cle);g.onsuccess=()=>{const r=g.result,s=r&&r.s?r.s:r;if(!s){ok(null);return}
 const t=JSON.stringify(s);ok({leger:!!s.imagesAPart,octets:t.length,imagesDedans:(t.match(/data:image\/[a-z]+;base64,[A-Za-z0-9+\/=]{20000,}/g)||[]).length,refs:(t.match(/amertume-locale:/g)||[]).length,titre:s.title,quand:s.enregistreLe||r.t||0,nom0:s.actors[0].name})};g.onerror=()=>ok(null)}),cle);
const ecris=(p,f)=>p.evaluate(f);

try{
 /* ---------- 1. Une page neuve, appareil du MJ ---------- */
 etape='Chargement';console.log(etape);
 let p=await ouvre();await p.evaluate(()=>{localStorage.setItem('amertume-mj-appareil','1')});await p.close();p=await ouvre();
 dit(await p.evaluate(()=>typeof render==='function'&&typeof snapshot==='function'&&actors.length>0),'la page se charge et la scène par défaut est là');

 /* ---------- 2. Une scène : une carte à image, quatre aventuriers, trois adversaires ---------- */
 etape='Scène';console.log(etape);
 await p.evaluate(async()=>{
  const image=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),d=g.createImageData(w,h);
   for(let i=0;i<d.data.length;i+=4){const v=110+((Math.sin(i/7000)+Math.sin(i/613))*40|0)+(Math.random()*40|0);d.data[i]=v;d.data[i+1]=v*.9;d.data[i+2]=v*.8;d.data[i+3]=255}g.putImageData(d,0,0);return c.toDataURL('image/webp',.8)};
  window.__image=image;
  const m=newMap();m.name='Carte d’essai';m.image=image(1200,675);m.ratio=16/9;
  const rect=(x,y,w,h)=>({anneaux:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]]});
  m.matiere.push(rect(5,5,90,1),rect(5,94,90,1),rect(60,20,1,30));
  await new Promise(r=>{ouvreCarte(m,false);setTimeout(r,700)});
  const h=actors.filter(a=>a.hero);h.forEach((a,i)=>{a.horsCarte=false;a.x=20+i*6;a.y=50});
  for(let i=0;i<2;i++){const a=structuredClone(h[0]);a.id=crypto.randomUUID();a.name='Héros '+(i+3);a.x=32+i*6;a.y=50;actors.push(a)}
  const idx=catalog.monsters.findIndex(x=>!x.pnj);for(let k=0;k<3;k++)poserAdversaire(idx+k,{x:45+k*8,y:35+k*12},false,1);
  actors.forEach(a=>{if(!a.hero){a.vu=true;a.hidden=false;a.notes='Note du MJ sur '+a.name}});render()});
 // Sans rosace, les talents que les étapes posent à la main jouent tous.
 await p.evaluate(()=>{actors.forEach(a=>{delete a.rosace})});
 await p.waitForTimeout(300);
 dit(await p.evaluate(()=>document.querySelectorAll('#map-view .token:not(.lumiere):not(.objet)').length)>=7,'les socles sont sur la carte');

 /* ---------- Les notes du MJ sur ses adversaires restent chez lui ; celles d'un aventurier voyagent ---------- */
 etape='Notes du MJ';console.log(etape);
 {const r=await p.evaluate(()=>{const h=actors.find(a=>a.hero),adv=actors.find(a=>!a.hero);h.notes='Note de joueur';catalog.monsters[0].notes='Note de modèle';
   const t=JSON.stringify(etatVivant()),pub=JSON.stringify(publicContent());
   const n=notesDuMJ(),avant=adv.notes;adv.notes='';catalog.monsters[0].notes='';remetNotesDuMJ(n);
   return {table:t.includes('Note du MJ sur'),pub:pub.includes('Note du MJ sur')||pub.includes('Note de modèle'),heros:t.includes('Note de joueur')&&pub.includes('Note de joueur'),
    garde:adv.notes===avant&&catalog.monsters[0].notes==='Note de modèle',ici:actors.filter(a=>!a.hero).every(a=>a.notes.startsWith('Note du MJ sur'))}});
  dit(!r.table,'les notes d’un adversaire ne partent pas à la table');dit(!r.pub,'ni dans le contenu publié');
  dit(r.heros,'celles d’un aventurier voyagent toujours');dit(r.garde&&r.ici,'le MJ garde les siennes, même quand il recharge la scène publiée')}
 /* ---------- Les clés de cache du rendu ne retiennent rien hors d'un rendu ---------- */
 {const r=await p.evaluate(()=>{const m=currentMap();m.doors.push({x:60,y:50,w:1,h:6,open:false});const k1=geometryKey(m);m.doors[m.doors.length-1].open=true;const k2=geometryKey(m);render();const k3=geometryKey(m);m.doors.pop();render();
   return {change:k1!==k2,tient:k2===k3,vide:memoClesRendu===null}});
  dit(r.change&&r.tient&&r.vide,'une porte ouverte change aussitôt la vue de la carte')}

 /* ---------- La Foudre se voit : un arc par rebond, un éclat par touché, puis plus rien ; jamais vers un socle qu'on ne voit pas ---------- */
 etape='Foudre';console.log(etape);
 {const r=await p.evaluate(async()=>{const h=actors.filter(a=>a.hero),adv=actors.filter(a=>!a.hero),pv=actors.map(a=>a.hp);
   const places=actors.map(a=>[a.x,a.y]);h[0].x=40;h[0].y=50;adv[0].x=44;adv[0].y=47;adv[1].x=44;adv[1].y=54;render();
   infligeEtat(h[0],'Foudre');afterMove(h[0],true);
   const arcs=document.querySelectorAll('.vfx-foudre').length,eclats=document.querySelectorAll('.vfx-foudre-impact').length,touches=actors.filter((a,i)=>a.hp<pv[i]).length;
   await new Promise(ok=>setTimeout(ok,1500));const restes=document.querySelectorAll('.vfx-foudre,.vfx-foudre-impact').length;
   // En vue joueur, un adversaire que la troupe ne voit pas ne reçoit pas d'arc.
   adv[0].vu=false;adv[0].hidden=true;view='player';render();const cache=eclairFoudre(h[0],adv[0],0),vuCache=document.querySelectorAll('.vfx-foudre').length;view='mj';adv[0].vu=true;adv[0].hidden=false;
   // La scène reprend sa place et ses PV pour la suite de l'essai.
   actors.forEach((a,i)=>{a.x=places[i][0];a.y=places[i][1];a.hp=pv[i];a.states=(a.states||[]).filter(e=>!/^Foudre/.test(e))});if(typeof retireEtat==='function')actors.forEach(a=>{try{retireEtat(a,'Foudre')}catch(e){}});render();
   return {arcs,eclats,touches,restes,cache,vuCache}});
  dit(r.touches>=2&&r.arcs===r.touches&&r.eclats===r.touches,'un arc et un éclat par combattant touché',JSON.stringify(r));
  dit(r.restes===0,'l’effet fini, il ne reste rien sur la carte');
  dit(r.cache===0&&r.vuCache===0,'aucun arc vers un adversaire que le joueur ne voit pas')}

 /* ---------- 3. Un combat : il commence, un socle se glisse, le tour passe, il finit ---------- */
 etape='Combat';console.log(etape);
 await p.evaluate(()=>{basculerMode('combat');const b=document.getElementById('debuter-combat');if(b&&!b.hidden)b.click();selected=actors.findIndex(a=>a.hero);marked=new Set([selected]);render()});
 dit(await p.evaluate(()=>enCombat()&&round===1),'le combat commence au tour 1');
 const avant=await p.evaluate(()=>{const h=actors[selected],t=document.querySelector('#map-view .token[data-id="'+h.id+'"]').getBoundingClientRect();return {x:t.left+t.width/2,y:t.top+t.height/2,ax:h.x,ay:h.y}});
 await p.mouse.move(avant.x,avant.y);await p.mouse.down();for(let i=1;i<=12;i++){await p.mouse.move(avant.x-i*3,avant.y+i*2);await p.waitForTimeout(16)}await p.mouse.up();await p.waitForTimeout(250);
 dit(await p.evaluate(a=>{const h=actors[selected];return Math.abs(h.x-a.ax)+Math.abs(h.y-a.ay)>.5},avant),'un aventurier glissé à la souris change de place');
 await p.evaluate(()=>{tourSuivant()});await p.waitForTimeout(200);
 dit(await p.evaluate(()=>round===2),'« Tour suivant » passe au tour 2');
 // Lu aussitôt : un adversaire révélé encore debout relance le combat de lui-même dans la seconde, c'est la règle.
 dit(await p.evaluate(()=>{basculerMode('exploration');return !enCombat()}),'« Fin du combat » rend la main à l’exploration');
 await p.evaluate(()=>{actors.forEach(a=>{if(!a.hero)a.vu=false})});await p.waitForTimeout(200);

 /* ---------- Le journal se filtre, les touches 1 à 9 jouent la barre, Maj compare une pièce à celle qu'on porte ---------- */
 // Le journal est caché (sans-journal) au profit du groupe actif ; il se rouvre pour les essais qui le lisent.
 etape='Groupe actif, journal caché';console.log(etape);
 {const r=await p.evaluate(()=>{showPage('table');const G=document.getElementById('groupe-actif'),J=document.querySelector('.journal-panel'),l=actors.filter(a=>prendPartAventure(a)&&!a.horsCarte),l0=l.length,v0=view,s0=selected,m0=[...marked],o={cache:!J.offsetParent&&!document.getElementById('actors').offsetParent&&!document.getElementById('pv-panel').offsetParent&&getComputedStyle(document.getElementById('round').closest('.panel')).position==='fixed'};
   const a=l[l.length-1],xp=a.xp,b=()=>[...G.querySelectorAll('.ga')];a.xp=NIVEAUX_XP[2];render();o.n=b().length===l.length;o.niveau=b().map(x=>x.querySelector('.ga-niveau').textContent).join()===l.map(x=>niveauPaliers(x)).join()&&niveauPaliers(a)===3;
   b()[l.length-1].click();o.clic=actors[selected]===a&&b()[l.length-1].classList.contains('actif')&&G.querySelectorAll('.actif').length===1;a.xp=xp;
   {const D=document.getElementById('groupe-adverses'),e=actors.find(x=>x.hero===false&&campDe(x)==='adverse'&&!hasState(x,'Coma')),g=['vu','hidden','type','pnj','hp','horsCarte'].map(k=>[k,e[k]]),gc=ciblesDe(a).slice(),de=()=>[...D.children].find(x=>x.title.startsWith(nomNum(e)+' ·')),l=t=>{e.type=t;render();return de().offsetWidth};
    Object.assign(e,{vu:true,hidden:false,hp:e.max,horsCarte:false,pnj:false});const H=b()[0].offsetWidth;const x=D.getBoundingClientRect();o.bords=Math.abs(x.left)<=1&&Math.abs(G.getBoundingClientRect().right-innerWidth)<=1;o.tailles=l('standard')<H&&l('solitaire')===H&&l('alpha')===H&&l('boss')>H;
    poseCibles(a,[actors.indexOf(e)]);render();o.cible=!document.querySelector('.ga-cible,.pa-billes')&&b()[l0-1].title.endsWith('vise '+nomNum(e));
    const ar=a.armure;donneArmure(a,2);render();o.sansChiffre=[...G.querySelectorAll('.lifebar b')].every(x=>!x.offsetParent)&&[...G.querySelectorAll('.lifebar-text')].every(x=>!x.textContent);a.armure=ar;
    e.hidden=true;render();o.masque=!de();e.hidden=false;view='player';render();o.mjSeul=!D.children.length&&!G.querySelector('.ga-outils');view=v0;poseCibles(a,gc);g.forEach(([k,v])=>{if(v===undefined)delete e[k];else e[k]=v})}
   a.surBanc=true;render();o.banc=b().length===l.length-1;delete a.surBanc;view='player';render();o.joueur=b().every((x,k)=>x.disabled===!controlled(actors.indexOf(l[k])));
   view=v0;selected=s0;marked=new Set(m0);render();document.body.classList.remove('sans-journal','sans-combattants');o.revient=!!J.offsetParent&&!!document.getElementById('actors').offsetParent;return o});
  dit(Object.values(r).every(Boolean),'groupe actif : un aventurier par ligne, son niveau, sa cible, sans chiffre de PV, un clic le prend, pas le banc ; adversaires révélés au MJ seul, contre le bord gauche, à la taille de leur type ; journal, Combattants et Points de vie cachés, qui reviennent sans leur classe ; Tour de combat flottant',JSON.stringify(r))}
 etape='PV tirés par le bout de la barre';console.log(etape);
 {const pose=()=>p.evaluate(()=>{const a=actors.find(x=>prendPartAventure(x)&&!x.horsCarte);window.__pv=window.__pv||{a,g:['hp','armure','necrose','radiance'].map(k=>[k,a[k]]),s:selected};a.hp=a.max/2;delete a.armure;delete a.necrose;delete a.radiance;render();
    const q=document.querySelector('.ga[data-index="'+actors.indexOf(a)+'"] .lifebar').getBoundingClientRect();return {x:q.left+q.width/2,y:q.top+q.height/2,w:q.width}});
  const tire=async(dx,fin)=>{const b=await pose();await p.mouse.move(b.x,b.y);await p.mouse.down();await p.mouse.move(b.x+dx*b.w,b.y,{steps:4});const dit=await p.evaluate(()=>(document.querySelector('.pv-tenus')||{}).textContent),avant=await p.evaluate(()=>__pv.a.hp);if(fin)await p.keyboard.press(fin);await p.mouse.up();
    return [dit,avant,await p.evaluate(()=>__pv.a.hp)].join(' ; ')};
  const r=[await tire(-1/3),await tire(1/3),await tire(2),await tire(-1/3,'Escape'),await tire(0)];
  const o=await p.evaluate(()=>{const n=document.querySelectorAll('.ga-outils button').length,v=view;view='player';const q=document.querySelector('.ga .lifebar').getBoundingClientRect(),j=prisePV({target:document.querySelector('.ga .lifebar'),clientX:q.left+q.width/2,clientY:q.top+2});view=v;
   __pv.g.forEach(([k,x])=>{if(x===undefined)delete __pv.a[k];else __pv.a[k]=x});selected=__pv.s;delete window.__pv;render();return n===4&&!j&&!document.querySelector('.pv-tenus')});
  dit(o&&r.join('|')==='1 / 6 (−2) ; 3 ; 1|5 / 6 (+2) ; 3 ; 5|6 / 6 (+3) ; 3 ; 6|1 / 6 (−2) ; 3 ; 3| ; 3 ; 3','le MJ tire les PV par le bout de la barre : appliqués au relâchement, bornés, Échap renonce, un clic ne change rien ; « + » et soin au bas de chaque colonne',JSON.stringify(r))}
 await p.addInitScript(()=>addEventListener('DOMContentLoaded',()=>document.body.classList.remove('sans-journal','sans-combattants')));
 etape='Journal, touches, comparaison';console.log(etape);
 {const r=await p.evaluate(async()=>{logChat({name:'Jasnah',hero:true},'On y va ?');log('Éla fouille la salle.',{ton:'carte'});log('Kaël · Feu : 3 PV perdus.',{ton:'degats'});
   // v1.416 — Le bouton « Filtres » ouvre la liste à cocher ; chaque catégorie décochée cache ses lignes, sans rien retirer.
   const vus=caches=>{const l=document.getElementById('journal-filtres-liste');if(l.hidden)document.querySelector('#journal-chat [data-filtre="tout"]').click();
    l.querySelectorAll('input[data-cat]').forEach(x=>{const veut=!caches.includes(x.dataset.cat);if(x.checked!==veut)x.click()});
    return [...document.querySelectorAll('#journal>li')].filter(l=>l.offsetParent).map(l=>l.textContent+' '+[...l.querySelectorAll('.etat-texte')].map(x=>x.getAttribute('aria-label')).join(' '))};
   const tous=CATEGORIES_JOURNAL.map(([k])=>k),sauf=k=>tous.filter(x=>x!==k);
   const tout=vus([]).length,combat=vus(sauf('attaques')),explo=vus(sauf('exploration')),disc=vus(sauf('discussion'));vus([]);
   const ouverte=!document.getElementById('journal-filtres-liste').hidden;document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
   return {tout,combat,explo,disc,ouverte,fermee:document.getElementById('journal-filtres-liste').hidden,cases:document.querySelectorAll('#journal-filtres-liste input[data-cat]').length,
    total:document.querySelectorAll('#journal>li').length,champ:!!document.getElementById('journal-recherche'),puces:[...document.querySelectorAll('#journal-chat .journal-filtre')].map(b=>b.getAttribute('aria-label')).join(',')}});
  dit(r.combat.some(t=>t.includes('Feu'))&&!r.combat.some(t=>t.includes('fouille')||t.includes('On y va')),'seule « Attaques et dégâts » cochée : le combat seul',JSON.stringify(r.combat));
  dit(r.explo.length>=1&&r.explo.every(t=>!t.includes('Feu')&&!t.includes('On y va')),'seule « Exploration » cochée : l’exploration seule');
  dit(r.disc.length>=1&&r.disc.every(t=>t.includes('On y va')),'seule « Discussion » cochée : les paroles seules');
  dit(!r.champ&&r.puces.startsWith('Filtres')&&r.cases===10&&r.ouverte&&r.fermee,'un bouton « Filtres » ouvre dix catégories à cocher ; un clic dehors la ferme',JSON.stringify({puces:r.puces,cases:r.cases,ouverte:r.ouverte,fermee:r.fermee}));
  // v1.470 : Nouvelle session et Vider sur la ligne du haut ; Filtres à droite de la flèche d'envoi, sur la ligne d'écriture.
  {const l=await p.evaluate(()=>{const bs=[...document.querySelectorAll('#journal-filtres button')].filter(b=>!b.hidden),tops=new Set(bs.map(b=>Math.round(b.getBoundingClientRect().top)));
    const f=document.querySelector('#journal-chat .journal-filtre'),e=document.querySelector('#journal-chat button[type=submit]'),rf=f&&f.getBoundingClientRect(),re=e.getBoundingClientRect();
    return {n:bs.length,lignes:tops.size,noms:bs.map(b=>b.getAttribute('aria-label')).join(','),texte:bs.map(b=>b.textContent).join('')+(f?f.textContent:''),filtre:!!f&&rf.left>=re.right&&Math.abs(rf.top+rf.height/2-re.top-re.height/2)<3}});
   dit(l.n===2&&l.lignes===1&&l.noms==='Nouvelle session,Vider'&&l.filtre&&!/[A-Za-z]/.test(l.texte),'Nouvelle session et Vider sur une ligne, Filtres à droite de la flèche d’envoi, en icônes',JSON.stringify(l))}
  dit(r.tout>=3&&r.total>=r.tout,'tout coché, le journal entier revient : rien n’en est retiré')}
  // v1.416 — Le journal en transparence : un réglage de l'appareil, dans Paramètres.
  {const t=await p.evaluate(()=>{showPage('settings');const b=document.getElementById('journal-translucide-switch'),av=[b.textContent,document.body.classList.contains('journal-translucide')];b.click();
    const ap=[b.textContent,document.body.classList.contains('journal-translucide'),localStorage.getItem('amertume-journal-translucide')];showPage('table');
    const fond=getComputedStyle(document.querySelector('.journal-panel')).backgroundColor;b.click();return {av,ap,fond,apres:document.body.classList.contains('journal-translucide')}});
   dit(t.av[0]==='Activer'&&!t.av[1]&&t.ap[0]==='Désactiver'&&t.ap[1]&&t.ap[2]==='1'&&/rgba\(12, 10, 8, 0\.6/.test(t.fond)&&!t.apres,'Paramètres : le journal en transparence s’active et se désactive',JSON.stringify(t))}
 {await p.evaluate(()=>{basculerMode('combat');const b=document.getElementById('debuter-combat');if(b&&!b.hidden)b.click();selected=actors.findIndex(a=>a.hero);marked=new Set([selected]);
   // Un adversaire au contact : l'attaque du premier rond a une cible, le rond n'est pas grisé.
   {const h=actors[selected],adv=actors.find(a=>!a.hero&&a.hp>0);window.__place=[adv.x,adv.y,adv.vu];
    // Collés, socle contre socle : au contact quelle que soit la taille des socles. Les points du tour reviennent.
    window.__placeH=[h.x,h.y];h.x=30;h.y=40;adv.x=h.x+(tokenOf(h)+tokenOf(adv))/2*.9/mapSize().width*100;adv.y=h.y;adv.horsCarte=false;adv.hp=adv.max;adv.states=[];adv.vu=true;adv.hidden=false;[h,adv].forEach(a=>{if(Array.isArray(a.checks))a.checks=a.checks.map(()=>0)})}render();if(document.activeElement)document.activeElement.blur();
   window.__clics=[];document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('section.attack-card button');if(b)window.__clics.push(b.dataset.touche)},true)});
  const barre=await p.evaluate(()=>rondsDeLaBarre().map(b=>b.dataset.touche).join('')+'|'+document.querySelectorAll('section.attack-card .attack-row button[data-touche]').length);
  const avantTouche=await p.evaluate(()=>{const b=rondsDeLaBarre()[0];return {pourquoi:rondsDeLaBarre().map(b=>(b.getAttribute('aria-label')||'')+' / '+(b.dataset.dit||'')).join(' | ').slice(0,300),mode,round,cible:actors[selected]&&ciblesDe(actors[selected]).length,dialogue:[...document.querySelectorAll('dialog[open]')].map(d=>d.id).join(','),grise:!!b&&(b.disabled||b.classList.contains('inerte')),focus:document.activeElement&&(document.activeElement.id||document.activeElement.tagName),page:[...document.body.classList].filter(c=>c.startsWith('page-')).join(',')}});
  // Le premier rond du haut qui n'est pas grisé : un rond grisé ne répond pas, c'est voulu.
  const rang=await p.evaluate(()=>rondsDeLaBarre().findIndex(b=>!b.disabled&&!b.classList.contains('inerte')));
  if(rang<0)console.log('    (touche : '+JSON.stringify(await p.evaluate(()=>{const h=actors[selected],a=actors.find(x=>!x.hero&&x.hp>0);return {h:[h.x,h.y,tokenOf(h)],a:[a.x,a.y,tokenOf(a),a.horsCarte,a.vu],mur:wallsBetween(h,a,walls()),contact:inContact(h,a,mapSize(),tokenOf(h),tokenOf(a)),voit:partySees(a),cache:cachePour(a,actors.indexOf(a)),portee:reachableTargets(selected).map(i=>actors[i].name),etatsH:h.states,etatsA:a.states,attaques:(h.attacks||[]).map(x=>x.name+':'+x.range)}}))+')');
  if(rang>=0){const k=await p.evaluate(r=>rondsDeLaBarre()[r].dataset.touche,rang);await p.keyboard.press(k==='A'?'a':'Digit'+k)}await p.waitForTimeout(150);await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());fermerBulle();render()});
  await p.focus('#journal-texte');await p.keyboard.press('a');await p.keyboard.press('Digit1');await p.keyboard.press('Digit2');await p.evaluate(()=>{document.getElementById('journal-texte').value='';document.activeElement.blur()});
  const clics=await p.evaluate(()=>window.__clics.join(','));
  // La ligne du haut rebâtie hors du rendu (autre combattant choisi, document reçu) garde ses chiffres.
  const rebatie=await p.evaluate(()=>new Promise(ok=>{renderAttackChoices();setTimeout(()=>ok(rondsDeLaBarre().map(b=>b.dataset.touche||'-').join('')),30)}));
  dit(/^A/.test(rebatie)&&!rebatie.includes('-'),'rebâtie hors du rendu, la ligne du haut garde ses chiffres',rebatie);
  // L'icône d'un filtre se choisit parmi celles du site ; sans choix, l'emoji.
  {const r=await p.evaluate(()=>{catalog.logosFiltres={tout:'weapon_cotte.png'};render();const b=document.querySelector('#journal-chat [data-filtre="tout"]');
    const avec=!!b.querySelector('img');catalog.logosFiltres={};render();return {avec,emoji:b.textContent,sans:!b.querySelector('img')&&b.textContent==='📜'}});
   dit(r.avec&&r.emoji==='📜'&&r.sans,'l’icône choisie remplace l’emoji d’un filtre, et l’emoji revient sans choix',JSON.stringify(r))}
  dit(/^A\d*\|0$/.test(barre),'seuls les ronds de la ligne du haut portent leur chiffre',barre);
  dit(rang>=0&&clics===barre[rang],'la touche d’un rond du haut le joue, et rien ne part quand on écrit',(clics||'aucun clic')+' '+JSON.stringify({...avantTouche,rang}));
  await p.evaluate(()=>{const adv=actors.find(a=>!a.hero&&a.hp>0);[adv.x,adv.y,adv.vu]=window.__place;[actors[selected].x,actors[selected].y]=window.__placeH;actors.forEach(a=>{if(Array.isArray(a.checks))a.checks=a.checks.map(()=>0);a.hp=a.max});basculerMode('exploration');actors.forEach(a=>{if(!a.hero)a.vu=false});render()})}
 {const r=await p.evaluate(async()=>{const h=actors[selected],porte=objetDe((h.weapons||[])[0]),autre=catalog.items.find(o=>o.category==='weapon'&&o!==porte&&!(h.weapons||[]).includes(o.id));
   if(!porte||!autre)return {saute:true};
   const ancre=document.getElementById('journal-texte'),d=gearDetail(autre,null,false);d.hidden=false;d.classList.add('large');ouvrirBulle(ancre,d,'bulle-gear');
   /* Sans attendre : un rendu survenu entre-temps refermerait la bulle. */document.dispatchEvent(new KeyboardEvent('keydown',{key:'Shift'}));
   const c=document.querySelector('.bulles-comparaison'),avec=c?c.textContent:'';document.dispatchEvent(new KeyboardEvent('keyup',{key:'Shift'}));const apres=!!document.querySelector('.bulles-comparaison');fermerBulle();
   return {vu:!!c,bon:avec.includes(porte.name),apres,porte:porte.name,autre:autre.name}});
  dit(r.saute||(r.vu&&r.bon&&!r.apres),'Maj tenue sur une arme montre à côté celle que porte l’aventurier',JSON.stringify(r))}

 /* ---------- La recherche globale : Ctrl+K, un nom, Entrée ouvre ce qui est trouvé ---------- */
 etape='Recherche globale';console.log(etape);
 {await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());showPage('domaine')});await p.keyboard.press('Control+k');await p.waitForTimeout(100);
  const ouverte=await p.evaluate(()=>rechercheDialog.open&&document.activeElement.id==='recherche-globale-champ');
  const nom=await p.evaluate(()=>catalog.items.find(o=>o&&!o.forge&&o.name).name);await p.fill('#recherche-globale-champ',nom.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''));
  const premier=await p.evaluate(()=>rechercheTrouves[0]&&rechercheTrouves[0].nom);await p.keyboard.press('Enter');await p.waitForTimeout(200);
  const ouvert=await p.evaluate(()=>document.getElementById('item-editor').open&&catalog.items[itemIndex].name);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  const genres=await p.evaluate(()=>[...new Set(entreesRecherche().map(e=>e.genre))].sort().join(','));
  const carte=await p.evaluate(()=>{const e=chercheGlobal(maps[0].name).find(x=>x.genre==='Carte'||x.genre==='Paysage');e.ouvre();return document.body.classList.contains('page-maps')&&mapDraft===maps[0]});
  const joueur=await p.evaluate(()=>{showPage('table');view='player';ouvreRecherche();const o=rechercheDialog.open;view='mj';return o});
  dit(ouverte,'Ctrl+K ouvre la recherche, le champ prêt à écrire');
  dit(premier===nom&&ouvert===nom,'un nom tapé sans accents ni casse trouve l’objet, Entrée ouvre sa fiche',premier+' → '+ouvert);
  dit(['Aventurier','Bestiaire','Carte','Objet','Règles','Talent'].every(g=>genres.includes(g)),'talents, objets, Bestiaire, combattants, cartes et Règles sont cherchés',genres);
  dit(carte,'une carte trouvée s’ouvre dans l’onglet Cartes');dit(!joueur,'un joueur n’ouvre pas la recherche');
  await p.evaluate(()=>showPage('table'))}

 /* ---------- Très grande carte : un petit token garde sa vraie taille et ses proportions, le socle témoin se règle sans se cacher ---------- */
 etape='Petits tokens';console.log(etape);
 {const r=await p.evaluate(async()=>{const id0=currentMapId,draft=mapDraft,n0=maps.length,vue=[mapZoom,mapPanX,mapPanY],a=actors.find(x=>x.hero),g={x:a.x,y:a.y,h:a.horsCarte},o={};try{
   const m=ensure(newMap());m.echelle.t=.8;m.echelle.x=m.echelle.y=50;showPage('table');currentMapId=m.id;a.x=a.y=50;a.horsCarte=false;render();mapZoom=6;applyMapZoom();
   const t=document.querySelector('#map-view .token[data-id="'+a.id+'"]'),e=t.getBoundingClientRect(),c=document.getElementById('map').getBoundingClientRect(),v=t.getBoundingClientRect().width/t.offsetWidth;
   o.taille=+(e.width/(c.width*.8/100*6)).toFixed(2);o.bord=+(t.clientLeft*v/e.width).toFixed(3);
   plancheVfx('contondant',a,a,0);floatNumber(a,'✦ Gel','perte');volOrbe({x:45,y:50},a,'red','Gel');o.effets=[...document.querySelectorAll('#floaters .vfx,#floaters .orbe-vol')].map(x=>+(x.offsetWidth/tokenOf(a)).toFixed(1));await new Promise(ok=>setTimeout(ok,120));
   {const f=[...document.querySelectorAll('#floaters .floater')].find(x=>x.textContent.includes('Gel'));o.chiffre=f&&+(parseFloat(f.style.fontSize)/tokenOf(a)).toFixed(2)}document.getElementById('floaters').replaceChildren();
   o.centre=Math.hypot(e.left+e.width/2-(c.left+mapPanX+c.width/2*6),e.top+e.height/2-(c.top+mapPanY+c.height/2*6))<3;
   mapDraft=m;showPage('maps');renderCanvas();zoomC=6;applyCanvasZoom();const s=document.querySelector('.echelle-token').getBoundingClientRect(),q=document.querySelector('.echelle-grip').getBoundingClientRect(),W=document.getElementById('map-canvas').clientWidth;
   o.socle=+(s.width/(W*.8/100*6)).toFixed(2);o.poignee=Math.round(q.width);o.dehors=q.left>=s.right-1&&q.top>=s.bottom-1;
  }finally{zoomC=1;panCX=panCY=0;applyCanvasZoom();maps.splice(n0);currentMapId=id0;mapDraft=draft;[mapZoom,mapPanX,mapPanY]=vue;Object.assign(a,{x:g.x,y:g.y,horsCarte:g.h});showPage('table');render();applyMapZoom();saveMaps()}return o});
  dit(r.taille===1&&r.bord<.05&&r.centre,'Très grande carte : un petit token garde sa taille, sa place et un bord fin',JSON.stringify(r));
  dit(r.effets.length===2&&r.effets.every(x=>x<2.2)&&r.chiffre>.2&&r.chiffre<1,'… un effet d’attaque et un mot d’état restent à sa mesure',JSON.stringify(r));
  dit(r.socle===1&&r.poignee===14&&r.dehors,'… le socle témoin se voit en entier, sa poignée reste petite et à côté',JSON.stringify(r))}
 /* ---------- Une porte derrière un mur ne se voit pas, si près soit-elle ; de face, dans son mur ou de biais, oui ; close, elle a sa plaque ---------- */
 etape='Portes et vue';console.log(etape);
 {const r=await p.evaluate(async()=>{const id0=currentMapId,n0=maps.length,vt=vueTroupe,g=actors.map(a=>[a.x,a.y,a.horsCarte]),o={};try{for(const u of [.8,5.68]){const v=u*1.6;
   const R=(x,y,w,h)=>({anneaux:[[[50+x*u,50+y*v],[50+(x+w)*u,50+y*v],[50+(x+w)*u,50+(y+h)*v],[50+x*u,50+(y+h)*v]]]}),D=(x,y,w,h,k)=>({id:crypto.randomUUID(),x:50+x*u,y:50+y*v,w:w*u,h:h*v,...k});
   const m=ensure(newMap());m.ratio=1.6;m.echelle.t=u;m.obscuriteOff=true;m.matiere=[R(2.6,-3,.13,6),R(-3,-3,5.73,.13),R(-3.6,-3,.6,1.6),R(-3.6,-.2,.6,3.2),R(-3,2.9,1,.13),R(-.8,2.9,3.53,.13)];
   m.doors=[D(2.93,.5,1.5,.45),D(.8,-4.9,.45,1.7),D(-3.6,-1.4,.6,1.2),D(-2,2.75,1.2,.4),D(.6,2.8,1,.3,{fenetre:true}),D(.9,-1.6,1.2,.4,{a:35})];
   vueTroupe=true;currentMapId=m.id;showPage('table');actors.forEach((a,i)=>{a.horsCarte=!!i;a.x=a.y=50});render();await new Promise(ok=>setTimeout(ok,300));resetFog(false,true);render();
   o[u]=m.doors.map(d=>doorInSight(d)?1:0).join('')+' '+document.querySelectorAll('#map-fenetres .porte-fond').length+' '+[...new Set([...document.querySelectorAll('#map-fenetres .door.pleine')].map(e=>getComputedStyle(e).stroke))]}
  }finally{vueTroupe=vt;maps.splice(n0);currentMapId=id0;actors.forEach((a,i)=>{[a.x,a.y,a.horsCarte]=g[i]});render();saveMaps()}return o});
  dit(r['0.8']==='001111 3 none'&&r['5.68']==='001111 3 none','une porte derrière un mur reste cachée, celles de la pièce se voient avec leur plaque',JSON.stringify(r))}
 /* ---------- Ajuster : l'image d'un adversaire remplit son rond, se règle, et n'est jamais remplacée ---------- */
 etape='Ajuster un token';console.log(etape);
 {const r=await p.evaluate(async()=>{const garde=structuredClone(catalog),avant=[...actors],n0=maps.length,draftCarte=mapDraft,o={};try{
   const c=document.createElement('canvas');c.width=100;c.height=200;c.getContext('2d').fillRect(0,0,100,200);const image=c.toDataURL('image/webp');
   const m={...structuredClone(catalog.monsters[0]),id:'aj-spectre',name:'Spectre d’essai',image};delete m.cadrage;catalog.monsters.push(m);
   const a=fromMonster(m);a.id='aj-1';a.x=a.y=50;a.vu=a.revealed=true;actors.push(a);const carte=newMap();carte.foes=[{x:20,y:20,tpl:structuredClone(m)}];render();
   const im=()=>document.querySelector('.token[data-id="aj-1"]>.portrait')||[...document.querySelectorAll('.token>.portrait')].find(x=>x.src===image);
   o.plein=getComputedStyle(im()).objectFit+im().style.transform;
   // La fenêtre « Ajouter un adversaire » : une image haute y tient dans un rond, elle ne s'étire pas.
   openScenePicker('foe');const v0=[...document.querySelectorAll('.pick-ligne .avatar img')].find(x=>x.src===image);await v0.decode();{const t=v0.getBoundingClientRect(),c=v0.parentElement;o.rond=[t.width,t.height,c.clientWidth].map(Math.round)}sceneDialog2.close();
   openActor(null,false,catalog.monsters.length-1);const b=document.getElementById('token-cadrage');o.bouton=!!b&&!b.hidden;b.click();
   await document.getElementById('cadrage-image').decode();glisseCadrage(0,-54);o.haut={...cadrageEssai};zoomeCadrage(2);glisseCadrage(-1000,0);o.bord={...cadrageEssai};document.getElementById('cadrage-oui').click();
   o.pasEncore=!m.cadrage&&!a.cadrage;document.getElementById('actor-form').requestSubmit();
   const m2=catalog.monsters.find(x=>x.id==='aj-spectre'),v=actors.find(x=>x.id==='aj-1');
   o.garde=[m2.cadrage,v.cadrage,maps.find(x=>x.id===carte.id).foes[0].tpl.cadrage].map(x=>JSON.stringify(x));o.image=m2.image===image&&v.image===image;
   o.style=im().style.transform+' '+im().style.clipPath;const l=structuredClone(catalog);normalizeCatalog(l);o.relu=JSON.stringify(l.monsters.find(x=>x.id==='aj-spectre').cadrage);
   openActor(null,false,catalog.monsters.indexOf(m2));document.getElementById('token-cadrage').click();document.getElementById('cadrage-centre').click();document.getElementById('cadrage-oui').click();document.getElementById('actor-form').requestSubmit();
   const v2=actors.find(x=>x.id==='aj-1');o.retour=!('cadrage' in v2)&&!catalog.monsters.find(x=>x.id==='aj-spectre').cadrage&&!im().style.transform;
   // v1.614 : le token d'un aventurier s'ajuste aussi, sur la carte comme dans la colonne du groupe.
   c.getContext('2d').clearRect(0,0,50,50);const visage=c.toDataURL('image/webp'),hi=actors.findIndex(x=>x.hero),h=actors[hi]=structuredClone(actors[hi]),jeton=()=>document.querySelector('.token[data-id="'+h.id+'"]>.portrait');h.image=visage;h.horsCarte=false;h.enAventure=true;delete h.cadrage;
   const regle=async f=>{openActor(hi,true);const t=document.getElementById('token-cadrage'),vu=!t.hidden;t.click();await document.getElementById('cadrage-image').decode();f();document.getElementById('cadrage-oui').click();document.getElementById('actor-form').requestSubmit();render();return vu};
   o.heros=[await regle(()=>zoomeCadrage(2)),actors[hi].cadrage&&actors[hi].cadrage.z,poseCadrageVu(jeton()),poseCadrageVu(visageDe(actors[hi],'x').firstChild),(renderAccueil(),poseCadrageVu([...document.querySelectorAll('.accueil-portrait img')].find(x=>x.src===visage))),actors[hi].image===visage];
   // v1.616 : partout où le héros se montre, son image porte le cadrage.
   selected=hi;render();o.partout=[];for(const g of ['table','accueil','heroes','domaine']){showPage(g);await new Promise(r=>setTimeout(r,60));const l=[...document.images].filter(i=>i.src===visage&&i.id!=='cadrage-image'&&i.closest('.page,main,header,section'));o.partout.push([g,l.length,l.filter(i=>i.style.transform!=='scale(2)').map(i=>(i.parentElement.className||i.className)).join('|')])}showPage('table');
   await regle(()=>document.getElementById('cadrage-centre').click());o.herosRetour=!actors[hi].cadrage;function poseCadrageVu(i){return i&&i.style.transform}
  }finally{if(cadrageDialog.open)cadrageDialog.close();if(actorDialog.open)actorDialog.close();catalog=garde;actors.splice(0,actors.length,...avant);maps.splice(n0);mapDraft=draftCarte;renderCatalogPages();render();saveMaps()}return o});
  dit(r.plein==='cover'&&r.bouton&&r.haut.y===25&&r.haut.x===50&&r.bord.x===100&&r.bord.y===33.33&&r.pasEncore,'Ajuster un token : l’image remplit le rond ; glissée et zoomée, elle garde son centre et ses bords, et rien ne change avant d’enregistrer',JSON.stringify(r));
  dit(r.rond[0]>20&&r.rond[0]===r.rond[1]&&r.rond[1]===r.rond[2],'… dans « Ajouter un adversaire », sa vignette reste ronde',JSON.stringify(r.rond));
  dit(r.garde.every(x=>x===JSON.stringify(r.bord))&&r.relu===r.garde[0]&&r.image&&r.style.startsWith('scale(2)')&&r.style.includes('circle(25%')&&r.retour&&r.heros.join()==='true,2,scale(2),scale(2),scale(2),true'&&r.herosRetour&&r.partout.every(x=>!x[2])&&r.partout[0][1]>=3&&r.partout[2][1]>=1,'… le réglage gagne le Bestiaire, la table et les cartes, l’image reste la même ; « Recentrer » l’efface ; pareil pour un aventurier',JSON.stringify(r))}
 /* ---------- Importer sur la carte ouverte : les poses entrent, le reste ne bouge pas, deux fois n'ajoute rien, ⌘Z reprend tout ---------- */
 etape='Importer sur cette carte';console.log(etape);
 {const r=await p.evaluate(async()=>{const garde={catalog:structuredClone(catalog),notes:structuredClone(notesMJ),draft:mapDraft},o={},n0=maps.length;try{
   const m=ensure(newMap());m.matiere=[{anneaux:[[[1,1],[2,1],[2,9],[1,9]]]}];m.objets=[{id:'mien',nom:'Mon coin',x:5,y:5,taille:'small',visible:true,items:[],tresor:'',test:{comp:3,reussites:1}}];notesDe(m.id).push({id:'ma-note',x:1,y:1,titre:'À moi',texte:'',logo:''});
   const mur=JSON.stringify(m.matiere),pris=catalog.items[0].id;
   const paquet={genre:'aventure',id:'essai-poses',nom:'Manoir',items:[{id:pris,name:'Bocal d’essai',category:'object'}],monsters:[{id:'ep-rat',name:'Rat d’essai',pv:4,attacks:[]}],maps:[
     {name:'Cave',objets:[{id:'z',nom:'Autre étage',x:1,y:1}]},
     {name:m.name,image:'data:image/webp;base64,AAAA',matiere:[{anneaux:[[[50,50],[60,50],[60,60]]]}],doors:[{x:1,y:1,w:2,h:2}],foes:[{id:'f1',x:30,y:40,tpl:{id:'ep-rat',name:'Rat d’essai'}},{id:'f1',x:35,y:40,cache:true,tpl:{name:'Rat d’essai'}},{id:'f3',x:1,y:1,tpl:{name:'Inconnu d’essai'}}],
      objets:[{id:'mien',nom:'Établi',x:20,y:20,visible:false,items:[pris],test:{comp:3,reussites:2}}],coffres:[{id:'c',nom:'Malle',x:10,y:10,w:4,h:4}],pieges:[{id:'p',nom:'Trappe',x:50,y:50,w:4,h:4}],lumieres:[{id:'l',nom:'Lampe',x:9,y:9,rayon:4}],notes:[{x:34,y:31,titre:'Le couloir des herbiers',texte:'Paillasses'}]}]};
   const lis=()=>{const f=lisPoses(JSON.stringify(paquet),'essai.json');apercuPoses(f);return document.getElementById('aventure-corps').innerText},ok=()=>document.getElementById('aventure-oui').click(),etat=()=>[m2().foes.length,m2().objets.length,m2().coffres.length,m2().pieges.length,m2().lumieres.length,notesDe(m.id).length].join(),m2=()=>maps.find(x=>x.id===m.id);
   o.avant=etat();o.apercu=lis();o.intact=etat()===o.avant&&!catalog.monsters.some(x=>x.name==='Rat d’essai');ok();o.apres=etat();
   const x=m2(),b=catalog.items.find(y=>y.name==='Bocal d’essai'),rat=catalog.monsters.find(y=>y.name==='Rat d’essai');
   o.lien=!!b&&b.id!==pris&&x.objets[1].items[0]===b.id&&x.objets[1].id!=='mien'&&x.objets[1].visible===false;o.modele=!!rat&&x.foes.every(f=>f.tpl.id===rat.id&&f.tpl.pv===4)&&x.foes[0].id!==x.foes[1].id&&x.foes[1].cache===true;
   o.reste=JSON.stringify(x.matiere)===mur&&!x.doors.length&&!x.image&&maps.length===n0+1&&!('notes' in x);
   notesDe(m.id).push({id:'plus-tard',x:2,y:2,titre:'Écrite ensuite',texte:'',logo:''});
   undo();o.annule=etat();redo();o.refait=etat();
   paquet.maps[1].objets.push({id:'n2',nom:'Second passage',x:3,y:3,items:[pris]});paquet.maps[1].foes=[paquet.maps[1].foes[0]];paquet.maps[1].notes=[];paquet.maps[1].coffres=[];paquet.maps[1].pieges=[];paquet.maps[1].lumieres=[];
   o.second=lis();ok();const y=m2();o.memeObjet=y.objets[y.objets.length-1].nom==='Second passage'&&y.objets[y.objets.length-1].items[0]===b.id&&catalog.items.filter(q=>q.name==='Bocal d’essai').length===1&&y.foes.length===2;
   // La même aventure importée entière : la carte arrive avec ses notes, que les joueurs ne reçoivent pas.
   paquet.id='essai-poses-2';paquet.maps[1].notes=[{x:3,y:4,titre:'Note de carte',texte:'x'}];const a=prepareAventure(lisAventure(JSON.stringify(paquet),'e'));ajouteAventure(a);const c=maps[maps.length-1];o.entiere=notesDe(c.id).length===1&&!('notes' in c);
  }finally{if(aventureDialog.open)aventureDialog.close();catalog=garde.catalog;notesMJ=garde.notes;sauveNotesMJ();maps.splice(n0);mapDraft=garde.draft;undoStack=[];redoStack=[];renderCatalogPages();saveMaps()}return o});
  dit(r.apercu.includes('Établi')&&r.apercu.includes('Le couloir des herbiers')&&r.apercu.includes('Inconnu d’essai')&&!r.apercu.includes('Autre étage')&&r.intact,'Importer sur cette carte : l’aperçu nomme ce qui va entrer, sur la carte du même nom, sans rien changer encore',r.apercu);
  dit(r.avant==='0,1,0,0,0,1'&&r.apres==='2,2,1,1,1,2'&&r.lien&&r.modele&&r.reste,'… les éléments et les notes s’ajoutent, liens justes ; image, murs, portes et éléments en place ne bougent pas',JSON.stringify(r));
  dit(r.annule==='0,1,0,0,0,2'&&r.refait==='2,2,1,1,1,3','… ⌘Z retire l’import, notes comprises, sans toucher aux autres notes ; ⇧⌘Z le remet',r.annule+' / '+r.refait);
  dit(r.second.includes('(déjà là)')&&r.memeObjet&&r.entiere,'… un second passage n’ajoute que le nouveau ; une aventure entière apporte ses notes, hors de la carte',JSON.stringify([r.second,r.memeObjet,r.entiere]))}
 /* ---------- Une aventure : l'aperçu montre tout, l'import ajoute tout, le retrait ôte tout sauf ce qui sert ailleurs ---------- */
 etape='Aventure';console.log(etape);
 {const r=await p.evaluate(async()=>{const avant={t:catalog.talents.length,o:catalog.items.length,m:catalog.monsters.length,c:maps.length},prisId=catalog.items[0].id;
   // Un paquet comme Claude le produirait : un talent, deux objets (l'un sous un identifiant déjà pris), un adversaire qui cite le talent, une carte qui pose l'objet.
   const paquet={app:'amertume_online',genre:'aventure',version:1,id:'essai-crypte',nom:'Crypte d’essai',
    talents:[{...structuredClone(catalog.talents[0]),id:'av-talent',name:'Murmure d’essai'}],
    items:[{...structuredClone(catalog.items[0]),id:prisId,name:'Clef d’os'},{...structuredClone(catalog.items[1]),id:'av-objet-2',name:catalog.items[1].name}],
    monsters:[{...structuredClone(catalog.monsters[0]),id:'av-goule',name:'Goule d’essai',talents:['av-talent']}],
    maps:[{id:'av-carte',name:'Crypte',objets:[{id:'po1',item:prisId,x:50,y:50}],foes:[]}]};
   const a=prepareAventure(lisAventure(JSON.stringify(paquet),'essai.json'));
   const clef=a.items.find(x=>x.name==='Clef d’os');
   const apercu=(apercuAventure(a),document.getElementById('aventure-corps').textContent);aventureDialog.close();
   const reg=ajouteAventure(a);
   const ici={t:catalog.talents.some(x=>x.name==='Murmure d’essai'),o:catalog.items.some(x=>x.name==='Clef d’os'),m:catalog.monsters.some(x=>x.name==='Goule d’essai'&&(x.talents||[]).includes('av-talent')),c:maps.some(x=>x.name==='Crypte'&&x.objets[0].item===clef.id)};
   let double='';try{ajouteAventure(prepareAventure(lisAventure(JSON.stringify(paquet),'essai.json')))}catch(e){double=e.message}
   // L'aventurier porte la Clef d'os : elle sert ailleurs.
   const h=actors.find(x=>x.hero);h.inventaire=[...(h.inventaire||[]),clef.id];
   const bilan=bilanRetrait(reg);retireAventure(reg,false);
   const apres1={clef:catalog.items.some(x=>x.id===clef.id),goule:catalog.monsters.some(x=>x.name==='Goule d’essai'),carte:maps.some(x=>x.name==='Crypte'),inscrite:aventuresImportees().map(x=>x.nom+':'+resumeAventure(x)).join()};
   retireAventure(aventuresImportees().find(x=>x.id==='essai-crypte'),true);h.inventaire=h.inventaire.filter(x=>x!==clef.id);
   const apres2={clef:catalog.items.some(x=>x.id===clef.id),inscrite:aventuresImportees().length};
   return {renomme:clef.id!==prisId,apercu,ici,double,sert:bilan.items.filter(x=>x.sert).map(x=>x.nom),apres1,apres2,
    retour:catalog.talents.length===avant.t&&catalog.items.length===avant.o&&catalog.monsters.length===avant.m&&maps.length===avant.c}});
  dit(r.apercu.includes('Murmure d’essai')&&r.apercu.includes('Clef d’os')&&r.apercu.includes('Goule d’essai')&&r.apercu.includes('Crypte')&&r.apercu.includes('(nom déjà pris)'),'l’aperçu nomme tout ce qui va entrer, et les noms déjà pris');
  dit(r.renomme&&r.ici.t&&r.ici.o&&r.ici.m&&r.ici.c,'l’import ajoute tout ; un identifiant déjà pris est changé, et la carte suit',JSON.stringify(r.ici));
  dit(r.double.includes('déjà importée'),'la même aventure ne s’importe pas deux fois');
  dit(r.sert.join()==='Clef d’os'&&r.apres1.clef&&!r.apres1.goule&&!r.apres1.carte&&r.apres1.inscrite.includes('1 objet'),'le retrait ôte tout, sauf l’objet qu’un aventurier porte, qui reste inscrit',JSON.stringify(r.apres1));
  dit(!r.apres2.clef&&r.apres2.inscrite===0&&r.retour,'« Retirer aussi ce qui sert ailleurs » achève : le contenu revient à ce qu’il était',JSON.stringify(r.apres2))}

 /* ---------- v1.408 — La détection des murs est retirée ; une carte qui porte des murs détectés se nettoie toujours ---------- */
 etape='Murs automatiques retirés';console.log(etape);
 {const r=await p.evaluate(()=>{showPage('maps');const m=newMap();m.name='Essai murs';renderMapList();renderCanvas();
   const sansAuto=document.getElementById('map-murs-auto-effacer').hidden,plusDeDetection=!document.getElementById('map-murs-auto')&&!document.getElementById('murs-auto')&&typeof ouvreMursAuto==='undefined';
   ajouteMatiere(m,[[2,2],[6,2],[6,6],[2,6]]);m.matiere.push({anneaux:[[[20,20],[40,20],[40,40],[20,40]]],auto:true});
   ajouteMatiere(m,[[30,30],[50,30],[50,50],[30,50]]);const separes=matiereDe(m).filter(x=>x.auto).length===1;renderCanvas();
   const montre=!document.getElementById('map-murs-auto-effacer').hidden;document.getElementById('map-murs-auto-effacer').click();
   const restent=matiereDe(m),annule=(undo(),matiereDe(mapDraft).filter(x=>x.auto).length);
   {const i=maps.findIndex(x=>x.id===m.id);if(i>=0)maps.splice(i,1)}mapDraft=maps[0]||null;renderMapList();showPage('table');
   return {sansAuto,plusDeDetection,separes,montre,restent:restent.length,restentAuto:restent.filter(x=>x.auto).length,annule}});
  dit(r.plusDeDetection&&r.sansAuto,'plus de détection ; sans mur détecté, pas de bouton',JSON.stringify(r));
  dit(r.separes&&r.montre&&r.restentAuto===0&&r.restent===2&&r.annule===1,'un mur détecté d’avant s’efface d’un coup, sans toucher aux murs tracés, et l’effacement s’annule')}

 /* ---------- v1.584 — Importer un masque de collision : du PNG aux bloqueurs, aperçu, annulation, enregistrement ---------- */
 etape='Masque de collision';console.log(etape);
 {const png=(w,h,dessin)=>p.evaluate(([w,h,d])=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#607050';x.fillRect(0,0,w,h);
    x.fillStyle=x.strokeStyle='#ff00ff';new Function('x','w','h',d)(x,w,h);return c.toDataURL('image/png')},[w,h,dessin]);
  let __portesBic='[]';
  const choisit=async url=>{await p.setInputFiles('#masque-fichier',{name:'masque.png',mimeType:'image/png',buffer:Buffer.from(url.split(',')[1],'base64')});await p.waitForFunction(()=>masqueDialog.open,{timeout:5000})};
  const etat=()=>p.evaluate(()=>({ouvert:masqueDialog.open,n:matiereDe(mapDraft).length,bilan:document.getElementById('masque-bilan').textContent,info:document.getElementById('masque-info').textContent,
   valide:!document.getElementById('masque-valider').disabled,alerte:!document.getElementById('masque-alerte').hidden,apercu:document.querySelectorAll('#masque-apercu .masque-skin').length}));
  // Un mur rond creux, un mur droit percé d'une porte, un pilier : 4 bloqueurs.
  const MURS="x.lineWidth=w*.02;x.beginPath();x.arc(w*.25,h*.5,w*.12,0,7);x.stroke();x.fillRect(w*.5,h*.48,w*.15,h*.04);x.fillRect(w*.7,h*.48,w*.2,h*.04);x.fillRect(w*.8,h*.2,w*.03,w*.03)";
  const fond=await png(800,500,'');
  await p.evaluate(async f=>{showPage('maps');const m=newMap();m.name='Essai masque';m.image=f;m.ratio=1.6;m.doors=[{x:65,y:48,w:5,h:4,open:false}];ajouteMatiere(m,[[2,2],[6,2],[6,6],[2,6]]);
   undoStack=[];redoStack=[];document.querySelector('[data-famille="blocage"].famille-outil').click();renderMapList();renderCanvas()},fond);
  dit(await p.isVisible('#map-masque'),'le bouton est parmi les outils de blocage');
  await choisit(await png(800,500,MURS));let e=await etat();
  dit(e.valide&&!e.alerte&&e.apercu===1&&e.n===1&&/^4 bloqueurs/.test(e.bilan)&&/aux dimensions de la carte/.test(e.info),'l’aperçu montre 4 bloqueurs, rien n’est encore posé',JSON.stringify(e));
  await p.click('#masque-annuler');e=await etat();
  dit(!e.ouvert&&e.n===1&&await p.evaluate(()=>undoStack.length===0),'« Annuler » ne laisse rien');
  await choisit(await png(1600,1000,MURS));e=await etat();
  dit(e.valide&&!e.alerte&&/remis à l’échelle/.test(e.info),'un masque deux fois plus grand est remis à l’échelle',e.info);
  await p.click('#masque-valider');
  const pose=await p.evaluate(()=>{const m=mapDraft,mur=(x,y)=>matiereSous(m,[x,y])>=0,
     coupe=(a,b)=>!!wallsBetween({x:a[0],y:a[1]},{x:b[0],y:b[1]},obstaclesFrom(m)),ferme=coupe([67.5,30],[67.5,70]);m.doors[0].open=true;const ouverte=coupe([67.5,30],[67.5,70]);m.doors[0].open=false;
   return {arrete:coupe([60,30],[60,70])&&coupe([25,50],[25,80])&&!coupe([25,50],[30,52]),porteArrete:ferme&&!ouverte,n:matiereDe(m).length,natif:matiereDe(m).every(q=>Object.keys(q).join()==='anneaux'),anneau:mur(13,50),creux:!mur(25,50),porte:!mur(67.5,50),murs:mur(60,50)&&mur(80,50),ancien:mur(4,4),
    portes:JSON.stringify(m.doors),pas:undoStack.length}});
  dit(pose.n===5&&pose.natif&&pose.anneau&&pose.creux&&pose.murs&&pose.ancien&&pose.arrete,'validés, ce sont des bloqueurs du jeu, le mur rond reste creux, l’ancien tracé reste',JSON.stringify(pose));
  dit(pose.porte&&pose.porteArrete&&pose.portes==='[{"x":65,"y":48,"w":5,"h":4,"open":false}]'&&pose.pas===1,'le passage reste libre, la porte est intacte, un seul pas d’annulation');
  const h=await p.evaluate(()=>{const s=()=>JSON.stringify(matiereDe(mapDraft)),apres=s();undo();const n=matiereDe(mapDraft).length;redo();const pareil=s()===apres;
   mapSel={kind:'matiere',i:matiereSous(mapDraft,[81,21])};const ote=supprimeSelection(),reste=matiereDe(mapDraft).length;undo();return {n,pareil,ote,reste,fin:s()===apres,s:apres}});
  dit(h.n===1&&h.pareil&&h.ote&&h.reste===4&&h.fin,'l’import s’annule et se rétablit d’un coup, un bloqueur seul s’efface',JSON.stringify({...h,s:0}));
  // Une copie retouchée et un autre rapport : l'avertissement barre « Valider » tant qu'on ne l'accepte pas.
  await choisit(await png(1000,1000,MURS));e=await etat();const barre=!e.valide&&e.alerte;await p.check('#masque-etirer');
  dit(barre&&(await etat()).valide,'d’autres proportions : averti, et « Valider » attend l’accord');
  await p.click('#masque-annuler');
  await choisit(await png(800,500,''));e=await etat();dit(!e.valide&&/Aucune surface magenta/.test(e.bilan),'sans magenta, rien à importer');await p.click('#masque-annuler');
  // Remplacer : ce qui est verrouillé et les portes restent.
  await p.evaluate(()=>{matiereDe(mapDraft)[matiereSous(mapDraft,[4,4])].verrou=true});
  await choisit(await png(800,500,'x.fillRect(w*.4,h*.1,w*.1,h*.1)'));await p.check('#masque-remplacer');await p.click('#masque-valider');
  const r=await p.evaluate(()=>{const o={n:matiereDe(mapDraft).length,v:matiereDe(mapDraft).filter(q=>q.verrou).length,portes:mapDraft.doors.length};undo();return o});
  dit(r.n===2&&r.v===1&&r.portes===1,'« Remplacer » garde les portes et ce qui est verrouillé',JSON.stringify(r));
  await p.evaluate(()=>{delete matiereDe(mapDraft)[matiereSous(mapDraft,[4,4])].verrou});
  /* v1.585 : recaler et amincir. Le geste, les flèches et les champs mènent au même endroit ; ce qui est posé est ce que l'aperçu montrait. */
  {const rec=()=>p.evaluate(()=>masqueJob.rec),pret=()=>p.waitForFunction(()=>!document.getElementById('masque-valider').disabled,{timeout:5000});
   await choisit(await png(800,500,MURS));const neutre=await p.evaluate(()=>JSON.stringify(masqueJob.polys)===JSON.stringify(polygonesDuMasque(masqueMagenta(masqueJob.rgba,55),masqueJob.w,masqueJob.h,2)));
   dit(neutre,'réglages au neutre : les bloqueurs de la v1.584, à l’identique');
   await p.click('#masque-recal summary');const c=await p.locator('#masque-apercu').boundingBox(),k=800/c.width,cx=c.x+c.width*.45,cy=c.y+c.height*.75;
   await p.mouse.move(cx,cy);await p.mouse.down();await p.mouse.move(cx+20,cy+8,{steps:3});await p.mouse.move(cx+40,cy+16,{steps:3});const attend=await p.evaluate(()=>document.getElementById('masque-valider').disabled);await p.mouse.up();
   let r=await rec();dit(attend&&Math.abs(r.x-40*k)<=1&&Math.abs(r.y-16*k)<=1,'glissé, le masque suit la main, et « Valider » attend le calcul',JSON.stringify(r));
   await p.keyboard.press('ArrowLeft');await p.keyboard.press('Shift+ArrowUp');const f=await rec();dit(f.x===r.x-1&&f.y===r.y-10,'les flèches poussent d’un pixel, de dix avec Maj');
   await p.keyboard.press('Control+z');await p.keyboard.press('Delete');dit(await p.evaluate(s=>JSON.stringify(matiereDe(mapDraft))===s,h.s),'fenêtre ouverte, ⌘Z et Suppr ne touchent pas la carte derrière');
   {const g=await p.locator('.masque-boite .grip.w').boundingBox();await p.mouse.move(g.x+g.width/2,g.y+g.height/2);await p.mouse.down();await p.mouse.move(g.x+g.width/2+40,g.y+g.height/2,{steps:3});await p.mouse.up();
    r=await rec();dit(r.ex<100&&Math.abs(r.ex-r.ey)<.01,'une poignée redimensionne, proportions gardées',JSON.stringify(r))}
   await p.click('#masque-zoom-plus');await p.click('#masque-reinit');r=await rec();dit(JSON.stringify(r)==='{"x":0,"y":0,"ex":100,"ey":100,"a":0}'&&await p.evaluate(()=>masqueJob.z===1.25),'« Réinitialiser le recalage » remet tout au neutre, sans toucher au zoom');
   const champ=(id,v)=>p.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event(e.type==='number'?'change':'input'))},[id,v]);
   await champ('masque-a',3);await champ('masque-x',12);await champ('masque-retrait',4);await p.waitForTimeout(200);await pret();
   const vu=await p.evaluate(()=>JSON.stringify(masqueJob.polys)),bilan=(await etat()).bilan;await champ('masque-opacite',0);dit(vu===await p.evaluate(()=>JSON.stringify(masqueJob.polys))&&/^4 bloqueurs/.test(bilan),'l’opacité ne change rien aux bloqueurs, le retrait n’en perd aucun',bilan);
   await p.check('#masque-remplacer');await pret();const montre=await p.evaluate(()=>JSON.stringify(masqueJob.polys));await p.click('#masque-valider');
   const u=await p.evaluate(l=>{const c=l=>l.map(q=>q.anneaux.map(a=>[...a,a[0]])),m=matiereDe(mapDraft),o={reste:Clipper.xor(c(m),c(JSON.parse(l))).length,cles:Object.keys(mapDraft).filter(k=>/masque|recal/.test(k)).length,portes:mapDraft.doors.length};undo();return {...o,annule:JSON.stringify(matiereDe(mapDraft))}},montre);
   dit(u.reste===0&&u.cles===0&&u.portes===1&&u.annule===h.s,'ce qui est posé est l’aperçu, à l’identique ; aucun réglage ne reste sur la carte ; ⌘Z défait tout')}
  /* v1.587 : le masque bicolore, du PNG à la table. Sept portes, une seule annulation ; chacune barre close, laisse passer ouverte. */
  {const {W,H,PORTES,plan}=createRequire(import.meta.url)(path.join(RACINE,'plan-bicolore.cjs'));
   const image=b=>p.evaluate(([w,h,l])=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),d=x.createImageData(w,h);let i=0;l.forEach(([n,...q])=>{for(let k=0;k<n;k++,i+=4)d.data.set([...q,255],i)});x.putImageData(d,0,0);return c.toDataURL('image/png')},
    [W,H,(px=>{const l=[];for(let i=0;i<px.length;i+=4){const z=l[l.length-1];if(z&&z[1]===px[i]&&z[2]===px[i+1]&&z[3]===px[i+2])z[0]++;else l.push([1,px[i],px[i+1],px[i+2]])}return l})(plan(b))]);
   const vieux=await image(false),bic=await image(true),lu=()=>p.evaluate(()=>({n:masqueJob.portes.length,texte:document.getElementById('masque-portes-texte').textContent,cache:document.getElementById('masque-portes-ligne').hidden,avis:document.getElementById('masque-avis').textContent,vues:document.querySelectorAll('#masque-apercu .porte:not(.refus)').length,polys:JSON.stringify(masqueJob.polys)}));
   await p.evaluate(()=>{window.__avantBic={draft:mapDraft,undoStack};const m=newMap();m.name='Essai bicolore';m.ratio=1322/1190;undoStack=[];renderMapList();renderCanvas()});
   await choisit(vieux);const a=await lu();await p.click('#masque-annuler');await choisit(bic);const b=await lu();
   dit(a.n===0&&a.cache&&b.n===7&&!b.cache&&b.vues===1&&/7 trouvées/.test(b.texte)&&!b.avis&&a.polys===b.polys,'masque bicolore : 7 portes contre 0, et les mêmes murs',JSON.stringify([a.n,a.cache,b.n,b.texte,b.avis,a.polys===b.polys]));
   await p.click('#masque-annuler');dit(await p.evaluate(()=>!mapDraft.doors.length&&!matiereDe(mapDraft).length&&!undoStack.length),'annulé, il ne pose ni mur ni porte');
   await choisit(bic);await p.uncheck('#masque-portes');const s=await lu();await p.click('#masque-valider');
   const t=await p.evaluate(()=>{const o={n:mapDraft.doors.length,murs:matiereDe(mapDraft).length};undo();return o});dit(s.n===0&&s.vues===0&&s.polys===b.polys&&t.n===0&&t.murs>0,'« Importer les portes » décoché : les traits seuls');
   await choisit(bic);await p.click('#masque-valider');
   const u=await p.evaluate(()=>{const n=mapDraft.doors.length,pas=undoStack.length;undo();const z=mapDraft.doors.length+matiereDe(mapDraft).length;redo();return {n,pas,z,r:mapDraft.doors.length,cles:[...new Set(mapDraft.doors.flatMap(d=>Object.keys(d)))].join()}});
   dit(u.n===7&&u.pas===1&&u.z===0&&u.r===7&&u.cles==='x,y,w,h,locked,open','murs et portes se posent et se défont d’un seul pas, en portes natives',JSON.stringify(u));
   await p.evaluate(()=>{mapDraft.doors[0].keyLocked=true});await choisit(bic);const d=await lu();await p.click('#masque-valider');
   dit(d.n===0&&/7 portes déjà en place/.test(d.avis)&&await p.evaluate(()=>mapDraft.doors.length===7&&mapDraft.doors[0].keyLocked===true),'réimporté : aucune porte en double, le verrou reste',d.avis);
   await p.evaluate(()=>{delete mapDraft.doors[0].keyLocked;undo()});
   // À la table : le vrai déplacement et le vrai brouillard, des deux côtés de chaque porte, cliquée comme par le MJ.
   const jeu=await p.evaluate(async([w,h,portes])=>{const m=mapDraft,avant=currentMapId,a=actors.find(x=>x.hero&&!x.horsCarte),pos=actors.map(x=>[x,x.x,x.y,x.horsCarte]),choisi=selected;const out=[];
     // Personne de sélectionné : en combat, un aventurier ne manœuvre qu'une porte par tour, le MJ autant qu'il veut.
     selected=null;
     showPage('table');currentMapId=m.id;actors.forEach(x=>{if(x!==a)x.horsCarte=true});m.fogOff=false;m.echelle={x:8,y:8,t:2};const souffle=()=>new Promise(ok=>setTimeout(ok,20));render();await new Promise(ok=>setTimeout(ok,300));
     const R=tokenOf(a)/2/mapSize().width*w+16;
     for(const [x0,y0,x1,y1] of portes){const large=x1-x0>y1-y0,cx=(x0+x1)/2,cy=(y0+y1)/2,q=o=>large?[cx/w*100,(cy+o)/h*100]:[(cx+o)/w*100,cy/h*100],i=m.doors.findIndex(d=>Math.hypot(d.x+d.w/2-cx/w*100,d.y+d.h/2-cy/h*100)<.2),l=[];
      for(const ouvre of [false,true,false]){if(m.doors[i].open!==ouvre){const manoeuvre=manoeuvresPorte.get(m.doors[i]);if(!manoeuvre){l.push('sans clic');continue}manoeuvre();await souffle()}
       const [ax,ay]=q(-R),[bx,by]=q(R);a.x=ax;a.y=ay;render();computeFog();const vu=fogVis.some(v=>pointInPolygon([bx,by],v));await souffle();moveActor(a,bx,by);l.push((m.doors[i].open?'o':'f')+(vu?1:0)+(Math.hypot(a.x-bx,a.y-by)<.3?1:0));
       // Le mur ne se peint pas sous la porte, mais bien à côté d'elle.
       const g=document.querySelector('#map-shapes .wall-group path.fond'),sous=(x,y)=>g.isPointInFill(new DOMPoint(x/w*100,y/h*100));if(sous(cx,cy)||!sous(...(large?[x0-4,cy]:[cx,y0-4])))l.push('ligne visible')}
      out.push(l.join())}
     pos.forEach(([x,u,v,hc])=>{x.x=u;x.y=v;x.horsCarte=hc});selected=choisi;currentMapId=avant;render();showPage('maps');return out},[W,H,PORTES]);
   dit(jeu.length===7&&jeu.every(x=>x==='f00,o11,f00'),'à la table, les 7 portes : closes, ni passage ni regard ; ouvertes, les deux',JSON.stringify(jeu));
   // Tournée et rétrécie, puis enregistrée, exportée, publiée.
   await p.evaluate(()=>{undo();undoStack=[]});await choisit(bic);await p.evaluate(()=>recaleMasque({x:10,y:5,ex:70,ey:70,a:30}));await p.waitForFunction(()=>!document.getElementById('masque-valider').disabled);const v=await p.evaluate(()=>JSON.stringify(masqueJob.portes.map(x=>x.porte)));await p.click('#masque-valider');
   const f=await p.evaluate(()=>{const m=mapDraft,c=x=>JSON.stringify(x.doors.map(d=>[d.x,d.y,d.w,d.h,d.a||0]));return {n:m.doors.length,a:m.doors.every(d=>d.a===30),pose:JSON.stringify(m.doors),exporte:c(readMapsFile(JSON.stringify(packMaps([m])))[0])===c(m),publie:publicMaps().some(x=>c(x)===c(m)),image:m.image}});
   dit(f.n===7&&f.a&&f.pose===v&&f.exporte&&f.publie&&!f.image,'tourné de 30° et réduit : les portes posées sont celles de l’aperçu ; exportées et publiées à l’identique',JSON.stringify({...f,pose:0}));
   await p.evaluate(()=>{saveMaps();const w=window.__avantBic;mapDraft=w.draft;undoStack=w.undoStack;renderMapList();renderCanvas()});__portesBic=f.pose}
  // Enregistré, publié, exporté : le même tracé partout.
  await enregistre(p);await p.reload();await p.waitForFunction(()=>{const c=document.getElementById('busy-cover');return !c||c.hidden},{timeout:20000});await p.waitForTimeout(600);
  const g=await p.evaluate(s=>{const m=maps.find(x=>x.name==='Essai masque'),pareil=x=>JSON.stringify(x.matiere)===s;return {relu:!!m&&pareil(m),exporte:!!m&&pareil(readMapsFile(JSON.stringify(packMaps([m])))[0]),publie:!!m&&publicMaps().some(pareil)}},h.s);
  dit(g.relu&&g.exporte&&g.publie,'rechargée, exportée ou publiée, la carte porte les mêmes bloqueurs',JSON.stringify(g));
  dit(await p.evaluate(s=>{const m=maps.find(x=>x.name==='Essai bicolore'),c=l=>JSON.stringify(l.map(d=>[d.x,d.y,d.w,d.h,d.a||0]));return !!m&&c(m.doors)===c(JSON.parse(s))},__portesBic),'rechargée, la carte bicolore a ses 7 portes');
  await p.evaluate(()=>{for(const n of ['Essai masque','Essai bicolore']){const i=maps.findIndex(x=>x.name===n);if(i>=0)maps.splice(i,1)}mapDraft=maps[0]||null;renderMapList();showPage('table')})}

 /* ---------- v1.413 — L'IA au tour par tour : les aventuriers d'abord, puis les adversaires seuls, puis le tour suivant ---------- */
 etape='IA au tour par tour';console.log(etape);
 {await p.evaluate(()=>{window.__avantIA=structuredClone(actors);showPage('table')});
  // La fiche : Focus et Priorité d'action, avec leurs valeurs de base.
  {const r=await p.evaluate(async()=>{const k=catalog.monsters.findIndex(m=>!m.pnj),m=catalog.monsters[k];openActor(null,false,k);await new Promise(ok=>setTimeout(ok,250));
    const d=document.getElementById('actor-editor'),f=d.querySelector('form'),champs=!!(f&&f.menace&&f.priorite),base=champs?[f.menace.value,f.priorite.value]:null;d.close();
    const c=cleanMonster({...m,priorite:'distance',menace:'pvLow'}),a=fromMonster({...m,priorite:'distance',menace:'pvLow'});
    return {champs,base,propre:[c.menace,c.priorite],acteur:[a.menace,a.priorite],defaut:prioriteDe(fromMonster(m))}});
   dit(r.champs&&r.base[0]==='closest'&&(r.base[1]==='contact'||r.base[1]==='distance')&&r.defaut===r.base[1],'la fiche d’un adversaire propose Focus et Priorité d’action, déjà réglés par défaut',JSON.stringify(r));
   dit(r.propre.join()==='pvLow,distance'&&r.acteur.join()==='pvLow,distance','ces réglages se gardent au Bestiaire et suivent l’adversaire posé',JSON.stringify(r))}
  // La scène : un seul adversaire révélé, loin des aventuriers.
  const scene=()=>p.evaluate(()=>{actors.filter(a=>a.hero&&!a.horsCarte).forEach(a=>{a.hp=a.max;if(hasState(a,'Coma'))setState(a,'Coma',false)});const h=actors.filter(a=>a.hero&&!a.horsCarte&&alive(a)),e=actors.filter(a=>!a.hero&&!a.pnj&&alive(a));
    actors.forEach(a=>{if(!a.hero&&a!==e[0])a.horsCarte=true});e[0].vu=true;e[0].hidden=false;e[0].checks=[0,0,0];e[0].horsCarte=false;e[0].x=Math.min(92,h[0].x+30);e[0].y=h[0].y;
    h.forEach(a=>{a.checks=[0,0,0];delete a.mvtReste;delete a.mvtTour});selected=actors.indexOf(h[0]);marked=new Set([selected]);render();return {heros:h.length,adv:e.length}});
  const vu=()=>p.evaluate(()=>{const e=actors.find(a=>!a.hero&&!a.pnj&&!a.horsCarte&&alive(a))||{x:0,y:0};return {tour:round,x:Math.round(e.x*10),y:Math.round(e.y*10),adv:(e.checks||[]).join(''),heros:actors.filter(a=>a.hero&&!a.horsCarte&&alive(a)).map(a=>pointsRestants(a,'action')).join(''),tourne:triaTourne(),on:iaTour}});
  const epuise=()=>p.evaluate(()=>{actors.filter(a=>a.hero&&!a.horsCarte&&alive(a)).forEach(a=>epuisePoints(a,'action'));render()});
  // Éteinte : le tour par tour de toujours — rien ne joue seul, le tour ne passe pas.
  await p.evaluate(()=>{basculerMode('exploration');document.getElementById('start-combat').click()});const g=await scene();await epuise();
  {const a0=await vu();await p.waitForTimeout(2200);const a1=await vu(),b=await p.evaluate(()=>[!document.getElementById('ia-adversaires').hidden,document.getElementById('ia-aventuriers').hidden,false,regleMouvement(actors.find(a=>a.hero)).max>=0]);
   dit(g.adv>0&&!a1.on&&!a1.tourne&&a0.x===a1.x&&a1.tour===a0.tour,'option éteinte : les aventuriers sans PA, aucun adversaire ne joue seul, le tour ne passe pas',JSON.stringify([a0,a1]));
   dit(b[0]&&b[1]&&!b[2]&&b[3],'le bouton 🤖 est dans la barre du MJ ; le déplacement garde sa distance',JSON.stringify(b))}
  // v1.456 : allumée, combat parti tout seul (adversaires révélés) : plus d'attente du MJ — les aventuriers sans PA, l'adversaire joue, le tour passe.
  await p.evaluate(()=>{basculerMode('exploration');basculerMode('combat')});await scene();await p.click('#ia-adversaires');
  {const a0=await vu();await epuise();let a1=a0,bouge=false;for(let n=0;n<50&&a1.tour===a0.tour;n++){await p.waitForTimeout(300);a1=await vu();if(a1.x!==a0.x||a1.y!==a0.y||a1.adv!=='000')bouge=true}
   dit(a1.on&&bouge&&a1.tour===a0.tour+1,'option allumée, combat parti tout seul : les aventuriers sans PA, l’adversaire joue et le tour passe, sans « Débuter le combat »',JSON.stringify([a0,a1]))}
  // Combat lancé à la main : tant qu'un aventurier garde son PA, les adversaires attendent ; le dernier PA dépensé, ils jouent, puis le tour suivant part seul.
  await p.evaluate(()=>{basculerMode('exploration');document.getElementById('start-combat').click()});await scene();
  {const a0=await vu();await p.waitForTimeout(2000);const a1=await vu();
   dit(a1.tourne&&a0.x===a1.x&&a1.tour===a0.tour,'combat lancé à la main, les aventuriers ont leurs PA : les adversaires attendent',JSON.stringify([a0,a1]));
   {const bulle=await p.evaluate(()=>{const h=actors.find(a=>a.hero&&!a.horsCarte&&alive(a));return [BOUTONS_CARTE['ia-adversaires']()[1],h.name]});dit(/Elle attend que/.test(bulle[0])&&bulle[0].includes(bulle[1])&&/Tour suivant/.test(bulle[0]),'la bulle nomme les aventuriers qui ont encore leur PA',bulle[0])}
   await epuise();let a2=a1,bouge=false;for(let n=0;n<50&&a2.tour===a0.tour;n++){await p.waitForTimeout(300);a2=await vu();if(a2.x!==a0.x||a2.y!==a0.y||a2.adv!=='000')bouge=true}
   dit(bouge,'le dernier PA des aventuriers dépensé, l’adversaire joue seul : il avance vers sa cible',JSON.stringify(a2));
   dit(a2.tour===a0.tour+1&&!/0/.test(a2.heros),'puis le tour suivant part de lui-même : les aventuriers retrouvent leurs PA',JSON.stringify(a2))}
  // « Tour suivant », cliqué par le MJ alors qu'un aventurier garde son PA : les adversaires jouent d'abord.
  {await p.evaluate(async()=>{for(let n=0;n<60&&triaOccupe;n++)await new Promise(ok=>setTimeout(ok,100))});const a0=await vu();await p.click('#next');
   let a1=a0,joue=false;for(let n=0;n<50&&a1.tour===a0.tour;n++){await p.waitForTimeout(300);a1=await vu();if(a1.x!==a0.x||a1.y!==a0.y||a1.adv!=='000')joue=true}
   dit(joue&&a1.tour===a0.tour+1,'« Tour suivant » cliqué par le MJ : les adversaires jouent, puis le tour passe',JSON.stringify([a0,a1]))}
  // v1.643 : les tirages — un ancien aventurier regagne ses talents, un tirage par niveau ; quatre cartes, deux gardées ; la rosace ; le MJ revoit, relance et compose.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero);if(!a)return {absent:true};const g=structuredClone(a),n0=catalog.talents.length,o={},att=()=>new Promise(ok=>setTimeout(ok,60)),q=s=>document.querySelector('#arbres '+s),qq=s=>[...document.querySelectorAll('#arbres '+s)],bt=t=>qq('button').find(b=>b.textContent.trim()===t);
    const b={famille:'Destructeur',voie:'',effet:'',params:{},effects:'Essai.',couts:[1],paliers:{},prerequis:'',liens:[]},autres=catalog.talents.filter(t=>t&&cleClasse(t.famille||'')==='destructeur'&&!t.horsArbre);autres.forEach(t=>{t.horsArbre=true});
    catalog.talents.push({...b,id:'et-m',name:'Maîtrise',type:'mait',flottant:true,flottantPose:true},{...b,id:'et-d',name:'Départ',type:'act',depart:true},...[1,2,3,4,5,6].map(i=>({...b,id:'et-a'+i,name:'Talent '+i,type:i>4?'pass':'act'})),{...b,id:'et-n10',name:'Tard',type:'act',niveauTirage:10},
     {...b,id:'et-u',name:'Peu',type:'ame',rarete:'peu',effet:'ajuste',params:{degats:2,cout:0},chemin:{de:'et-d',dir:'so',rang:1}});
    a.role='Destructeur';a.espece='';a.xp=350;a.talents=['et-a1','et-a5'];delete a.tirages;delete a.rosace;passeAuxTirages(a,catalog.talents);render();
    o.migre=a.talents.join()==='et-m,et-d'&&a.talentsAvantTirages.join()==='et-a1,et-a5'&&tiragesDus(a)===2&&a.rosace.slice(0,2).join()==='et-m,et-d';
    showPage('table');arbresOnglet='classe';openArbres(a);await att();o.depart=!!q('.tirage-page')&&qq('.tirage-carte').length===6;qq('.tirage-carte')[0].click();await att();bt('Valider mes choix').click();await att();o.troisieme=a.talents.length===3&&a.rosace[2]===a.talents[2];
    if(!q('.tirage-page')&&q('.tal-page')){const t=qq('.tal-page button').find(x=>/tirage/i.test(x.textContent));if(t)t.click();await att()}
    const cartes=qq('.tirage-carte');o.quatre=cartes.length===4&&a.tirages.cours.length===4;o.bonus=cartes.every(c=>!!c.querySelector('.tirage-bonus>span').style.getPropertyValue('--tint'));
    // v1.644 : le bandeau dit la sorte ; une amélioration montre d'abord son talent de base, un nouveau talent sa nature.
    // v1.658 : les nouveaux talents d'abord ; sous le nom, sa nature, son temps, son niveau.
    const rangs=a.tirages.cours.map(c=>talent(c.id)).sort((x,y)=>estAmelioration(x)-estAmelioration(y));o.cartes=cartes.every((c,k)=>{const t=rangs[k],ame=estAmelioration(t),[b,n,s]=['.tirage-rarete','strong','.tirage-quoi'].map(x=>c.querySelector(x).textContent);return ame?b.startsWith('Amélioration ')&&n===parentDe(t).name&&s===t.name:b==='Nouveau talent'&&n===t.name&&s.replace(/\u00a0/g,' ')===talentType(t)[2]+' - Niveau '+niveauTalent(t)});o.tard=!a.tirages.cours.some(c=>c.id==='et-n10');
    o.attend=bt('Valider mes choix').disabled;o.mj=!!bt('Relancer Tirage')&&!!bt('Choisir Tirage');const c0=JSON.stringify(a.tirages.cours);renderArbres();o.garde=JSON.stringify(a.tirages.cours)===c0;
    qq('.tirage-carte')[0].click();await att();qq('.tirage-carte')[1].click();await att();qq('.tirage-carte')[2].click();await att();o.deux=qq('.tirage-carte.choisie').length===2;const pris=[1,2].map(i=>rangs[i].id);bt('Valider mes choix').click();await att();
    o.pris=pris.every(id=>a.talents.includes(id))&&faitsTirages(a).length===1&&tiragesDus(a)===1;arbresDialog.close();
    // La rosace : un talent actif qui n'y est pas n'est plus joué.
    const id=a.rosace[1];a.rosace[1]=null;o.horsJeu=!talentsAuPalier(a,catalog.talents).some(t=>t.id===id)&&a.talents.includes(id);
    // Chez un joueur : pas de bouton du MJ.
    const v=view;view='joueur';try{openArbres(a);await att();o.joueur=!bt('Relancer Tirage')&&!bt('Choisir Tirage')&&!bt('Revoir Tirages')}finally{view=v;arbresDialog.close()}
    catalog.talents.length=n0;autres.forEach(t=>{delete t.horsArbre});Object.keys(a).forEach(k=>delete a[k]);Object.assign(a,g);delete a.rosace;render();return o});
   dit(r.absent||Object.values(r).every(Boolean),'tirages : l’ancien aventurier regagne ses talents ; quatre cartes et leurs bonus, deux gardées ; hors de la rosace, un talent actif ne joue plus ; outils au MJ seul',JSON.stringify(r))}
  // v1.449 (v1.643) : l'arbre en frise ne sert plus qu'aux métiers ; + y ajoute une place.
  {const r=await p.evaluate(async()=>{const m=metiersJeu()[0];if(!m)return {absent:true};const n0=catalog.talents.length,b={famille:familleMetier(m.nom),voie:'',effet:'',params:{},effects:'Essai.',couts:[2],paliers:{},prerequis:'',liens:[]},pf=structuredClone(catalog.placesFrise||null);
    catalog.talents.push({...b,id:'ef-init',name:'Initial',type:'mait',flottant:true},...[0,1].map(k=>({...b,id:'ef-g'+k,name:'G',type:'act',groupe:1,ordreArbre:k,pos:{x:k,y:0}})));openArbresMetier(m.nom);await new Promise(ok=>setTimeout(ok,200));
    const o={frise:!!document.querySelector('#arbres .arbre-roue.arbre-frise.frise-verticale'),plus:document.querySelectorAll('#arbres .frise-ajout').length>=2,prix:coutPalier(talent('ef-g0'),1)===2};arbresDialog.close();catalog.talents.length=n0;if(pf)catalog.placesFrise=pf;else delete catalog.placesFrise;return o});
   dit(r.absent||(r.frise&&r.plus&&r.prix),'arbre d’un métier : en frise, ses places s’ajoutent, ses talents gardent leur prix en Marques',JSON.stringify(r))}
  // v1.643 : l'éditeur — v1.672 : une générique s'attribue d'un clic au talent choisi, et se retire d'un autre ; la fenêtre « Améliorations de ce talent » ; le formulaire garde rareté, niveau et bonus.
  {const pose=await p.evaluate(()=>{window.__nt=catalog.talents.length;const cl=catalog.classes[0].name;catalog.talents.push({id:'ec-t',famille:cl,name:'Cible',type:'act',effet:'',params:{},effects:'Essai.',couts:[0,0,0],paliers:{}},{id:'ec-b',famille:GENERIQUES,name:'Renfort',type:'ame',banque:true,rarete:'peu',effet:'ajuste',params:{degats:2,cout:0},effects:'',couts:[0,0,0],paliers:{}});
    showPage('talents');livreChoix.talent=cl;renderTalents();return true});await p.waitForTimeout(400);
   await p.locator('#talents-page .cat-carte',{hasText:'Cible'}).locator('.cat-pill').click();const tuile=p.locator('.banque button[aria-label="Renfort"]'),etat=async()=>[await tuile.getAttribute('aria-pressed'),await p.evaluate(()=>catalog.talents.filter(x=>(lisChemin(x)||{}).de==='ec-t').length)].join();
   const vus=[await etat()];for(let i=0;i<3;i++){await tuile.click();vus.push(await etat())}
   const r=await p.evaluate(async bascule=>{const o={bascule},att=()=>new Promise(ok=>setTimeout(ok,80)),de=()=>catalog.talents.filter(x=>(lisChemin(x)||{}).de==='ec-t');const k=de()[0];
    o.copie=!!k&&k.name==='Renfort'&&k.rarete==='peu'&&!k.banque&&k.famille===catalog.classes[0].name&&!!talent('ec-b').banque;
    openTalent(catalog.talents.indexOf(talent('ec-t')));await att();[...talentDialog.querySelectorAll('.onglets-talent button')][1].click();await att();o.fenetre=!talentDialog.open&&document.getElementById('talent-ameliorations').open&&document.querySelectorAll('#talent-ameliorations .ams-ligne').length===1;
    document.querySelector('#talent-ameliorations section[data-rarete=epique] .livre-plus').click();await att();const f=document.getElementById('talent-form').elements;f.name.value='Bascule';f.niveauTirage.value='20';f.bt_vie.checked=true;document.getElementById('talent-form').requestSubmit();await att();
    const n=de().find(x=>x.name==='Bascule');o.neuve=!!n&&n.rarete==='epique'&&n.niveauTirage===20&&n.bonusTirage.join()==='vie'&&document.getElementById('talent-ameliorations').open;document.getElementById('talent-ameliorations').close();
    accordeArbres();o.tient=de().length===2;catalog.talents.length=window.__nt;delete livreChoix.talent;delete livreVu.talent;renderTalents();showPage('table');return o},vus.join(' ')==='false,0 true,1 false,0 true,1');
   dit(pose&&Object.values(r).every(Boolean),'éditeur : une amélioration générique s’attribue d’un clic au talent choisi, qui en reçoit une copie cochée, et se retire d’un autre ; la fenêtre des améliorations par rareté ; rareté, niveau et bonus gardés',JSON.stringify(r))}
  // v1.514 : Charge — un adversaire hors de vue se charge s'il est à portée de mouvement par un chemin ; trop loin, non.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),e=actors.find(x=>!x.hero&&alive(x)&&!x.pnj);if(!h||!e||typeof chargeAtteignable!=='function')return {absent:true};
    const g={x:e.x,y:e.y,hc:e.horsCarte,vu:e.vu,hid:e.hidden},s=mapSize(),tk=tokenPx(),vp=vusPourMouvement,o={};delete e.horsCarte;e.vu=true;e.hidden=false;
    try{vusPourMouvement=()=>[];const place=d=>{e.x=h.x+d/s.width*100;e.y=h.y;CHEMINS_CHARGE.clear()};
     place(tk*1.6);o.pres=cibleCharge(h)===actors.indexOf(e);place(tk*(distanceMouvement(h,items())+6));o.loin=cibleCharge(h)===null||cibleCharge(h)!==actors.indexOf(e)}
    finally{vusPourMouvement=vp;e.x=g.x;e.y=g.y;if(g.hc)e.horsCarte=g.hc;e.vu=g.vu;e.hidden=g.hid;CHEMINS_CHARGE.clear();render()}return o});
   dit(r.absent||(r.pres&&r.loin),'Charge : hors de vue, à portée de mouvement oui, trop loin non',JSON.stringify(r))}
  // v1.542 : un Éthéré qui quitte le contact ne subit pas d'opportunité — ni PV, ni ligne au journal ; un autre, si.
  {const r=await p.evaluate(()=>{const e=actors.find(x=>!x.hero&&alive(x)),h=actors.find(x=>x.hero&&alive(x));if(!e||!h||typeof estEthere!=='function')return {absent:true};
    const g={m:mode,dmg:h.dmg,hp:e.hp,max:e.max,os:e.opportunitesSubies,x:e.x,y:e.y},J=document.getElementById('journal'),o={};
    try{mode='combat';h.dmg=3;e.max=e.hp=40;e.x=h.x+40;delete e.opportunitesSubies;setState(e,'Éthéré',true);ethereOuvertSur=null;const n0=J.children.length;
     degatsOpportunite(e,[h]);o.ethere=e.hp===40&&J.children.length===n0;setState(e,'Éthéré',false);delete e.opportunitesSubies;degatsOpportunite(e,[h]);o.autre=e.hp<40}
    finally{mode=g.m;h.dmg=g.dmg;e.hp=g.hp;e.max=g.max;e.x=g.x;e.y=g.y;if(g.os)e.opportunitesSubies=g.os;else delete e.opportunitesSubies;setState(e,'Éthéré',false);render()}return o});
   dit(r.absent||(r.ethere&&r.autre),'Éthéré : pas de dégâts d’opportunité, ni au journal',JSON.stringify(r))}
  // v1.546 (audit, correctif 01) : avant un retrait d'aventure, une copie de la partie telle qu'elle est À L'INSTANT (pas la
  // dernière sauvegarde), Domaine et images compris ; si la copie échoue, rien n'est retiré et la fenêtre reste ouverte ;
  // la copie se reprend et rend ce qui a été retiré.
  {const r=await p.evaluate(async()=>{if(typeof gardeAvantRetrait!=='function'||typeof fenetreRetrait!=='function'||!db)return {absent:true};
    const attends=(ms)=>new Promise(ok=>setTimeout(ok,ms)),o={},h=actors.find(x=>x.hero),notes0=h.notes,dbv=db,TID='essai-av-talent';
    const lisCle=c=>new Promise(ok=>{const g=db.transaction('state').objectStore('state').get(c);g.onsuccess=()=>ok(g.result);g.onerror=()=>ok(null)});
    try{ajouteAventure({id:'essai-retrait',nom:'Aventure d’essai',talents:[{id:TID,name:'Talent d’essai',type:'pass',effects:'Rien.'}],items:[],monsters:[],maps:[]});
     const av=aventuresImportees().find(x=>x.id==='essai-retrait');o.importee=!!av&&catalog.talents.some(t=>t.id===TID);
     // Un changement que la sauvegarde n'a pas encore écrit : la copie doit le contenir quand même.
     clearTimeout(saveTimer);h.notes='essai-copie-'+Date.now();const attendu=h.notes;
     // 1. La copie échoue : rien n'est retiré, la fenêtre reste ouverte.
     db={transaction(){throw Error('base indisponible (essai)')}};fenetreRetrait(av);document.getElementById('aventure-oui').click();await attends(150);
     o.echecGarde=catalog.talents.some(t=>t.id===TID)&&aventureDialog.open;db=dbv;
     // 2. Sans base du tout : refus aussi.
     db=null;let refus=false;try{await gardeAvantRetrait()}catch(e){refus=true}db=dbv;o.sansBase=refus;
     // 3. La copie réussit : le retrait a lieu, la copie porte l'état du clic, Domaine et images compris.
     document.getElementById('aventure-oui').click();for(let k=0;k<40&&aventureDialog.open;k++)await attends(50);
     o.retire=!catalog.talents.some(t=>t.id===TID)&&!aventureDialog.open;
     const c=await lisCle('copie:avant-retrait'),hc=c&&(c.actors||[]).find(x=>x.id===h.id);
     o.copieActuelle=!!hc&&hc.notes===attendu;o.copieDomaine=!!c&&JSON.stringify(c.domaine)===JSON.stringify(domaine);
     o.copieImages=!!c&&(c.maps||[]).length===maps.length&&(c.maps||[]).every((m,i)=>String(m.image||'').length===String(maps[i].image||'').length);
     o.copieTalent=!!c&&(c.catalog.talents||[]).some(t=>t.id===TID);
     // 4. La copie se reprend : le talent retiré revient.
     const repris=await new Promise(ok=>reprendCopie('copie:avant-retrait',(v,t)=>ok([v,t])));await attends(200);
     o.reprise=repris[0]===true&&catalog.talents.some(t=>t.id===TID)&&actors.find(x=>x.id===h.id).notes===attendu}
    finally{db=dbv;if(aventureDialog.open)aventureDialog.close();const av=aventuresImportees().find(x=>x.id==='essai-retrait');if(av)retireAventure(av,true);
     const hh=actors.find(x=>x.id===h.id);if(hh){if(notes0===undefined)delete hh.notes;else hh.notes=notes0}saveNow();await attends(300)}
    return o});
   dit(r.absent||(r.importee&&r.echecGarde&&r.sansBase&&r.retire&&r.copieActuelle&&r.copieDomaine&&r.copieImages&&r.copieTalent&&r.reprise),
    'Retrait d’aventure : copie obligatoire de l’état du moment (Domaine, images), refus si elle échoue, reprise possible',JSON.stringify(r))}
  // v1.546 (audit, correctif 02) : pareil() rend exactement ce que rendait la seule comparaison JSON, sur toutes les valeurs du jeu.
  {const r=await p.evaluate(()=>{if(typeof pareil!=='function')return {absent:true};const ref=(a,b)=>JSON.stringify(a===undefined?null:a)===JSON.stringify(b===undefined?null:b);
    const o={a:1},vals=[undefined,null,0,-0,NaN,Infinity,-Infinity,true,false,'',1,'1','0',[],['a'],[1,2],[2,1],{},{a:1},{a:null},{a:undefined},o,[o],{x:12.5,y:40},[[1,0]],'Éthéré'];let n=0,ecarts=[];
    for(const a of vals)for(const b of vals){n++;if(pareil(a,b)!==ref(a,b))ecarts.push(String(a)+'|'+String(b))}return {n,ecarts:ecarts.length,ex:ecarts.slice(0,3)}});
   dit(r.absent||r.ecarts===0,'Table en ligne : comparaison accélérée identique à la comparaison d’origine',JSON.stringify(r))}
  // v1.546 (audit, correctif 03) : changer de table — Firestore simulé. Un envoi en attente part vers la table d'où il vient (rien ne se
  // perd) ; les réponses tardives de l'ancienne table (écriture, document, erreur) ne touchent plus la nouvelle ; aucune minuterie de
  // l'ancienne table n'écrit dans la nouvelle ; PV en incrément, positions transmises.
  {const r=await p.evaluate(async()=>{if(typeof brancherTable!=='function'||typeof debrancherTable!=='function')return {absent:true};
    const attends=ms=>new Promise(ok=>setTimeout(ok,ms)),ecrits=[],ecoutes=[],attentes=[];
    const faux=chemin=>new Proxy(function(){},{get(_,k){
     if(k==='update')return m=>{ecrits.push({chemin,m});return new Promise((ok,ko)=>attentes.push({chemin,ok,ko}))};
     if(k==='onSnapshot')return (f,e)=>{ecoutes.push({chemin,f,e});return ()=>{}};
     if(k==='get')return ()=>Promise.resolve({size:0,exists:false,docs:[],forEach(){},data:()=>({})});
     if(k==='set'||k==='delete')return ()=>Promise.resolve();
     if(k==='id')return chemin;if(k==='then')return undefined;
     return (...x)=>faux(chemin+'/'+String(k)+(x.length&&typeof x[0]==='string'?':'+x[0]:''))}});
    const g={cloud,admin,fb:window.firebase,status:document.getElementById('open-live')&&document.getElementById('open-live').dataset.souci},h=actors.find(x=>x.hero&&!x.horsCarte),hx=h.x,hp=h.hp,o={};
    try{cloud={doc:c=>faux(c)};admin=true;if(!window.firebase)window.firebase={firestore:{FieldValue:{delete:()=>'SUPPR',increment:n=>({inc:n}),serverTimestamp:()=>'HEURE'}}};
     brancherTable('essaiA');const A='amertume_online_live/essaiA';
     // La table A répond : son document est l'état d'ici, la table devient prête à envoyer.
     const ea=ecoutes.find(x=>x.chemin===A);ea.f({exists:true,data:()=>JSON.parse(JSON.stringify(etatVivant()))});await attends(120);o.pret=poussePret===true;
     // Un geste ici (déplacement + PV), son envoi attend encore… et l'on change de table aussitôt.
     h.x=Math.min(90,hx+5);h.hp=Math.max(1,(Number(h.hp)||1)-1);pousserPlusTard();brancherTable('essaiB');const B='amertume_online_live/essaiB';
     const versA=ecrits.filter(x=>x.chemin===A);o.envoiGarde=versA.length===1&&Object.keys(versA[0].m).some(k=>/\.x$/.test(k))&&Object.values(versA[0].m).some(v=>v&&v.inc===-1);
     // Les réponses tardives de A : refus de l'écriture, nouveau document, erreur d'écoute.
     {const w=attentes.find(x=>x.chemin===A);if(w)w.ko({code:'unavailable',message:'essai'})}
     const docAvant=dernierDoc;if(liveDialog.open)liveDialog.close();admin=false;
     ea.f({exists:true,data:()=>({actors:{},mode:'combat',round:99})});ea.e({code:'unavailable',message:'essai'});admin=true;o.erreurIgnoree=!liveDialog.open;if(liveDialog.open)liveDialog.close();await attends(120);
     const bt=document.getElementById('open-live');o.bouton=!!bt;o.refusIgnore=!!bt&&(!bt.dataset.souci||!!g.status);o.docIgnore=dernierDoc===docAvant&&round!==99;
     // Rien de A n'est écrit dans B, même après les délais des minuteries ; B n'est pas encore prête (pas de document reçu).
     await attends(400);o.rienDansB=!ecrits.some(x=>x.chemin===B);o.tableB=tableId==='essaiB';
}
    finally{debrancherTable();cloud=g.cloud;admin=g.admin;if(g.fb===undefined)delete window.firebase;h.x=hx;h.hp=hp;render()}
    o.ecrits=ecrits.length;o.versB=ecrits.filter(x=>/essaiB/.test(x.chemin)).map(x=>x.chemin+' '+Object.keys(x.m).slice(0,6).join(',')).join(' ; ');return o});
   dit(r.absent||(r.pret&&r.envoiGarde&&r.refusIgnore&&r.docIgnore&&r.erreurIgnoree&&r.rienDansB&&r.tableB),'Changer de table : envoi en attente gardé, réponses tardives de l’ancienne table sans effet',JSON.stringify(r))}
  // v1.551 : chez le MJ, un cœur sur la vignette d'un aventurier mort le ressuscite ; rien chez un joueur.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero);if(!h||typeof vignetteHeros!=='function')return {absent:true};const g={vie:h.vie,hp:h.hp,v:view,st:JSON.stringify(h.states||[]),hc:h.horsCarte},o={};
    try{h.vie-=vieAffichee(h);h.hp=0;setState(h,'Coma',true);view='player';o.joueur=!vignetteHeros(h,0).querySelector('.vignette-rez');view='mj';const w=vignetteHeros(h,0),b=w.querySelector('.vignette-rez');o.mj=!!b&&w.classList.contains('mort');
     if(b)b.click();o.rez=h.vie===(Number(h.vieMax)||3)&&!estMort(h)&&h.hp===h.max&&h.hp>0&&!hasState(h,'Coma')}
    finally{h.vie=g.vie;h.hp=g.hp;view=g.v;h.states=JSON.parse(g.st);h.horsCarte=g.hc;renderHeroes();render()}return o});
   dit(r.absent||(r.joueur&&r.mj&&r.rez),'Vignette d’un aventurier mort : cœur pour ressusciter (VIE au maximum, sans Coma), chez le MJ seul',JSON.stringify(r))}
  // v2.001 : la DEF lancée, sans interrupteur — ses dés (blancs, rouges ou noirs) et le Blocage ôtent aux dégâts, la piste et le journal le montrent ; aussi pour les dés isolés d'un talent.
  {const r=await p.evaluate(()=>{if(typeof defLancee!=='function')return {absent:true};const e=actors.find(x=>x&&!x.hero);if(!e)return {absent:true};
    const g={ar:JSON.stringify(e.armures||null),sh:e.shieldId,def:e.def,ro:e.defRouge,no:e.defNoire,bl:e.blocage},o={};const jour=document.getElementById('journal'),n0=jour.children.length;
    const coup=extra=>resolveAttack({dice:[[5,0],[3,2]],def:1,dmg:2,round:1,criticalColor:0,roll:()=>4,cible:e,...extra});
    try{e.armures=[];e.shieldId='';delete e.defRouge;delete e.defNoire;delete e.blocage;
     const w=coup();o.blanche=w.damage===6&&w.v2.defV2.des.join()==='4'&&w.detail.bloque===4;
     e.defRouge=true;o.rouge=coup().damage===6;
     // v2.002 : la DEF noire réduit aussi les Mortels ; la rouge, les Lourds seulement.
     const lm={dice:[[3,2],[2,5]],dmg:0};o.noire=coup(lm).damage===2;delete e.defRouge;o.noire=o.noire&&coup(lm).damage===5;e.defNoire=true;o.noire=o.noire&&coup(lm).damage===1&&defPiece({def:2,defNoire:true})==='2 noire';delete e.defNoire;e.blocage=2;o.blocage=coup().damage===4;
     o.ecu=defPiece({def:2,defRouge:true,blocage:3})==='2 rouge +3'&&defAffichee(e)===ecuTexte(defOf(e),false,2);
     // Une DEF ignorée (Au sol, Brise) ne lance rien, Blocage compris.
     {const n0=[e.level,e.type];e.def=2;e.type='boss';const l=[14,15,35].map(n=>{e.level=n;return defV2De(e).couleur});o.niveau=l.join()===',rouge,noire';[e.level,e.type]=n0;e.def=g.def}
     // Tout ôter, c'est ne pas toucher ; les dés isolés d'un talent rencontrent la même DEF ; la part de niveau d'un Lourd reste irréductible.
     {const x={dice:[[2,7]],dmg:0};delete e.defRouge;delete e.defNoire;e.blocage=0;const z=coup({...x,def:1});o.absorbe=z.damage===0&&z.hit===false&&z.poison===0;e.blocage=20;o.isoles=contreDef(e,[[6,3]])===0&&contreDef(e,[[6,5]])===6;delete e.blocage;
      o.partNiveau=coup({dice:[[3,2]],dmg:0,def:1,dixiemes:20}).damage===6}
     o.sansInterrupteur=!$('combat-v2-switch')&&typeof combatV2==='undefined';
     o.ignoree=resolveAttack({dice:[[5,0]],def:0,dmg:0,round:1,criticalColor:0,roll:()=>4,cible:e}).damage===5||defOf(e)===0;
     const h=actors.find(x=>x&&x.hero);logAttaque(h,e,'','4 Dégâts.',{dice:w.dice,origine:2,bonus:2,saignee:0,faille:null,def:1,solidite:false,double:false,total:4},'',false);
     const li=[...jour.querySelectorAll('.j-attaque')].pop(),d=li&&li._rec&&li._rec.detail;o.journal=!!d&&d.def===0&&d.defV2&&d.defV2.blocage===0&&d.defV2.des[0]===4;
     while(jour.children.length>n0)jour.lastElementChild.remove()}
    finally{e.armures=JSON.parse(g.ar)||[];e.shieldId=g.sh;e.def=g.def;if(g.ro)e.defRouge=g.ro;else delete e.defRouge;if(g.no)e.defNoire=g.no;else delete e.defNoire;if(g.bl)e.blocage=g.bl;else delete e.blocage;render()}return o});
   dit(r.absent||(r.niveau&&r.absorbe&&r.isoles&&r.partNiveau&&r.sansInterrupteur&&r.blanche&&r.rouge&&r.noire&&r.blocage&&r.ecu&&r.ignoree&&r.journal),'DEF lancée (blanche, rouge, noire, Blocage, niveau, talents), écu, journal, sans interrupteur',JSON.stringify(r))}
  // v2.003 : la planche des écus de DEF, découpée d'office ; l'écu d'une couleur prend l'icône que le MJ lui donne, sinon l'écu bleu.
  {const r=await p.evaluate(async()=>{if(typeof fondEcu!=='function')return {absent:true};const g={lb:catalog.logosBonus},o={};
    try{const pl=plancheDe('planches/DEF.webp');o.planche=!!pl&&pl.cases.length===18&&pl.icones[17].nom==='DEF noire 6';
     catalog.logosBonus={...(g.lb||{}),defrouge:'planches/DEF.webp#2'};delete catalog.logosBonus.defblanche;fondEcu('2 rouge');
     for(let k=0;k<40&&!(fondEcu('2 rouge').dataset||{}).id;k++)await new Promise(f=>setTimeout(f,100));
     o.rouge=fondEcu('2 rouge').dataset.id==='planches/DEF.webp#2'&&fondEcu('2')===ecuVide&&ecuDef('2 rouge')!==ecuDef('2');
     }
    finally{catalog.logosBonus=g.lb;rafraichitEcus()}return o});
   dit(r.absent||(r.planche&&r.rouge),'Écus de DEF : planche découpée, icône par couleur, écu bleu sans icône',JSON.stringify(r))}
  // v2.004 : un écu se redessine à la taille du zoom à deux doigts, et ne pâlit plus quand la DEF vient de l'équipement.
  {const r=await p.evaluate(async()=>{if(typeof redessineEcus!=='function'||!window.visualViewport)return {absent:true};const a=actors.find(x=>x&&x.hero),c=ficheOnglet(a),o={};document.body.append(c);
    try{await new Promise(f=>setTimeout(f,500));const e=c.querySelector('.ecu'),im=e&&e.querySelector('img');if(!im||!im.dataset.px)return {absent:true};const [l]=im.dataset.px.split('x').map(Number);
     e.classList.add('verrou');o.opaque=getComputedStyle(e).opacity==='1';
     Object.defineProperty(visualViewport,'scale',{get:()=>2,configurable:true});redessineEcus();await new Promise(f=>setTimeout(f,300));o.zoom=Number(im.dataset.px.split('x')[0])===l*2}
    finally{delete visualViewport.scale;c.remove();redessineEcus()}return o});
   dit(r.absent||(r.opaque&&r.zoom),'Écu de DEF : net sous le zoom à deux doigts, jamais pâli',JSON.stringify(r))}
  // v2.005 : la DEF de la barre d'action prend l'écu de sa couleur, son chiffre à sa couleur, le Blocage en petit ; l'icône de la DEF, l'écu blanc.
  {const r=await p.evaluate(()=>{const i=actors.findIndex(x=>x&&x.hero&&!x.horsCarte),a=actors[i],w=items().find(o=>o&&o.category==='armor'&&o.def>0);if(!a||!w||typeof urlFondEcu!=='function')return {absent:true};
    const g={sel:selected,ar:JSON.stringify(a.armures||null),ro:w.defRouge,no:w.defNoire,bl:w.blocage,lb:catalog.logosBonus},o={};
    try{a.armures=[w.id];poseCouleurDef(w,'rouge');w.blocage=2;selected=i;catalog.logosBonus={...(g.lb||{}),defblanche:'planches/DEF.webp#1'};render();
     const d=document.querySelector('.pa-def .stat-tile');o.barre=!!d&&!!d.querySelector('strong.def-rouge')&&d.querySelector('strong').textContent===String(defOf(a))&&d.querySelector('.def-blocage').textContent==='+2'&&d.querySelector('img[data-fond-ecu]').dataset.fondEcu===defAffichee(a);
     const ic=logoBonus({carac:'def'});o.icone=!!ic&&ic.tagName==='IMG'&&!String(ic.src).includes('BONUS_DEF');}
    finally{selected=g.sel;a.armures=JSON.parse(g.ar)||[];delete w.defRouge;delete w.defNoire;if(g.ro)w.defRouge=g.ro;if(g.no)w.defNoire=g.no;if(g.bl)w.blocage=g.bl;else delete w.blocage;catalog.logosBonus=g.lb;render()}return o});
   dit(r.absent||(r.barre&&r.icone),'Barre d’action : DEF à sa couleur, Blocage, icône de DEF',JSON.stringify(r))}
  // v2.007 : la bulle d'une armure porte son écu sur l'icône, plus de ligne de DEF en bas ; le prix reste dans la bulle.
  {const r=await p.evaluate(()=>{const w=items().find(o=>o&&o.category==='armor'&&o.def>0);if(!w||typeof gearDetail!=='function')return {absent:true};
    const d=gearDetail(w,null,false);return {ecu:!!d.querySelector('.gear-tete .gear-ico>.ecu'),ligne:!d.querySelector(':scope > .gear-def')}});
   dit(r.absent||(r.ecu&&r.ligne),'Bulle d’armure : écu de DEF sur l’icône, plus de ligne de DEF à part',JSON.stringify(r))}
  // v2.008 : le chiffre de l'écu de planche est centré. v2.012 : sans Combat actif, Début du combat au MJ hors combat, aucun bouton « Combat actif ».
  {const r=await p.evaluate(()=>{if(typeof chiffreEcu!=='function')return {absent:true};const g={m:mode,v:view},o={};
    try{mode='exploration';view='mj';majMode();o.boutons=!$('combat-actif')&&!$('start-combat').hidden&&$('end-combat').hidden&&typeof caBoucle==='undefined';
     const c=document.createElement('canvas');c.width=116;c.height=140;const x=c.getContext('2d');chiffreEcu(x,'7',116,140,1,[.1,.1,.9,.9]);const d=x.getImageData(0,0,116,140).data;let x0=116,x1=0;
     for(let i=0;i<116*140;i++)if(d[i*4+3]>100){const xx=i%116;if(xx<x0)x0=xx;if(xx>x1)x1=xx}o.centre=Math.abs((x0+x1)/2/116-.5)<.04}
    finally{mode=g.m;view=g.v;majMode()}return o});
   dit(r.absent||(r.boutons&&r.centre),'Combat actif retiré : « Début du combat » au MJ, plus de bouton « Combat actif » ; chiffre d’écu centré',JSON.stringify(r))}
  // v2.010 : Solidité — ENDU en Armure au début du combat, × 2 avec l'amélioration Double ; elle ne fait plus rien écarter à la DEF.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero);if(!h||typeof armureSolidite!=='function')return {absent:true};const tc=talentsCodes,o={};
    try{talentsCodes=x=>x===h?[{code:TALENTS_CODES.solidite,params:{},talent:{name:'Solidité'}}]:[];o.simple=armureSolidite(h)===enduAffichee(h)&&enduAffichee(h)>0;
     talentsCodes=x=>x===h?[{code:TALENTS_CODES.solidite,params:{},talent:{name:'Solidité'}},{code:TALENTS_CODES.soliditenoir,params:{},talent:{}}]:[];o.double=armureSolidite(h)===enduAffichee(h)*2&&soliditeDe(h)===false}
    finally{talentsCodes=tc}return o});
   dit(r.absent||(r.simple&&r.double),'Solidité : ENDU en Armure au début du combat, doublée par l’amélioration',JSON.stringify(r))}
  // v1.556 : deux adversaires posés d'un même modèle portent tous deux sa pièce forgée ; seul le premier peut la lâcher en butin.
  {const r=await p.evaluate(()=>{const w=(catalog.items||[]).find(x=>x&&x.category==='weapon'),m0=(catalog.monsters||[])[0];if(!w||!m0||typeof fromMonster!=='function')return {absent:true};
    const cf=catalog.chambreForte,m={...structuredClone(m0),inventaire:[w.id],weapons:[w.id]},o={};let a1=null;
    try{catalog.chambreForte=[{id:w.id}];a1=fromMonster(m);actors.push(a1);const a2=fromMonster(m);
     o.armes=(a1.weapons||[]).includes(w.id)&&(a2.weapons||[]).includes(w.id)&&attackChoices(a2,items()).length>0;o.butin=(a2.butin||{})[w.id]===0&&(a1.butin||{})[w.id]!==0}
    finally{catalog.chambreForte=cf;if(a1)actors.splice(actors.indexOf(a1),1)}return o});
   dit(r.absent||(r.armes&&r.butin),'Pièce forgée : chaque exemplaire d’un modèle la porte, un seul la lâche',JSON.stringify(r))}
  // v1.557 : la barre d'XP d'un aventurier remplie à la part de son niveau ; le chiffre de DEF centré sur l'encre d'un écu de planche ; la « / » des PV dans la jauge.
  {const r=await p.evaluate(async()=>{const i=actors.findIndex(x=>x&&x.hero&&!x.horsCarte);if(i<0||typeof centreDefBarre!=='function')return {absent:true};const h=actors[i],xp0=h.xp,sel=selected,o={};
    try{h.xp=Math.round((seuilsXp()[1]||100)/2);selected=i;render();await new Promise(f=>setTimeout(f,200));const b=document.querySelector('.map-panel>.barre-xp,.map-panel>.barre-actions>.barre-xp'),x=xpDuNiveau(h);
     o.xp=!!b&&!b.hidden&&Math.abs(parseFloat(b.style.getPropertyValue('--xp'))-x.dans/x.pour*100)<.1&&b.querySelector('.xp-texte').textContent.replace(/\s/g,'')===x.dans+'/'+x.pour&&!!document.querySelector('.map-panel>.barre-actions>.barre-xp-marque:not([hidden])');
     const s=document.querySelector('.pa-def strong'),im=document.querySelector('.pa-def .stat-ico');if(s&&im&&im.offsetWidth){const c=document.createElement('canvas');c.width=457;c.height=553;c._boite=[.05,.1,.65,.7];c.dataset.id='x';
      const ff=fondEcu;try{fondEcu=()=>c;im.dataset.fondEcu='3';centreDefBarre(document.querySelector('.map-panel>.barre-actions'))}finally{fondEcu=ff}const [dx,dy]=s.style.translate.split(' ').map(parseFloat);o.def=dx<-3&&dy<-2}else o.def=true;
     {const m=mode,c0=structuredClone(h.checks);try{mode='combat';h.checks=[1,1,1];render();o.tests=!$('tests-comp')||$('tests-comp').hidden||$('tests-comp').classList.contains('inerte')||$('tests-comp').getAttribute('aria-disabled')==='true'}finally{mode=m;h.checks=c0;render()}}
     const sep=document.querySelector('.pa-pv .pv-sep'),pv=document.querySelector('.pa-pv .lifebar');if(sep&&pv&&pv.offsetHeight){const a=sep.getBoundingClientRect(),q=pv.getBoundingClientRect();o.sep=a.top>q.top+1&&a.bottom<q.bottom-1}else o.sep=true}
    finally{h.xp=xp0;selected=sel;render()}return o});
   dit(r.absent||(r.xp&&r.def&&r.sep&&r.tests),'Barre d’XP remplie au niveau en cours ; DEF centrée sur l’écu ; « / » des PV dans la jauge ; Tests grisé sans PA',JSON.stringify(r))}
  // v1.559 : l'icône de la Marque au bout de la jauge d'XP remplace l'étoile de secours dès que sa planche est là.
  {const r=await p.evaluate(()=>{const i=actors.findIndex(x=>x&&x.hero&&!x.horsCarte),P=typeof planchesDuCatalogue==='function'?planchesDuCatalogue():[];if(i<0||!P.length||typeof idIconeMarque!=='function')return {absent:true};
    const f=idIconeMarque,sel=selected,o={};try{idIconeMarque=()=>'';selected=i;render();o.avant=!!document.querySelector('.barre-xp-marque>.marque-glyphe');
     idIconeMarque=()=>P[0].fichier+'#1';render();const m=document.querySelector('.map-panel>.barre-actions>.barre-xp-marque'),n=tiragesAFaire(actors[i]);o.apres=!!m&&!!m.querySelector(':scope>img.marque-ico')&&m.querySelectorAll('.marque-ico').length===1&&document.querySelectorAll('.barre-xp-marque').length===1&&m.querySelector('b').textContent===String(marquesGagnees(actors[i]))&&m.classList.contains('a-depenser')===(n>=1)}
    finally{idIconeMarque=f;selected=sel;render()}return o});
   dit(r.absent||(r.avant&&r.apres),'Jauge d’XP : l’icône de la Marque remplace l’étoile de secours une fois chargée ; elle rougeoie s’il reste un tirage',JSON.stringify(r))}
  // v1.623 : Frappe AAO — un chiffre par coup, un critique à part, ni compte ni total ; plus d'ancien chiffre ; le calque se vide.
  {const r=await p.evaluate(async()=>{showPage('table');render();const m=actors.find(x=>!x.hero&&!x.horsCarte&&alive(x)),h=actors.filter(x=>x.hero),av={hp:m.hp,max:m.max,armure:m.armure,states:m.states},att=t=>new Promise(k=>setTimeout(k,t)),o={},frappe=frappes.hit,push=[],c=document.querySelector('#calque-frappes>.aao-frappe-layer'),
     plein=()=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v);
    document.querySelectorAll('.floater').forEach(x=>x.remove());await att(1200);m.max=m.hp=5000;m.states=[];delete m.armure;frappes.hit=(k,n,q)=>{if(k===m.id)push.push([n,+!!q.crit,q.label||'',q.tone||'']);return frappe(k,n,q)};
    try{[145,98,228,109,131].forEach((n,i)=>encaisse(m,n,h[0],i===2?'critique':undefined));floatNumber(m,'Échec','nul');await att(300);o.plein=plein();await att(900);
     o.dit=push.map(x=>x.slice(0,3).join('')).join();o.anciens=[...document.querySelectorAll('.floater')].filter(x=>/^\d/.test(x.textContent)).length;
     push.length=0;couleurFlottant=COULEURS_ETATS.Poison;floatNumber(m,'−3','perte');couleurFlottant='#bfc65e';floatNumber(m,'4','perte');couleurFlottant=null;await att(260);o.teintes=push.map(x=>x[3]+x[2]).join();
     push.length=0;const loup=actors.find(x=>!x.hero&&!x.pnj&&x!==m)||{id:'loup',hero:false};encaisse(m,5,loup);encaisse(m,6,loup,'critique');encaisse(m,7,h[0]);flottantRecu({texte:'−8',logo:'perte',a:{id:m.id}});await att(900);o.rouge=push.map(x=>x[3]).join();
     await att(1200);o.vide=!plein();o.police=document.fonts.check('italic 900 60px "Frappe AAO"');o.un=document.querySelectorAll('.aao-frappe-layer').length===1}
    finally{couleurFlottant=null;frappes.hit=frappe;Object.assign(m,av);if(av.armure===undefined)delete m.armure;render()}return o});
   dit(r.plein&&r.dit==='1450,980,2281,1090,1310,000'&&!r.anciens&&r.teintes==='poison,necrose4'&&r.rouge==='adverse,adversecrit,,'&&r.vide&&r.police&&r.un,'Frappe AAO : un chiffre par coup, dans l’ordre, le critique et les teintes à part, le rouge des adversaires, l’ancien chiffre éteint, le calque vide ensuite',JSON.stringify(r))}
  // v1.582 : dés en relief — éteints d'origine ; allumés, le chiffre, le journal et les PV attendent l'arrêt des dés, qu'une touche avance.
  {const r=await p.evaluate(async()=>{const o={eteint:!desRelief()},b=$('des-relief-switch');b.click();o.allume=desRelief()&&b.textContent==='Désactiver';showPage('table');render();
    const h=actors.find(x=>x.hero&&!x.horsCarte),m=actors.find(x=>x!==h&&!x.horsCarte&&alive(x)),hp=m.hp,att=t=>new Promise(k=>setTimeout(k,t)),vu=()=>{const f=vuFrappe,l=[...document.querySelectorAll('#journal li')].find(x=>/Essai des dés/.test(x.textContent));return [f,!!l&&getComputedStyle(l).visibility==='visible',!!jetEnRelief&&jetEnRelief.rendu]};
    let vuFrappe=false;const frappe=frappes.hit;frappes.hit=(k,n,q)=>{if(n===777)vuFrappe=true;return frappe(k,n,q)};
    const jet=async()=>{vuFrappe=false;departsFlottants.clear();floatNumber(m,'−777','perte');rollOnBoard([{dice:[[6,2],[5,3]]}],h,m);log('Essai des dés '+Math.random(),{local:true,toujours:true});render();await att(60)};
    await jet();o.pendant=vu();o.faces=[...document.querySelectorAll('.de-relief')].map(x=>x.dataset.v+x.querySelector('b:not(.cote)').textContent).join();await att(1300);o.apres=vu();
    [...document.querySelectorAll('#journal li')].forEach(x=>{if(/Essai des dés/.test(x.textContent))x.remove()});
    await jet();dispatchEvent(new KeyboardEvent('keydown',{key:'Shift'}));await att(30);o.touche=vu();
    b.click();document.querySelectorAll('.des-relief').forEach(x=>x.remove());departsFlottants.clear();vuFrappe=false;floatNumber(m,'−777','perte');rollOnBoard([{dice:[[6,2]]}],h,m);frappes.hit=frappe;o.off=!desRelief()&&!jetEnRelief&&!document.querySelector('.de-relief')&&vu()[0];
    [...document.querySelectorAll('#journal li')].forEach(x=>{if(/Essai des dés/.test(x.textContent))x.remove()});return o});
   dit(r.eteint&&r.allume&&r.pendant.join()==='false,false,true'&&r.faces==='66,55'&&r.apres.join()==='true,true,false'&&r.touche.join()==='true,true,false'&&r.off,
    'Dés en relief : rien ne dit le résultat avant l’arrêt des dés ; une touche les arrête ; éteints, tout paraît aussitôt',JSON.stringify(r))}
  // v1.660 : un dé par couleur, son nombre au coin ; la munition de même couleur l'augmente ; chaque image existe.
  {const r=await p.evaluate(async()=>{const o={},lit=x=>[...x.querySelectorAll('.die-sq')].map(d=>d.dataset.de+(d.textContent&&'x'+d.textContent)).join(),mu={id:'mun-essai',category:'ammo',name:'Essai'};catalog.items.push(mu);
    o.des=lit(dicePips({red:2,black:1,white:3}));o.vide=dicePips({red:1},'',true).querySelectorAll('.die-munition').length;
    {const tir=c=>{mu.munDe=c;const x=document.createElement('p');x.append(dicePips({red:1},'',true));return lit(remplitMunition(x,{munitionId:mu.id},{category:'weapon',ranged:true}))};o.mun=[tir('red'),tir('blue')].join(' ');catalog.items.splice(catalog.items.indexOf(mu),1)}
    o.images=(await Promise.all([0,1,2,3,4,5,6,7,8].flatMap(c=>[true,false].map(async m=>{const i=new Image();i.src=dieFace(c,m).slice(5,-2);try{await i.decode();return i.naturalWidth===128}catch(e){return false}})))).filter(Boolean).length;
    return o});
   dit(r.des==='5,2x2,0x3'&&r.vide===1&&r.mun==='2x2 2,3'&&r.images===18,'Dés de la planche : un par couleur, son nombre au coin',JSON.stringify(r))}
  // v1.645 : plus de sphères ni d'Éclats : une fiche, un catalogue et une sauvegarde d'avant se relisent sans elles ; l'Inventaire en deux panneaux, sa recherche filtre.
  {const r=await p.evaluate(()=>{const o={},a=structuredClone(actors.find(x=>x.hero));a.id=crypto.randomUUID();a.richesses={or:3,'brisure-rubis':2,'eclat-rubis':1};a.talents=[...(a.talents||[]),'t-ecl'];normalizeActor(a);
    const c={items:[],monsters:[],gemmesBonus:{pv:'rubis'},gemmesRegles:{},iconesGemmes:{},talents:[{id:'t-ecl',name:'Essai',spherier:true,sphere:{x:1,y:1},effet:'bonus',type:'pass',params:{carac:'def',valeur:9}}]};normalizeCatalog(c);
    o.bourse=JSON.stringify(a.richesses);o.catalogue=!c.talents.some(t=>t.id==='t-ecl')&&!['gemmesBonus','gemmesRegles','iconesGemmes'].some(k=>k in c);o.onglet=!document.querySelector('[data-page="gemmes"]');
    const h=actors.find(x=>x.hero&&!x.horsCarte),g=h.inventaire;h.inventaire=[...new Set([...(h.inventaire||[]),...catalog.items.slice(0,12).map(x=>x.id)])];openArbres(h);arbresOnglet='inventaire';renderArbres();const D=arbresDialog;
    o.onglets=![...D.querySelectorAll('.arbres-onglets button')].some(b=>/Bonus|Sphères/.test(b.textContent));o.places=D.querySelectorAll('.inv-equipement .place').length;o.piles=D.querySelectorAll('.inv-sac .sac-carte').length;
    const q=D.querySelector('.sac-cherche');q.value='zzzz';q.oninput();o.rien=[...D.querySelectorAll('.inv-sac .sac-ligne')].every(l=>l.hidden);q.value='';q.oninput();o.tout=[...D.querySelectorAll('.inv-sac .sac-ligne')].every(l=>!l.hidden);
    // v1.665 : les dés d'une arme du sac, même de toutes les couleurs, restent en dedans du liseré de son carré ; son nombre est dans un rond.
    {const w=catalog.items.find(x=>x.category==='weapon'),des=w.dice;w.dice={white:3,black:2,blue:1,red:4,bone:1};h.inventaire=[...h.inventaire,...Array(14).fill(w.id)];renderArbres();
     const c=[...D.querySelectorAll('.inv-sac .gear-carre')].find(x=>x.querySelectorAll('.die-sq').length===5),b=c&&c.getBoundingClientRect(),e=c&&c.querySelector('.exemplaires');
     o.des=!!c&&[...c.querySelectorAll('.die-sq,.de-nombre')].every(x=>{const q=x.getBoundingClientRect();return q.width>5&&Math.min(q.left-b.left,b.right-q.right,b.bottom-q.bottom,q.top-b.top)>b.width*.035});o.rond=!!e&&e.offsetWidth===e.offsetHeight;w.dice=des}
    h.inventaire=g;D.close();return o});
   dit(r.des&&r.rond&&r.bourse==='{"or":3}'&&r.catalogue&&r.onglet&&r.onglets&&r.places===12&&r.piles>0&&r.rien&&r.tout,'Plus de sphères ni d’Éclats, même venus d’avant ; l’Inventaire : douze places, un sac qui se cherche',JSON.stringify(r))}
  // v1.667 : une pièce de l'Inventaire tirée sur la case d'un autre aventurier lui est donnée : tous deux actifs, tous deux hors combat.
  {const r=await p.evaluate(()=>{const o={},[a,b,c]=actors.filter(x=>x.hero),g=[a,b,c].map(x=>[x,structuredClone(x)]),m=mode,f=ficheId,v=ficheVue,w=catalog.items.find(x=>x.category==='weapon'&&!estUnique(x)),t=catalog.items.find(x=>x.category==='treasure'&&x.id!=='tresor-marque'&&!estUnique(x))||w;
    [a,b,c].forEach(x=>{x.enAventure=x!==c;x.inventaire=[];x.weapons=[]});a.inventaire=[w.id,t.id];a.weapons=[w.id];mode='exploration';ficheId=a.id;ficheVue='inventaire';showPage('heroes');renderHeroes();arbresOnglet='inventaire';renderArbres();
    const tire=(sel,x)=>{const el=arbresDialog.querySelector(sel),dt=new DataTransfer(),ev=(k,q)=>q.dispatchEvent(new DragEvent(k,{bubbles:true,cancelable:true,dataTransfer:dt}));if(!el)return null;ev('dragstart',el);const q=document.querySelector('.hero-vignette[data-heros="'+x.id+'"]'),l=q.classList.contains('receveur'),pose=!ev('dragover',q);if(pose)ev('drop',q);ev('dragend',el);return l&&pose};
    o.reserve=tire('.inv-sac .gear-carre',c)===false&&a.inventaire.length===2;mode='combat';[a,b].forEach(x=>{x.horsCarte=false;delete x.sortiCombat});o.combat=tire('.inv-sac .gear-carre',b)===false&&a.inventaire.length===2;mode='exploration';
    o.sac=tire('.inv-sac .gear-carre',b)===true&&b.inventaire.join()===t.id&&a.inventaire.join()===w.id;renderArbres();o.porte=tire('.inv-equipement .gear-carre',b)===true&&b.inventaire.includes(w.id)&&!a.inventaire.length&&!a.weapons.length;
    mode=m;g.forEach(([x,s])=>{Object.keys(x).forEach(k=>delete x[k]);Object.assign(x,s)});ficheId=f;ficheVue=v;showPage('table');render();return o});
   dit(Object.values(r).every(Boolean),'une pièce tirée sur la case d’un autre aventurier lui est donnée, hors combat et entre actifs',JSON.stringify(r))}
  // v1.562 : l'Arcaniste (d'abord « Magicien ») — seuls les sorts inscrits au Grimoire dans la barre ; un dé Bleu qui double vaut 1 Arcane ; Faille Permanente ; Trait amélioré en Rouge.
  {const r=await p.evaluate(()=>{const T=catalog.talents.filter(t=>t.famille==='Arcaniste');if(T.length<6||typeof grimoireDe!=='function')return {absent:true};
    const a=structuredClone(actors.find(x=>x.hero));a.id=crypto.randomUUID();a.role='Arcaniste';a.talents=T.filter(t=>t.effet!=='traitarcaniquerouge').map(t=>t.id);a.grimoire=['talent-magicien-trame','x','talent-magicien-trame'];a.arcanes=5000;a.arcanesPrets=9999;
    normalizeActor(a);const o={g:grimoireDe(a).join(),arc:a.arcanes,prets:a.arcanesPrets};o.barre=boutonsTalents(a).some(b=>b.code.cle==='forcertrame');a.grimoire=[];o.sans=boutonsTalents(a).some(b=>b.code.cle==='forcertrame');
    const res=resolveAttack({dice:[[4,3],[4,0],[2,3]],def:0,dmg:0,roll:()=>1});o.doubles=res.doublesBleus;a.arcanes=0;const ff=floatNumber;try{floatNumber=()=>{};gagneArcanes(a,res)}finally{floatNumber=ff}o.gain=a.arcanes;
    // v1.581 : la DEF lancée garde le compte des doubles bleus.
    {const b=actors.find(x=>!x.hero);o.v2=resolveAttack({dice:[[5,3],[5,3],[1,3]],def:2,dmg:0,roll:()=>1,cible:b}).doublesBleus}
    o.faille=etatsTalentsCoup(a,actors.find(x=>!x.hero),res).includes('Faille');o.arbre=nbArbres('Arcaniste')===1&&(talentsFlottants('Arcaniste')[0]||{}).effet==='grimoirearcanique'&&T.every(t=>t.effects);{const c=structuredClone(catalog);c.classes.forEach(k=>{if(k.name==='Arcaniste')k.name='Magicien'});c.talents.forEach(t=>{if(t.famille==='Arcaniste')t.famille='Magicien'});c.nbArbres={...c.nbArbres,Magicien:1};delete c.nbArbres.Arcaniste;normalizeCatalog(c);const h=normalizeActor({...structuredClone(a),role:'Magicien'});o.renomme=c.classes.some(k=>k.name==='Arcaniste')&&!c.classes.some(k=>k.name==='Magicien')&&c.talents.filter(t=>t.famille==='Arcaniste').length>=6&&c.nbArbres.Arcaniste===1&&h.role==='Arcaniste'}o.blanc=JSON.stringify(desTrait(a));a.talents.push('talent-magicien-trait-rouge');o.rouge=JSON.stringify(desTrait(a));return o});
   dit(r.absent||(r.g==='talent-magicien-trame'&&r.arc===999&&r.prets===999&&r.barre&&!r.sans&&r.doubles===1&&r.gain===1&&r.v2===2&&r.faille&&r.blanc==='{"blue":1,"white":1}'&&r.rouge==='{"blue":1,"red":1}'&&r.arbre&&r.renomme),
    'Arcaniste (ex-Magicien, converti) : un arbre, le Grimoire en maîtrise ; Arcanes des dés Bleus doublés, Faille Permanente, Trait Arcanique',JSON.stringify(r))}
  // v1.567 : Provocation (Mouvement) avec son attaque : le PM se paie — le coup relisait la case décochée et le rendait.
  {const r=await p.evaluate(async()=>{const i=actors.findIndex(x=>x.hero),j=actors.findIndex(x=>!x.hero);if(i<0||j<0||typeof provocation!=='function')return {absent:true};
    const sauve=JSON.stringify(actors),n=catalog.talents.length,mo=mode,se=selected,ma=new Set(marked),a=actors[i],e=actors[j],o={};
    catalog.talents.push({id:'essai-provoc',name:'Provocation',type:'mvt',famille:'Zz',effet:'provocation',effects:'x'},{id:'essai-provoc-att',name:'Provocation att',type:'ame',famille:'Zz',effet:'provocattaque',effects:'x',chemin:{de:'essai-provoc',dir:'b',rang:1}});
    try{a.talents=['essai-provoc','essai-provoc-att'];a.checks=[0,0,0];a.x=50;a.y=50;e.x=53;e.y=50;e.hp=e.max=999;e.revealed=true;e.hidden=false;mode='combat';selected=i;marked=new Set([i]);render();
     const bt=()=>boutonsTalents(a).find(x=>x.code.cle==='provocation');o.avant=pointsRestants(a,'mouvement');bt().agir();await new Promise(r=>setTimeout(r,900));o.apres=pointsRestants(a,'mouvement');o.encore=bt().peut}
    finally{catalog.talents.length=n;actors.splice(0,actors.length,...JSON.parse(sauve));mode=mo;selected=se;marked=ma;render()}return o});
   dit(r.absent||(r.avant===1&&r.apres===0&&r.encore===false),'Provocation avec attaque : le point de Mouvement se dépense, pas de seconde Provocation',JSON.stringify(r))}
  // v1.569 : deux onglets d'états (subis en rouge clair, qui servent en vert clair) ; la bulle d'un état porte son icône en grand ; la Marque s'ouvre toujours sur l'arbre.
  {const r=await p.evaluate(()=>{const i=actors.findIndex(x=>x.hero);if(i<0||!document.body.classList.contains('ui-refonte'))return {absent:true};const a=actors[i],sauve=JSON.stringify(a.states||null),se=selected,ma=new Set(marked),o={};
    try{setState(a,'Nécrose',true);setState(a,'Gardé',true);selected=i;marked=new Set([i]);render();const fond=c=>getComputedStyle(document.querySelector('.o-etats .cibles-groupe.'+c)).backgroundImage;
     {const lis=k=>{const x=document.querySelector('.barre-onglets .etats-tete.'+k);return x?getComputedStyle(x).borderTopColor:''};o.mal=lis('adverses')==='rgb(240, 138, 91)';o.bon=lis('allies')==='rgb(121, 207, 109)'}
     bulleEtat(document.querySelector('.o-etats .etat-tete'),a,'Nécrose');o.ico=!!document.querySelector('.bulle-etat .talent-tete>.talent-ico>*');fermerBulle();
     o.clic=document.querySelector('.map-panel>.barre-actions>.barre-xp-marque').classList.contains('cliquable')===peutVoirArbres(a)}
    finally{a.states=JSON.parse(sauve)||a.states;selected=se;marked=ma;render()}return o});
   dit(r.absent||(r.mal&&r.bon&&r.ico&&r.clic),'États : liseré orangé des subis, vert de ceux qui servent ; icône en grand dans la bulle ; Marque cliquable',JSON.stringify(r))}
  // v1.572 : la barre du Grimoire — les sorts inscrits y sont, à la taille des Actions, plus dans la barre d'action ; les onglets à sa droite.
  {const r=await p.evaluate(()=>{const i=actors.findIndex(x=>x.hero);if(i<0||typeof barreGrimoire!=='function'||!ongletsActifs()||!catalog.talents.some(t=>t.id==='talent-magicien-trame'))return {absent:true};
    const a=actors[i],sauve=JSON.stringify(a),se=selected,ma=new Set(marked),o={};
    try{a.role='Arcaniste';a.talents=catalog.talents.filter(t=>t.famille==='Arcaniste'&&t.effet!=='traitarcaniquerouge').map(t=>t.id);a.grimoire=['talent-magicien-trame'];selected=i;marked=new Set([i]);render();
     const g=document.querySelector('.map-panel>.barre-actions>.barre-grimoire'),b=g&&g.querySelector('button[data-talent="talent-magicien-trame"]'),act=document.querySelector('#attack-choices>button:not([data-talent])');
     o.g=!!g&&g.querySelectorAll('.grimoire-case').length===6;o.sort=!!b&&!b.dataset.place&&!!act&&Math.abs(b.offsetWidth-act.offsetWidth)<1;o.hors=!document.querySelector('#attack-choices>button[data-talent="talent-magicien-trame"]');
     o.onglets=(()=>{const x=document.querySelector('.barre-onglets').getBoundingClientRect(),y=g.getBoundingClientRect();return x.right<=y.left||x.left>=y.right})()}
    finally{actors[i]=JSON.parse(sauve);selected=se;marked=ma;render()}o.sans=!document.querySelector('.barre-grimoire');return o});
   dit(r.absent||(r.g&&r.sort&&r.hors&&r.onglets&&r.sans),'Barre du Grimoire : les sorts inscrits dans ses cases, à la taille des Actions, hors de la barre d’action',JSON.stringify(r))}
  // v1.575 : les sorts de l'Arcaniste se voient : le Trait file puis éclate ; la Trame tire un trait par allié au contact de la cible ; rien ne reste.
  {const r=await p.evaluate(async()=>{const h=actors.filter(a=>a.hero),adv=actors.filter(a=>!a.hero);const places=actors.map(a=>[a.x,a.y]);
    h[0].x=35;h[0].y=50;adv[0].x=50;adv[0].y=50;h[1].x=53.5;h[1].y=50;render();
    const allies=contactsDe(adv[0]).filter(o=>o!==h[0]&&!hostiles(o,h[0])).length;
    const dv=volArcane(h[0],adv[0],false),vol=document.querySelectorAll('.vfx-arcane-vol').length;await new Promise(ok=>setTimeout(ok,500));const impact=document.querySelectorAll('.vfx-arcane-impact').length;
    const dt=trameSur(h[0],adv[0],false),traits=document.querySelectorAll('.vfx-trame').length;await new Promise(ok=>setTimeout(ok,400));const expl=document.querySelectorAll('.vfx-trame-explosion').length;
    await new Promise(ok=>setTimeout(ok,1000));const restes=document.querySelectorAll('.vfx-arcane-vol,.vfx-arcane-impact,.vfx-trame,.vfx-trame-explosion').length;
    const fichiers=await Promise.all(['arcane-vol','arcane-impact','trame-trait','trame-explosion'].map(n=>fetch('img/vfx/'+n+'.webp').then(x=>x.ok)));
    actors.forEach((a,i)=>{a.x=places[i][0];a.y=places[i][1]});render();return {allies,dv,vol,impact,dt,traits,expl,restes,fichiers}});
   dit(r.dv>0&&r.vol===1&&r.impact===1,'le Trait Arcanique file vers sa cible et y éclate',JSON.stringify(r));
   dit(r.allies>=1&&r.dt>0&&r.traits===r.allies&&r.expl===1,'Forcer la Trame : un trait par allié au contact, la cible explose',JSON.stringify(r));
   dit(r.restes===0&&r.fichiers.every(Boolean),'les effets finis, rien ne reste ; les quatre images sont là',JSON.stringify(r))}
  // v1.576 : la section VFX de l'onglet Icônes montre chaque image de img/vfx, une carte par fichier.
  {const r=await p.evaluate(()=>{const s=document.getElementById('vfx-liste');return {n:s?s.querySelectorAll('.vfx-carte').length:0,noms:VFX_LISTE.map(x=>x[0])}});
   const fichiers=fs.readdirSync(path.join(RACINE,'img/vfx')).filter(f=>f.endsWith('.webp')).map(f=>f.slice(0,-5)).sort();
   dit(r.n===fichiers.length&&JSON.stringify([...r.noms].sort())===JSON.stringify(fichiers),'Icônes : une carte VFX par image de img/vfx',JSON.stringify({n:r.n,fichiers:fichiers.length}))}
  // v1.577 : un écu dessiné sous un demi-pixel (une fenêtre qui s'ouvre) ne fige plus la page.
  {const r=await Promise.race([p.evaluate(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;left:0;top:0;transform:scale(.002)';d.innerHTML='<span class="ecu" aria-label="DEF 3"><img></span>';
    const im=d.querySelector('img');im.style.cssText='width:40px;height:48px';document.body.append(d);affineEcus();const mini=!im.dataset.px;d.style.transform='none';affineEcus();const grand=!!im.dataset.px;d.remove();return {pret:ecuPret,mini,grand}}),
    new Promise(ok=>setTimeout(()=>ok(null),6000))]);
   if(!r)throw new Error('un écu minuscule fige la page');dit(r.pret&&r.mini&&r.grand,'un écu minuscule attend d’avoir sa taille, sans figer la page',JSON.stringify(r))}
  // v1.580 : l'affichage d'un seul tenant — une étape en panne n'arrête pas les suivantes, un groupe de demandes n'en fait qu'un ; et glisser un modèle sur la carte l'y pose.
  {const r=await p.evaluate(()=>{const o={},df=dessineFumees,dt=dessineTable,ra=renderAttackChoices,b=document.createElement('button');let n=0,suite=0,pose=null;
    try{showPage('table');dessineFumees=()=>{throw new Error('étape en panne')};renderAttackChoices=(...x)=>{suite++;return ra(...x)};render();o.panne=suite>0&&erreursVues.some(e=>e.m==='étape en panne'&&e.o==='dessineFumees');dessineFumees=df;
     dessineTable=()=>{n++;return dt()};groupeRendus(()=>{render();render();render()});o.groupe=n===1;render();o.seul=n===2;
     document.body.append(b);glisserVersCarte(b,'Essai','',(x,y,k)=>{pose=[x,y,k]});const c=$('map').getBoundingClientRect(),e=(t,x,y)=>new PointerEvent(t,{bubbles:true,button:0,clientX:x,clientY:y}),x=c.left+c.width/2,y=c.top+c.height/2;
     b.dispatchEvent(e('pointerdown',2,2));document.dispatchEvent(e('pointermove',x,y));document.dispatchEvent(e('pointerup',x,y));o.glisse=!!pose&&pose[2]===1&&!document.querySelector('.fantome-pose')}
    finally{dessineFumees=df;dessineTable=dt;renderAttackChoices=ra;b.remove();for(let i=erreursVues.length-1;i>=0;i--)if(erreursVues[i].m==='étape en panne')erreursVues.splice(i,1);render()}return o});
   dit(Object.keys(r).length===4&&Object.values(r).every(Boolean),'affichage : une étape en panne isolée, les demandes groupées, un modèle glissé sur la carte',JSON.stringify(r))}
  // v1.579 : les refus et les suites d'un état, d'un coup, d'une poussée et d'un soin, là où leurs couches ont été réunies.
  {const r=await p.evaluate(async()=>{const o={},g=actors.map(a=>JSON.stringify(a)),gm=mode,nt=catalog.talents.length,se=selected,J=document.getElementById('journal'),lignes=new Set(J.children);
    const donne=(a,effet)=>{const id='essai-couche-'+effet;if(!catalog.talents.some(t=>t.id===id))catalog.talents.push({id,name:effet,type:'pass',famille:'Essai',effet,params:{}});a.talents=[id]};
    try{const h=actors.find(a=>a.hero),m=actors.find(a=>!a.hero);mode='combat';actors.forEach((a,i)=>{a.horsCarte=false;a.x=10+i*5;a.y=90;a.talents=[];a.states=[];a.max=60;a.hp=60;a.armure=0;delete a.necrose;delete a.radiance});
     m.x=50;m.y=50;h.x=52;h.y=50;h.vie=3;selected=actors.indexOf(m);
     o.pose=infligeEtat(h,'Gel')===true&&hasState(h,'Gel');o.annule=infligeEtat(h,'Feu')==='annule'&&!hasState(h,'Gel')&&!hasState(h,'Feu');
     h.states=['Éthéré'];o.ethere=infligeEtat(h,'Poison')==='immunise'&&encaisse(h,5,m).perdu===0&&encaisse(h,5,null).perdu===0&&h.hp===60&&repousser(h,m)===null;h.states=[];
     o.perte=encaisse(h,5,m).perdu===5&&h.hp===55;donne(m,'enracine');const x=m.x;o.enracine=repousser(m,h)===null&&m.x===x&&infligeEtat(m,'Au sol')==='immunise';
     m.talents=[];o.pousse=Array.isArray(repousser(m,h))&&m.x!==x;m.x=50;m.y=50;
     appliqueNecrose(h,10);h.hp=0;setState(h,'Coma',true);const g0=applyHeal(h,h.max+14,true);o.soin=g0>0&&!hasState(h,'Coma')&&!necroseDe(h)&&radianceDe(h)>0&&h.hp===h.max;h.vie-=vieAffichee(h);h.hp=0;o.mort=applyHeal(h,5)===0&&h.hp===0;
     donne(h,'centyeux');setState(h,'Surpris',true);o.surpris=!hasState(h,'Surpris')&&infligeEtat(h,'Surpris')==='immunise';
     h.talents=[];h.devoreur=true;o.des=desAttaque(h,{white:1}).red===1&&desAttaque(h,null)===null;delete h.devoreur}
    finally{[...J.children].forEach(l=>{if(!lignes.has(l))l.remove()});mode=gm;catalog.talents.length=nt;actors.splice(0,actors.length,...g.map(x=>JSON.parse(x)));selected=se;render()}return o});
   dit(Object.keys(r).length===10&&Object.values(r).every(Boolean),'états, dégâts, poussées et soins : ce qui les refuse et ce qui les suit',JSON.stringify(r))}
  /* v1.577 : ce qu'un seuil déclenche se joue une fois, sur l'appareil qui tient la partie, jamais chez un joueur ; la table porte les témoins.
     Puis une frappe et un passage de tour joués : ce que chacun consomme, ce que chacun rend. */
  {const r=await p.evaluate(async()=>{const o={},g=actors.map(a=>JSON.stringify(a)),gm=mode,gn=numeroCombat,gr=round,sp=spectateur,nt=catalog.talents.length,se=selected,J=document.getElementById('journal'),lignes=new Set(J.children),pause=()=>new Promise(ok=>setTimeout(ok,30));
    const donne=(a,effet)=>{const id='essai-veille-'+effet;if(!catalog.talents.some(t=>t.id===id))catalog.talents.push({id,name:effet,type:'pass',famille:'Essai',effet,params:{}});a.talents=[...(a.talents||[]),id]};
    try{const h=actors.filter(a=>a.hero),m=actors.filter(a=>!a.hero);while(m.length<2){const x=structuredClone(m[0]);x.id=crypto.randomUUID();actors.push(x);m.push(x)}
     actors.forEach((a,i)=>{a.horsCarte=false;a.x=10+i*5;a.y=90;a.vu=true;a.hidden=false;a.talents=[];a.states=[];a.max=60;a.hp=60;a.armure=0});mode='combat';numeroCombat++;
     m[0].x=50;m[0].y=50;h[0].x=52;h[0].y=50;
     donne(m[0],'enracinee');donne(m[0],'semis');render();o.avant=m[0].armure===0&&!m[0].phase2;m[0].hp=20;
     setState(h[0],'Entravé',true);h[0].entravePar='inconnu-ici';
     spectateur=()=>true;render();render();o.joueur=m[0].armure===0&&!hasState(m[0],'Immobilisé')&&!m[0].phase2&&hasState(h[0],'Entravé');
     spectateur=sp;render();render();render();o.mj=m[0].armure===10&&hasState(m[0],'Immobilisé')&&enPhase2(m[0])&&!hasState(h[0],'Entravé');
     const e=etatVivant().actors[m[0].id];o.table=e.enracinee===numeroCombat&&e.phase2===numeroCombat;
     m[0].devore=true;const id=m[0].id;render();o.devore=!actors.some(a=>a.id===id);
     const c=m[1];c.x=50;c.y=50;h[1].x=48;h[1].y=50;donne(c,'spores');h[1].hp=h[0].hp=60;c.def=0;c.dmg=0;
     o.coup=frappe(h[0],c,actors.indexOf(c),[2,0,0,0,0,0,0],0)===true;await pause();o.spores=necroseDe(h[0])>0;c.hp=60;
     Object.assign(h[0],{devoreur:true,maitriseTPrete:true,ingenieuxPret:true,ascension:round});frappe(h[0],c,actors.indexOf(c),[2,0,0,0,0,0,0],0);o.garde=!!h[0].devoreur;await pause();
     o.consomme=['devoreur','maitriseTPrete','ingenieuxPret','ascension'].every(k=>!(k in h[0]));c.hp=60;c.states=[];h[0].checks=[0,0,0];h[0].points={};
     h[1].paBonus=1;setState(h[0],'Surpris',true);h[1].murailleImmo=numeroCombat;setState(h[1],'Immobilisé',true);const t=round;tourSuivant();await pause();
     o.tour=round===t+1&&!hasState(h[0],'Surpris')&&!hasState(h[1],'Immobilisé')&&h[1].murailleImmo===undefined&&h[1].paBonus===1&&actors.every(a=>a.bonusGardes===undefined);
     // Un joueur ne passe ni le tour ni le combat ; le MJ, si : la bascule rend les points Bonus et ce qui ne tient qu'en combat.
     const ad=admin,li=enLigne;admin=false;enLigne=true;const t2=round;try{tourSuivant();basculerMode('exploration')}finally{admin=ad;enLigne=li}o.suit=round===t2&&mode==='combat';
     h[1].paBonus=1;h[1].pmPotion=1;h[1].fumee={};const n0=numeroCombat;basculerMode('exploration');o.fin=mode==='exploration'&&h[1].paBonus===0&&!('pmPotion' in h[1])&&!h[1].fumee&&!h[1].actif;
     basculerMode('combat');o.debut=mode==='combat'&&numeroCombat===n0+1&&h[1].actif===true}
    finally{[...J.children].forEach(l=>{if(!lignes.has(l))l.remove()});spectateur=sp;mode=gm;numeroCombat=gn;round=gr;catalog.talents.length=nt;actors.splice(0,actors.length,...g.map(x=>JSON.parse(x)));selected=se;$('round').textContent=String(round).padStart(2,'0');render()}return o});
   dit(r.avant&&r.mj,'la mi-vie d’un adversaire déclenche ses talents une seule fois, aussi souvent que la table se redessine',JSON.stringify(r));
   dit(r.joueur&&r.table,'l’appareil d’un joueur n’applique aucune de ces règles ; la table lui porte ce que le MJ a déclenché',JSON.stringify(r));
   dit(r.devore,'un cadavre dévoré quitte la carte');
   dit(r.coup&&r.garde&&r.consomme&&r.spores,'une frappe consomme ce qui l’attendait, et les Spores répondent',JSON.stringify(r));
   dit(r.suit&&r.fin&&r.debut,'un joueur ne change ni le tour ni le combat ; la fin et le début du combat rendent et posent ce qu’il faut',JSON.stringify(r));
   dit(r.tour,'le tour suivant lève Surpris et la Muraille, et garde les points Bonus',JSON.stringify(r))}
  // v1.545 : Maj + clic sur le décor : un ping ; Cmd + clic au MJ : le combattant sélectionné y va ; un ping reçu se montre une fois.
  {const r=await p.evaluate(async()=>{if(typeof lancePing!=='function')return {absent:true};const i=actors.findIndex(x=>x.hero&&!x.horsCarte),h=actors[i],sel=selected,g={x:h.x,y:h.y},o={};
    const n=()=>document.querySelectorAll('#floaters .ping-carte').length;try{selected=i;const n0=n();lancePing({x:50,y:50});o.ping=n()===n0+1;
     teleporte({x:61,y:42});o.tele=Math.abs(h.x-61)<.01&&Math.abs(h.y-42)<.01;
     const autre=actors.find(x=>x.hero&&x!==h);if(autre){pingsPrets=true;const n1=n();autre.ping={x:30,y:30,id:'essai-'+Date.now(),t:Date.now()};pingsRecus(null);pingsRecus(null);o.recu=n()===n1+1;delete autre.ping}else o.recu=true}
    finally{h.x=g.x;h.y=g.y;selected=sel;pingMJ=null;render()}return o});
   dit(r.absent||(r.ping&&r.tele&&r.recu),'Ping (Maj + clic) et téléportation du MJ (Cmd + clic)',JSON.stringify(r))}
  // v1.544 : la Radiance et l'Armure s'écrivent sur la jauge ; la fin du combat les retire.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x));if(!h||typeof partsPV!=='function')return {absent:true};const g={m:mode,rad:h.radiance,arm:h.armure,max:h.max,hp:h.hp},o={};
    try{h.armure=3;const html=segmentsPV(partsPV({hp:5,max:10,armure:3,radiance:2}));o.valeurs=/pv-arm-val">3</.test(html)&&/pv-rad-val">2</.test(html);
     mode='combat';h.radiance=2;basculerMode('exploration');o.fin=!h.armure&&!h.radiance}
    finally{mode=g.m;if(g.arm)h.armure=g.arm;else delete h.armure;if(g.rad)h.radiance=g.rad;else delete h.radiance;h.max=g.max;h.hp=g.hp;render()}return o});
   dit(r.absent||(r.valeurs&&r.fin),'Radiance et Armure écrites sur la jauge, retirées à la fin du combat',JSON.stringify(r))}
  // v1.543 : un Éthéré n'est pas repoussé par une attaque ; un Cri de Guerre le repousse encore.
  {const r=await p.evaluate(()=>{const e=actors.find(x=>!x.hero&&alive(x)),h=actors.find(x=>x.hero&&alive(x)),s=mapSize();if(!e||!h||!s.width||typeof estEthere!=='function')return {absent:true};
    const g={x:e.x,y:e.y},o={};try{e.x=h.x+.5;e.y=h.y;setState(e,'Éthéré',true);o.attaque=repousser(e,h,false)===null&&e.x===h.x+.5;pousseeVocale++;try{o.cri=repousser(e,h,false)!==null}finally{pousseeVocale--}}
    finally{e.x=g.x;e.y=g.y;setState(e,'Éthéré',false);render()}return o});
   dit(r.absent||(r.attaque&&r.cri),'Éthéré : pas repoussé par une attaque, repoussé par un cri',JSON.stringify(r))}
  // v1.539 : Toucher Glacial — un effet de talent d'adversaire, au paramètre « des » (1 à 6).
  {const r=await p.evaluate(()=>{const c=typeof TALENTS_CODES!=='undefined'&&TALENTS_CODES.toucherglacial;if(!c)return {absent:true};const e=actors.find(x=>!x.hero),t0=e&&e.talents;
    catalog.talents.push({id:'essai-tg',name:'Toucher Glacial',type:'pass',effet:'toucherglacial',params:{des:3}});let porte=false,des=0;
    try{if(e){e.talents=[...(e.talents||[]),'essai-tg'];porte=porteTalent(e,'toucherglacial');des=Number(paramsTalentDe(e,'toucherglacial').des)}}finally{if(e)e.talents=t0;catalog.talents=catalog.talents.filter(t=>t.id!=='essai-tg')}
    return {ok:c.monstre===true&&c.type==='pass'&&/2d6 Gel/.test(c.phrase({des:2}))&&/1d6 Gel/.test(c.phrase({})),porte,des}});
   dit(r.absent===undefined&&r.ok&&r.porte&&r.des===3,'Toucher Glacial : talent d’adversaire, x d6 Gel',JSON.stringify(r))}
  // v1.538 : Laboratoire — une recette à la Une passe en tête ; les pièces en boutons d'inventaire.
  {const r=await p.evaluate(()=>{if(typeof triUne!=='function')return {absent:true};const l=[{name:'Bêta'},{name:'Alpha'},{name:'Gamma',aLaUne:true}].sort(triUne).map(x=>x.name).join(',');
    const o=(catalog.items||[]).find(x=>x&&x.category==='potion'),b=o?vitBouton(o):null;return {l,bouton:!!b&&!!b.querySelector('.gear-carre')}});
   dit(r.absent||(r.l==='Gamma,Alpha,Bêta'&&r.bouton),'Laboratoire : recette à la Une en tête, pièces en boutons d’inventaire',JSON.stringify(r))}
  // v1.537 : un Éthéré traverse un mur pendant son geste, un autre s'y arrête ; l'opportunité ne le blesse jamais ; Élixir : jusqu'au repos court.
  {const r=await p.evaluate(()=>{const e=actors.find(x=>!x.hero&&alive(x)),h=actors.find(x=>x.hero&&alive(x)),s=mapSize();if(!e||!h||!s.width||typeof estEthere!=='function')return {absent:true};
    const g={x:e.x,y:e.y,st:JSON.stringify(e.states)},ob=obstaclesDuPas,o={};
    try{const mx=s.width*(e.x+10)/100;obstaclesDuPas=()=>[{contours:[[[mx-3,0],[mx+3,0],[mx+3,s.height],[mx-3,s.height]]]}];
     moveActor(e,e.x+20,e.y);o.arrete=e.x<g.x+10;e.x=g.x;e.y=g.y;setState(e,'Éthéré',true);moveActor(e,e.x+20,e.y);o.traverse=e.x>g.x+10;
     permetEthere(e);const av=e.hp;encaisse(e,3,h,' ⚠');o.opportunite=e.hp===av;
     o.elixir=dureePerce({portee:'tout'})==='repos'&&dureePerce({portee:'arme'})==='combat'&&dureePerce({portee:'tout',duree:'combat'})==='combat'}
    finally{obstaclesDuPas=ob;ethereOuvertSur=null;e.x=g.x;e.y=g.y;setState(e,'Éthéré',false);e.states=JSON.parse(g.st);render()}return o});
   dit(r.absent||(r.arrete&&r.traverse&&r.opportunite&&r.elixir),'Éthéré : traverse les murs, jamais blessé par l’opportunité ; Élixir jusqu’au repos court',JSON.stringify(r))}
  // v1.536 : le banc d'équilibrage — un duel, une rencontre, joués par le moteur : des chiffres cohérents.
  {const r=await p.evaluate(()=>{if(typeof eqDuel!=='function')return {absent:true};const A={nom:'A',pool:[1,0,0,0,0,0,0,0],bonus:0,def:0,pv:10},B={nom:'B',pool:[1,0,0,0,0,0,0,0],bonus:0,def:2,pv:6};
    const d=eqDuel(A,B,3000),x=eqRencontre([A],[B],300),{h,m}=eqProfils();return {moy:d.moy,zero:d.zero,cote:x.cote,victoire:x.victoire,h:h.length,m:m.length}});
   // Un dé Simple contre 2 dés de DEF : 0,162 en moyenne (35/216), 0 neuf coups sur dix (196/216).
   dit(r.absent||(Math.abs(r.moy-35/216)<.05&&Math.abs(r.zero-196/216)<.05&&['Facile','Moyenne','Difficile','Mortelle'].includes(r.cote)&&r.h>0),'Équilibrage : duel et rencontre joués par le moteur',JSON.stringify(r))}
  // Le Creuset : le prix suit la saisie, un talent, une armure portée ; « Ajouter » pose la créature au Bestiaire avec son XP. Tout est retiré ensuite.
  {const r=await p.evaluate(async()=>{const n=catalog.monsters.length,g=structuredClone(catalog.creuset),o={},xp=()=>creusetModele().prix.xp;
    try{creusetOuvert=true;renderBestiary();const f=$('creuset-form'),e=f.elements,met=(k,v)=>{e[k].value=v;e[k].dispatchEvent(new Event('change',{bubbles:true}))};
     const a=xp();met('pv',40);const b=xp();met('type','alpha');const c=xp();o.monte=b>a&&c>b&&Number(e.xpv.value)===2;
     document.querySelector('#creuset-talents [role=checkbox]').click();const d=xp();o.talent=d>c&&creuset.m.talents.length===1&&!!document.querySelector('#creuset-choisis input');
     met('prix-xp',2);o.reglage=xp()===2*creusetModele().prix.total&&catalog.creuset.xp===2;met('nom','Forgé');renderBestiary();o.garde=$('creuset-form').elements.nom.value==='Forgé';
     const x=xp();document.querySelector('#bestiary-fiche .livre-boutons button').click();const m=catalog.monsters.at(-1);
     o.ajoute=catalog.monsters.length===n+1&&m.name==='Forgé'&&m.xp===x&&m.pv===80&&livreVu.bestiary===m.id&&!$('creuset');}
    finally{catalog.monsters.length=n;if(g)catalog.creuset=g;else delete catalog.creuset;creuset=null;creusetOuvert=false;$('creuset')?.remove();livreVu.bestiary=null;sauveBestiaire([]);renderBestiary()}return o});
   dit(Object.values(r).length===5&&Object.values(r).every(Boolean),'Le Creuset : le prix suit la saisie, l’adversaire forgé entre au Bestiaire',JSON.stringify(r))}
  // v1.535 : Éthéré — refuse les états physiques, prend les autres ; ne perd rien d'un dégât physique, perd ceux du Feu ; Hors d'atteinte le donne.
  {const r=await p.evaluate(()=>{const e=actors.find(x=>!x.hero&&alive(x)),h=actors.find(x=>x.hero&&alive(x));if(!e||!h||typeof estEthere!=='function')return {absent:true};
    const g=JSON.stringify({hp:e.hp,max:e.max,states:e.states,cumuls:e.cumuls,talents:e.talents,bleed:e.bleed}),o={};
    try{e.hp=e.max=50;setState(e,'Éthéré',true);o.saignee=infligeEtat(e,'Saignée')==='immunise';o.feu=infligeEtat(e,'Feu')===true;
     const av=e.hp;encaisse(e,5,h);o.physique=e.hp===av;subitDegatsEtat(e,'Feu',2);o.brule=e.hp===av-2;
     setState(e,'Éthéré',false);const t=(catalog.talents||[]).find(x=>x&&(x.codes||[]).concat(x.code||[]).some(c=>String(c&&c.cle||c).includes('horsatteinte'))||x&&x.effet==='horsatteinte');
     if(t){e.talents=[...(e.talents||[]),t.id];render();o.talent=hasState(e,'Éthéré')}else o.talent='sans talent'}
    finally{const x=JSON.parse(g);Object.keys(x).forEach(k=>{if(x[k]===undefined)delete e[k];else e[k]=x[k]});setState(e,'Éthéré',false);render()}return o});
   dit(r.absent||(r.saignee&&r.feu&&r.physique&&r.brule&&r.talent!==false),'Éthéré : états physiques refusés, Feu pris ; dégât physique ignoré, brûlure subie ; Hors d’atteinte le donne',JSON.stringify(r))}
  // v1.534 : le choix des talents d'un adversaire : ses talents en tête, puis l'ordre alphabétique ; des carrés.
  {const r=await p.evaluate(()=>{const m=(catalog.monsters||[]).find(x=>(x.talents||[]).length);if(!m||typeof choixTalents!=='function')return {absent:true};const b=document.createElement('div');
    choixTalents(b,{...m,talents:[...m.talents]},'',[ADVERSAIRES],()=>{});const vu=[...b.querySelectorAll('.pick-carte .talent-carre')].map(c=>c.getAttribute('aria-label'));
    const l=(catalog.talents||[]).filter(t=>!estBonus(t)&&!estVide(t)&&estTalentAdversaire(t)).sort((x,y)=>(m.talents.includes(y.id)-m.talents.includes(x.id))||x.name.localeCompare(y.name,'fr')).map(t=>nomEnClair(t.name));
    return {n:vu.length,ordre:vu.join('|')===l.join('|'),enTete:vu.slice(0,m.talents.filter(id=>l.length).length).length>0}});
   dit(r.absent||(r.ordre&&r.enTete),'Talents d’un adversaire : les siens en tête, puis l’ordre alphabétique',JSON.stringify(r))}
  // v1.532 : les PV restent centrés dans la jauge de la barre d'action quand seule la barre se redessine (clic sur un socle).
  {const r=await p.evaluate(async()=>{const i=actors.findIndex(x=>x.hero&&!x.horsCarte&&alive(x));if(i<0||typeof portraitActif!=='function')return {absent:true};const sel=selected;selected=i;render();
    await new Promise(ok=>setTimeout(ok,60));portraitActif(actors[i]);await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
    const bar=document.querySelector('.map-panel>.barre-actions .portrait-actif .pa-pv .lifebar.pv-joueur');if(!bar){selected=sel;render();return {absent:true}}
    const tx=bar.querySelector('.lifebar-text'),B=bar.getBoundingClientRect(),rg=document.createRange();rg.selectNodeContents(tx);const T=rg.getBoundingClientRect(),o={hp:actors[i].hp,max:actors[i].max,ecart:Math.round((T.left+T.right)/2-(B.left+B.right)/2)};selected=sel;render();return o});
   dit(r.absent||r.hp!==r.max||Math.abs(r.ecart)<=4,'PV de la barre d’action centrés après un dessin de la barre seule',JSON.stringify(r))}
  // v1.527 : un bouton lâché hors de la barre la quitte ; un passif déposé sur une place y prend un bouton ; la fiche montre les talents utilitaires.
  {const r=await p.evaluate(async()=>{const i=actors.findIndex(x=>x.hero&&!x.horsCarte&&alive(x));if(i<0||typeof deposeDansBarre!=='function')return {absent:true};const a=actors[i],sel=selected,b0=a.barre,t0=a.talents,o={};
    try{selected=i;a.barre={'#crier':-1};catalog.talents.push({id:'essai-barre-pass',name:'Passif d’essai',type:'pass',famille:'',effects:'Rien.'});a.talents=[...(a.talents||[]),'essai-barre-pass'];render();await new Promise(ok=>setTimeout(ok,60));
     o.retire=!document.getElementById('crier').offsetParent;
     const B=document.querySelector('.map-panel>.barre-actions'),e=B&&[...B.querySelectorAll('.emplacement')].find(x=>x.getBoundingClientRect().width>0);
     if(e){const q=e.getBoundingClientRect();o.pose=deposeDansBarre('t:essai-barre-pass',q.x+q.width/2,q.y+q.height/2);o.bouton=!!document.querySelector('.barre-actions button.ajout-barre[data-talent="essai-barre-pass"]')}else o.sansPlace=true;
     const f=ficheOnglet(a);o.util=f.querySelectorAll('.fiche-utilitaires [data-barre-cle]').length}
    finally{a.barre=b0;a.talents=t0;catalog.talents=catalog.talents.filter(t=>t.id!=='essai-barre-pass');selected=sel;render()}return o});
   dit(r.absent||(r.retire&&(r.sansPlace||(r.pose&&r.bouton))&&r.util===8),'Barre d’action : retirer un bouton, y glisser un passif ; talents utilitaires sur la fiche',JSON.stringify(r))}
  // v1.627 : un bouton de la manette se range à la place la plus proche, même lâché à côté ; il ne quitte la barre que lâché loin de tout.
  {const i=await p.evaluate(()=>{showPage('table');const i=actors.findIndex(x=>x.hero&&!x.horsCarte&&alive(x));if(i<0)return null;window.essaiB={sel:selected,barre:actors[i].barre};pick(i);render();return i});
   const ou=()=>p.evaluate(()=>[...document.querySelectorAll('.map-panel>.barre-actions [data-place]')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {s:+e.dataset.place,cle:e.tagName==='BUTTON'?cleBouton(e):'',x:r.left+r.width/2,y:r.top+r.height/2}}));
   const l=i===null?[]:await ou(),q=l.find(e=>e.cle&&!/^[ano]:/.test(e.cle)&&e.s<8),v=q&&l.filter(e=>e!==q).sort((a,b)=>Math.hypot(a.x-q.x,a.y-q.y)-Math.hypot(b.x-q.x,b.y-q.y))[0];
   if(!v)dit(true,'glisser un bouton : rien à glisser','');else{const tire=async(x,y,X,Y)=>{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move((x+X)/2,(y+Y)/2,{steps:4});await p.evaluate(()=>render());await p.mouse.move(X,Y,{steps:4});await p.mouse.up();await p.waitForTimeout(60)};
    await tire(q.x,q.y,v.x+(v.x-q.x)*.3,v.y-22);const a=(await ou()).find(e=>e.cle===q.cle);await tire(a?a.x:q.x,a?a.y:q.y,700,420);const b=(await ou()).some(e=>e.cle===q.cle);
    dit(a&&a.s===v.s&&!b,'glisser un bouton : la place la plus proche le prend, même après un rendu ; lâché loin, il quitte la barre',JSON.stringify({q,v,a,b}))}
   await p.evaluate(i=>{if(i!==null){actors[i].barre=essaiB.barre;selected=essaiB.sel}render()},i)}
  // v1.525 : les PV chiffrés d'un aventurier, au milieu de sa jauge, ne chevauchent jamais la limite de ses PV ; la cible de la barre d'action n'est jamais estompée.
  {const r=await p.evaluate(async()=>{const i=actors.findIndex(x=>x.hero&&!x.horsCarte&&alive(x));if(i<0)return {absent:true};const a=actors[i],hp=a.hp,sel=selected,o={ok:true,vus:0};
    try{selected=i;for(const f of [.1,.3,.45,.5,.55,.7,.95]){a.hp=Math.max(1,Math.round(a.max*f));render();await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
      document.querySelectorAll('.lifebar.pv-joueur').forEach(bar=>{const tx=bar.querySelector(':scope>.lifebar-text'),fi=bar.querySelector(':scope>.lifebar-fill'),B=bar.getBoundingClientRect();if(!tx||!fi||!B.width||!tx.textContent.trim())return;
       const rg=document.createRange();rg.selectNodeContents(tx);const T=rg.getBoundingClientRect(),k=B.width/bar.offsetWidth,lim=B.left+(bar.clientLeft+bar.clientWidth*((parseFloat(fi.style.left)||0)+(parseFloat(fi.style.width)||0))/100)*k;o.vus++;
       if(T.width+16<B.width&&T.left<lim-1&&T.right>lim+1){o.ok=false;o.mal=[a.hp,a.max,T.left-B.left|0,T.right-B.left|0,lim-B.left|0,B.width|0,fi.style.left,fi.style.width,tx.style.paddingLeft,bar.parentElement.className,f]}})}}
    finally{a.hp=hp;selected=sel;render()}
    o.focus=![...document.styleSheets].some(sh=>{try{return [...sh.cssRules].some(r=>/pa-focus\.auto/.test(r.selectorText||'')&&/opacity/.test(r.cssText))}catch(e){return false}});return o});
   dit(r.absent||(r.ok&&r.vus>0&&r.focus),'PV d’un aventurier : au milieu de la jauge, jamais sur la limite des PV ; cible de la barre opaque',JSON.stringify(r))}
  // v1.524 : un PNJ neutre au contact ne se frappe pas ; un clic du MJ sur son socle propose de le passer Allié ou Adverse.
  {const r=await p.evaluate(async()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),e=actors.find(x=>!x.hero&&!x.pnj&&alive(x));if(!h||!e||view!=='mj')return {absent:true};
    const n=structuredClone(e);n.id=crypto.randomUUID();n.name='Passant d’essai';n.pnj=true;n.alignement='neutre';delete n.alignementJeu;n.x=h.x;n.y=h.y+.1;n.vu=true;n.hidden=false;delete n.horsCarte;actors.push(n);
    const sel=selected,m=mode,o={};try{selected=actors.indexOf(h);mode='combat';render();o.cible=!cibleAutomatique(h,'contact').includes(actors.indexOf(n));
     const t=document.querySelector('#map-view .token[data-id="'+CSS.escape(n.id)+'"]');selected=-1;t.click();await new Promise(ok=>setTimeout(ok,50));
     const mn=document.querySelector('.menu-objet');o.menu=!!mn&&[...mn.querySelectorAll('button')].map(b=>b.textContent).join('|');
     const b=mn&&[...mn.querySelectorAll('button')].find(b=>/Allié/.test(b.textContent));if(b)b.click();o.allie=campDe(n)==='troupe'}
    finally{if(typeof fermeMenuObjet==='function')fermeMenuObjet();actors.splice(actors.indexOf(n),1);selected=sel;mode=m;render()}return o});
   dit(r.absent||(r.cible&&/Passer Allié/.test(r.menu)&&/Passer Adverse/.test(r.menu)&&r.allie),'PNJ neutre : pas une cible ; son clic le passe Allié ou Adverse',JSON.stringify(r))}
  // v1.523 : soigner tout un camp d'adversaires demande confirmation ; refusée, personne ne bouge.
  {const r=await p.evaluate(()=>{const e=actors.find(x=>campDe(x)==='adverse'&&!estMort(x)&&x.max>1);if(!e||view!=='mj')return {absent:true};
    const hp=e.hp,c=window.confirm;let vu=0;try{e.hp=0;window.confirm=()=>(vu++,false);remettreCamp(false);return {demande:vu===1,reste:e.hp===0}}finally{window.confirm=c;e.hp=hp;render()}});
   dit(r.absent||(r.demande&&r.reste),'Soin des adversaires : confirmation demandée, refus respecté',JSON.stringify(r))}
  // v1.522 : un faux départ — tiré puis lâché près de sa place — ne coûte rien et remet le socle à sa place exacte, en combat comme hors combat.
  {const prep=await p.evaluate(()=>{const i=actors.findIndex(x=>x.hero&&!x.horsCarte&&alive(x));if(i<0)return null;window.__fd={sel:selected,v:view,m:mode,i};selected=i;view='player';render();const a=actors[i],t=document.querySelector('#map-view .token[data-id="'+CSS.escape(a.id)+'"]').getBoundingClientRect();return {x:t.x+t.width/2,y:t.y+t.height/2}});
   const o={};if(prep){for(const m of ['exploration','combat']){
     const avant=await p.evaluate(m=>{mode=m;gelCombatJusqua=0;/* le combat parti tout seul interromprait le geste */actors.forEach(x=>{if(!x.hero)toleresHorsCombat.add(x.id)});const a=actors[window.__fd.i];a.points={...(a.points||{})};render();return {x:a.x,y:a.y,pm:pointsRestants(a,'mouvement')}},m);
     await p.mouse.move(prep.x,prep.y);await p.mouse.down();for(let k=1;k<=6;k++){await p.mouse.move(prep.x+k*6,prep.y);await p.waitForTimeout(16)}for(let k=5;k>=0;k--){await p.mouse.move(prep.x+k*6+5,prep.y);await p.waitForTimeout(16)}await p.mouse.up();await p.waitForTimeout(250);
     o[m]=await p.evaluate(av=>{const a=actors[window.__fd.i];return {place:a.x===av.x&&a.y===av.y,pm:pointsRestants(a,'mouvement')===av.pm}},avant)}}
   await p.evaluate(()=>{if(!window.__fd)return;selected=window.__fd.sel;view=window.__fd.v;mode=window.__fd.m;toleresHorsCombat.clear();render()});
   dit(!prep||(o.exploration.place&&o.exploration.pm&&o.combat.place&&o.combat.pm),'Faux départ : ni point de Mouvement, ni déplacement',JSON.stringify(o))}
  // v1.521 : le bouton « Tests » de la barre d'actions ouvre les huit compétences ; un clic lance le test et referme la bulle.
  {const r=await p.evaluate(()=>{const t=document.getElementById('tests-comp'),i=actors.findIndex(x=>x.hero&&!x.horsCarte);if(!t||i<0)return {absent:true};const sel=selected;selected=i;render();const o={visible:!t.hidden};
    if(typeof fermerBulle==='function')fermerBulle();t.onclick();const b=document.querySelector('.bulle .bulle-tests');o.ronds=b?b.querySelectorAll('.comp-rond').length:0;
    const j=document.getElementById('journal'),n0=j.children.length,rd=b&&[...b.querySelectorAll('.comp-rond')].find(x=>!x.classList.contains('sans-pa'));if(rd)rd.onclick();o.test=!rd||j.children.length>n0;o.ferme=!document.querySelector('.bulle .bulle-tests');
    selected=sel;render();return o});
   dit(r.absent||(r.visible&&r.ronds===8&&r.test&&r.ferme),'Bouton Tests : les huit compétences, un clic lance le test',JSON.stringify(r))}
  // v1.519 : hors combat, un aventurier n'est plus « Actif » : son arbre se modifie ; en combat, il l'est.
  {const r=await p.evaluate(()=>{const a=actors.find(x=>x.hero&&!x.horsCarte);if(!a||typeof figeEnCombat!=='function')return {absent:true};const g={m:mode,v:view,act:a.actif},o={};
    try{mode='exploration';a.actif=true;render();o.leve=a.actif!==true;view='player';o.libre=!figeEnCombat(a)}finally{mode=g.m;view=g.v;if(g.act===undefined)delete a.actif;else a.actif=g.act;render()}return o});
   dit(r.absent||(r.leve&&r.libre),'Hors combat, l’arbre n’est plus figé',JSON.stringify(r))}
  // v1.518 : une autre table MJ lance le combat : celle-ci l'adopte (mode, tour, numéro) ; les déplacements des joueurs gèlent 3 s.
  {const r=await p.evaluate(()=>{if(typeof appliquerSalleSeule!=='function'||typeof gelDebutCombat!=='function')return {absent:true};const g={ad:admin,m:mode,r:round,cb:numeroCombat,dp:docPrecedent,v:view,gel:gelCombatJusqua},o={};
    try{admin=true;mode='exploration';const base=etatVivant(),avant={...base,fogReset:{...base.fogReset,dev:'autre-mj',ec:'exploration|1|'+g.cb}};docPrecedent=avant;
     const d={...base,mode:'combat',round:1,fogReset:{...base.fogReset,cb:g.cb+1,dev:'autre-mj',ec:'combat|1|'+(g.cb+1)}};gelCombatJusqua=0;appliquerSalleSeule(d,true);
     o.mode=mode;o.cb=numeroCombat===g.cb+1;o.gel=gelCombatActif();const i=actors.findIndex(x=>x.hero&&!x.horsCarte);view='player';o.fige=!canMove(i);gelCombatJusqua=0;o.libre=canMove(i)||!controlled(i);
     // Son propre écho ne change rien.
     mode='exploration';const echo={...d,fogReset:{...d.fogReset,dev:APPAREIL_MJ}};docPrecedent=avant;appliquerSalleSeule(echo,true);o.echo=mode==='exploration'}
    finally{admin=g.ad;mode=g.m;round=g.r;numeroCombat=g.cb;docPrecedent=g.dp;view=g.v;gelCombatJusqua=g.gel;render()}return o});
   dit(r.absent||(r.mode==='combat'&&r.cb&&r.gel&&r.fige&&r.libre&&r.echo),'Deux tables MJ : le combat de l’autre est adopté ; gel de 3 s des joueurs',JSON.stringify(r))}
  // v1.517 : Charge hors de vue par une porte de la largeur d'un socle : le chemin passe, la course arrive au contact de l'autre côté du mur.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),e=actors.find(x=>!x.hero&&alive(x)&&!x.pnj);if(!h||!e||typeof activeObstacles!=='function')return {absent:true};
    const g={hx:h.x,hy:h.y,ex:e.x,ey:e.y,hc:e.horsCarte,vu:e.vu,hid:e.hidden},ao=activeObstacles,s=mapSize(),tk=tokenPx(),o={};
    try{delete e.horsCarte;e.vu=true;e.hidden=false;const gh=tk/s.height*100,ep=1.2;
     const mur=[{contours:[[[50-ep/2,0],[50+ep/2,0],[50+ep/2,50-gh/2],[50-ep/2,50-gh/2]]]},{contours:[[[50-ep/2,50+gh/2],[50+ep/2,50+gh/2],[50+ep/2,100],[50-ep/2,100]]]}];
     activeObstacles=()=>mur;h.x=38;h.y=38;e.x=60;e.y=38;CHEMINS_CHARGE.clear();render();o.vue=vusPourMouvement(h,false).includes(actors.indexOf(e));o.charge=cibleCharge(h)===actors.indexOf(e);
     if(o.charge){rapprocher(h,e,porteeCharge(h));o.contact=contactsDe(h).includes(e);o.cote=h.x>50}}
    finally{activeObstacles=ao;h.x=g.hx;h.y=g.hy;e.x=g.ex;e.y=g.ey;if(g.hc)e.horsCarte=g.hc;e.vu=g.vu;e.hidden=g.hid;CHEMINS_CHARGE.clear();render()}return o});
   dit(r.absent||(!r.vue&&r.charge&&r.contact&&r.cote),'Charge hors de vue par une porte d’un socle de large',JSON.stringify(r))}
  // v1.515 : Charge — la cible désignée passe avant la plus proche, même derrière un autre socle ou dans l'obscurité, s'il n'y a pas de mur.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),e0=actors.find(x=>!x.hero&&alive(x)&&!x.pnj);if(!h||!e0||typeof designeeEnVue!=='function')return {absent:true};
    const clone={...structuredClone(e0),id:'essai-charge-2',numero:99};actors.push(clone);const en=[e0,clone];
    const g=en.map(e=>({x:e.x,y:e.y,hc:e.horsCarte,vu:e.vu,hid:e.hidden})),t0=h.targets,s=mapSize(),tk=tokenPx(),o={};
    try{en.forEach(e=>{delete e.horsCarte;e.vu=true;e.hidden=false});en[0].x=h.x+2*tk/s.width*100;en[0].y=h.y;en[1].x=h.x+4*tk/s.width*100;en[1].y=h.y;render();
     const j1=actors.indexOf(en[1]);o.mur=wallsBetween(h,en[1],walls());poseCibles(h,[j1]);CHEMINS_CHARGE.clear();o.charge=cibleCharge(h)===j1;
     // v1.524 : passé PNJ neutre, il ne se charge plus.
     clone.pnj=true;clone.alignementJeu='neutre';CHEMINS_CHARGE.clear();o.neutre=campDe(clone)==='neutre'&&cibleCharge(h)!==j1;
     render();const g2=[...document.querySelectorAll('#actors .groupe-combattants')].find(x=>/Neutres/.test(x.textContent));o.boutons=g2?g2.querySelectorAll('.soin-camp,.vaincus-camp').length:0}
    finally{poseCibles(h,[]);actors.splice(actors.indexOf(clone),1);const e=e0,k=0;e.x=g[k].x;e.y=g[k].y;if(g[k].hc)e.horsCarte=g[k].hc;e.vu=g[k].vu;e.hidden=g[k].hid;if(Array.isArray(t0))poseCibles(h,t0);render()}return o});
   dit(r.absent||((r.mur||r.charge)&&r.neutre&&r.boutons===2),'Charge : la cible désignée avant la plus proche, un PNJ neutre jamais ; Neutres : soin et retrait du camp',JSON.stringify(r))}
  // v1.583 : Double Attaque — une seule cible désignée, le coup prend l'autre au contact, à distance aussi.
  {const r=await p.evaluate(()=>{const m=actors.find(x=>!x.hero&&!x.horsCarte&&alive(x)&&!x.pnj),h=actors.filter(x=>x.hero&&!x.horsCarte&&alive(x)).slice(0,3);if(!m||h.length<3)return {absent:true};
    const s=mapSize(),tk=tokenPx(),tous=[m,...h],g=tous.map(e=>[e.x,e.y]),t0=m.talents,sel=selected,tg=m.targets,ao=activeObstacles,o={},id=(catalog.talents.find(t=>t.effet==='doubleattaque')||{}).id,cree=!id&&{id:'essai-double',name:'Double',effet:'doubleattaque',type:'pass',params:{cibles:2}};
    try{activeObstacles=()=>[];if(cree)catalog.talents.push(cree);m.x=50;m.y=50;[[1.2,0],[-1.2,0],[8,0]].forEach(([dx],i)=>{h[i].x=50+dx*tk/s.width*100;h[i].y=50});m.talents=[...(t0||[]),id||cree.id];selected=actors.indexOf(m);const J=h.map(x=>actors.indexOf(x));
     const n=(c,p)=>{poseCibles(m,c);return ciblesAttaque(m,p).map(j=>J.indexOf(j)).join('')};
     o.contact=n([J[1]],'contact');o.distance=n([J[1]],'distance');o.loin=n([J[2]],'contact').length;m.talents=t0;o.sans=n([J[1]],'distance')}
    finally{activeObstacles=ao;if(cree)catalog.talents.pop();m.talents=t0;poseCibles(m,Array.isArray(tg)?tg:[]);tous.forEach((e,i)=>{[e.x,e.y]=g[i]});selected=sel;render()}return o});
   dit(!r.absent&&r.contact==='10'&&r.distance==='10'&&r.loin===2&&r.sans==='1','Double Attaque : une cible désignée, la seconde prise au contact, à distance aussi',JSON.stringify(r))}
  // v1.513 : autant de repos courts que de niveaux.
  {const r=await p.evaluate(()=>{const a=actors.find(x=>x.hero);if(!a)return {absent:true};const g={xp:a.xp,rc:a.reposCourts};a.xp=seuilsXp()[4];a.reposCourts=1;const o={niveau:niveauDeXp(a.xp),max:reposMax(a),restants:reposRestants(a)};a.xp=g.xp;a.reposCourts=g.rc;return o});
   dit(r.absent||(r.niveau===5&&r.max===5&&r.restants===4),'Autant de repos courts que de niveaux',JSON.stringify(r))}
  // v1.512 : en combat, le MJ garde le pas qu'un joueur a fait, même daté hors de ce combat : le socle n'est plus ramené à son départ.
  {const r=await p.evaluate(()=>{if(typeof appliquerSalleSeule!=='function')return {absent:true};const h=actors.find(x=>x.hero&&!x.horsCarte);if(!h)return {absent:true};
    const ad=admin,m0=mode,x0=h.x,o={};try{admin=true;mode='combat';for(const [tv,dx] of [[undefined,5],['x'+numeroCombat,8]]){const base=etatVivant(),d={...base,actors:{...base.actors}},e={...d.actors[h.id],x:x0+dx};
      if(tv===undefined)delete e.tourVu;else e.tourVu=tv;d.actors[h.id]=e;appliquerSalleSeule(d,true);o[String(tv)]=Math.abs(positionVraie(h).x-(x0+dx))<.01;h.x=x0;if(typeof glissements!=='undefined')glissements.delete(h.id)}}
    finally{admin=ad;mode=m0;h.x=x0;render()}return o});
   dit(r.absent||Object.values(r).every(Boolean),'Table en ligne : en combat, le pas d’un joueur n’est plus ramené',JSON.stringify(r))}
  // v1.511 : le combat qui commence ne fige plus les socles.
  {const r=await p.evaluate(async()=>{if(view!=='mj'||typeof basculerMode!=='function')return {absent:true};const g={m:mode,l:tokensLocked};const caches=actors.filter(x=>!x.hero&&!x.horsCarte);
    caches.forEach(x=>x.horsCarte=true);basculerMode('exploration',true);tokensLocked=false;caches.forEach(x=>delete x.horsCarte);basculerMode('combat',true);const o={locked:tokensLocked,mode};
    tokensLocked=g.l;render();return o});
   dit(r.absent||(r.mode==='combat'&&!r.locked),'Début de combat : les socles ne sont pas figés',JSON.stringify(r))}
  // v1.510 : l'Attaque gratuite de Charge (cible imposée, « tourbillon ») frappe tous les adversaires au contact quand l'Attaque porte Tourbillon.
  {const r=await p.evaluate(async()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),en=actors.filter(x=>!x.hero&&alive(x)&&!x.pnj).slice(0,2);if(!h||en.length<2)return {absent:true,n:en.length};
    const g={pos:en.map(e=>[e.x,e.y,e.hp,e.horsCarte,e.vu,e.hidden]),h:[h.x,h.y,h.talents,h.points&&{...h.points}],mode,sel:selected},s=mapSize(),d=tokenOf(h)*.98;
    catalog.talents.push({id:'essai-tb',name:'Tourbillon essai',famille:'',type:'pass',effet:'doubleattaquetourbillon',effects:'',couts:[0]});h.talents=[...(h.talents||[]),'essai-tb'];
    en.forEach(e=>{delete e.horsCarte;e.vu=true;e.hidden=false});en[0].x=h.x+d/s.width*100;en[0].y=h.y;en[1].x=h.x-d/s.width*100;en[1].y=h.y;render();
    const vus=new Set(),la=logAttaque;logAttaque=function(a,b,...x){if(a===h&&b)vus.add(b.id);return la.call(this,a,b,...x)};
    try{selected=actors.indexOf(h);attack({vises:[actors.indexOf(en[0])],sansAction:true,tourbillon:true});await new Promise(ok=>setTimeout(ok,1500))}finally{logAttaque=la}
    const o={touches:vus.size,contact:contactsDe(h).filter(x=>en.includes(x)).length};
    en.forEach((e,k)=>{[e.x,e.y,e.hp]=g.pos[k];if(g.pos[k][3])e.horsCarte=g.pos[k][3];e.vu=g.pos[k][4];e.hidden=g.pos[k][5]});[h.x,h.y,h.talents]=g.h;if(g.h[3])h.points=g.h[3];catalog.talents=catalog.talents.filter(t=>t.id!=='essai-tb');selected=g.sel;render();return o});
   dit(r.absent||r.contact<2||r.touches===2,'Charge : son Attaque gratuite profite du Tourbillon de l’Attaque',JSON.stringify(r))}
  // v1.509 : l'XP se lit en entier sur la fiche ; seul le MJ passe d'un aventurier à l'autre depuis la fiche.
  {const r=await p.evaluate(async()=>{const hs=actors.filter(x=>x&&x.hero);const a=hs[0];if(!a)return {absent:true};const xp0=a.xp,v0=view,o={};a.xp=1250;render();
    const t=[...document.querySelectorAll('.stat-tile.t-xp strong')].map(x=>x.textContent.replace(/\D/g,''));o.xp=t.length?t.some(x=>x==='1250'):true;o.tuiles=t.join(',');
    o.mj=herosVoisins().length;view='player';o.joueur=herosVoisins().length;view=v0;a.xp=xp0;render();return o});
   dit(r.absent||(r.xp&&r.joueur===0),'XP totale sur la fiche ; pas de flèches d’aventurier chez un joueur',JSON.stringify(r))}
  // v1.508 : Lancer de Dagues — la phrase des 50 % s'ajoute une fois au texte du talent, à ses paliers écrits, et pas deux fois.
  {const r=await p.evaluate(()=>{const c=structuredClone(catalog);c.semisForge=(c.semisForge||[]).filter(x=>x!=='dague-recuperee');
    c.talents=[...(c.talents||[]),{id:'essai-ld',name:'Lancer de Dagues',famille:'Ombrelame',type:'abon',effet:'lancerdagues',effects:'Vous lancez 1 Dague de Lancer.',paliers:{2:{effects:'Vous lancez 2 Dagues.'}},couts:[1]}];
    normalizeCatalog(c);const t=c.talents.find(x=>x.id==='essai-ld');normalizeCatalog(c);return {t1:t.effects,t2:t.paliers&&t.paliers[2]&&t.paliers[2].effects,n:(t.effects.match(/50%/g)||[]).length}});
   dit(/\n.*50% de chance de récupérer votre Dague de Lancer\./.test(r.t1)&&/50%/.test(r.t2||'50%')&&r.n===1,'Lancer de Dagues : la phrase des 50 % ajoutée une fois au texte',JSON.stringify(r))}
  // v1.505 : la puce d'XP « 1 Marque tous les 100 XP » réécrite par le MJ se met à jour une fois ; la carte des Marques s'appelle Niveau.
  {const r=await p.evaluate(()=>{const c=structuredClone(catalog);c.semisForge=(c.semisForge||[]).filter(x=>x!=='texte-xp-niveaux');c.textesFiche={xp:['Vous gagnez 1 Marque tous les 100 XP','Autre ligne'],marques:['Vous achetez vos Talents avec les Marques']};
    normalizeCatalog(c);return {xp:c.textesFiche.xp.join(' | '),marques:c.textesFiche.marques.join(' | ')}});
   dit(/se cumule/.test(r.xp)&&/Autre ligne/.test(r.xp)&&!/tous les 100/.test(r.xp)&&/achetez vos Talents/.test(r.marques),'Texte de l’XP mis à jour, le reste des textes du MJ intact',JSON.stringify(r))}
  // v1.504 : la table des niveaux d'XP, chez le MJ, du niveau 2 au niveau maximum ; un palier changé règle le niveau des aventuriers.
  {const r=await p.evaluate(()=>{if(view!=='mj'||typeof renderSettings!=='function')return {absent:true};const avant=catalog.niveauxXp,a=actors.find(x=>x.hero),g=a&&{xp:a.xp,level:a.level};renderSettings();
    const l=[...document.querySelectorAll('#niveaux-xp input')],o={visible:!$('bloc-niveaux').hidden,n:l.length};
    if(a&&l[0]){a.xp=60;l[0].value='50';l[0].dispatchEvent(new Event('change'));o.niv=a.level;o.valide=niveauxXpValides(catalog.niveauxXp)&&catalog.niveauxXp[1]===50}
    if(avant===undefined)delete catalog.niveauxXp;else catalog.niveauxXp=avant;if(a){Object.assign(a,g);niveauxHeros()}renderSettings();return o});
   dit(r.absent||(r.visible&&r.n===49&&r.niv===2&&r.valide),'Niveaux d’XP réglables chez le MJ, niveaux 2 à 50',JSON.stringify(r))}
  // v1.501 : la poussière d'une course, dans le sens du pas, derrière le socle ; l'anneau de l'Analyse ; la bulle d'un talent qui attend, au cadre de son type.
  {const r=await p.evaluate(()=>{const e=actors.find(a=>!a.hero&&!a.horsCarte&&alive(a)),o={};if(!e)return {absent:true};vfxRecents.clear();const s=mapSize(),d=tokenOf(e)*2.5;
    poussiereCourse(e,{x:e.x-d/s.width*100,y:e.y},null,false);const el=document.querySelector('#floaters .vfx-poussiere');
    o.pous=!!el&&el.getBoundingClientRect().right<document.querySelector('#map-view .token[data-id="'+CSS.escape(e.id)+'"]').getBoundingClientRect().left+tokenOf(e)*.5;
    joueVfx('analyse',e,e);o.analyse=!!document.querySelector('#floaters .vfx-analyse');document.querySelectorAll('#floaters .vfx-planche').forEach(x=>x.remove());
    o.genres=['act','abon','mait','reac','mvt','pass'].map(t=>genreReaction({type:t})).join(',');return o});
   dit(r.absent||(r.pous&&r.analyse&&r.genres==='action,bonus,maitrise,reaction,mouvement,passif'),'Poussière de course derrière le socle, anneau d’Analyse, bulles de réaction par type',JSON.stringify(r))}
  // v1.450 : le Feu qui brûle, un soin, de l'Armure, un critique jouent leur planche sur le socle.
  {const r=await p.evaluate(()=>{const e=actors.find(a=>!a.hero&&!a.horsCarte&&alive(a)),o={};if(!e)return {absent:true};const hp0=e.hp,arm0=e.armure,st0=[...(e.states||[])];vfxRecents.clear();
    const vu=n=>document.querySelectorAll('#floaters .vfx-'+n).length;e.hp=Math.max(1,e.hp-2);applyHeal(e,1);o.soin=vu('soin');donneArmure(e,1);o.bouclier=vu('bouclier');subitDegatsEtat(e,'Feu',0);o.brulure=vu('etat-brulure');
    joueVfx('critique',e,e);o.critique=vu('critique');joueVfx('critique',e,e);o.une=vu('critique');joueVfx('inconnue',e,e);o.inconnue=vu('inconnue');
    document.querySelectorAll('#floaters .vfx-planche').forEach(x=>x.remove());e.hp=hp0;e.armure=arm0;e.states=st0;render();return o});
   dit(r.absent||(r.soin===1&&r.bouclier===1&&r.brulure===1&&r.critique===1&&r.une===1&&r.inconnue===0),'soin, Armure, Feu qui brûle, critique : leur planche sur le socle, une fois',JSON.stringify(r))}
  // v1.454 : flèche de visée au genre du bouton ; bulle d'une pièce à sa rareté, sans filet ; PV en symbole ; un PA dépensé s'évanouit.
  {const r=await p.evaluate(()=>{const o={},m=document.getElementById('map-view'),t=document.querySelector('#map-view .token:not(.lumiere):not(.objet)');m.dataset.genreVise='reaction';t.classList.add('vise-survol');
    o.fleche=getComputedStyle(t,'::after').backgroundImage.includes('kit-vise-reaction');t.classList.remove('vise-survol');delete m.dataset.genreVise;
    const d=document.createElement('div');d.className='gear-detail r-rare';d.textContent='Essai';ouvrirBulle(t,d,'');const B=document.querySelector('.bulle');o.rarete=!!B&&B.dataset.genre==='rare'&&(!document.body.classList.contains('ui-refonte')||getComputedStyle(B).getPropertyValue('--b1').trim()==='#3A86D8');o.dbg=B?B.dataset.genre+'|'+document.body.className.slice(0,80):'pas de bulle';fermerBulle();
    const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x));pick(actors.indexOf(h));render();o.pv=!!document.querySelector('.map-panel>.barre-actions .pa-pv .lifebar-text .pv-ico');
    const v=pointsRestants(h,'action');render();if(v>0&&enCombat()){depensePoint(h,'action');render();o.fantome=document.querySelectorAll('.pt-fantome').length>0}else o.fantome=true;return o});
   dit(r.fleche&&r.rarete&&r.pv&&r.fantome,'flèche de visée au genre du bouton ; bulle d’une pièce à sa rareté ; PV en symbole ; un PA dépensé s’évanouit',JSON.stringify(r))}
  // v1.455 : chez un joueur (Vue Joueur), son aventurier reste l'actif — rien ne le lâche, un clic sur un autre socle le vise.
  {const r=await p.evaluate(()=>{const o={},v0=view,ow=owner,s0=selected,h=actors.findIndex(a=>a&&a.hero&&!a.horsCarte&&alive(a)),e=actors.findIndex(a=>a&&!a.hero&&!a.horsCarte&&alive(a)&&a.vu);
    if(h<0||e<0)return {absent:true};view='player';owner=h;selected=null;render();o.repris=selected===h;o.garde=!leverSelection()&&selected===h;choose(e,false,false);o.toujours=selected===h;
    view=v0;owner=ow;selected=s0;render();return o});
   dit(r.absent||(r.repris&&r.garde&&r.toujours),'Vue Joueur : l’aventurier du joueur reste l’actif, un clic ailleurs ne le lâche pas',JSON.stringify(r))}
  // v1.455 : en mode ⇔, une boîte se redimensionne par n'importe quel bord.
  {const r=await p.evaluate(()=>({bord:typeof prendFenetres==='function'&&String(prendFenetres).includes('nwse-resize')}));dit(r.bord,'mode ⇔ : chaque bord d’une boîte la redimensionne',JSON.stringify(r))}
  // v1.456 : un état au journal en icône ; Analyser au bleu de Savoir.
  {const r=await p.evaluate(()=>{const o={};log('Essai et Poison.',{ton:'attaque',toujours:true});const li=document.getElementById('journal').lastElementChild;o.icone=!!li.querySelector('.etat-texte img')&&!/Poison/.test(li.textContent);li.remove();
    const rv=document.getElementById('reveal');o.savoir=!rv||rv.hidden||getComputedStyle(rv).backgroundImage.includes('74, 143, 224')||!document.body.classList.contains('ui-refonte');return o});
   dit(r.icone&&r.savoir,'un état au journal en icône ; Analyser au bleu de Savoir',JSON.stringify(r))}
  // v1.458 : vignettes du journal aux 4/5 de la ligne, sans tête de mort ; la Nécrose collée au bout des PV ; bulle d'un état au survol au journal.
  {const r=await p.evaluate(()=>{const o={},J=document.getElementById('journal');log('Essai et Poison. 💀',{ton:'attaque',toujours:true});const li=J.lastElementChild;
    o.largeur=li.getBoundingClientRect().width>J.clientWidth*.9;o.crane=!li.textContent.includes('💀');const ic=li.querySelector('.etat-texte');
    if(ic){ic.dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));const B=document.querySelector('.bulle');o.bulle=!!B&&/Poison/.test(B.textContent);ic.dispatchEvent(new PointerEvent('pointerout',{bubbles:true}));fermerBulle()}else o.bulle=false;li.remove();
    const s=partsPV({hp:10,max:20,necrose:4,armure:2});o.pv=Math.abs(s.nec.l+s.nec.w-100)<.02&&s.arm.l===s.vert&&s.arm.l+s.arm.w<=s.nec.l;return o});
   dit(r.largeur&&r.crane&&r.bulle&&r.pv,'journal (v1.468) : lignes sur toute la largeur, sans vignette, pas de tête de mort, bulle d’un état au survol ; PV (v1.526) : Armure au bout des PV, Nécrose au bout de la jauge',JSON.stringify(r))}
  // v1.466 : Dégâts et DEF de la barre d'action écrits de la même façon — même police, taille, graisse et contour (plus d'écu dessiné à part).
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x));pick(actors.indexOf(h));render();const P=document.querySelector('.map-panel>.barre-actions .portrait-actif');if(!P||!P.querySelector('.pa-chiffres'))return {absent:true};
    const a=P.querySelector('.t-dmg strong'),b=P.querySelector('.t-def strong'),st=e=>{const c=getComputedStyle(e);return [c.fontFamily,c.fontSize,c.fontWeight,c.webkitTextStrokeWidth,c.color].join('|')};
    const ia=P.querySelector('.t-dmg .stat-ico').getBoundingClientRect(),ib=P.querySelector('.t-def .stat-ico').getBoundingClientRect();
    return {meme:!!a&&!!b&&st(a)===st(b),sansEcu:!P.querySelector('.t-def .ecu'),icones:Math.abs(ia.height-ib.height)<1,a:a&&st(a),b:b&&st(b)}});
   dit(r.absent||(r.meme&&r.sansEcu&&r.icones),'barre d’action : Dégâts et DEF (v1.527 : à droite de la jauge) à la même police, taille, graisse et contour, icônes de même hauteur',JSON.stringify(r))}
  // v1.476 (v1.643) : l'onglet Talents d'un aventurier tient dans sa fenêtre, fenêtre du navigateur rétrécie comprise.
  {const vp=p.viewportSize(),mes=()=>p.evaluate(()=>arbresDialog.scrollHeight-arbresDialog.clientHeight);await p.evaluate(()=>{const a=actors.find(x=>x.hero);showPage('table');arbresOnglet='classe';openArbres(a)});await p.waitForTimeout(400);const r=[await mes()];
   await p.setViewportSize({width:vp.width,height:Math.max(560,vp.height-220)});await p.waitForTimeout(400);r.push(await mes());await p.evaluate(()=>arbresDialog.close());await p.setViewportSize(vp);await p.waitForTimeout(200);
   dit(r.every(n=>n<=1),'onglet Talents : la fenêtre ne défile pas, même rétrécie',JSON.stringify(r))}
  // v1.647 : la page des talents et celle des tirages prennent toute leur place à pleine taille, même avec un talent très amélioré.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero),av={talents:a.talents,tirages:a.tirages,rosace:a.rosace},n=catalog.talents.length,famille=a.className+' · 1',o=[];
    catalog.talents.push({id:'essai-base',name:'Essai',type:'actif',famille,effects:'Un talent.',couts:[1],paliers:{}});
    for(let i=0;i<8;i++)catalog.talents.push({id:'essai-ame-'+i,name:'Essai '+i,type:'ame',famille,effects:'Un texte assez long pour prendre deux ou trois lignes dans la fiche du talent choisi. '.repeat(3),couts:[1],paliers:{},chemin:{de:'essai-base',dir:'so',rang:i+1}});
    a.talents=[...catalog.talents.slice(n).map(t=>t.id)];a.tirages={faits:[{cartes:[0,1,2,3].map(i=>({id:'essai-ame-'+i,bonus:[]})),pris:[0,1]}]};talentVu='essai-base';showPage('table');arbresOnglet='classe';openArbres(a);
    for(const vu of [null,{id:a.id,k:0}]){tirageVu=vu;tirageRemis=a.id;renderArbres();await new Promise(f=>setTimeout(f,250));const g=arbresDialog.querySelector('.tal-page,.tirage-page');if(!g){o.push('absente');continue}
     const q=g.getBoundingClientRect(),z=g.parentElement;o.push([g.className,g.querySelectorAll('.tal-amelioration').length,g.style.transform,Math.round(q.width-z.clientWidth),Math.round(q.height-z.clientHeight)].join(' '))}
    arbresDialog.close();catalog.talents.length=n;Object.assign(a,av);talentVu='';tirageVu=null;tirageRemis='';render();return o});
   dit(r[0]==='tal-page 8  0 0'&&r[1]==='tirage-page 0  0 0','pages des talents et des tirages : pleine taille, jamais réduites',JSON.stringify(r))}
  // v1.648 : Garde et les améliorations génériques, au combat ; leur création ; la fiche d'un talent, le « + » d'une classe, la bulle sous le bandeau.
  {const r=await p.evaluate(async()=>{const o={},attend=n=>new Promise(f=>setTimeout(f,n)),l=actors.filter(x=>x.hero&&!x.horsCarte&&alive(x)),a=l[0],b=l[1],e=actors.find(x=>!x.hero&&!x.horsCarte&&alive(x)),n=catalog.talents.length,av=[a,b,e].map(x=>structuredClone(x)),mode=enCombat(),fam=catalog.classes[0].name;
    const garnie=catalog.talents.filter(t=>t.banque===true&&/^ame-generique-/.test(t.id));o.banque=garnie.length===18&&garnie.every(t=>texteDuTalent(t))&&['normal','peu','rare','epique'].map(k=>garnie.filter(t=>rareteTalent(t)===k).length).join()==='1,7,7,3';
    showPage('table');basculerMode('combat',true);const T=(id,type,effet,plus)=>({id,name:id,type,effet,famille:fam,params:{},effects:'',couts:[0,0,0],paliers:{},...plus});
    catalog.talents.push(T('g-g','mait','gardien'),T('g-a','act','frappefurieuse'),T('g-1','ame','ajuste',{rarete:'peu',params:{degats:5,cout:1},chemin:{de:'g-a',dir:'so',rang:1}}),T('g-2','ame','ajuste',{rarete:'epique',params:{de:'black',etat:'Feu'},chemin:{de:'g-a',dir:'so',rang:2}}));
    a.talents=['g-g','g-a'];a.rosace=['g-g','g-a',null,null,null,null,null];b.states=[];delete b.armure;e.vu=true;e.hp=e.max=999;e.states=[];
    const pose=(x,y)=>{for(let d=1;d<12&&!allieAuContact(y,x);d+=.5){x.x=y.x+d;x.y=y.y}};pose(b,a);selected=actors.indexOf(a);
    const bt=id=>boutonsTalents(a).find(x=>x.talent.id===id),sans=bt('g-a');a.talents.push('g-1','g-2');const avec=bt('g-a'),g=bt('g-g');
    o.ajuste=[sans.cout.pa-avec.cout.pa,avec.bonus-sans.bonus,(avec.des.black||0)-(sans.des.black||0)].join()==='1,5,1';o.garde=!!g;
    g.agir();o.pose=hasState(b,'Gardé')&&a.garde===b.id;o.moitie=passeParLeGardien(b,5)?.reste===2;setState(b,'Gardé',false);a.garde=null;
    a.x>50?e.x=a.x-2:e.x=a.x+2;e.y=a.y;a.targets=[actors.indexOf(e)];a.target=actors.indexOf(e);selected=actors.indexOf(a);
    for(let i=0;i<3&&!hasState(e,'Feu');i++){const c={a,talent:talent('g-a'),code:TALENTS_CODES.frappefurieuse,pris:false};attaqueSeule({vises:[actors.indexOf(e)],talentCtx:c});await attend(900)}o.feu=hasState(e,'Feu');
    basculerMode(mode?'combat':'exploration',true);
    // La fiche : les lignes du texte, puis les améliorations sans nom ni rareté, leur bille devant.
    talent('g-a').effects='Ligne un.\nLigne deux.';a.tirages={faits:[]};a.xp=0;a.tirages.depart='g-a';talentVu='g-a';arbresOnglet='classe';tirageRemis=a.id;openArbres(a);await attend(250);const f=arbresDialog.querySelector('.tal-fiche'),am=f?[...f.querySelectorAll('.tal-amelioration')]:[];
    o.fiche=!!f&&f.querySelector('.tal-texte').innerText.trim()==='Ligne un.\nLigne deux.'&&am.length===2&&am.every(x=>x.firstChild.querySelectorAll('.am-bille>.am-marque').length===1&&!/g-1|g-2|Peu commune|Épique/i.test(x.textContent))&&am[0].dataset.rarete==='peu';arbresDialog.close();
    showPage('talents');livreChoix.talent=fam;renderTalents();await attend(150);const plus=document.querySelector('#talent-cols .livre-plus[title^="Ajouter un talent"]');plus.click();o.plus=talentDialog.open&&$('talent-form').elements.famille.value===fam;talentDialog.close();
    const c0=document.querySelector('#talent-cols .cat-pill');c0.dispatchEvent(new PointerEvent('pointerenter'));await attend(200);const bu=document.querySelector('.bulle');o.bulle=!!bu&&bu.getBoundingClientRect().top>=document.querySelector('body>header').getBoundingClientRect().bottom;fermerBulle();
    document.querySelector('.banque .livre-plus').click();const F=$('talent-form').elements;F.rarete.value='rare';F.p_degats.value='3';F.p_de.value='blue';$('talent-form').requestSubmit();await attend(150);const neuf=catalog.talents.at(-1);
    o.cree=neuf.banque===true&&neuf.rarete==='rare'&&neuf.name==='+3 Dégâts. +Bleu Dégâts'&&!!document.querySelector('.banque [data-rarete=rare] [aria-label="'+neuf.name+'"]');
    catalog.talents.length=n;[a,b,e].forEach((x,i)=>{Object.keys(x).forEach(k=>delete x[k]);Object.assign(x,av[i])});livreChoix.talent='';talentVu='';tirageRemis='';showPage('table');render();return o});
   dit(Object.values(r).every(Boolean),'v1.648 : Garde, améliorations génériques, fiche d’un talent, « + » d’une classe, bulle sous le bandeau',JSON.stringify(r))}
  // v1.672 : l'Attaque, talent Générique que chacun tient ; ses améliorations la changent, elle seule, dans sa bulle comme au coup.
  {const r=await p.evaluate(async()=>{const o={},att=n=>new Promise(f=>setTimeout(f,n)),A=TALENT_ATTAQUE,mode=enCombat(),a=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),e=actors.find(x=>!x.hero&&!x.horsCarte&&alive(x)),av=[a,e].map(x=>structuredClone(x)),fam=catalog.classes[0].name;
    catalog.talents=catalog.talents.filter(t=>t.id!==A);normalizeCatalog(catalog);const n=catalog.talents.length;o.remise=!!talent(A)&&!a.talents.includes(A);basculerMode('combat',true);
    const T=(id,type,effet,plus)=>({id,name:id,type,effet,famille:fam,params:{},effects:'',couts:[0,0,0],paliers:{},...plus});
    catalog.talents.push(T('q-f','act','frappefurieuse'),T('q-1','ame','ajuste',{rarete:'rare',params:{degats:5,de:'black',etat:'Feu'},chemin:{de:A,dir:'so',rang:1}}));
    a.talents=['q-f'];a.rosace=['q-f',null,null,null,null,null,null];a.states=[];Object.assign(e,{vu:true,hp:9999,max:9999,states:[]});a.x>50?e.x=a.x-2:e.x=a.x+2;e.y=a.y;selected=actors.indexOf(a);
    const vue=()=>{const at=activeAttack(a),b=boutonsTalents(a)[0];return [desDeLAttaque(a,at).black||0,bonusAttaque(a,at),b.des.black||0,b.bonus]},x=vue();a.talents.push('q-1');const y=vue();
    o.elle=y[0]-x[0]===1&&y[1]-x[1]===5;o.seule=y[2]===x[2]&&y[3]===x[3];
    const u=bulleAttaque(a);o.bulle=u.querySelectorAll('.amelioration[data-rarete=rare]').length===1&&!/Feu/.test(u.textContent)&&u.querySelectorAll('.pips .etat-inflige').length===1;
    for(let i=0;i<4&&!hasState(e,'Feu');i++){attaqueSeule({vises:[actors.indexOf(e)]});await att(900)}o.feu=hasState(e,'Feu');basculerMode(mode?'combat':'exploration',true);
    talentVu='';tirageRemis=a.id;a.tirages={faits:[]};arbresOnglet='classe';openArbres(a);await att(200);o.onglet=arbresDialog.querySelector('.tal-ligne .tal-nom>b').textContent==='Attaque'&&arbresDialog.querySelectorAll('.tal-fiche .tal-amelioration').length===1;arbresDialog.close();
    openTalent(catalog.talents.indexOf(talent(A)));o.reglee=!talentDialog.open&&amsDlg.open;amsDlg.close();
    catalog.talents.length=n;[a,e].forEach((z,i)=>{Object.keys(z).forEach(k=>delete z[k]);Object.assign(z,av[i])});tirageRemis='';render();return o});
   dit(Object.values(r).every(Boolean),'v1.672 : l’Attaque, talent de tous ; ses améliorations, elle seule',JSON.stringify(r))}
  // v1.673 : une Attaque en petit, un talent en grand à la couleur de sa nature, même parti après une course ; soins et XP dans la même police.
  {const r=await p.evaluate(async()=>{const o={},mode=enCombat(),se=selected,a=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),e=actors.find(x=>!x.hero&&!x.horsCarte&&alive(x)),av=[a,e].map(x=>structuredClone(x)),frappe=frappes.hit,vus=[];
    basculerMode('exploration',true);const T=(type,effet)=>({id:'q-'+type,name:'q '+type,type,effet,famille:'Zz',params:{},effects:''}),n=catalog.talents.length,F=T('act','frappefurieuse'),C=T('mvt','charge');catalog.talents.push(F,C);
    Object.assign(a,{talents:[F.id,C.id],rosace:[F.id,C.id,null,null,null,null,null],states:[]});Object.assign(e,{vu:true,hidden:false,hp:9999,max:9999,states:[],attacks:[],x:a.x>50?a.x-2:a.x+2,y:a.y});delete e.armure;const i=actors.indexOf(a),j=actors.indexOf(e);a.target=j;selected=i;render();
    frappes.hit=(k,v,q)=>{if(k===a.id||k===e.id)vus.push([q.tone||'',+q.scale.toFixed(2),q.label||''].join());return frappe(k,v,q)};
    const coup=async(f,...voulus)=>{basculerMode('exploration',true);vus.length=0;selected=i;f();const la=()=>voulus.every(v=>vus.some(x=>v.test(x)));for(let t=0;t<30&&!la();t++)await new Promise(ok=>setTimeout(ok,60));return la()};
    try{o.attaque=await coup(()=>attaqueSeule({vises:[j]}),/^,0\.(72|9),/);o.action=await coup(()=>avecTalent({a,talent:F},()=>frappeFurieuse(a,{},F)),/^act,1(\.25)?,/);o.course=await coup(()=>avecTalent({a,talent:C},()=>charge(a,{},C)),/^mvt,1(\.25)?,/);
     o.soins=await coup(()=>{avecTalent({a,talent:F},()=>floatNumber(a,'+7','gain'));floatNumber(e,'+3','gain')},/^heal,1,\+7$/,/^heal,0\.72,\+3$/);o.xp=await coup(()=>floatNumber(a,'+5 XP','xp'),/^xp,0\.72,\+5 XP$/)&&!document.querySelector('.floater.xp');
     o.adverse=await coup(()=>encaisse(a,1,e,'',null,F),/^adverse,1,$/);o.opportunite=await coup(()=>encaisse(e,4,a,' ⚠',null,F),/^,0\.72,$/);o.distant=await coup(()=>flottantRecu({texte:'−8',logo:'perte',a:{id:e.id},detail:{nature:'reac'}}),/^reac,1,$/)}
    finally{frappes.hit=frappe;catalog.talents.length=n;[a,e].forEach((z,k)=>{Object.keys(z).forEach(c=>delete z[c]);Object.assign(z,av[k])});selected=se;basculerMode(mode?'combat':'exploration',true);render()}return o});
   dit(Object.values(r).every(Boolean),'v1.673 : chiffres des talents plus grands et à leur couleur ; soins et XP dans la même police',JSON.stringify(r))}
 // v1.601 : le niveau d'un adversaire — 10 % de la fiche par niveau, sans perte au retour ; le menu, le modèle corrigé, la carte et son XP.
 {const r=await p.evaluate(()=>{const v={},m={...structuredClone(catalog.monsters.find(x=>!x.pnj)),id:'essai-niv',pv:23,def:2,damage:6,xp:15,inventaire:[],armures:[],shieldId:'',weapons:[],defBonus:0,talents:[]},lit=a=>[a.level,a.hp,a.max,defenseOf(a,items()),a.dmg,a.xp].join();
   catalog.monsters.push(m);const a=fromMonster(m);a.x=a.y=50;a.vu=true;actors.push(a);const i=actors.indexOf(a);
   v.un=lit(a)==='1,23,23,2,6,15';poseNiveauAdv(a,6);v.six=lit(a)==='6,37,37,3,10,24';
   v.retour=Array.from({length:30},(_,n)=>lit(poseNiveauAdv(poseNiveauAdv(a,30-n),1))).every(t=>t==='1,23,23,2,6,15');
   openStateMenu(i,300,300);const b=()=>document.querySelectorAll('#state-menu .menu-niveau button');v.bas=b()[0].disabled;b()[1].click();b()[1].click();v.menu=lit(a)==='3,28,28,2,7,18'&&/3/.test(document.querySelector('.menu-niveau b').textContent);closeStateMenu();
   a.hp=14;m.pv=50;syncFromTemplate(m);v.modele=a.level===3&&a.max===61&&a.hp===14&&a.dmg===7;v.copie=toMonster(a).pv===50&&toMonster(a).damage===6&&a.level===3;
   const f=cleanMap({ratio:1,foes:[{x:9,y:9,tpl:m,niveau:6},{x:9,y:9,tpl:m,niveau:99}]});v.carte=f.foes[0].niveau===6&&f.foes[1].niveau===undefined&&xpDeCarte(f)===39;
   const h=actors.find(x=>x.hero),pv=h.max;poseNiveauAdv(h,9);v.heros=h.max===pv;
   actors.splice(i,1);catalog.monsters.pop();render();return v});
  dit(Object.values(r).every(Boolean),'Niveau d’un adversaire : + 10 % par niveau, cumulés, sur PV, DEF, Dégâts et XP, au menu, au modèle et sur la carte',JSON.stringify(r))}
 // v1.602 : au niveau 10, 20, 40, 50, son équipement devient Inhabituel, Rare, Épique, Légendaire ; ses dés ; son butin ; la fiche du Bestiaire ; l'ancienne échelle.
 {const r=await p.evaluate(()=>{const v={},arme=catalog.items.find(o=>o.category==='weapon'&&!o.ranged&&forgeable(o)),av=structuredClone(catalog.affixes),cat=catalog.items.filter(o=>!o.forge).length;
   catalog.affixes=normaliseAffixes([['de','red'],['carac','dmg'],['vampire'],['etat']].map(([effet,x],k)=>({id:'q-'+k,nom:'q'+k,effet,carac:x,de:x,etat:'Feu',valeur:2,poids:10,niveau:1})).concat({id:'q-c',nom:'qc',effet:'orbesEtat',etat:'Poison',valeur:1,classe:'Mystique',poids:10,niveau:1}));
   const m={...structuredClone(catalog.monsters.find(x=>!x.pnj)),id:'essai-eq',name:'Essai',pv:20,def:0,damage:4,xp:10,inventaire:[arme.id,arme.id],butin:{[arme.id]:100},armures:[],shieldId:'',weapons:[],talents:[],attacks:[]};catalog.monsters.push(m);
   const a=normalizeActor(fromMonster(m));a.x=a.y=50;a.vu=true;actors.push(a);const porte=()=>objetDe(a.inventaire[0]),a0=JSON.stringify(a.inventaire);
   v.paliers=[1,9,10,20,39,40,50].map(n=>{poseNiveauAdv(a,n);syncForges();const o=porte();return o.forge?o.forge.affixes.length:0}).join()==='0,0,1,2,2,3,4';
   v.rarete=porte().rarete==='epique'&&a.weapons.every(id=>a.inventaire.includes(id))&&a.butin[a.inventaire[0]]===100&&attackChoices(a,items())[0].gear===true;
   const id=JSON.stringify(a.forges);syncForges();normalizeActor(a);syncForges();v.stable=JSON.stringify(a.forges)===id&&a.forges.length===1;
   const nu=(poseNiveauAdv(a,1),syncForges(),poolOf(a).slice());v.retour=JSON.stringify(a.inventaire)===a0&&!a.forges.length&&!!a.butin[arme.id];poseNiveauAdv(a,5);v.des=poolOf(a)[0]===nu[0]+1&&poolOf(a)[5]===nu[5];
   poseNiveauAdv(a,20);syncForges();v.modele=JSON.stringify(toMonster(a).inventaire)===a0&&toMonster(a).pv===20&&porte().forge;
   // Reprise d'une carte : les pièces gardées reviennent chez l'exemplaire neuf, sous son identifiant.
   const b=normalizeActor({...structuredClone(a),id:'autre'});actors.push(b);syncForges();v.double=b.inventaire[0]!==a.inventaire[0]&&!!objetDe(b.inventaire[0]).forge&&b.forges.length===1;actors.pop();
   // Le butin : la pièce telle qu'elle se lit, sous un identifiant à elle.
   const lu=porte(),av2=actors.filter(x=>x.hero).map(x=>[x,[...(x.inventaire||[])],structuredClone(x.forges||[])]),carte=currentMap(),sols=carte&&carte.butins?structuredClone(carte.butins):null;const dit0=log;log=()=>{};try{butinDesRetires([a],()=>.5)}finally{log=dit0}
   const recs=[...av2.flatMap(([x,,f0])=>(x.forges||[]).filter(f=>!f0.some(y=>y.id===f.id))),...((carte&&carte.butins)||[]).map(x=>x.forge).filter(f=>f&&f.base===arme.id&&f.id.startsWith('forge-'))].slice(-2);syncForges();
   v.butin=recs.length===2&&recs[0].id!==recs[1].id&&recs.every(f=>{const o=objetDe(f.id);return o&&o.name===lu.name&&JSON.stringify(o.dice)===JSON.stringify(lu.dice)&&JSON.stringify(o.bonus)===JSON.stringify(lu.bonus)});
   av2.forEach(([x,s,f])=>{x.inventaire=s;x.forges=f});if(carte){if(sols)carte.butins=sols;else delete carte.butins}
   const i10=infosModele(m,10);v.fiche=objetDe(i10.eq.inventaire[0]).rarete==='inhabituel'&&i10.eq.max===47&&i10.attaques[0].dice.white>=(arme.dice.white||0)*2+1&&JSON.stringify(m.inventaire)===a0;
   const vieux=normalizeActor({...fromMonster(m),level:20,max:58,hp:29,dmg:12,xp:29,echelle:undefined});v.vieux=[vieux.max,vieux.hp,vieux.dmg,vieux.xp].join()==='122,61,24,61'&&normalizeActor(vieux).max===122;
   actors.splice(actors.indexOf(a),1);catalog.monsters.pop();catalog.affixes=av;apercuNiveau=null;syncForges();v.catalogue=catalog.items.filter(o=>!o.forge).length===cat&&!catalog.items.some(o=>String(o.id).startsWith('niv-'));render();return v});
  dit(Object.values(r).every(Boolean),'L’équipement et les dés d’un adversaire suivent son niveau, jusqu’à son butin',JSON.stringify(r))}
  // v1.674 : une créature du niveau 1 au 50, ses icônes, ses bulles ; « Inflige », l'icône, l'état ; un état des combats sans étoile.
  {const r=await p.evaluate(async()=>{const o={},att=n=>new Promise(f=>setTimeout(f,n)),n=catalog.talents.length,na=actors.length,a=actors.find(x=>x.hero&&!x.horsCarte),i=catalog.monsters.findIndex(x=>!x.pnj),m=catalog.monsters[i],av=structuredClone(m),lu=livreVu.bestiary;
    catalog.talents.push({id:'q-m',name:'q-m',type:'pass',effet:'mannequin',famille:'Zz',params:{},effects:'Ne bouge pas.'});const obj=catalog.items.find(x=>x.category==='weapon');
    Object.assign(m,{pv:20,damage:4,xp:10,talents:['q-m'],inventaire:[obj.id]});
    try{showPage('bestiary');livreVu.bestiary=m.id;niveauFiche=1;renderBestiary();const f=()=>document.getElementById('bestiary-fiche'),v=()=>[...f().querySelectorAll('.stat-row.en-icones strong')].map(x=>x.textContent.trim()),r=f().querySelector('input[type=range]'),un=v();
     r.value=50;r.dispatchEvent(new Event('input',{bubbles:true}));const haut=v();o.icones=f().querySelectorAll('.stat-row.en-icones :is(.stat-ico,.ecu)').length===4;o.un=un.join()==='20,+ 4,10';o.haut=haut.join()==='2134,+ 427,1067'&&r.isConnected;
     o.bulles=true;for(const [k,t] of [[0,'q-m'],[1,obj.name]]){const l=f().querySelectorAll('.livre-groupe .livre-lignes>p')[k];l.scrollIntoView({block:'center'});await att(300);l.dispatchEvent(new PointerEvent('pointerenter'));const b=document.querySelector('.bulle');o.bulles=o.bulles&&!!b&&b.textContent.includes(t);fermerBulle()}
     [...f().querySelectorAll('button')].find(x=>x.textContent==='Sur la table').click();const pose=actors.at(-1);o.pose=actors.length===na+1&&pose.level===50&&pose.max===2134}
    finally{actors.length=na;Object.keys(m).forEach(k=>delete m[k]);Object.assign(m,av);niveauFiche=1;apercuNiveau=null;syncForges();livreVu.bestiary=lu;catalog.talents.length=n;fermerBulle();showPage('table')}
    const d=document.createElement('div'),aj=(etat,effects='')=>talTexte({id:'q',name:'q',type:'ame',effet:'ajuste',params:{etat},effects});d.append(aj('Poison'),aj('Au sol','Inflige **Au sol**'));o.inflige=d.querySelectorAll('.etat-texte').length===2&&!d.querySelector('.de-texte')&&/Inflige\s+Poison/.test(d.textContent)&&!/[{}[\]]/.test(d.textContent);
    render();floatNumber(a,'✦ Feu 2','perte');floatNumber(a,'✦ Inconnu','perte');await att(450);const t=[...document.querySelectorAll('.floater')];o.combat=t.some(x=>x.dataset.texte==='Feu 2'&&x.querySelector('img.icone-etat'))&&t.some(x=>x.dataset.texte==='✦ Inconnu');return o});
   dit(Object.values(r).every(Boolean),'v1.674 : la créature à chaque niveau, ses bulles ; les états par leur icône',JSON.stringify(r))}
  // v1.649 : l'éditeur s'ouvre léger, ses menus de logos se remplissent à l'usage sans perdre leur choix ; la fiche d'un talent.
  {const r=await p.evaluate(()=>{const o={},n=catalog.talents.length,fam=catalog.classes[0].name,logo=LOGOS_TALENT[0];
    catalog.talents.push({id:'l-p',name:'Essai',type:'pass',famille:fam,logo,flottant:true,effects:'Texte.',couts:[0,0,0],paliers:{}});openTalent(n);const s=$('talent-form').elements.logo;
    o.leger=talentDialog.querySelectorAll('select[data-logos] option').length<20&&s.value===logo;s.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));o.plein=s.options.length>50&&s.value===logo&&s.dataset.logos===undefined;
    $('talent-form').requestSubmit();o.garde=catalog.talents[n].logo===logo;
    livreVu.talent='l-p';livreChoix.talent=fam;showPage('talents');renderTalents();const f=$('talent-fiche'),t=f.textContent;
    o.fiche=!f.querySelector('.livre-rubrique')&&f.querySelector('.livre-nature.t-pass').textContent.replace(/\u00a0/g,' ')==='Passif - Niveau 1'&&f.querySelector('.livre-lignes').textContent===''&&!/Offert|Classe/.test(t);
    const y=[...f.querySelectorAll('.livre-boutons button')].map(x=>Math.round(x.getBoundingClientRect().top));o.ligne=y.length===2&&y[0]===y[1];
    catalog.talents.length=n;livreChoix.talent='';livreVu.talent=null;showPage('table');render();return o});
   dit(Object.values(r).every(Boolean),'v1.649 : éditeur de talent léger, menus de logos à la demande, fiche d’un talent',JSON.stringify(r))}
  // v1.658 : B et T ouvrent la fiche de l'aventurier sélectionné, et la referment ; deux fois +2 Dégâts font +4 ; les bulles du tirage et de l'Attaque fixe.
  {const o={},etat=()=>p.evaluate(()=>arbresDialog.open?arbresOnglet:'fermée');
   await p.evaluate(()=>{const a=actors.find(x=>x.hero&&peutVoirArbres(x)),g=window.__gl={a,a0:structuredClone(a),n:catalog.talents.length,sel:selected},t={famille:'Génériques',voie:'',params:{},effects:'Une Attaque.',logo:'',couts:[0,0,0],paliers:{}};
    catalog.talents.push({...t,id:'k-b',name:'Boutoir',type:'act',effet:'boutoir'},{...t,id:'k-n',name:'Neuf',type:'pass',effet:''},...[['k-2','peu',{degats:2}],['k-r','epique',{cout:1}]].map(([id,rarete,params])=>({...t,id,name:nomAjuste(params),type:'ame',effet:'ajuste',rarete,params,effects:'',chemin:{de:'k-b',dir:'so',rang:1}})),{...t,id:'k-s',name:'Onde',type:'ame',rarete:'normal',effects:'Tous.',chemin:{de:'k-b',dir:'so',rang:2}});
    a.talents=['k-b','k-2','k-r','k-s'];a.xp=1e6;const c=id=>({id,bonus:[{carac:'endu',valeur:2}]});a.tirages={faits:[['k-2','k-r'],['k-2','k-s']].map(l=>({cartes:l.map(c),pris:[0,1]})),cours:[c('k-2'),c('k-n')]};a.rosace=['k-b',null,null,null,null,null,null];selected=actors.indexOf(a);showPage('table');tirageRemis='';render()});
   await p.keyboard.press('t');await p.waitForTimeout(200);o.t=await etat()==='classe';await p.hover('#arbres .tirage-carte:nth-child(2) .tal-rond');await p.waitForTimeout(150);
   o.bulle=await p.evaluate(()=>{const b=document.querySelector('.bulle'),q=s=>b&&b.querySelector(s);return [...document.querySelectorAll('.tirage-carte strong')].map(x=>x.textContent).join()==='Neuf,Boutoir'&&!!q('.talent-separe')&&[...b.querySelectorAll('.amelioration')].map(x=>x.dataset.rarete).join()==='normal,peu,epique'&&/\+4 Dégâts/.test(b.textContent)});
   await p.keyboard.press('b');await p.waitForTimeout(150);o.b=await etat()==='inventaire';await p.keyboard.press('b');await p.waitForTimeout(150);o.referme=await etat()==='fermée';
   await p.evaluate(()=>{tirageRemis=__gl.a.id;talentVu='k-b';ficheId=__gl.a.id;ficheVue='classe';showPage('heroes')});await p.waitForTimeout(250);await p.hover('.tal-attaque');await p.waitForTimeout(150);
   o.attaque=await p.evaluate(()=>/^Attaque/.test((document.querySelector('.bulle .talent-titres')||{}).textContent||''));
   o.onglets=await p.evaluate(()=>{const f=document.querySelector('.tal-fiche'),l=[...f.querySelectorAll('.ams-onglets .vit-onglet')],n=()=>f.querySelectorAll('.tal-amelioration').length,a=[l.map(x=>x.textContent).join(),n()];l[1].click();return [...a,n()].join('|')==='Génériques3,Spécifiques1|2|1'});
   // v1.668 : sur sa ligne, une bille par rareté et son nombre ; plus de ✓, un « + » à qui attend dehors.
   o.billes=await p.evaluate(()=>{const l=document.querySelector('.tal-ligne[aria-pressed=true]');return l.querySelector('small').textContent.replace(/✦/g,'')==='Action - 2'&&[...l.querySelectorAll('.am-bille')].map(x=>x.dataset.rarete).join()==='normal,peu,epique'&&!l.querySelector('.tal-pose')});
   o.tirages=await p.evaluate(()=>{const g=__gl,r=bonusClasseEspece(g.a,'tirages').map(x=>x.carac+x.valeur).join()==='endu8';amsOnglet='';catalog.talents.length=g.n;Object.keys(g.a).forEach(k=>delete g.a[k]);Object.assign(g.a,g.a0);selected=g.sel;talentVu='';tirageRemis='';ficheVue='profil';fermerBulle();showPage('table');render();return r});
   dit(Object.values(o).every(Boolean),'v1.658 : touches B et T, cumul des génériques, bulles du tirage et de l’Attaque fixe, onglets des améliorations',JSON.stringify(o))}
  // v1.650 : une classe par niveaux ; les bulles à une fois et demie, dans la fenêtre ; la banque en tuiles ; un titre du navigateur en bulle, puis rendu.
  {await p.evaluate(()=>{window.__nt=catalog.talents.length;const cl=catalog.classes[0].name;[['n-1',1],['n-5',5],['n-5b',5],['n-10',10]].forEach(([id,niveauTirage])=>catalog.talents.push({id,famille:cl,name:'Essai '+id,type:'act',niveauTirage,effects:'Texte.',couts:[0,0,0],paliers:{}}));livreChoix.talent=cl;showPage('talents');renderTalents()});
   await p.locator('#talents-page .cat-pill').first().hover();
   const r=await p.evaluate(()=>{const o={},t=[...document.querySelectorAll('#talent-cols .livre-niveau')].map(x=>+x.textContent.replace('Niveau ',''));o.niveaux=[1,5,10].every(n=>t.includes(n))&&t.every((n,i)=>!i||n>t[i-1]);
    const b=bulleEl&&bulleEl.getBoundingClientRect();o.bulle=!!b&&Math.abs(b.width/bulleEl.offsetWidth-1.5)<.02&&b.left>=0&&b.right<=innerWidth&&b.bottom<=innerHeight;fermerBulle();
    o.tuiles=document.querySelectorAll('.banque-tuile[aria-pressed][aria-label]').length===catalog.talents.filter(x=>x.banque===true).length&&document.querySelector('.banque-raretes').offsetHeight<innerHeight*.33;
    catalog.talents.length=__nt;livreChoix.talent='';livreVu.talent=null;showPage('bestiary');return o});
   const t=p.locator('#bestiary-page button[title]').first(),nom=await t.getAttribute('title'),k=await t.elementHandle();await k.hover();
   r.titre=await p.waitForFunction(d=>!!bulleEl&&bulleEl.textContent===d,nom,{timeout:2000}).then(()=>true,()=>false);await p.mouse.move(2,2);await p.waitForTimeout(80);
   r.rendu=await k.evaluate((e,d)=>e.title===d&&!bulleEl,nom);await p.evaluate(()=>{showPage('table');render()});
   dit(Object.values(r).every(Boolean),'v1.650 : talents par niveau, bulles agrandies, banque en tuiles, titres en bulles',JSON.stringify(r))}
  // Les pointeurs : rien au survol du bouton ni de l'adversaire, la carte pendant un geste, puis rendue ; au Bestiaire, ni bulle ni pastille.
  {const r=await p.evaluate(()=>{const o={},h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),e=actors.find(x=>!x.hero&&!x.horsCarte&&alive(x));if(!h||!e)return {absent:true};const cur=x=>(/pointeurs\/([a-z]+)/.exec(getComputedStyle(x).cursor)||[])[1],s0=selected,c0=[h.targets,h.target];
    try{showPage('table');poseCibles(h,[actors.indexOf(e)]);selected=actors.indexOf(h);render();const k=pointeurAttaque(activeAttack(h)),b=document.querySelector('#attack-choices>button:not([data-talent])');b.classList.remove('inerte');b.disabled=false;
     o.normal=cur(document.documentElement)==='normal';o.bouton=cur(b)!==k;b.classList.add('inerte');o.interdit=cur(b)==='interdit';
     o.cible=!hostiles(e,h)||cur(document.querySelector('#map-view .token[data-id="'+e.id+'"]'))!==k;
     viserCible('essai',()=>{});o.geste=cur($('map'))==='zone';annulerPlacement();o.rendu=!$('map').dataset.pointeur;
     showPage('bestiary');const j=document.querySelector('#bestiary-page .best-carre');j.dispatchEvent(new PointerEvent('pointerenter'));o.bestiaire=!document.querySelector('.bulle-modele')&&!document.querySelector('.best-carre .pastille-extension')}
    finally{[h.targets,h.target]=c0;selected=s0;showPage('table');render()}return o});
   dit(r.absent||Object.values(r).every(Boolean),'pointeurs : bouton, cible, geste, interdit ; le Bestiaire sans bulle ni pastille',JSON.stringify(r))}
  // v1.480 : le cercle de l'adversaire ciblé, dans la barre d'action, à la couleur de son type.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),e=actors.find(x=>!x.hero&&!x.horsCarte&&alive(x));if(!h||!e)return {absent:true};const t0=e.type,v0=e.vu,c0=h.cibles,o={};showPage('table');e.vu=true;
    ['solitaire','boss','alpha','standard'].forEach(t=>{e.type=t;h.cibles=[e.id];pick(actors.indexOf(h));render();const f=document.querySelector('.map-panel>.barre-actions .pa-focus');o[t]=f?getComputedStyle(f).backgroundImage.replace(/.*kit-focus-?/,'').replace(/\.webp.*/,''):'absent'});
    if(t0===undefined)delete e.type;else e.type=t0;e.vu=v0;h.cibles=c0;render();return o});
   dit(r.absent||Object.values(r).includes('absent')||(r.solitaire==='solitaire'&&r.boss==='boss'&&r.alpha==='alpha'&&r.standard==='gris'),'barre d’action : le cercle de l’adversaire ciblé à la couleur de son type',JSON.stringify(r))}
  // v1.500 : les PV d'un même combattant, coup sur coup et au même ton, sur une seule ligne — la dernière ; la fin du journal ne passe pas sous son cadre.
  {const r=await p.evaluate(()=>{const a=actors.find(x=>x.hero),j=document.getElementById('journal');if(!a||!j)return {absent:true};while(j.children.length>40)j.firstChild.remove();const n0=j.children.length;
    log(nomNum(a)+' : 5/31 PV.',{ton:'soin'});log(nomNum(a)+' : 6/31 PV.',{ton:'soin'});log(nomNum(a)+' : 7/31 PV.',{ton:'soin'});
    const l=[...j.children].filter(x=>/[567]\/31 PV\./.test(x.textContent)),o={n:l.length,der:l.length?l[l.length-1]._brut:''};
    o.marge=parseFloat(getComputedStyle(j,'::after').height)>=10;l.forEach(x=>x.remove());return o});
   dit(r.absent||(r.n===1&&/7\/31 PV\.$/.test(r.der)&&r.marge),'Journal : PV successifs d’un combattant sur une ligne ; marge sous la dernière ligne',JSON.stringify(r))}
  // v1.496 (v1.643) : le talent de départ est tenu d'office ; l'onglet Talents montre les tirages à faire, et rien sans tirage.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero);if(!a)return {absent:true};const g={role:a.role,talents:a.talents,espece:a.espece,xp:a.xp,tirages:a.tirages},n0=catalog.talents.length,b={famille:'Gardien',voie:'',effet:'',params:{},effects:'Essai.',couts:[1],paliers:{},prerequis:'',liens:[]};
    catalog.talents.push({...b,id:'ed-init',name:'Initial',type:'mait',flottant:true},{...b,id:'ed-dep',name:'Départ',type:'act',depart:true});
    a.role='Gardien';a.espece='';a.xp=350;a.talents=[];a.tirages={faits:[]};render();const o={depart:a.talents.includes('ed-dep')};
    arbresOnglet='classe';openArbres(a);await new Promise(ok=>setTimeout(ok,200));const badge=()=>{const t=document.querySelector('#arbres .arbres-onglets>.vit-onglet[data-onglet="classe"]');return !!t&&!!t.querySelector('.onglet-marques')&&t.classList.contains('marques-a-depenser')};
    o.dus=tiragesDus(a);o.badge=badge();a.tirages={faits:[{cartes:[],pris:[]},{cartes:[],pris:[]}]};renderArbres();o.sansBadge=!badge();
    arbresDialog.close();catalog.talents.length=n0;Object.assign(a,g);if(!g.tirages)delete a.tirages;render();return o});
   dit(r.absent||(r.depart&&r.dus===2&&r.badge&&r.sansBadge),'talent de départ tenu d’office ; tirages à faire sur l’onglet Talents, rien sans tirage',JSON.stringify(r))}
  // v1.494 : l'habillage des bulles et des boutons est chargé d'avance ; sur la page Caractéristiques, les talents sont des boutons carrés.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero);if(!a)return {absent:true};const o={};
    o.habillage=PRECHARGEES.length>20&&PRECHARGEES.some(im=>/img\/ui\/kit-/.test(im.src));
    openArbres(a);arbresOnglet='stats';renderArbres();await new Promise(ok=>setTimeout(ok,300));
    const l=[...document.querySelectorAll('#arbres .fiche-livre>.fiche-talents .talent-carre:not(.bonus-rond)')];o.n=l.length;o.carres=l.every(e=>getComputedStyle(e).borderRadius!=='50%');
    arbresOnglet='classe';arbresDialog.close();return o});
   dit(r.absent||(r.habillage&&(r.n===0||r.carres)),'Habillage chargé d’avance ; talents en boutons carrés sur la page Caractéristiques',JSON.stringify(r))}
  // v1.490 : chez un joueur, la ligne du journal arrivée avant le contenu du MJ reprend son logo et le jeton son image, une fois reçus.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero),b=actors.find(x=>!x.hero),id=planchesDuCatalogue().flatMap(pl=>pl.cases.map((_,i)=>pl.fichier+'#'+(i+1)))[0];if(!a||!b||!id)return {absent:true};
    const g={admin,view,pl:catalog.planches,im:a.image};admin=false;view='player';catalog.planches=[];delete a.image;logAttaque(a,b,id,'5 Dégâts.');
    const li=document.querySelector('#journal li:last-child'),im=li&&li.querySelector('img.logo-equip');await new Promise(r=>setTimeout(r,300));const o={attente:!!(im&&im.dataset.icone)};
    catalog.planches=g.pl;a.image='img/kit-focus-boss.webp';recoitIcones({});render();const t0=performance.now();while(im&&!im.getAttribute('src')&&performance.now()-t0<5000)await new Promise(r=>setTimeout(r,100));
    o.logo=!!(im&&im.getAttribute('src'));o.jeton=!li.querySelector('.j-name').classList.contains('sans-image');admin=g.admin;view=g.view;if(g.im)a.image=g.im;else delete a.image;li.remove();render();return o});
   dit(r.absent||(r.attente&&r.logo&&r.jeton),'Journal joueur : logo et jeton reposés quand le contenu du MJ arrive après la ligne',JSON.stringify(r))}
  // v1.489 : un tireur de l'IA préfère son arme à distance et, la cible en vue, s'éloigne de ses proies au lieu d'approcher.
  {const r=await p.evaluate(async()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),e=actors.find(x=>!x.hero&&alive(x)&&!x.horsCarte);if(!h||!e||typeof triaEloigne!=='function')return {absent:true};
    const g={x:e.x,y:e.y,att:e.attacks,ch:e.checks,w:e.weapons,pr:e.priorite},size=mapSize(),o={};
    e.weapons=[];e.attacks=[{name:'Arc d’essai',range:'distance',dice:{white:1}},{name:'Griffes d’essai',range:'contact',dice:{white:1}}];delete e.priorite;e.checks=[1,0,0];e.x=h.x+(tokenOf(e)*3/size.width*100);e.y=h.y;render();
    const j=actors.indexOf(h),d0=Math.hypot(e.x-h.x,e.y-h.y);o.arc=(triaAttaque(e,j)||{}).name;o.vue=triaVue(e,j);
    if(o.vue){await triaEloigne(e,j);o.loin=Math.hypot(e.x-h.x,e.y-h.y)>d0}else o.loin=true;
    Object.assign(e,{x:g.x,y:g.y,attacks:g.att,checks:g.ch,weapons:g.w});if(g.pr===undefined)delete e.priorite;else e.priorite=g.pr;render();return o});
   dit(r.absent||(r.arc==='Arc d’essai'&&r.loin),'IA : un tireur prend son arc et s’éloigne de sa cible en gardant la vue',JSON.stringify(r))}
  // v1.488 : Analyse ne pose plus de cible ; l'espace relâche les cibles en vue joueur ; journal sans filet ni bande ; i/s chez les joueurs ; un adversaire de l'IA glisse 1,5 fois plus lentement.
  {const r=await p.evaluate(async()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),e=actors.find(x=>!x.hero&&alive(x)&&!x.horsCarte);if(!h||!e)return {absent:true};const o={},v0=view;showPage('table');
    const src=String(document.getElementById('reveal').onclick);o.analyse=!/poseCibles/.test(src);
    pick(actors.indexOf(h));poseCibles(h,[actors.indexOf(e)]);view='player';render();const ctl=controlled;controlled=i=>i===actors.indexOf(h);
    dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}));dispatchEvent(new KeyboardEvent('keyup',{key:' ',bubbles:true}));o.espace=ciblesDe(h).length===0;controlled=ctl;
    o.ips=!!document.getElementById('indice-perf')||localStorage.getItem('amertume-indice-perf')==='0';view=v0;render();
    log('Essai de ligne.',{ton:'attaque',toujours:true});const li=document.getElementById('journal').lastElementChild,cs=getComputedStyle(li);o.journal=cs.borderLeftWidth==='0px'&&cs.borderBottomWidth==='0px';li.remove();
    o.ia=String(glisseVers).includes('GLISSE_RETARD*.5');
    // v1.489 : le bouton d'envoi des joueurs caché hors survol ; la fenêtre des PV à la hauteur de ses boutons, sans « Sortir du combat ».
    {const b=document.querySelector('nav.tabs .envoi-onglet');if(b){b.hidden=false;o.envoi=getComputedStyle(b).visibility==='hidden';b.hidden=true}else o.envoi=true}
    {const P=document.getElementById('pv-panel'),bt=P&&P.querySelector('.hp-buttons');if(P&&!P.hidden&&bt){const pr=P.getBoundingClientRect(),br=bt.getBoundingClientRect();o.pv=pr.bottom-br.bottom<30}else o.pv=true;o.sortir=getComputedStyle(document.getElementById('sortir-combat')).display==='none'}
    return o});
   dit(r.absent||(r.analyse&&r.espace&&r.ips&&r.journal&&r.ia&&r.envoi&&r.pv&&r.sortir),'Analyse sans cible, espace en vue joueur, journal sans filet, i/s chez les joueurs, IA plus lente',JSON.stringify(r))}
  // v1.491 : le bouton d'envoi des joueurs reste là quand la souris descend de l'onglet jusqu'à lui, se clique, puis s'efface.
  {const r=await p.evaluate(()=>{showPage('table');const b=document.querySelector('nav.tabs .envoi-onglet'),t=document.querySelector('header nav.tabs button.on[data-page]');if(!b||!t)return {absent:true};
    b.hidden=false;b.style.left=(t.offsetLeft+t.offsetWidth/2)+'px';const q=t.getBoundingClientRect(),e=b.getBoundingClientRect();return {x:(e.left+e.right)/2,y0:(q.top+q.bottom)/2,y1:(e.top+e.bottom)/2}});
   const o={};if(!r.absent){await p.mouse.move(r.x,r.y0);await p.waitForTimeout(250);for(let y=r.y0;y<=r.y1;y+=2){await p.mouse.move(r.x,y);await p.waitForTimeout(16)}await p.waitForTimeout(800);
    Object.assign(o,await p.evaluate(([x,y])=>{const b=document.querySelector('nav.tabs .envoi-onglet');let clic=false;const f=b.onclick;b.onclick=()=>{clic=true};const el=document.elementFromPoint(x,y);if(el===b)el.click();b.onclick=f;return {la:getComputedStyle(b).visibility==='visible',clic}},[r.x,r.y1]));
    await p.mouse.move(700,500);await p.waitForTimeout(900);o.parti=await p.evaluate(()=>{const b=document.querySelector('nav.tabs .envoi-onglet'),v=getComputedStyle(b).visibility==='hidden';b.hidden=true;return v})}
   dit(r.absent||(o.la&&o.clic&&o.parti),'Bouton d’envoi des joueurs : il attend la souris qui descend de l’onglet, se clique, puis s’efface',JSON.stringify(o))}
  // v1.487 : chez le MJ, un aventurier que la table lui apprend n'est mis en attente que s'il vient d'un joueur ; une attente venue du réseau sur un aventurier connu ne passe pas ; sans joueur, l'attente tombe.
  {const r=await p.evaluate(()=>{if(typeof appliquerSalleSeule!=='function')return {absent:true};const ad=admin,o={},h=actors.find(x=>x.hero);const avant=actors.slice();
    try{admin=true;const base=etatVivant();const d={...base,actors:{...base.actors}};
     d.actors[h.id]={...d.actors[h.id],enAttente:true};d.actors['essai-mj']={name:'DuMJ',hero:true,x:50,y:50,hp:5,max:5};d.actors['essai-joueur']={name:'DuJoueur',hero:true,x:50,y:50,hp:5,max:5,joueur:'uid-joueur-essai',joueurNom:'J'};
     appliquerSalleSeule(d,true);const q=id=>actors.find(x=>x.id===id);o.connu=h.enAttente!==true;o.mj=!!q('essai-mj')&&q('essai-mj').enAttente!==true;o.joueur=!!q('essai-joueur')&&q('essai-joueur').enAttente===true;
     const x={hero:true,enAttente:true,name:'X'};normalizeActor(x);o.tombe=x.enAttente!==true}
    finally{admin=ad;actors.splice(0,actors.length,...avant);delete h.enAttente;render()}return o});
   dit(r.absent||(r.connu&&r.mj&&r.joueur&&r.tombe),'table en ligne : seul l’aventurier d’un joueur se met en attente chez le MJ',JSON.stringify(r))}
  // v1.482 : l'Armure au bout des PV — glissée sous le bout arrondi de la jauge verte (plus de coin sombre), elle-même finie en arrondi.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x));if(!h)return {absent:true};const g={hp:h.hp,arm:h.armure,nec:h.necrose,rad:h.radiance};showPage('table');delete h.necrose;delete h.radiance;h.hp=Math.max(1,Math.round(h.max*.6));h.armure=3;pick(actors.indexOf(h));render();
    const L=document.querySelector('.map-panel>.barre-actions .pa-pv .lifebar'),A=L&&L.querySelector('.pv-armure'),F=L&&L.querySelector('.lifebar-fill'),o={};if(!A||!F)return {manque:true};
    const ra=A.getBoundingClientRect(),rf=F.getBoundingClientRect(),cs=getComputedStyle(A);o.jointe=A.classList.contains('jointe');o.sous=ra.left<=rf.right-rf.height/2+1&&getComputedStyle(F).zIndex==='1';o.arrondi=parseFloat(cs.borderTopRightRadius)>=rf.height/2&&parseFloat(cs.borderTopLeftRadius)===0;
    o.apres=ra.right>rf.right+2;h.hp=g.hp;['armure','necrose','radiance'].forEach((k,i)=>{const v=[g.arm,g.nec,g.rad][i];if(v===undefined)delete h[k];else h[k]=v});render();return o});
   dit(r.absent||(r.jointe&&r.sous&&r.arrondi&&r.apres),'PV : l’Armure épouse le bout arrondi de la jauge verte et finit en arrondi',JSON.stringify(r))}
  // v1.475 : la Cellule à Plasma sur le quart bas droit du médaillon, ses dés centrés sur 45°.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero&&!x.horsCarte&&alive(x));if(!a)return {absent:true};const pm=plasmaMax,role=a.role,o={};
    const mesure=n=>{plasmaMax=x=>x===a?n:pm(x);a.plasma=n;pick(actors.indexOf(a));render();const c=document.getElementById('cellule-plasma'),b=document.querySelector('.map-panel>.barre-actions>.portrait-actif .pa-token');
     if(!c||!b)return null;const o0=b.getBoundingClientRect(),e=(o0.left+o0.right)/2,f=(o0.top+o0.bottom)/2;
     return [...c.children].map(d=>{const q=d.getBoundingClientRect(),x=(q.left+q.right)/2-e,y=(q.top+q.bottom)/2-f,t=document.elementFromPoint((q.left+q.right)/2,(q.top+q.bottom)/2);return [Math.round(Math.atan2(y,x)*180/Math.PI),t===d]})};
    o.deux=mesure(2);o.trois=mesure(3);plasmaMax=pm;a.role=role;render();
    return o});
   const ok=a=>!!a&&a.every(([g,dessus])=>g>=105&&g<=165&&dessus)&&Math.abs(a.reduce((s,[g])=>s+g,0)/a.length-135)<=3; // v1.480 : quart bas gauche
   dit(r.absent||(ok(r.deux)&&ok(r.trois)),'Plasma sur le quart bas gauche du médaillon, centré',JSON.stringify(r))}
  // v1.474 : bulle d'un objet commun au gris de son bouton ; appui long sur une pièce forgée : la forge, qui la retouche sur place ; frise à deux colonnes au plus.
  {const r=await p.evaluate(async()=>{const o={},h=actors.find(x=>x.hero);showPage('table');
    const base=items().find(x=>x&&!x.forge&&x.category==='armor'&&rareteDe(x)==='commun'),ax=base&&normaliseAffixes(catalog.affixes).filter(x=>!x.classe&&affixeVaSur(x,base,0));if(!base||!ax||ax.length<2)return {absent:true};
    h.forges=[...(h.forges||[]),{id:'forge-essai',base:base.id,affixes:[ax[0].id],valeurs:{}}];h.inventaire=[...(h.inventaire||[]),'forge-essai'];syncForges();
    arbresOnglet='inventaire';openArbres(h);await new Promise(ok=>setTimeout(ok,200));[...document.querySelectorAll('#arbres button')].find(b=>b.textContent.trim()==='Inventaire').click();await new Promise(ok=>setTimeout(ok,200));
    {const c=items().find(x=>x&&!x.forge&&rareteDe(x)==='commun'&&x.category==='armor'),z=document.querySelector('#arbres .gear-carre');const d=gearDetail(c,h,false);d.hidden=false;ouvrirBulle(z,d,'bulle-gear');o.gris=(document.querySelector('.bulle')||{dataset:{}}).dataset.genre==='commun';fermerBulle()}
    const nom=objetDe('forge-essai').name,w=[...document.querySelectorAll('#arbres .sac-carte')].find(x=>(x.querySelector('.nom-sac')||{}).textContent===nom),g=w&&w.querySelector('.gear-carre');
    if(g){g.scrollIntoView({block:'center'});const b=g.getBoundingClientRect();o.xy=[b.left+b.width/2,b.top+b.height/2]}o.ax2=ax[1].id;return o});
   let ed=null;if(r.xy){await p.mouse.move(r.xy[0],r.xy[1]);await p.mouse.down();await p.waitForTimeout(800);await p.mouse.up();await p.waitForTimeout(200);
    ed=await p.evaluate(ax2=>{const D=document.getElementById('forge-edit');const o={ouvert:!!D&&D.open};if(!o.ouvert)return o;const se=D.querySelector('select[aria-label="Affixe 2"]');if(se){se.value=ax2;se.dispatchEvent(new Event('change'))}
     const b=D.querySelector('.forge-mesure>button.primary');o.bouton=b&&b.textContent;b&&b.click();const h=actors.find(x=>x.hero),f=(h.forges||[]).find(x=>x.id==='forge-essai');o.retouche=!!f&&f.affixes.includes(ax2);o.ferme=!D.open;
     o.chambre=!(catalog.chambreForte||[]).some(x=>x.id==='forge-essai');h.forges=h.forges.filter(x=>x.id!=='forge-essai');h.inventaire=h.inventaire.filter(x=>x!=='forge-essai');syncForges();arbresDialog.close();return o},r.ax2)}
   dit(r.absent||(r.gris&&ed&&ed.ouvert&&ed.retouche&&ed.ferme&&ed.chambre&&ed.bouton==='Enregistrer'),'bulle d’un objet commun en gris ; appui long sur une pièce forgée : retouchée sur place',JSON.stringify({...r,ed}))}
  // v1.473 : compteur de PV — la barre « / » à part, entière dans la jauge ; la boîte du texte ne rogne plus.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x));pick(actors.indexOf(h));render();const t=document.querySelector('.map-panel>.barre-actions .pa-pv .lifebar-text');if(!t)return {absent:true};
    const s=t.querySelector('.pv-sep'),l=t.closest('.lifebar').getBoundingClientRect(),b=s&&s.getBoundingClientRect();
    return {sep:!!s&&s.textContent==='/',dedans:!!b&&b.top>=l.top&&b.bottom<=l.bottom,visible:getComputedStyle(t).overflow==='visible',texte:t.textContent}});
   dit(r.absent||(r.sep&&r.dedans&&r.visible),'compteur de PV : la barre « / » entière dans la jauge, rien de rogné',JSON.stringify(r))}
  // v1.472 : inventaire aux boutons de rareté ; plus de titres Tour de combat / Combattants / Points de vie ; « Tour ennemi » lance l'IA, même éteinte ; appui long = éditeur de l'objet.
  {const r=await p.evaluate(async()=>{const o={},h=actors.find(x=>x.hero);showPage('table');if(!enCombat())document.getElementById('start-combat').click();render();
    o.titres=['#titre-tour','main.layout>.stack>.panel:has(>#actors)>h2','#pv-panel>.eyebrow'].every(q=>{const x=document.querySelector(q);return !x||getComputedStyle(x).display==='none'});
    const te=document.getElementById('tour-ennemi');o.bouton=!!te&&!te.hidden;const ia0=iaTour;iaTour=false;const cle=triaCleTour(),f0=triaFait;triaFait=null;
    if(te&&triaAdversaires().length){te.click();await new Promise(ok=>setTimeout(ok,50));o.lance=triaFait===cle}else o.lance=true;iaTour=ia0;
    const it=items().find(x=>x.category==='weapon');it.rarete='rare';h.inventaire=[...(h.inventaire||[]),it.id];arbresOnglet='inventaire';openArbres(h);await new Promise(ok=>setTimeout(ok,200));
    [...document.querySelectorAll('#arbres button')].find(b=>b.textContent.trim()==='Inventaire').click();await new Promise(ok=>setTimeout(ok,200));
    const g=[...document.querySelectorAll('#arbres .sac-carte>.gear-carre.r-rare')][0];o.plaque=!!g&&getComputedStyle(g).backgroundImage.includes('kit-objet-bleu')&&getComputedStyle(g).borderImageSource==='none';
    if(g){g.scrollIntoView({block:'center'});const b=g.getBoundingClientRect();o.xy=[b.left+b.width/2,b.top+b.height/2]}o.id=it.id;return o});
   let ed=null;if(r.xy){await p.mouse.move(r.xy[0],r.xy[1]);await p.mouse.down();await p.waitForTimeout(800);await p.mouse.up();await p.waitForTimeout(200);
    ed=await p.evaluate(id=>{const ok=itemDialog.open&&itemIndex===catalog.items.findIndex(x=>x.id===id);itemDialog.close();arbresDialog.close();return ok},r.id)}
   dit(r.titres&&r.bouton&&r.lance&&r.plaque&&ed===true,'inventaire aux boutons de rareté ; fenêtres sans titres ; « Tour ennemi » lance l’IA ; appui long sur un objet : son éditeur',JSON.stringify({...r,ed}))}
  // v1.471 : dégâts identiques coup sur coup sur un même combattant cumulés ; pas de titre au journal ; PV à la police et au contour des Dégâts.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero),J=document.getElementById('journal'),o={};while(J.children.length>40)J.firstChild.remove();const n0=J.children.length;
    log('⁅Ronces⁆ blesse '+h.name+' : 2 dégâts + ⸢Saignée⸣.',{ton:'degats'});log('⁅Ronces⁆ blesse '+h.name+' : 1 dégât + ⸢Saignée⸣.',{ton:'degats'});const l=J.lastElementChild;
    o.cumul=l._brut==='⁅Ronces⁆ blesse '+h.name+' : 3 dégâts + ⸢Saignée⸣.'&&J.children.length===n0+1;log('⁅Ronces⁆ blesse '+h.name+' : 1 dégât.',{ton:'degats'});o.autre=J.children.length===n0+2;
    J.lastElementChild.remove();J.lastElementChild.remove();const t=document.querySelector('.journal-panel>.journal-title');o.titre=!t||getComputedStyle(t).display==='none';
    pick(actors.indexOf(h));render();const a=document.querySelector('.map-panel>.barre-actions .pa-chiffres .t-dmg strong'),b=document.querySelector('.map-panel>.barre-actions .pa-pv .lifebar-text');
    const st=e=>{const c=getComputedStyle(e);return [c.fontFamily,c.fontWeight,c.webkitTextStrokeWidth,c.webkitTextStrokeColor,c.color].join('|')};o.pv=!a||!b||st(a)===st(b);o.trait=a?getComputedStyle(a).webkitTextStrokeWidth:null;return o});
   dit(r.cumul&&r.autre&&r.titre&&r.pv&&r.trait==='3.5px','journal : dégâts identiques cumulés, autres à part, sans titre ; barre : PV à la police et au contour (3,5 px) des Dégâts',JSON.stringify(r))}
  // v1.469 : les fenêtres de la Table portent le même cadre (kit-fenetre).
  {const r=await p.evaluate(()=>{showPage('table');return [...document.querySelectorAll('main.layout>.stack:is(.left,.right)>.panel')].filter(x=>x.offsetWidth&&!document.body.classList.contains('journal-translucide'))
    .map(x=>({cadre:getComputedStyle(x).borderImageSource.includes('kit-fenetre')}))});
   dit(r.length>=3&&r.every(x=>x.cadre),'Table : fenêtres au cadre du kit',JSON.stringify(r))}
  // v1.468 : onglets de la barre d'action — Plasma à gauche, états au milieu, mouvement à droite ; un PA/PM dépensé laisse un vide noir ; vue des joueurs sans Tour de combat ni Combattants.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x));pick(actors.indexOf(h));render();const og=document.querySelector('.map-panel>.barre-actions>.barre-onglets');if(!og)return {absent:true};
    const k=['ressource','etats','mvt'].map(c=>og.querySelector(':scope>.o-'+c));k.forEach(o=>o.style.display='flex');const x=k.map(o=>o.getBoundingClientRect().left);k.forEach(o=>o.style.display='');
    const o={ordre:x[0]<x[1]&&x[1]<x[2]},b=document.querySelector('#groupe-actif .pt.vide');o.vide=!b||/rgb\(0, 0, 0\)/.test(getComputedStyle(b).backgroundImage);
    const v0=view;view='player';render();{const m=document.querySelector('.map-panel>.mapbar').getBoundingClientRect(),n=document.querySelector('header>nav.tabs'),rn=n.getBoundingClientRect(),ip=document.getElementById('indice-perf');
     o.barre=(m.top>=rn.bottom||m.left>rn.right)&&m.bottom<rn.bottom+60&&(m.top>=rn.bottom||!ip||!ip.getClientRects().length||m.right<=ip.getBoundingClientRect().left)}const vis=q=>{const e=document.querySelector(q);const pn=e&&e.closest('.panel');return !!pn&&getComputedStyle(pn).display!=='none'};o.joueur=[vis('#round'),vis('#actors'),vis('#journal')];view=v0;render();o.mj=[vis('#round'),vis('#actors')];return o});
   dit(r.absent||(r.ordre&&r.vide&&r.barre&&r.joueur.join()==='false,false,true'&&r.mj.join()==='true,true'),'barre d’action : onglets Plasma, états, mouvement de gauche à droite ; PA/PM dépensé en vide noir ; vue des joueurs : journal seul, outils de la carte dans la barre des menus',JSON.stringify(r))}
  // v1.467 : Dégâts, DEF et PV centrés sur l'intérieur dessiné du bandeau (milieu à 71 px des 192 de la barre ; v1.558, sous la jauge d'XP d'un aventurier : 78 px) ; Soin et camp à 100 % lèvent Armure et Nécrose.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x));pick(actors.indexOf(h));render();const B=document.querySelector('.map-panel>.barre-actions'),P=B&&B.querySelector('.portrait-actif');if(!P||!P.querySelector('.pa-chiffres'))return {absent:true};
    const q=s=>P.querySelector(s).getBoundingClientRect(),o={ligne:Math.abs(q('.t-dmg').top-q('.t-def').top),dessus:q('.t-dmg').bottom<=q('.pa-pv').top+4,cote:q('.pa-token').right<=q('.pa-pv').left+8};h.armure=3;h.necrose=0;appliqueNecrose(h,2);h.hp=1;
    const b=[...document.querySelectorAll('#hp-buttons button')].find(x=>x.textContent==='Soin');markOnly(actors.indexOf(h));b.click();o.soin=[armureDe(h),necroseDe(h),h.hp===h.max];
    h.armure=2;appliqueNecrose(h,2);remettreCamp(true);o.camp=[armureDe(h),necroseDe(h),h.hp===h.max];return o});
   dit(r.absent||(r.ligne<=1&&r.dessus&&r.cote&&r.soin.join()==='0,0,true'&&r.camp.join()==='0,0,true'),'barre d’action : Dégâts et DEF sur une ligne, au-dessus des PV, à droite du médaillon ; Soin et 100 % lèvent Armure et Nécrose',JSON.stringify(r))}
  // v1.448 : un état posé joue sa planche sur le socle, une seule fois.
  {const r=await p.evaluate(()=>{const e=actors.find(a=>!a.hero&&!a.horsCarte&&alive(a)),o={};if(!e)return {absent:true};setState(e,'Poison',false);vfxRecents.clear();
    const n=()=>document.querySelectorAll('#floaters .vfx-etat-poison').length,n0=n();o.res=infligeEtat(e,'Poison');o.une=n()-n0;setState(e,'Poison',false);setState(e,'Poison',true);o.double=n()-n0;
    document.querySelectorAll('#floaters .vfx-planche').forEach(x=>x.remove());setState(e,'Poison',false);render();return o});
   dit(r.absent||(r.res===true&&r.une===1&&r.double===1),'un état posé (Poison) joue sa planche sur le socle, une seule fois',JSON.stringify(r))}
  // v1.447 : l'indice de performance passe derrière les fenêtres ouvertes (la fiche), qui gardent leur bouton de fermeture.
  {const r=await p.evaluate(()=>{const ip=document.getElementById('indice-perf');if(!ip)return {absent:true};const d=document.createElement('dialog');d.style.cssText='inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0';document.body.append(d);d.showModal();
    const q=ip.getBoundingClientRect(),dessus=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);const o={derriere:dessus===d||d.contains(dessus)};d.close();d.remove();return o});
   dit(r.absent||r.derriere,'l’indice de performance passe derrière une fenêtre ouverte',JSON.stringify(r))}
  // v1.446 : l'onglet Talents en boutons carrés, sur le support du genre.
  {const r=await p.evaluate(()=>{showPage('talents');const c=document.querySelector('#talents-page .talent-carre.t-act'),q=c&&getComputedStyle(c);const o={act:!!q&&q.backgroundImage.includes('kit-btn-action')&&q.borderRadius==='11%'&&q.borderTopWidth==='0px'};showPage('table');return o});
   dit(r.act,'onglet Talents : les talents en boutons carrés, support du genre',JSON.stringify(r))}
  // Les aventuriers menés par l'IA : sauf celui que le MJ a sélectionné.
  {const r=await p.evaluate(async()=>{for(let n=0;n<60&&triaOccupe;n++)await new Promise(ok=>setTimeout(ok,100));triaCombat=null;
    const b=document.getElementById('ia-aventuriers'),h=actors.filter(a=>a.hero&&!a.horsCarte&&alive(a)),out={visible:!b.hidden};
    selected=actors.indexOf(h[0]);marked=new Set([selected]);render();out.sans=triaAventuriers().length;b.click();out.avec=triaAventuriers().map(a=>a.id);out.enMain=!out.avec.includes(h[0].id)&&out.avec.length===h.length-1;
    selected=null;marked=new Set();render();out.tous=triaAventuriers().length===h.length;
    const a=h[1],adv=actors.find(o=>!o.hero&&!o.pnj&&!o.horsCarte&&alive(o));adv.vu=true;adv.x=a.x;adv.y=a.y-5;settleActor(adv);a.checks=[0,0,0];render();
    const j=triaCible(a);out.cible=j!==null&&actors[j]===adv;out.fait=await triaFrappe(a,j);out.pa=pointsRestants(a,'action');
    b.click();out.off=triaAventuriers().length===0;document.getElementById('ia-adversaires').click();out.cache=b.hidden;
    try{localStorage.removeItem('amertume-ia-adversaires');localStorage.removeItem('amertume-ia-aventuriers')}catch(e){}return out});
   dit(r.visible&&r.sans===0&&r.enMain&&r.tous&&r.off&&r.cache,'👥 : l’IA mène les aventuriers sauf celui que le MJ a sélectionné ; aucun sélectionné, tous',JSON.stringify(r));
   dit(r.cible&&r.fait&&r.pa===0,'un aventurier mené par l’IA frappe l’adversaire révélé à son contact',JSON.stringify(r))}
  await p.evaluate(async()=>{for(let n=0;n<60&&triaOccupe;n++)await new Promise(ok=>setTimeout(ok,100));
   basculerMode('exploration');actors.splice(0,actors.length,...window.__avantIA);delete window.__avantIA;selected=actors.findIndex(a=>a.hero);marked=new Set();actors.forEach(a=>{if(!a.hero)a.vu=false});render()});await p.waitForTimeout(300)}

 /* ---------- v1.415 — Un même objet employé coup sur coup se cumule sur une ligne ---------- */
 etape='Emplois cumulés';console.log(etape);
 {const r=await p.evaluate(()=>{const dern=()=>{const l=[...document.querySelectorAll('#journal li')].filter(x=>!x.hidden);return l[l.length-1].textContent},out={};
   ['2','3','6'].forEach(v=>log('Seth emploie Ration : +'+v+' PV ('+v+').',{ton:'talent'}));out.trois=dern();
   log('Seth emploie Ration : +6 PV (6).',{ton:'talent'});out.memeJet=dern();
   log('Kaël emploie Ration : +2 PV (2).',{ton:'talent'});out.autre=dern();
   out.compte=[...document.querySelectorAll('#journal li')].filter(x=>/Ration/.test(x.textContent)).length;return out});
  dit(r.trois==='Seth emploie 3 Rations : +11 PV (2 + 3 + 6).','trois Rations coup sur coup : une ligne, le total et chaque jet',r.trois);
  dit(r.memeJet==='Seth emploie 4 Rations : +17 PV (2 + 3 + 6 + 6).'&&r.autre==='Kaël emploie Ration : +2 PV (2).'&&r.compte===2,'un même jet se compte aussi ; un autre aventurier ouvre sa propre ligne',JSON.stringify(r))}

 /* ---------- v1.420 — Le nouvel habillage : allumé par défaut, un réglage le retire, sombre de lui-même, il passe avant le mode nuit ---------- */
 etape='Habillage';console.log(etape);
 {const r=await p.evaluate(()=>{showPage('table');const lit=()=>({on:document.body.classList.contains('ui-refonte'),haut:Math.round(document.querySelector('header').getBoundingClientRect().height),
    cadre:getComputedStyle(document.querySelector('main.layout>.stack.left>.panel')).borderImageSource.includes('kit-fenetre'),bouton:document.getElementById('habillage-switch').textContent});
   const a=lit();document.getElementById('habillage-switch').click();const b=lit();document.getElementById('habillage-switch').click();const c=lit();
   document.body.classList.add('sombre');poseHabillage();const nuit=document.body.classList.contains('ui-refonte');document.body.classList.remove('sombre');poseHabillage();return {a,b,c,nuit}});
  dit(r.a.on&&r.a.cadre&&r.a.bouton==='Désactiver','le nouvel habillage est là par défaut',JSON.stringify(r.a));
  dit(!r.b.on&&!r.b.cadre&&r.b.bouton==='Activer'&&r.b.haut>r.a.haut,'« Désactiver » rend l’interface d’avant',JSON.stringify(r.b));
  dit(r.c.on&&r.nuit,'« Activer » le remet ; le mode nuit, réglé auparavant, ne l’enlève pas',JSON.stringify({c:r.c,nuit:r.nuit}))}
 {const r=await p.evaluate(()=>{const v=[];showPage('settings');v.push(getComputedStyle(document.querySelector('#settings-page>.panel')).borderImageSource.includes('kit-panneau'));
   openItem(0);v.push(getComputedStyle(document.getElementById('item-editor')).borderImageSource.includes('kit-panneau'));document.getElementById('item-editor').close();
   showPage('table');document.getElementById('habillage-switch').click();v.push(getComputedStyle(document.querySelector('#settings-page>.panel')).borderImageSource==='none');document.getElementById('habillage-switch').click();return v});
  dit(r.every(Boolean),'phase 2 : les pages et les fenêtres prennent le cadre commun ; le réglage l’enlève partout',JSON.stringify(r))}
 {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero);if(!h)return null;openArbres(h);const fond=()=>getComputedStyle(fenetreFiche).backgroundImage.startsWith('radial-gradient'),v={on:fond()};document.getElementById('habillage-switch').click();v.off=fond();document.getElementById('habillage-switch').click();fermeFenetreFiche();return v});
  dit(!!r&&r.on&&r.off,'la fiche ouverte de la Table garde son fond, avec ou sans l’habillage',JSON.stringify(r))}
 // v1.624 : la page Aventuriers sans fenêtre — un clic sur une case montre sa fiche, l'onglet reste ; « Le groupe » met en réserve ; la Table garde la fenêtre.
 {const r=await p.evaluate(()=>{const H=actors.filter(x=>x.hero),a=H[0],o={},g={v:view,n:actors.length,av:a.enAventure,hc:a.horsCarte},D=document.getElementById('arbres'),onglet=k=>D.querySelector('.arbres-onglets [data-onglet="'+k+'"]'),caseDe=x=>document.querySelector('#hero-grid [data-heros="'+x.id+'"]');
   const b=structuredClone(a);b.id='ep-second';b.name='Second';delete b.enAventure;a.enAventure=true;actors.push(b);
   try{view='mj';showPage('heroes');caseDe(a).click();o.pose=D.open&&!D.matches(':modal')&&!!D.closest('#heros-fiche');o.onglets=[...D.querySelectorAll('.arbres-onglets [data-onglet]')].map(x=>x.dataset.onglet).slice(0,4).join()==='profil,stats,inventaire,classe';
    onglet('profil').click();o.profil=D.querySelector('.profil h2').textContent===a.name;onglet('inventaire').click();caseDe(b).click();o.garde=arbresActeur.id===b.id&&arbresOnglet==='inventaire'&&caseDe(b).getAttribute('aria-current')==='true';
    onglet('stats').click();const v=()=>D.querySelector('.page-droite .vignette-val'),n=+v().textContent;v().click();o.regle=+v().textContent===n+1&&b.skills.some((x,k)=>x!==(a.skills[k]));
    document.getElementById('hero-groupe').click();const l=[...D.querySelectorAll('.groupe-ligne')].find(x=>x.dataset.heros===b.id);l.querySelector('button').click();o.active=b.enAventure===true&&ficheVue==='groupe';[...D.querySelectorAll('.groupe-ligne')].find(x=>x.dataset.heros===b.id).querySelector('button').click();o.reserve=!b.enAventure;
    const c=document.getElementById('hero-search');c.value='second';c.dispatchEvent(new Event('input'));o.cherche=document.querySelectorAll('.hero-vignette').length===1;c.value='';c.dispatchEvent(new Event('input'));
    view='player';renderHeroes();o.joueur=ficheVue!=='groupe'&&!D.querySelector('.profil-outils');view='mj';showPage('table');o.quitte=!D.open;openArbres(a);o.table=fenetreFiche.matches(':modal')&&!!D.closest('#fiche-fenetre')&&!!onglet('profil');fermeFenetreFiche();o.rendue=!D.open&&!fenetreFiche.open&&!!D.closest('#heroes-page')}
   finally{if(D.open)D.close();view=g.v;actors.splice(g.n);a.enAventure=g.av;if(!g.av)delete a.enAventure;a.horsCarte=g.hc;ficheVue='profil';ficheId='';showPage('table');render()}return o});
  dit(Object.values(r).every(Boolean),'page Aventuriers : la fiche dans la page, ses onglets à droite, l’onglet gardé d’un aventurier à l’autre, « Le groupe », rien du MJ chez un joueur ; à la Table, la fenêtre',JSON.stringify(r))}
 {const r=await p.evaluate(()=>{showPage('table');const m=document.querySelector('.map-panel>.mapbar'),o=m.querySelector('button.icon-btn'),t=document.getElementById('zoom-reset');
   return {barre:getComputedStyle(m).borderImageSource.includes('kit-mj-barre'),rond:getComputedStyle(o).backgroundImage.includes('kit-mj-rond'),pilule:getComputedStyle(t).borderImageSource.includes('kit-mj-pilule'),icone:o.textContent.trim().length>0}});
  dit(r.barre&&r.rond&&r.pilule&&r.icone,'barre du MJ : la barre brune, ses ronds et ses pilules, les icônes gardées',JSON.stringify(r))}
 // v1.434 : la barre d'un adversaire, les vignettes du journal et leur côté, le titre retiré de la barre de carte, la hauteur du journal.
 {const r=await p.evaluate(()=>{showPage('table');const h=actors.find(x=>x.hero),e=actors.find(x=>!x.hero&&alive(x)),B=document.querySelector('.map-panel>.barre-actions'),v={};
   pick(actors.indexOf(e));render();tailleRondsBarre(B);v.adverse=B.classList.contains('adverse')&&!B.querySelector('.gros-boutons')&&!B.querySelector('.emplacement');v.lAdv=Math.round(B.getBoundingClientRect().width);
   pick(actors.indexOf(h));render();tailleRondsBarre(B);v.heros=!B.classList.contains('adverse')&&!!B.querySelector('.gros-boutons');v.lHeros=Math.round(B.getBoundingClientRect().width);
   const r1=[...B.querySelectorAll('#attack-choices>button:not([data-genre=bonus]),.emplacement.r1')].filter(x=>x.offsetParent).map(x=>x.getBoundingClientRect()),r2=[...B.querySelectorAll('.emplacement.r2,#attack-row button.btn-action:not(#inventaire-table),#attack-choices>button[data-genre=bonus]')].filter(x=>x.offsetParent).map(x=>x.getBoundingClientRect());
   const bord=l=>[Math.round(Math.min(...l.map(q=>q.left))),Math.round(Math.max(...l.map(q=>q.right)))];v.r1=bord(r1);v.r2=bord(r2);v.bas=Math.round((B.getBoundingClientRect().bottom-Math.max(...r2.map(q=>q.bottom)))/(B.getBoundingClientRect().height/192));
   log(h.name+' fouille.',{ton:'carte',toujours:true});const lg=document.getElementById('journal').lastElementChild,cg=getComputedStyle(lg);log(nomNum(e)+' grogne.',{ton:'etat',toujours:true});const ld=document.getElementById('journal').lastElementChild,cd=getComputedStyle(ld);
   // v1.468 : plus de vignette ni de flèche — le texte, comme avant la v1.434.
   v.gauche=!/kit-j-/.test(cg.borderImageSource+getComputedStyle(lg,'::before').backgroundImage);v.droite=!/kit-j-/.test(cd.borderImageSource+getComputedStyle(ld,'::before').backgroundImage);lg.remove();ld.remove();
   v.titre=getComputedStyle(document.getElementById('carte-titre')).fontSize==='0px';
   // v1.442 : au contact, la planche de l'arme sur la cible — une épée taille, une lance perce, une masse frappe.
   {const n0=activeAttack(h).name,f=nom=>vfxArme({hero:false,weapons:[],attacks:[{name:nom}]});v.vfx=[vfxArme(h),f('Lance rouillée'),f('Masse'),f('Morsure'),f('Griffes')];
    plancheVfx('taillade',h,e,0);const el=document.querySelector('#floaters>.vfx-planche');v.vfxPose=!!el&&getComputedStyle(el).backgroundImage.includes('img/vfx/taillade.webp');if(el)el.remove();v.vfxArme=n0}
   const J=document.querySelector('.journal-panel'),t0=lisTailles();gardeTailles({...t0,j:260});appliqueTailles();v.haut=Math.round(J.getBoundingClientRect().height);gardeTailles(t0);appliqueTailles();v.rendu=Math.round(J.getBoundingClientRect().height);return v});
  dit(r.adverse&&r.heros,'manette d’un adversaire : sans places libres ni grands boutons',JSON.stringify(r));
  dit(r.r1[0]>r.r2[1]&&r.bas>=5,'manette : les ronds des talents à droite des petits ronds du bas, sans se toucher',JSON.stringify(r));
  dit(r.gauche&&r.droite,'journal : plus de vignette ni de flèche, d’un camp comme de l’autre',JSON.stringify(r));
  dit(r.vfx.join()===(/[ÉE]p[ée]e/.test(r.vfxArme)?'taillade':r.vfx[0])+',estoc,contondant,contondant,griffes'&&r.vfxPose,'au contact, la planche VFX de l’arme sur la cible (taillade, estoc, choc, griffes)',JSON.stringify(r));
  // v1.444 : les VFX passent au-dessus des socles ; les chiffres des raccourcis, cachés sauf réglage.
  {const r=await p.evaluate(()=>{const o={},b=document.querySelector('section.attack-card .choix-attaques button.btn-action[data-touche]'),chiffre=()=>b?getComputedStyle(b,'::after').display:'?';
    o.dessus=+getComputedStyle(document.getElementById('floaters')).zIndex>6;o.cache=chiffre()==='none';document.getElementById('raccourcis-chiffres-switch').click();o.montre=chiffre()!=='none';
    document.getElementById('raccourcis-chiffres-switch').click();o.recache=chiffre()==='none'&&!document.body.classList.contains('raccourcis-visibles');
        o.touche=!!b;return o});
   dit(r.dessus&&r.touche&&r.cache&&r.montre&&r.recache,'VFX au-dessus des socles ; « Afficher les raccourcis claviers » montre ou cache les chiffres',JSON.stringify(r))}
  dit(r.titre&&r.haut===260&&r.rendu!==260,'barre de carte sans le nom du lieu ; hauteur du journal réglable',JSON.stringify(r))}
 // v1.435 : barre grise d'un adversaire standard, jetons et taille du texte du journal, boîtes et barre d'action redimensionnables et déplaçables.
 {const r=await p.evaluate(()=>{showPage('table');const h=actors.find(x=>x.hero),e=actors.find(x=>!x.hero&&alive(x)&&(x.type||'standard')==='standard'),B=document.querySelector('.map-panel>.barre-actions'),L=document.querySelector('main.layout'),v={};
   if(e){pick(actors.indexOf(e));render();v.gris=B.classList.contains('type-standard')&&getComputedStyle(B.querySelector('.pa-pv')).borderImageSource.includes('kit-jauge-gris')}else v.gris=true;
   pick(actors.indexOf(h));render();v.beige=!B.classList.contains('type-standard');
   log(h.name+' fouille.',{ton:'carte',toujours:true});const li=document.getElementById('journal').lastElementChild,n=li.querySelector('.j-name');
   v.jeton=!!n&&n.dataset.qui===String(h.id)&&n.title.includes(h.name)&&n.getBoundingClientRect().width<40&&n.textContent===nomNum(h);
   const z0=getComputedStyle(li).zoom,bt=document.querySelectorAll('.journal-taille button');bt[1].click();v.grand=parseFloat(getComputedStyle(li).zoom)>parseFloat(z0);bt[0].click();v.rendu=getComputedStyle(li).zoom===z0;li.remove();
   const P=document.querySelector('main.layout>.stack.left>.panel:has(#actors)')||document.querySelector('main.layout>.stack.left>.panel'),k=P.dataset.fenetre /* v1.489 : la fenêtre des PV épouse ses boutons, on essaie sur Combattants */,f0=lisFenetres();v.coin=!!P.querySelector(':scope>.poignee-coin')&&!!B.querySelector(':scope>.poignee-coin');
   gardeFenetres({...f0,[k]:{x:300,y:200,w:333,h:222}});placeTablePleine();const q=P.getBoundingClientRect(),lr=L.getBoundingClientRect();v.boite=P.classList.contains('flottante')&&Math.round(q.width)===333&&Math.round(q.height)===222&&Math.round(q.left-lr.left)===300;
   gardeFenetres(f0);placeTablePleine();v.rangee=!P.classList.contains('flottante');
   return v});
  dit(r.gris&&r.beige,'manette d’un adversaire standard : sa jauge grise',JSON.stringify(r));
  dit(r.jeton&&r.grand&&r.rendu,'journal : le combattant en jeton, son nom au survol (rétabli v1.489) ; la taille du texte se règle',JSON.stringify(r));
  dit(r.coin&&r.boite&&r.rangee,'mode ⇔ : boîtes redimensionnables et déplaçables, places gardées',JSON.stringify(r))}
 // v1.437 : huit places principales, un bouton déplacé garde sa place et son raccourci suit ; le focus dans sa sphère ; l'indice de performance dans la bande du menu.
 {const r=await p.evaluate(()=>{showPage('table');const h=actors.find(x=>x.hero),e=actors.findIndex(x=>!x.hero&&alive(x)),B=document.querySelector('.map-panel>.barre-actions'),v={};pick(actors.indexOf(h));render();tailleRondsBarre(B);
   const haut=()=>[...B.querySelectorAll('[data-place]')].filter(x=>x.offsetParent&&+x.dataset.place<8).length,b=B.querySelector('#attack-choices button.btn-action[data-place]'),cle=cleBouton(b),b0=h.barre;
   v.huit=haut()===8&&B.querySelectorAll('.gros-boutons>button').length===2&&getComputedStyle(document.getElementById('inventaire-table')).display==='none';
   h.barre={[cle]:5};tailleRondsBarre(B);v.place=b.dataset.place==='5'&&b.style.order==='105'&&b.dataset.touche==='A'&&haut()===8;h.barre={[cle]:12};tailleRondsBarre(B);v.bas=b.dataset.place==='12'&&b.style.getPropertyValue('--t')==='var(--b2)';
   if(b0===undefined)delete h.barre;else h.barre=b0;tailleRondsBarre(B);v.rendu=b.dataset.place==='0';
   const c0=ciblesDe(h).slice();poseCibles(h,[e]);render();const f=B.querySelector('.pa-focus');v.focus=!!f&&!f.classList.contains('auto')&&f.title===nomNum(actors[e])&&getComputedStyle(f).backgroundImage.includes('kit-focus');poseCibles(h,c0);render();
   const ip=document.getElementById('indice-perf');if(ip){const q=ip.getBoundingClientRect(),n=document.querySelector('header>nav.tabs').getBoundingClientRect(),d=document.getElementById('view').getBoundingClientRect();v.indice=q.top>=n.top&&q.bottom<=n.bottom&&q.left>=n.right&&q.right<=d.left}else v.indice=true;return v});
  dit(r.huit&&r.place&&r.bas&&r.rendu,'barre d’action : huit places principales, deux grands boutons ; un bouton déplacé garde sa place, son raccourci suit',JSON.stringify(r));
  dit(r.focus&&r.indice,'le focus dans sa sphère, sur le médaillon ; l’indice de performance dans la bande du menu',JSON.stringify(r))}
 // v1.659 : toutes les infobulles dans le même dégradé, la pointe raccordée ; sans l'habillage, la bulle d'avant.
 {const r=await p.evaluate(()=>{showPage('table');const b=document.getElementById('crier')||document.querySelector('#attack-row button');const lit=()=>{const d=document.createElement('div');d.className='talent-detail large bulle-action';d.textContent='Essai';
    ouvrirBulle(b,d,'bulle-talent');const B=document.querySelector('.bulle'),c=B&&B.firstElementChild,v={cadre:!!c&&getComputedStyle(c).backgroundImage.startsWith('linear-gradient(152deg'),pointe:!!B&&getComputedStyle(B,'::after').rotate==='45deg'||getComputedStyle(B,'::after').rotate==='225deg'};fermerBulle();return v};
   const on=lit();document.getElementById('habillage-switch').click();const off=lit();document.getElementById('habillage-switch').click();return {on,off}});
  dit(r.on.cadre&&r.on.pointe&&!r.off.cadre&&!r.off.pointe,'infobulles : leur dégradé et leur pointe ; le réglage rend celles d’avant',JSON.stringify(r))}
 {const r=await p.evaluate(()=>{showPage('table');const B=document.querySelector('.map-panel>.barre-actions'),b=B.querySelector('#attack-choices button[data-genre]');if(!b)return null;const g0=b.dataset.genre,v={};
   const ouvre=()=>{const d=document.createElement('div');d.className='talent-detail large bulle-action';d.textContent='Essai';ouvrirBulle(b,d,'bulle-talent');const L=document.querySelector('.bulle'),c=L.firstElementChild,o={g:L.dataset.genre,cadre:getComputedStyle(c).backgroundImage};fermerBulle();return o};
   b.dataset.genre='reaction';v.rea=ouvre();b.dataset.genre=g0;
   const t=document.createElement('div');t.className='talent-detail large t-mvt';t.textContent='Essai';ouvrirBulle(document.getElementById('round'),t,'bulle-talent');v.type=document.querySelector('.bulle').dataset.genre;fermerBulle();
   const f=B.querySelector('.pa-focus');v.focus=f?Math.round(parseFloat(getComputedStyle(f).width)):'—';return v});
  dit(!!r&&r.rea.g==='reaction'&&r.rea.cadre.includes('rgb(143, 93, 214)')&&r.type==='mouvement','infobulles teintées : la couleur du bouton survolé, sinon celle du type du talent',JSON.stringify(r))}
 // v1.441 : combattants quatre par ligne, une bille par PA restant, adversaires dans l'ordre de leurs numéros, cachés en grille sans pointillés.
 {const r=await p.evaluate(()=>{showPage('table');const m=actors.find(a=>!a.hero&&!a.pnj&&alive(a)),ids=[],v={};if(!m)return null;const n0=m.numero;m.numero=3;
   [2,1].forEach(n=>{const c=structuredClone(m);c.id=crypto.randomUUID();c.numero=n;c.vu=true;actors.push(c);ids.push(c.id)});
   const c=structuredClone(m);c.id=crypto.randomUUID();c.vu=false;c.hidden=false;c.hp=Math.max(1,Number(c.max)||1);c.name='Caché d’essai';actors.push(c);ids.push(c.id);render();
   const A=document.getElementById('actors'),nums=[...A.querySelectorAll('.actor.enemy')].filter(b=>(actors[+b.dataset.index]||{}).name===m.name).map(b=>+(b.querySelector('.num')||{}).textContent||0);
   v.ordre=nums.join(',');v.titre=[...A.querySelectorAll('.groupe-combattants')].some(g=>/^Adversaires\b/.test(g.textContent.trim())&&!/révélés/i.test(g.textContent));
   const h=actors.find(a=>a.hero),bh=A.querySelector('.actor[data-index="'+actors.indexOf(h)+'"]');v.billes=bh.querySelectorAll('.pastilles .pt.action').length===pointsRestants(h,'action');
   // Un caché qui entre dans la vue de la troupe se révèle aussitôt : le style des cachés se lit sur un jeton qu'on habille comme tel.
   {const bc=A.querySelector('.actor.enemy');bc.classList.add('veiled','inconnu');v.cache=getComputedStyle(bc).outlineStyle==='none'&&getComputedStyle(bc.querySelector('.avatar')).filter.includes('grayscale');bc.classList.remove('veiled','inconnu')}
   v.quatre=getComputedStyle(A).gridTemplateColumns.split(' ').length===4;
   for(let k=actors.length-1;k>=0;k--)if(ids.includes(actors[k].id))actors.splice(k,1);m.numero=n0;render();return v});
  dit(!!r&&r.ordre==='1,2,3'&&r.titre&&r.billes&&r.cache&&r.quatre,'combattants : quatre par ligne, une bille par PA restant, adversaires dans l’ordre, cachés grisés',JSON.stringify(r))}
 // v1.427 : une seule famille de boîtes — toute image de l'habillage vient du kit (ou est le casque), et chaque fichier cité existe.
 {const r=await p.evaluate(async()=>{const lis=async f=>[...new Set([...(await (await fetch(f)).text()).matchAll(/url\(([^)]+)\)/g)].map(m=>m[1]))],urls=await lis('./refonte.css'),ao=await lis('./habillage.css');
   const hors=urls.filter(u=>!/img\/(ui\/(kit-[a-z-]+|casque)|pointeurs\/[a-z]+)\.webp$/.test(u)),manque=[];for(const u of [...urls,...ao]){const q=await fetch('./'+u,{method:'HEAD'});if(!q.ok)manque.push(u)}
   const c=document.createElement('input');c.type='checkbox';document.body.append(c);const img=getComputedStyle(c).backgroundImage.includes('kit-case');c.remove();
   // Le décor : une couche derrière la page ; l'onglet ouvert le dit aussi aux lecteurs d'écran.
   const d=document.querySelector('.decor-ao'),decor=getComputedStyle(d).position==='fixed'&&getComputedStyle(d).backgroundImage.includes('ambre'),o=document.querySelectorAll('nav.tabs [aria-current=page]'),onglet=o.length===1&&o[0].classList.contains('on');
   return {n:urls.length,hors,manque,img,decor,onglet}});
  dit(r.n>10&&!r.hors.length&&!r.manque.length&&r.img&&r.decor&&r.onglet,'kit unique : toutes les boîtes de l’habillage sortent du kit, cases comprises',JSON.stringify(r))}
 {const r=await p.evaluate(()=>{showPage('table');const h=actors.find(x=>x.hero),k=actors.indexOf(h),avant=h.hp;h.hp=Math.max(1,Math.round(h.max/2));pick(k);render();
   const ligne=document.querySelector('#actors .actor[data-index="'+k+'"]'),pa=document.querySelector('.map-panel>.barre-actions>.portrait-actif');
   const av=ligne&&ligne.querySelector('.avatar'),v={pv:1,attendu:1,jeton:!!av&&getComputedStyle(av).borderTopColor==='rgb(159, 200, 177)'&&[...ligne.querySelectorAll('.pastilles .pt')].every(x=>x.classList.contains('mvt')?getComputedStyle(x).display==='none':getComputedStyle(x).display!=='none')&&!ligne.querySelector('.vie-ligne:not([style])')?.offsetParent,caches:getComputedStyle(document.getElementById('piste-des')).display==='none'&&getComputedStyle(document.getElementById('sheet')).display==='none',token:!!(pa&&pa.querySelector('.pa-token')),barre:!!(pa&&pa.querySelector('.lifebar')),
    pilules:pa?pa.parentElement.querySelectorAll('.barre-onglets .pa-pilule').length:0,billes:pa?pa.parentElement.querySelectorAll('.barre-onglets .pa-pilule .pt:not(.vide)').length:-1,places:pa?pa.parentElement.querySelectorAll('.barre-onglets .pa-pilule.pa-action .pt').length:-1,
    anneau:!!pa&&getComputedStyle(pa.parentElement.querySelector('.barre-onglets>.o-pa')).display==='none',
    onglets:(()=>{const og=pa.parentElement.querySelector(':scope>.barre-onglets');return og.getBoundingClientRect().bottom<=pa.querySelector('.pa-token').getBoundingClientRect().top+1&&document.getElementById('targets').parentElement.classList.contains('o-etats')&&!pa.querySelector('.pa-pilule')})(),placesMax:pointsMax(h,'action'),
    libres:(()=>{const B=pa.parentElement;tailleRondsBarre(B);const r1=[...B.querySelectorAll('#attack-choices>button')].filter(x=>x.offsetParent&&x.dataset.genre!=='bonus').length;return B.querySelectorAll(':scope>.emplacement.r1').length+r1>=7&&B.querySelectorAll(':scope>.emplacement.r2').length>0})(),...(()=>{const B=pa.parentElement,R=n=>B.querySelector('[data-rang="'+n+'"]'),q=x=>x.getBoundingClientRect(),c=x=>{const y=q(x);return [y.left+y.width/2,y.top+y.height/2]},l=[0,1,2,3,4].map(R);
     const J=document.querySelector('main.layout>.stack.right>.panel'),bas=l.every(Boolean)?Math.min(...l.map(x=>q(x).top)):0;
     return {coins:l.every(x=>x&&getComputedStyle(x).borderTopLeftRadius==='50%'),gros5:l.every(Boolean)&&!l[0].dataset.talent&&l.slice(1).every(x=>q(x).width<q(l[0]).width),
      ecart:l.every((x,i)=>x&&l.every((y,j)=>{if(i>=j)return true;const a=c(x),b=c(y);return Math.hypot(a[0]-b[0],a[1]-b[1])>=(q(x).width+q(y).width)/2-2})),
      colonne:!J||q(J).bottom<=bas+1,
      carte:(()=>{const m=document.getElementById('map').getBoundingClientRect(),z=document.elementFromPoint(m.left+m.width/2,m.top+m.height/2);return !!z&&!z.closest('.barre-actions')})(),support:/kit-manette/.test(getComputedStyle(l[0]||B).backgroundImage)}})(),gros:pa.parentElement.querySelectorAll('.gros-boutons>*').length,talents:!!pa.parentElement.querySelector('.gros-boutons>button'),attendues:(pastillesPoints(h).match(/class="pt /g)||[]).length,dedans:(()=>{const B=pa.parentElement.getBoundingClientRect();return [...pa.parentElement.querySelectorAll('button.btn-action')].filter(x=>x.offsetParent).every(x=>{const q=x.getBoundingClientRect();return q.left>=B.left&&q.right<=B.right&&q.top>=B.top&&q.bottom<=B.bottom})})(),
    cachee:(()=>{document.body.classList.add('actions-autrui');const c=getComputedStyle(pa.parentElement).display==='none';document.body.classList.remove('actions-autrui');return c})()};h.hp=avant;render();return v});
  dit(r.pilules===2&&r.billes===r.attendues&&r.places===r.placesMax&&r.gros5&&r.ecart&&r.carte&&r.dedans&&r.cachee&&r.gros===2&&r.talents&&r.support&&r.libres&&r.coins&&r.colonne&&r.onglets&&r.anneau,'manette : l’Attaque sur le gros rond, quatre ronds autour sans se toucher, la carte prise dessous, états au-dessus, Inventaire et Talents, le journal au-dessus d’elle ; cachée pour les actions d’un autre',JSON.stringify(r));
  dit(r.jeton&&r.caches&&r.token&&r.barre,'Table : combattants en simples jetons de la carte, piste de dés et fiche cachées, le sélectionné dans la barre d’action',JSON.stringify(r))}
 {const r=await p.evaluate(()=>{showPage('accueil');const B=document.getElementById('accueil-actifs'),n=()=>B.querySelectorAll('.accueil-carte').length,v={tous:n()},t=document.getElementById('accueil-tri'),c=document.getElementById('accueil-cherche'),cherche=x=>{c.value=x;c.dispatchEvent(new Event('input'));return n()};
   t.value='nom';t.dispatchEvent(new Event('change'));const noms=[...B.querySelectorAll('strong')].map(x=>x.textContent);v.nom=noms.join()===[...noms].sort((a,b)=>a.localeCompare(b,'fr')).join();t.value='classe';t.dispatchEvent(new Event('change'));const cl=[...B.querySelectorAll('.accueil-classe')].map(x=>x.textContent);v.classe=cl.join()===[...cl].sort((a,b)=>a.localeCompare(b,'fr')).join();
   v.cherche=cherche(actors.find(x=>x.hero).name.slice(0,3));v.aucun=cherche('zzzz');cherche('');v.tuiles=document.querySelectorAll('.accueil-tuile').length;v.ordre=[...document.querySelectorAll('.accueil-tuile')].map(x=>x.textContent).join()===[...document.querySelectorAll('header>nav.tabs>button[data-page]')].map(x=>x.textContent).slice(1).join();v.sansMJ=![...B.querySelectorAll('small')].some(x=>x.textContent==='MJ');v.version=document.querySelector('.brand .ver').offsetWidth>0;
   B.querySelector('.accueil-carte').click();v.fiche=arbresDialog.open&&fichePosee()&&document.body.classList.contains('page-heroes');showPage('accueil');v.quittee=!arbresDialog.open;document.querySelectorAll('.accueil-tuile')[1].click();v.page=document.body.classList.contains('page-maps');
   // Les rubriques derrière « ••• » : le panneau s'ouvre, un choix y mène et le referme.
   const P=document.getElementById('autres-rubriques');document.getElementById('plus').click();v.ouvert=P.matches(':popover-open');P.querySelector('[data-page=domaine]').click();v.domaine=document.body.classList.contains('page-domaine')&&!P.matches(':popover-open');
   v.outils=['conversion-ouvre','open-share','open-live'].every(id=>P.contains(document.getElementById(id)));showPage('table');return v});
  dit(r.tous>0&&r.nom&&r.classe&&r.cherche>=1&&r.cherche<=r.tous&&r.aucun===0&&r.tuiles===7&&r.ordre&&r.sansMJ&&r.version&&r.fiche&&r.page&&r.ouvert&&r.domaine&&r.outils,'Accueil à la maquette : tri, recherche, fiche au clic, accès rapides ; les autres rubriques derrière « ••• »',JSON.stringify(r))}

 // v1.636 : les Règles — la section choisie s'allume et vient en tête, la recherche ne laisse que ce qui porte le mot ; Statistiques à la taille du texte.
 {const r=await p.evaluate(async()=>{showPage('regles');const P=document.getElementById('regles-page'),l=[...P.querySelectorAll('.livre-ligne')],c=document.getElementById('regles-recherche'),v={n:l.length,sections:P.querySelectorAll('.rg-section').length};
   l.at(-1).click();await new Promise(f=>setTimeout(f,300));v.lue=l.at(-1).classList.contains('on')&&P.querySelectorAll('.livre-ligne.on').length===1;
   c.value='CRITIQUE';c.dispatchEvent(new Event('input'));const vues=[...P.querySelectorAll('.rg-section:not([hidden])')];v.trouve=vues.length>0&&vues.length<v.sections&&vues.every(s=>/critique/i.test(s.textContent))&&vues.length===l.filter(x=>!x.hidden).length;
   c.value='zzzz';c.dispatchEvent(new Event('input'));v.vide=!P.querySelector('.rg-section:not([hidden])')&&!P.querySelector('.livre-corps>.rg-intro').hidden;c.value='';c.dispatchEvent(new Event('input'));v.tout=!P.querySelector('.rg-section [hidden],.rg-section[hidden]');
   showPage('heroes');[...document.querySelectorAll('#arbres .vit-onglet')].find(b=>b.textContent.includes('Statistiques')).click();const s=document.querySelector('.vie-ligne span');v.stats=s?parseFloat(getComputedStyle(s).fontSize):0;v.zoom=document.querySelector('.vie-stats').style.zoom;showPage('table');return v});
  dit(r.n>10&&r.n===r.sections&&r.lue&&r.trouve&&r.vide&&r.tout&&r.stats>=16&&!r.zoom,'Règles en livre : sommaire, recherche ; Statistiques lisibles',JSON.stringify(r))}

 // v1.640 : les Talents en livre — comme l'Armurerie, et la banque des effets que la recherche filtre ; la bande d'un adversaire à la couleur de son type.
 {const r=await p.evaluate(()=>{const v={},$=s=>document.querySelector('#talent'+s),$$=s=>[...document.querySelectorAll('#talent'+s)],ouvert=()=>[...document.querySelectorAll('dialog[open]')].pop(),cherche=x=>{const c=$('-search');c.value=x;c.dispatchEvent(new Event('input'))};
   showPage('talents');const cartes=$$('-cols .cat-carte'),nomDe=c=>c.querySelector('.nom-carte').textContent,nom=()=>$('-fiche h2').textContent,ligne=n=>$$('-cats .livre-ligne').find(b=>b.firstChild.textContent===n);
   v.tout=cartes.length>3&&+$('-compte').textContent===cartes.length&&+ligne('Tout afficher').lastChild.textContent===cartes.length&&nom()===nomDe(cartes[0]);
   cartes[2].firstChild.click();v.choix=nom()===nomDe(cartes[2])&&$$('-cols .choisi').length===1&&!ouvert();
   cartes[2].firstChild.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));const d=ouvert();v.edite=!!d;if(d)d.close();
   ligne('Espèces').click();v.especes=$$('-cols .cat-carte').length===+ligne('Espèces').lastChild.textContent&&$$('-cols .cat-col').length>5;
   ligne('Banque des effets').click();const vus=()=>[...document.querySelectorAll('#biblio-effets tr.effet-ligne')].filter(x=>x.offsetParent).length,n=vus();cherche('mortelle');v.banque=n>50&&vus()>0&&vus()<n&&!$('-fiche').offsetParent;
   cherche('zzzz');ligne('Tout afficher').click();v.vide=!$$('-cols .cat-carte').length;cherche('');v.rendu=$$('-cols .cat-carte').length===cartes.length;
   showPage('table');const a=actors.find(x=>!x.hero&&!x.pnj),avant=a.type,teinte=ty=>{a.type=ty;const l=ligneGroupe(a);l.classList.remove('actif');document.getElementById('groupe-adverses').append(l);const t=getComputedStyle(l).backgroundImage;l.remove();return t};
   v.types=new Set(['standard','alpha','solitaire','boss'].map(teinte)).size===4;a.type=avant;render();return v});
  dit(Object.values(r).every(Boolean),'Talents en livre : fiche au clic, éditeur au double clic, espèces, banque des effets ; adversaires à la couleur de leur type',JSON.stringify(r))}

 // v1.638 : Armurerie et Bestiaire en livre — la première vignette a sa fiche, un clic en change, un double clic ouvre l'éditeur ; une catégorie, la recherche, « en masse ».
 {const r=await p.evaluate(()=>{const v={},ouvert=()=>[...document.querySelectorAll('dialog[open]')].pop();for(const page of ['armory','bestiary']){showPage(page);const $=s=>document.querySelector('#'+page+s),$$=s=>[...document.querySelectorAll('#'+page+s)],o=v[page]={};
    const cartes=$$('-cols .cat-carte'),nomDe=c=>c.querySelector('.nom-carte').textContent,nom=()=>$('-fiche h2').textContent,compte=()=>+$('-cats .livre-ligne.on b').textContent;
    o.tout=cartes.length>3&&compte()===cartes.length&&+$('-compte').textContent===cartes.length&&nom()===nomDe(cartes[0]);
    cartes[2].firstChild.click();o.choix=nom()===nomDe(cartes[2])&&$$('-cols .choisi').length===1&&!ouvert();
    cartes[2].firstChild.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));const d=ouvert();o.edite=!!d;if(d)d.close();
    $$('-cats .livre-ligne').slice(1).find(b=>+b.lastChild.textContent>0).click();o.cat=$$('-cols .cat-carte').length===compte()&&compte()<cartes.length;$$('-cats .livre-ligne')[0].click();
    const c=$('-search');c.value='zzzz';c.dispatchEvent(new Event('input'));o.vide=!$$('-cols .cat-carte').length&&!$('-fiche').offsetParent;c.value='';c.dispatchEvent(new Event('input'));
    $('-masse').click();o.masse=!!$('-cols table')&&!$('-fiche').offsetParent;$('-masse').click();o.rendu=!!$('-fiche').offsetParent&&$$('-cols .cat-carte').length===cartes.length}
   showPage('table');return v});
  dit(Object.values(r).every(o=>Object.values(o).every(Boolean)),'Armurerie et Bestiaire en livre : fiche au clic, éditeur au double clic, catégories, recherche, en masse',JSON.stringify(r))}

 // v1.639 : la Forge, une page — le tirage ne s'enregistre qu'appliqué ; un affixe se crée, se retouche, se duplique, se supprime ; la recherche ; le générateur et la pièce sur mesure ; pas pour un joueur.
 {const r=await p.evaluate(()=>{const v={},garde=structuredClone([catalog.affixes,catalog.forge]),$=s=>document.querySelector('#forge-page '+s),$$=s=>[...document.querySelectorAll('#forge-page '+s)],saisit=(i,x)=>{i.value=x;i.dispatchEvent(new Event('input',{bubbles:true}))};
   document.querySelector('#autres-rubriques [data-page=forge]').click();v.page=document.body.classList.contains('page-forge')&&+$('#forge-compte').textContent===catalog.affixes.length;
   saisit($('.forge-chance input'),'40');saisit($$('.forge-part input')[0],'0');v.attend=catalog.forge.chance===garde[1].chance&&$('.forge-part b').textContent==='0 %';
   $('#forge-tirage .forge-boutons button').click();v.applique=catalog.forge.chance===40&&catalog.forge.repartition[0]===0;
   $('#forge-ajout').click();let f=$('#affixe-form').elements;f.effet.value='mouvement';f.mode.value='fixe';f.place.value='prefixe';saisit(f.nom,'zélé');v.apercu=/zélée?$/.test($('.forge-apercu-affixe b').textContent)&&f.nomF.placeholder==='zélée';
   $$('input[data-parent=armure]')[0].click();$('#affixe-form').requestSubmit();const n=catalog.affixes.at(-1);v.cree=n.nom==='zélé'&&n.effet==='mouvement'&&n.familles.join()==='armure'&&$('.forge-affixe.choisi b').textContent==='zélé'&&!$('#affixe-suppr').hidden;
   f=$('#affixe-form').elements;saisit(f.poids,'33');$('#affixe-form').requestSubmit();v.retouche=catalog.affixes.find(a=>a.id===n.id).poids===33&&catalog.affixes.length===garde[0].length+1;
   $('#affixe-double').click();v.double=catalog.affixes.length===garde[0].length+2&&$('[name=nom]').value==='zélé (copie)';$('#affixe-suppr').click();v.supprime=catalog.affixes.length===garde[0].length+1;
   saisit($('#forge-cherche'),'ZELE');v.cherche=$$('.forge-affixe').length===1;saisit($('#forge-cherche'),'');
   $('#forge-generateur').click();v.generateur=!!$('#forge-fiche .forge-reglages');$('#forge-mesure').click();v.mesure=!!$('#forge-fiche .forge-mesure');
   $('.forge-affixe').click();v.retour=!!$('#affixe-form');[catalog.affixes,catalog.forge]=garde;
   $('#forge-retour').click();v.armurerie=document.body.classList.contains('page-armory');showPage('table');const avant=view;view='player';showPage('forge');v.joueur=!document.body.classList.contains('page-forge');view=avant;showPage('table');return v});
  dit(Object.values(r).every(Boolean),'La Forge, une page : tirage, affixes, recherche, générateur, sur mesure',JSON.stringify(r))}

 /* ---------- 4. Chaque onglet s'ouvre ---------- */
 etape='Onglets';console.log(etape);
 const onglets=await p.evaluate(async()=>{const vus=[];for(const [k] of ONGLETS){showPage(k);await new Promise(r=>setTimeout(r,180));vus.push(k)}showPage('table');return vus});
 dit(onglets.length>=10,onglets.length+' onglets ouverts tour à tour');

 /* ---------- 5. La partie s'enregistre et se relit telle quelle ---------- */
 etape='Sauvegarde';console.log(etape);
 const e1=await empreinte(p);await enregistre(p);await p.close();
 p=await ouvre();const e2=await empreinte(p);
 {const a=JSON.parse(e1),b=JSON.parse(e2),diff=Object.keys(a).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k]));
  dit(!diff.length,'la partie relue après fermeture est identique',diff.map(k=>k+' : '+JSON.stringify(a[k]).slice(0,160)+' ≠ '+JSON.stringify(b[k]).slice(0,160)).join(' | '))}
 {const k=await base(p),r=await lis(p,'session');
  dit(!!r&&r.leger&&r.imagesDedans===0&&r.refs>0&&k.some(c=>c.startsWith('img:')),'la partie enregistrée est légère, ses images rangées à part',r?r.octets+' octets, '+r.refs+' références, '+k.filter(c=>c.startsWith('img:')).length+' images':'rien')}
 // L'export en fichier se relit lui aussi, images dedans.
 dit(await p.evaluate(()=>{const t=JSON.stringify(sauvegardeGlobale()),l=lisSauvegardeGlobale(t,'essai.json');return !!l&&l.actors.length===actors.length&&l.maps.length===maps.length&&!t.includes('amertume-locale:')&&l.maps.every((m,i)=>m.image===maps[i].image)}),'la sauvegarde en fichier se relit, images comprises');

 /* ---------- 6. Une partie enregistrée par une version d'avant (une seule clé « session », images dedans) ---------- */
 etape='Partie d’une version d’avant';console.log(etape);
 await p.evaluate(()=>new Promise((ok,ko)=>{const s=structuredClone(snapshot());s.title='Partie d’avant';s.maps.push({...structuredClone(s.maps[s.maps.length-1]),id:crypto.randomUUID(),name:'Vieille carte',image:(()=>{const c=document.createElement('canvas');c.width=800;c.height=450;const g=c.getContext('2d'),d=g.createImageData(800,450);for(let i=0;i<d.data.length;i+=4){const v=90+(Math.random()*120|0);d.data[i]=v;d.data[i+1]=v*.8;d.data[i+2]=v*.7;d.data[i+3]=255}g.putImageData(d,0,0);return c.toDataURL('image/webp',.8)})()});
  const r=indexedDB.open('amertume_online_v007');r.onsuccess=()=>{const b=r.result,tx=b.transaction('state','readwrite'),st=tx.objectStore('state');
   // Tout ce que les versions récentes ont pu écrire est ôté : il ne reste que l'ancienne forme.
   const k=st.getAllKeys();k.onsuccess=()=>{k.result.forEach(c=>{if(c!=='session')st.delete(c)});st.put(s,'session')};
   tx.oncomplete=()=>{b.close();window.__avant=JSON.stringify([s.title,s.maps.map(m=>[m.id,m.image?m.image.length:0]),s.actors.length]);ok()};tx.onerror=()=>ko(tx.error)};r.onerror=()=>ko(r.error)}));
 const attendu=await p.evaluate(()=>window.__avant);
 // La page est fermée sans enregistrer : la relecture qui suit part bien de l'ancienne forme.
 await p.evaluate(()=>{ongletPerime=true});await p.close();
 p=await ouvre();
 const relu=await p.evaluate(()=>{const s=snapshot();return JSON.stringify([s.title,s.maps.map(m=>[m.id,m.image?m.image.length:0]),s.actors.length])});
 dit(relu===attendu,'elle s’ouvre telle qu’elle était',relu===attendu?'':'attendu '+attendu.slice(0,200)+' … lu '+relu.slice(0,200));
 const e3=await empreinte(p);await p.evaluate(()=>{actors[0].name=actors[0].name+' ';render()});await enregistre(p);await p.close();
 p=await ouvre();const e4=await empreinte(p);
 dit(e4.replace(/ "/,'"')===e3||JSON.parse(e4).cartes+''===JSON.parse(e3).cartes+'','puis s’enregistre et se relit avec ses cartes et leurs images');
 {const av=await lis(p,'session:avant-images'),se=await lis(p,'session');
  dit(!!av&&!av.leger&&av.imagesDedans>=2&&av.titre==='Partie d’avant','la partie d’avant est gardée entière, de côté',av?av.imagesDedans+' images dedans':'absente');
  dit(!!se&&se.leger&&se.imagesDedans===0,'et la partie courante est passée à la forme légère')}

 /* ---------- 7. Une image introuvable ne casse rien, et revient si on la rend ---------- */
 etape='Image introuvable';console.log(etape);
 const perdue=await p.evaluate(()=>new Promise(ok=>{const tx=db.transaction('state','readwrite'),st=tx.objectStore('state'),k=st.getAllKeys();
  k.onsuccess=()=>{const c='img:'+cleImage(maps[maps.length-1].image);const g=st.get(c);g.onsuccess=()=>{window.__img=[c,g.result];st.put({cle:c,image:g.result},'essai:image-otee');st.delete(c)};tx.oncomplete=()=>ok(c)}}));
 await p.evaluate(()=>{ongletPerime=true});await p.close();p=await ouvre();
 {const r=await p.evaluate(()=>({cartes:maps.length,refs:maps.filter(m=>typeof m.image==='string'&&m.image.startsWith('amertume-locale:')).length,images:maps.filter(m=>typeof m.image==='string'&&m.image.startsWith('data:image/')).length,acteurs:actors.length}));
  dit(r.acteurs>0&&r.refs===1&&r.images===r.cartes-1,'la partie s’ouvre, seule la carte touchée est sans image',JSON.stringify(r))}
 await p.evaluate(()=>{actors[0].name=actors[0].name.trim()+' !';render()});await enregistre(p);
 {const se=await lis(p,'session');dit(!!se&&se.leger&&se.nom0.endsWith('!'),'elle s’enregistre encore, la référence gardée')}
 await p.evaluate(()=>new Promise(ok=>{const tx=db.transaction('state','readwrite'),st=tx.objectStore('state'),g=st.get('essai:image-otee');g.onsuccess=()=>{st.put(g.result.image,g.result.cle);st.delete('essai:image-otee')};tx.oncomplete=ok}));
 await p.evaluate(()=>{ongletPerime=true});await p.close();p=await ouvre();
 dit(await p.evaluate(()=>maps.every(m=>!m.image||m.image.startsWith('data:image/'))),'l’image rendue, la carte la retrouve');

 /* ---------- 8. Si la forme légère échoue, la partie s'enregistre entière, comme avant ---------- */
 etape='Repli';console.log(etape);
 await p.evaluate(()=>{window.__ap=allegePartie;allegePartie=()=>{throw Error('panne d’essai')};actors[0].name='Repli';render()});await enregistre(p);
 {const se=await lis(p,'session');dit(!!se&&!se.leger&&se.imagesDedans>=2&&se.nom0==='Repli','l’enregistrement se replie sur la forme entière',se?JSON.stringify(se).slice(0,160):'rien')}
 await p.evaluate(()=>{ongletPerime=true});await p.close();p=await ouvre();
 dit(await p.evaluate(()=>actors[0].name==='Repli'&&maps.every(m=>!m.image||m.image.startsWith('data:image/'))),'et se relit');
 await p.evaluate(()=>{render()});await enregistre(p);
 {const se=await lis(p,'session');dit(!!se&&se.leger,'puis repasse à la forme légère')}

 /* ---------- 9. Les copies datées : la veille est gardée, cinq au plus, et se reprend ---------- */
 etape='Copies datées';console.log(etape);
 const hier=await p.evaluate(()=>new Promise(ok=>{const tx=db.transaction('state','readwrite'),st=tx.objectStore('state'),g=st.get('session');
  g.onsuccess=()=>{const s=g.result,j=86400000;s.enregistreLe=Date.now()-j;st.put(s,'session');
   // Six copies plus anciennes : il ne doit en rester que cinq en tout après l'enregistrement du jour.
   for(let i=2;i<=7;i++){const c=structuredClone(s);c.enregistreLe=Date.now()-i*j;st.put(c,'copie:'+jourDe(c.enregistreLe))}
   window.__hier=jourDe(s.enregistreLe)};tx.oncomplete=()=>ok(window.__hier)}));
 await p.evaluate(()=>{ongletPerime=true});await p.close();p=await ouvre();
 const nomHier=await p.evaluate(()=>actors[0].name);
 await p.evaluate(()=>{actors[0].name='Aujourd’hui';render()});await enregistre(p);
 {const k=(await base(p)).filter(c=>/^copie:\d{4}-/.test(c)).sort(),c=await lis(p,'copie:'+hier);
  dit(k.length===5&&k.includes('copie:'+hier),'la veille a sa copie, les cinq dernières sont gardées',k.join(' '));
  dit(!!c&&c.leger&&c.nom0===nomHier,'la copie porte la partie telle qu’elle était la veille')}
 {const l=await p.evaluate(()=>new Promise(ok=>listeCopies(ok)));
  dit(l.length>=6&&l[0].quand>=l[1].quand&&l.some(x=>x.genre==='avant-images')&&l.every(x=>typeof x.resume==='string'&&x.resume.length>0),'la liste des copies se lit, la plus récente d’abord',l.map(x=>x.cle).join(' '))}
 {const r=await p.evaluate(h=>new Promise(ok=>reprendCopie('copie:'+h,(fait,texte)=>setTimeout(()=>ok({fait,texte,nom:actors[0].name,images:maps.every(m=>!m.image||m.image.startsWith('data:image/'))}),500))),hier);
  dit(r.fait&&r.nom===nomHier&&r.images,'reprendre la copie de la veille remet la partie, images comprises',JSON.stringify(r));
  const av=await lis(p,'copie:avant-reprise');dit(!!av&&av.nom0==='Aujourd’hui','et ce qui était enregistré juste avant est gardé')}

 /* ---------- 10. Le Diagnostic des Paramètres : il mesure, liste les copies, fait le ménage sur demande ---------- */
 etape='Diagnostic';console.log(etape);
 await p.evaluate(()=>new Promise(ok=>{const tx=db.transaction('state','readwrite');tx.objectStore('state').put('data:image/webp;base64,'+'A'.repeat(40000),'img:essai-orpheline');tx.oncomplete=ok}));
 await p.evaluate(()=>{for(let i=0;i<5;i++)render();signaleErreur('Erreur d’essai','essai');showPage('settings')});
 await p.click('#diag-lancer');await p.waitForFunction(()=>document.querySelectorAll('#diag-lignes .reglage').length>=5,{timeout:8000}).catch(()=>{});
 {const r=await p.evaluate(()=>({lignes:[...document.querySelectorAll('#diag-lignes .reglage')].map(l=>l.querySelector('strong').textContent+' : '+l.querySelector('p').textContent),
   copies:document.querySelectorAll('#diag-copies .reglage').length,visible:!document.getElementById('bloc-diagnostic').hidden,erreurs:document.getElementById('diag-erreurs').textContent}));
  dit(r.visible&&r.lignes.length>=6,'« Mesurer » remplit les lignes du Diagnostic',r.lignes.length+' lignes');
  dit(r.lignes.some(l=>/^Rendu de la table : Médiane [\d,]+ ms/.test(l)),'les rendus sont chronométrés',r.lignes.find(l=>l.startsWith('Rendu'))||'');
  dit(r.lignes.some(l=>/^Enregistrement : Le dernier à .* forme légère/.test(l)),'le dernier enregistrement se lit',r.lignes.find(l=>l.startsWith('Enregistrement'))||'');
  dit(r.lignes.some(l=>/^Images qui ne servent plus : 1 sur /.test(l)),'l’image qui ne sert plus est comptée',r.lignes.find(l=>l.startsWith('Images'))||'');
  dit(r.lignes.some(l=>/^Contenu publié : \d+ cartes? sur 60, \d+ fiches? sur 500/.test(l)),'le contenu publié est mesuré face à ses limites',r.lignes.find(l=>l.startsWith('Contenu'))||'');
  dit(r.copies>=6,'les copies de la partie sont listées',r.copies+' copies');
  dit(r.erreurs.includes('Erreur d’essai'),'une erreur signalée se lit dans les Paramètres')}
 {const avant=(await base(p)).filter(c=>c.startsWith('img:'));
  await p.evaluate(()=>{[...document.querySelectorAll('#diag-lignes .reglage button')].find(b=>b.textContent==='Nettoyer').click()});
  await p.waitForFunction(()=>[...document.querySelectorAll('#diag-lignes .reglage p')].some(x=>x.textContent.startsWith('Aucune sur')),{timeout:8000}).catch(()=>{});
  const apres=(await base(p)).filter(c=>c.startsWith('img:'));
  dit(avant.length-apres.length===1&&!apres.includes('img:essai-orpheline'),'« Nettoyer » n’ôte que l’image qui ne sert plus',avant.length+' → '+apres.length);
  dit(await p.evaluate(()=>maps.every(m=>!m.image||m.image.startsWith('data:image/'))),'les images de la partie sont intactes')}
 await p.evaluate(()=>{ongletPerime=true});await p.close();p=await ouvre();
 dit(await p.evaluate(()=>maps.length>0&&maps.every(m=>!m.image||m.image.startsWith('data:image/'))&&erreursVues.some(e=>e.m==='Erreur d’essai')),'après réouverture : images et journal des erreurs sont là');
 etape='La Table';console.log(etape);
 // La fiche ouverte de la Table, la fiche d'une créature.
 {const r=await p.evaluate(async()=>{const h=actors.filter(a=>a.hero&&!a.horsCarte&&alive(a)),e=actors.find(a=>!a.hero&&!a.pnj&&!duCoteTroupe(a)),a=h[0],v={},se=selected;if(!a||!e)return {absent:true};
   showPage('table');openInventaire(a);const f=document.getElementById('heros-fiche');v.fenetre=fenetreFiche.open&&f.parentElement===fenetreFiche&&fichePosee()&&arbresOnglet==='inventaire'&&!!f.querySelector('.inv-schema');
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));v.ferme=!fenetreFiche.open&&!arbresDialog.open&&f.parentElement===document.getElementById('heroes-page');
   const x=ficheModele(catalog.monsters.find(m=>(m.attacks||[]).length)||catalog.monsters[0]).map(e=>e.textContent).join(' ');v.fiche=/PV\d/.test(x)&&/XP\d/.test(x)&&!/Référence|Catégorie/.test(x);
   if(placementEnCours)annulerPlacement();selected=se;render();return v});
  dit(r.absent||Object.values(r).every(Boolean),'la fiche à jour depuis la Table ; la créature en lignes',JSON.stringify(r))}
 // Le bouton des statistiques, dans la rangée des utilitaires : doré à la fin d'un combat, éteint une fois ouvert, retiré au combat suivant.
 {const r=await p.evaluate(()=>{const b=document.getElementById('bouton-stats-combat'),v={},m0=mode;showPage('table');mode='exploration';dernierBilan=null;majStatsCombat();v.avant=b.hidden;
   log('⚔ Fin du combat.',{bilan:{liste:[{id:'x',nom:'Essai',camp:'troupe',inf:3}]}});v.montre=!b.hidden&&b.getBoundingClientRect().width>0&&b.getAttribute('aria-label')==='Statistiques du combat'&&!!b.querySelector('svg,img');
   v.rangee=!!b.closest('#attack-row');v.dore=b.classList.contains('debut-combat');b.click();const S=document.getElementById('stats-page'),vu=()=>!!S.offsetParent;v.ouvre=vu()&&S.querySelectorAll('.stats-camp').length===1&&S.querySelector('.stats-cote').textContent.includes('Essai · 3 dégâts infligés');
   v.onglet=document.querySelector('button.on[data-page]').dataset.page==='table'&&localStorage.getItem('amertume-page')!=='stats';document.getElementById('stats-retour').click();v.retour=!vu()&&!!document.querySelector('main.layout').offsetParent;
   view='joueur';try{ouvrirStatsCombat({liste:[]});majOnglets();v.joueur=vu()}finally{view='mj';document.querySelector('button[data-page=table]').click();v.parOnglet=!vu()}v.eteint=!b.hidden&&!b.classList.contains('debut-combat');
   mode='combat';majStatsCombat();v.combat=b.hidden;mode=m0;dernierBilan=null;majStatsCombat();return v});
  dit(Object.values(r).every(Boolean),'« Statistiques du combat » : bouton de la rangée, doré jusqu’au clic, du combat fini au suivant',JSON.stringify(r))}
 // v1.600 : « Importer d’AAO » — sans sa base, rien ne bouge et elle n'est pas créée ; avec, une copie d'abord, puis le mélange.
 {const r=await p.evaluate(async()=>{const v={},bases=async()=>(await indexedDB.databases()).some(x=>x.name==='aao_v1'),texte=()=>JSON.stringify(catalog.talents),t0=texte();showPage('talents');renderTalents();
   v.vide=await litTalentsAAO()===null&&!await bases();await importeAAO();v.rien=texte()===t0&&!await bases();
   const sien=structuredClone(catalog.talents),t=sien.find(x=>talentTire(x)&&!estAmelioration(x)&&x.type==='act');t.effects='Texte d’AAO';t.niveauTirage=5;sien.push({id:'aao-essai',type:'ame',famille:t.famille,name:'Venue d’AAO',effects:'Pendant 3 secondes de plus.',rarete:'rare',chemin:{de:t.id}});
   const b=await new Promise((ok,ko)=>{const q=indexedDB.open('aao_v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('state');q.onsuccess=()=>ok(q.result);q.onerror=ko});
   await new Promise(ok=>{const tx=b.transaction('state','readwrite');tx.objectStore('state').put({catalog:{talents:sien,planches:[]}},'session');tx.oncomplete=ok});b.close();
   const mien=talent(t.id).effects;await importeAAO();const m=talent(t.id),d=document.getElementById('import-aao')||[...document.querySelectorAll('dialog')].find(x=>x.open);
   v.niveau=m.niveauTirage===5&&m.effects===mien;v.neuve=!!talent('aao-essai')&&talent('aao-essai').rarete==='rare';v.relire=!!d&&d.open&&d.textContent.includes('Venue d’AAO');if(d)d.close();
   const k=await new Promise(ok=>{const g=db.transaction('state').objectStore('state').get('copie:avant-aao');g.onsuccess=()=>ok(g.result)});v.copie=!!k&&k.catalog.talents.length>0&&!JSON.stringify(k.catalog.talents).includes('aao-essai');
   v.liste=(await new Promise(ok=>listeCopies(ok))).some(x=>x.genre==='avant-aao');indexedDB.deleteDatabase('aao_v1');return v});
  dit(Object.values(r).every(Boolean),'v1.600 : importer d’AAO, une copie avant, les textes à relire',JSON.stringify(r))}
 // Les réactions partent seules, sans clic ni fenêtre, une fois par tour ; endormi, on ne réagit pas. Dernier essai de la page : il laisse la table à lui.
 {await p.evaluate(()=>{showPage('table');if(placementEnCours)annulerPlacement();const H=actors.filter(x=>x.hero&&!x.horsCarte).slice(0,2),E=actors.find(x=>!x.hero&&!x.orbeStatique&&!x.horsCarte);actors.splice(0,actors.length,...H,E);window.RE={H,E};
   recalculerPV=()=>false;walls=()=>[];for(const k of ['revanche','vengeance','repli','traction','bondissement','pasdecote','intervention','bouclierfeu','orbes','ancresol'])catalog.talents.push({id:'re-'+k,name:TALENTS_CODES[k].nom,type:'reac',effet:k,effects:''});
   if(!enCombat())basculerMode('combat');
   // Les deux premiers dés de chaque coup font 5, les autres 1.
   let n=0;const f0=frappeSeule;frappeSeule=function(...x){n=0;RE.coups.push(x[0]===E?'E':'H');return f0.apply(this,x)};d6=()=>n++<2?5:1;
   RE.pose=(loin,porteur,...k)=>{round++;RE.coups=[];RE.dits=[];[...H,E].forEach(a=>{a.hp=a.max=60;a.def=0;a.states=[];a.talents=[];a.rosace=[];a.talentsJoues=[];delete a.recharges;a.orbes=0;a.vu=true;a.hidden=false;a.revealed=true;a.garde=null;a.mvtBonus=0;REACTIONS&&Object.keys(REACTIONS).forEach(c=>delete a[c])});
    porteur.talents=k.map(x=>'re-'+x);porteur.rosace=[...porteur.talents];const s=mapSize();E.x=40;E.y=60;H[1].x=28;H[1].y=60;H[0].x=loin?52:40+100*(contactRadius(tokenOf(E))+tokenOf(H[0])/2-4)/s.width;H[0].y=60;
    E.weapons=[];E.attacks=[{name:'Coup',dice:{white:2},range:loin?'distance':'contact',targets:'one'}];E.activeAttack=0;render()};
   {const l0=log;log=(t,...x)=>{RE.dits.push(String(t));return l0(t,...x)}}
   RE.coup=(a,b)=>{selected=actors.indexOf(a);attack({vises:[actors.indexOf(b)],libre:true,sansAction:true,horsCadence:true})};
   RE.contact=()=>contactsDe(H[0]).includes(E)});
  const fenetre=()=>p.evaluate(()=>!document.querySelector('.choix-intervention,.bulle-reaction')),attend=f=>p.waitForFunction(f,null,{timeout:6000}).then(()=>true,()=>false),r={};
  await p.evaluate(()=>{RE.pose(false,RE.H[0],'vengeance');RE.coup(RE.E,RE.H[0])});r.vengeance=await attend('RE.coups.join("")==="EH"');
  await p.evaluate(()=>RE.coup(RE.E,RE.H[0]));await p.waitForTimeout(900);r.uneFois=await p.evaluate(()=>RE.coups.join('')==='EHE');
  await p.evaluate(()=>{RE.pose(false,RE.E,'vengeance');RE.E.vengeance={de:RE.H[0].id,tour:round};reactionsAuto()});r.adversaire=await attend('RE.coups.includes("E")');
  for(const k of ['bondissement','traction']){await p.evaluate(k=>{RE.pose(true,RE.H[0],k);RE.coup(RE.E,RE.H[0])},k);r[k]=await attend('RE.contact()')}
  await p.evaluate(()=>{RE.pose(true,RE.H[0],'revanche');RE.H[0].revanche={de:RE.E.id,tour:round};reactionsAuto();tourSuivant()});r.revanche=await attend('RE.contact()');
  await p.evaluate(()=>{RE.pose(true,RE.H[0],'revanche');setState(RE.H[0],'Sommeil',true);RE.H[0].revanche={de:RE.E.id,tour:round};reactionsAuto()});await p.waitForTimeout(900);r.endormi=await p.evaluate(()=>!RE.dits.some(t=>/Revanche/.test(t)));
  await p.evaluate(()=>{RE.pose(false,RE.H[0],'repli');RE.coup(RE.E,RE.H[0])});r.repli=await attend('RE.dits.some(t=>/Repli/.test(t))');
  await p.evaluate(()=>{RE.pose(false,RE.H[0],'pasdecote');RE.coup(RE.E,RE.H[0])});r.pasDeCote=await attend('RE.dits.some(t=>/Pas de Côté/.test(t))&&RE.H[0].hp===60');
  await p.evaluate(()=>{RE.pose(false,RE.H[0],'bouclierfeu','orbes');RE.coup(RE.E,RE.H[0])});r.bouclier=await attend('RE.E.states.includes("Feu")');
  await p.evaluate(()=>{RE.pose(false,RE.H[1],'intervention');RE.H[1].garde=RE.H[0].id;setState(RE.H[0],'Gardé',true);RE.H[1].x=30;RE.coup(RE.E,RE.H[0])});r.intervention=await attend('RE.dits.some(t=>/Intervention/.test(t))');
  await p.evaluate(()=>{RE.pose(false,RE.H[0],'ancresol');infligeEtat(RE.H[0],'Au sol')});await p.waitForTimeout(300);r.ancre=await p.evaluate(()=>!hasState(RE.H[0],'Au sol'));
  // Le bouton de la réaction reste dans la barre, mais ne fait rien.
  r.bouton=await p.evaluate(()=>{RE.pose(true,RE.H[0],'revanche');selected=0;render();const b=document.querySelector('#attack-choices [data-talent="re-revanche"]');if(!b)return false;b.click();return !placementEnCours&&!RE.contact()});
  r.fenetre=await fenetre();
  dit(Object.values(r).every(Boolean),'les réactions partent toutes seules, une fois par tour',JSON.stringify(r))}
 await p.close();
}catch(e){soucis.push(etape+' : l’essai s’est arrêté — '+String(e.message).split('\n')[0])}
finally{await ctx.close().catch(()=>{});serveur.close();try{fs.rmSync(profil,{recursive:true,force:true})}catch(e){}}

const uniques=[...new Set(erreurs)];
if(uniques.length){console.log('Erreurs de page');uniques.forEach(e=>console.log('  ✗ '+e))}
if(soucis.length||uniques.length){console.error('✗ essai en navigateur : '+(soucis.length+uniques.length)+' souci(s)');soucis.forEach(s=>console.error('   '+s));process.exit(1)}
console.log('✓ essai en navigateur : tout passe');
