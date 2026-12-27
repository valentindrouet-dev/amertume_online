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
 let p=await ouvre();await p.evaluate(()=>localStorage.setItem('amertume-mj-appareil','1'));await p.close();p=await ouvre();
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
  if(rang>=0)await p.keyboard.press('Digit'+(rang+1));await p.waitForTimeout(150);await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());fermerBulle();render()});
  await p.focus('#journal-texte');await p.keyboard.press('Digit1');await p.keyboard.press('Digit2');await p.evaluate(()=>{document.getElementById('journal-texte').value='';document.activeElement.blur()});
  const clics=await p.evaluate(()=>window.__clics.join(','));
  // La ligne du haut rebâtie hors du rendu (autre combattant choisi, document reçu) garde ses chiffres.
  const rebatie=await p.evaluate(()=>new Promise(ok=>{renderAttackChoices();setTimeout(()=>ok(rondsDeLaBarre().map(b=>b.dataset.touche||'-').join('')),30)}));
  dit(/^1/.test(rebatie)&&!rebatie.includes('-'),'rebâtie hors du rendu, la ligne du haut garde ses chiffres',rebatie);
  // L'icône d'un filtre se choisit parmi celles du site ; sans choix, l'emoji.
  {const r=await p.evaluate(()=>{catalog.logosFiltres={tout:'weapon_cotte.png'};render();const b=document.querySelector('#journal-chat [data-filtre="tout"]');
    const avec=!!b.querySelector('img');catalog.logosFiltres={};render();return {avec,emoji:b.textContent,sans:!b.querySelector('img')&&b.textContent==='📜'}});
   dit(r.avec&&r.emoji==='📜'&&r.sans,'l’icône choisie remplace l’emoji d’un filtre, et l’emoji revient sans choix',JSON.stringify(r))}
  dit(/^1\d*\|0$/.test(barre),'seuls les ronds de la ligne du haut portent leur chiffre',barre);
  dit(rang>=0&&clics===String(rang+1),'la touche d’un rond du haut le joue, et rien ne part quand on écrit',(clics||'aucun clic')+' '+JSON.stringify({...avantTouche,rang}));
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
   plancheVfx('contondant',a,a,0);floatNumber(a,'−7','degats');volOrbe({x:45,y:50},a,'red','Gel');o.effets=[...document.querySelectorAll('#floaters .vfx,#floaters .orbe-vol')].map(x=>+(x.offsetWidth/tokenOf(a)).toFixed(1));await new Promise(ok=>setTimeout(ok,120));
   {const f=[...document.querySelectorAll('#floaters .floater')].find(x=>x.textContent.includes('7'));o.chiffre=f&&+(parseFloat(f.style.fontSize)/tokenOf(a)).toFixed(2)}document.getElementById('floaters').replaceChildren();
   o.centre=Math.hypot(e.left+e.width/2-(c.left+mapPanX+c.width/2*6),e.top+e.height/2-(c.top+mapPanY+c.height/2*6))<3;
   mapDraft=m;showPage('maps');renderCanvas();zoomC=6;applyCanvasZoom();const s=document.querySelector('.echelle-token').getBoundingClientRect(),q=document.querySelector('.echelle-grip').getBoundingClientRect(),W=document.getElementById('map-canvas').clientWidth;
   o.socle=+(s.width/(W*.8/100*6)).toFixed(2);o.poignee=Math.round(q.width);o.dehors=q.left>=s.right-1&&q.top>=s.bottom-1;
  }finally{zoomC=1;panCX=panCY=0;applyCanvasZoom();maps.splice(n0);currentMapId=id0;mapDraft=draft;[mapZoom,mapPanX,mapPanY]=vue;Object.assign(a,{x:g.x,y:g.y,horsCarte:g.h});showPage('table');render();applyMapZoom();saveMaps()}return o});
  dit(r.taille===1&&r.bord<.05&&r.centre,'Très grande carte : un petit token garde sa taille, sa place et un bord fin',JSON.stringify(r));
  dit(r.effets.length===2&&r.effets.every(x=>x<2.2)&&r.chiffre>.3&&r.chiffre<1,'… un effet d’attaque et un chiffre de dégâts restent à sa mesure',JSON.stringify(r));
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
  }finally{if(cadrageDialog.open)cadrageDialog.close();if(actorDialog.open)actorDialog.close();catalog=garde;actors.splice(0,actors.length,...avant);maps.splice(n0);mapDraft=draftCarte;renderCatalogPages();render();saveMaps()}return o});
  dit(r.plein==='cover'&&r.bouton&&r.haut.y===25&&r.haut.x===50&&r.bord.x===100&&r.bord.y===33.33&&r.pasEncore,'Ajuster un token : l’image remplit le rond ; glissée et zoomée, elle garde son centre et ses bords, et rien ne change avant d’enregistrer',JSON.stringify(r));
  dit(r.rond[0]>20&&r.rond[0]===r.rond[1]&&r.rond[1]===r.rond[2],'… dans « Ajouter un adversaire », sa vignette reste ronde',JSON.stringify(r.rond));
  dit(r.garde.every(x=>x===JSON.stringify(r.bord))&&r.relu===r.garde[0]&&r.image&&r.style.startsWith('scale(2)')&&r.style.includes('circle(25%')&&r.retour,'… le réglage gagne le Bestiaire, la table et les cartes, l’image reste la même ; « Recentrer » l’efface',JSON.stringify(r))}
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
  // v1.449 : l'arbre de talents en frise — l'initial au bout gauche de la ligne, les gros au-dessus, les moyens dessous, les améliorations en Marques sous leur talent.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero);if(!a)return {absent:true};const avant={classe:a.classe,talents:a.talents,espece:a.espece},n0=catalog.talents.length,T=[],b={famille:'Gardien',voie:'',effet:'',params:{},effects:'Essai.',couts:[2],paliers:{},prerequis:'',liens:[]};
    T.push({...b,id:'ef-init',name:'Initial',type:'mait',flottant:true});[1,10].forEach((g,i)=>{for(let k=0;k<2;k++){T.push({...b,id:'ef-g'+g+k,name:'G',type:'act',groupe:g,ordreArbre:k,pos:{x:k,y:i*3}});T.push({...b,id:'ef-m'+g+k,name:'M',type:'pass',groupe:g,ordreArbre:k,pos:{x:k+3,y:i*3}})}});
    T.push({...b,id:'ef-am',name:'Am',type:'ame',couts:[3],chemin:{de:'ef-init',dir:'s',rang:1}});catalog.talents.push(...T);a.classe='Gardien';a.espece='';a.talents=['ef-init','ef-am'];arbresOnglet='classe';openArbres(a);await new Promise(ok=>setTimeout(ok,200));
    const R=document.querySelector('#arbres .arbre-roue'),q=id=>{const e=document.querySelector('#arbres .arbre-roue>.arbre-noeud[data-id="'+id+'"] .arbre-rond');return e&&e.getBoundingClientRect()},I=q('ef-init'),G=q('ef-g10'),M=q('ef-m10'),o={};
    o.frise=!!R&&R.classList.contains('arbre-frise')&&R.classList.contains('frise-verticale');o.gauche=!!(I&&G&&M)&&I.bottom<G.top&&I.bottom<M.top;o.dessus=!!(I&&G)&&G.right<I.left+I.width/2;o.dessous=!!(I&&M)&&M.left>I.left+I.width/2;
    o.marque=!document.querySelector('#arbres .arbre-roue .sat-rangee');o.fleche=!!R&&!R.querySelector('.frise-fleche')&&R.querySelectorAll('.frise-accolade').length>=4;
    // v1.467 : la pastille du niveau de l'aventurier, sur la ligne (entre l'initial et le palier 10 pour un niveau 1 à 9).
    {const pn=R&&R.querySelector(':scope>.frise-niveau-a'),r=pn&&pn.getBoundingClientRect(),n=niveauPaliers(a);o.pastille=!!pn&&pn.textContent.includes(String(n))&&(n>=10||(r.top+r.height/2>I.bottom&&r.top<G.top))}
    arbresDialog.close();
    // v1.452 : un adversaire couvert ne frappe pas — un autre du camp du fuyard reste à son contact.
  // v1.451 : chez le MJ, + ajoute une place à la rangée, − retire la dernière vide, ✕ sort un talent de l'arbre.
    openArbresClasse('Gardien');await new Promise(ok=>setTimeout(ok,150));const pf0=JSON.stringify(catalog.placesFrise||{}),btn=()=>[...document.querySelectorAll('#arbres .frise-ajout')];o.mj=btn().length>=4&&!!document.querySelector('#arbres .frise-retire');
    // v1.467 : ni chevauchement entre talents, places et « + » ; un « + » à côté d'une pièce, sur sa rangée ; les ✕ sont sur la frise, cliquables (rien dessus).
    {const rr=[...document.querySelectorAll('#arbres .arbre-roue>.arbre-noeud .arbre-rond,#arbres .arbre-roue>.arbre-place-groupe,#arbres .arbre-roue>.frise-ajout')].map(x=>x.getBoundingClientRect()).filter(r=>r.width);
     o.chevauche=rr.some((a,i)=>rr.some((b,j)=>j>i&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1));
     const pl=[...document.querySelectorAll('#arbres .arbre-roue>.frise-ajout')].map(x=>x.getBoundingClientRect()),pi=[...document.querySelectorAll('#arbres .arbre-roue>.arbre-noeud .arbre-rond')].map(x=>x.getBoundingClientRect());
     o.aCote=pl.some(p=>pi.some(r=>Math.abs(r.top+r.height/2-p.top-p.height/2)<2&&Math.abs(r.left-p.left)>p.width));
     const X=[...document.querySelectorAll('#arbres .arbre-roue>.frise-retire')];o.xHors=X.length>0&&!document.querySelector('#arbres .arbre-noeud .frise-retire');
     o.xDessus=X.every(b=>{b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return t===b});if(o.chevauche||!o.aCote||!o.xHors||!o.xDessus||!o.pastille)o.plus=false}
    btn()[0].click();o.plus=o.plus!==false&&Object.values(catalog.placesFrise||{}).includes(3);const xv=document.querySelector('#arbres .arbre-roue>.frise-retire-place');if(xv)xv.click();o.moins=!!xv&&Object.values(catalog.placesFrise||{}).includes(2)&&!Object.values(catalog.placesFrise||{}).includes(3);
    const x=(()=>{const n=document.querySelector('#arbres .arbre-roue>.arbre-noeud[data-id="ef-g10"] .arbre-rond');if(!n)return null;const c=n.getBoundingClientRect();let m=null,d=1e9;
     n.closest('.arbre-roue').querySelectorAll(':scope>.frise-retire').forEach(b=>{const r=b.getBoundingClientRect(),dd=Math.hypot(r.left+r.width/2-c.right,r.top+r.height/2-c.top);if(dd<d){d=dd;m=b}});return d<c.width/3?m:null})();if(x)x.click();o.retire=!!(catalog.talents.find(t=>t.id==='ef-g10')||{}).horsArbre;
    // v1.453 : un palier s'ouvre au niveau ; la case générale « Talents libres ».
    o.niveau=palierOuvert({hero:true,xp:0},[])===1&&GROUPES_ARBRE.join()==='1,10,20'&&palierOuvert({hero:true,xp:seuilsXp()[9]||99999},[])===10;
    o.palierX=!document.querySelector('#arbres .frise-palier-x');
    arbresDialog.close();if(pf0==='{}')delete catalog.placesFrise;else catalog.placesFrise=JSON.parse(pf0);
    catalog.talents=catalog.talents.filter(t=>!(t&&(String(t.id).startsWith('ef-')||(estVide(t)&&t.famille==='Gardien'&&!catalog.talents.slice(0,n0).includes(t)))));Object.assign(a,avant);render();return o});
   dit(r.absent||(r.frise&&r.gauche&&r.dessus&&r.dessous&&r.marque&&r.fleche&&r.mj&&r.plus&&r.moins&&r.retire&&r.niveau&&r.palierX),'arbre de talents en frise, de haut en bas : initial en haut, gros à gauche, moyens à droite, plus de Marques sous les talents ; chez le MJ, place +, ✕ d’une place et d’un talent, plus de ✕ de palier ; paliers aux niveaux 1, 10, 20',JSON.stringify(r))}
  // v1.492 : au survol d'un talent de l'arbre d'un aventurier, sa bulle, et toutes ses améliorations, la Marque en tête, grisées celles qu'il n'a pas ; le panneau ne les répète pas.
  {const xy=await p.evaluate(async()=>{const a=actors.find(x=>x.hero);if(!a)return null;window.__am={classe:a.classe,talents:a.talents,espece:a.espece};const b={famille:'Gardien',voie:'',effet:'',params:{},effects:'Essai.',couts:[2],paliers:{},prerequis:'',liens:[]};
    catalog.talents.push({...b,id:'eb-init',name:'Initial',type:'mait',flottant:true},{...b,id:'eb-am1',name:'Am1',type:'ame',couts:[1],effects:'Tenue.',chemin:{de:'eb-init',dir:'s',rang:1}},{...b,id:'eb-am2',name:'Am2',type:'ame',couts:[1],effects:'Pas tenue.',chemin:{de:'eb-init',dir:'s',rang:2}},{...b,id:'eb-g',name:'Pas pris',type:'act',groupe:1,ordreArbre:0,pos:{x:0,y:0}});
    a.classe='Gardien';a.espece='';a.talents=['eb-init','eb-am1'];arbresOnglet='classe';openArbres(a);await new Promise(ok=>setTimeout(ok,300));
    const n=document.querySelector('#arbres .arbre-roue>.arbre-noeud[data-id="eb-init"]'),r=n&&n.getBoundingClientRect();return r?[r.left+r.width/2,r.top+r.height/2]:null});
   let o={absent:!xy};if(xy){await p.mouse.move(xy[0],xy[1]);await p.waitForTimeout(900);
    o=await p.evaluate(()=>{const b=document.querySelector('.bulle.bulle-talent'),l=b?[...b.querySelectorAll('.palier-effet.amelioration')]:[];
     const r={bulle:!!b,n:l.length,marques:l.every(e=>e.firstElementChild&&e.firstElementChild.classList.contains('am-marque')),grise:l.filter(e=>e.classList.contains('non-acquise')).map(e=>e.textContent.trim()).join('|'),panneau:!document.querySelector('#arbres .arbres-detail .detail-corps .palier-effet.amelioration'),tenuClair:!!b&&!b.querySelector('.talent-detail.grisee')};
     return r});
    // v1.495 : un talent non acquis : sa bulle est grisée tout entière.
    await p.mouse.move(2,2);
    const xy2=await p.evaluate(()=>{const n=document.querySelector('#arbres .arbre-roue>.arbre-noeud[data-id="eb-g"]'),r=n&&n.getBoundingClientRect();return r?[r.left+r.width/2,r.top+r.height/2]:null});
    if(xy2){await p.mouse.move(xy2[0],xy2[1]);await p.waitForTimeout(900)}
    o=await p.evaluate(o=>{const b=document.querySelector('.bulle.bulle-talent');const pe=b&&b.querySelector('.talent-detail.grisee .palier-effet');o.nonTenuGris=!!pe&&getComputedStyle(pe).color!=='rgb(42, 33, 24)'&&getComputedStyle(b.querySelector('.talent-bulle-nom b')).color!=='rgb(42, 33, 24)';
     arbresDialog.close();catalog.talents=catalog.talents.filter(t=>!String(t&&t.id).startsWith('eb-'));const a=actors.find(x=>x.hero);Object.assign(a,window.__am);render();return o},o);await p.mouse.move(2,2)}
   dit(o.absent||(o.bulle&&o.n===2&&o.marques&&/Pas tenue/.test(o.grise)&&!/Tenue\./.test(o.grise)&&o.panneau&&o.tenuClair&&o.nonTenuGris),'Arbre : la bulle d’un talent liste ses améliorations, Marque en tête, grisées celles non acquises ; un talent non acquis, sa bulle grisée',JSON.stringify(o))}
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
    try{h.vie=0;h.hp=0;setState(h,'Coma',true);view='player';o.joueur=!vignetteHeros(h,0).querySelector('.vignette-rez');view='mj';const w=vignetteHeros(h,0),b=w.querySelector('.vignette-rez');o.mj=!!b&&!!w.querySelector('.hero-vignette.mort');
     if(b)b.click();o.rez=h.vie===(Number(h.vieMax)||3)&&!estMort(h)&&h.hp===h.max&&h.hp>0&&!hasState(h,'Coma')}
    finally{h.vie=g.vie;h.hp=g.hp;view=g.v;h.states=JSON.parse(g.st);h.horsCarte=g.hc;renderHeroes();render()}return o});
   dit(r.absent||(r.joueur&&r.mj&&r.rez),'Vignette d’un aventurier mort : cœur pour ressusciter (VIE au maximum, sans Coma), chez le MJ seul',JSON.stringify(r))}
  // v2.001 : Combat v2 — la DEF lancée. Éteint, la DEF reste un seuil ; allumé, ses dés (blancs ou rouges) et le Blocage ôtent aux dégâts, la piste et le journal le montrent, la table le porte aux joueurs.
  {const r=await p.evaluate(()=>{if(typeof defLancee!=='function')return {absent:true};const e=actors.find(x=>x&&!x.hero);if(!e)return {absent:true};
    const g={v2:combatV2,adm:admin,ar:JSON.stringify(e.armures||null),sh:e.shieldId,def:e.def,ro:e.defRouge,no:e.defNoire,bl:e.blocage},o={};const jour=document.getElementById('journal'),n0=jour.children.length;
    const coup=extra=>resolveAttack({dice:[[5,0],[3,2]],def:1,dmg:2,round:1,criticalColor:0,roll:()=>4,cible:e,...extra});
    try{e.armures=[];e.shieldId='';delete e.defRouge;delete e.defNoire;delete e.blocage;
     combatV2=false;const v1=coup();o.seuil=v1.damage===10&&!v1.v2&&defPiece({def:2,defRouge:true,blocage:3})===2;
     combatV2=true;const w=coup();o.blanche=w.damage===6&&w.v2.defV2.des.join()==='4'&&w.detail.bloque===4;
     e.defRouge=true;o.rouge=coup().damage===6;
     // v2.002 : la DEF noire réduit aussi les Mortels ; la rouge, les Lourds seulement.
     const lm={dice:[[3,2],[2,5]],dmg:0};o.noire=coup(lm).damage===2;delete e.defRouge;o.noire=o.noire&&coup(lm).damage===5;e.defNoire=true;o.noire=o.noire&&coup(lm).damage===1&&defPiece({def:2,defNoire:true})==='2 noire';delete e.defNoire;e.blocage=2;o.blocage=coup().damage===4;
     o.ecu=defPiece({def:2,defRouge:true,blocage:3})==='2 rouge +3'&&defAffichee(e)===ecuTexte(defOf(e),false,2);
     // Une DEF ignorée (Au sol, Brise) ne lance rien, Blocage compris.
     o.ignoree=resolveAttack({dice:[[5,0]],def:0,dmg:0,round:1,criticalColor:0,roll:()=>4,cible:e}).damage===5||defOf(e)===0;
     const h=actors.find(x=>x&&x.hero);logAttaque(h,e,'','4 Dégâts.',{dice:w.dice,origine:2,bonus:2,saignee:0,faille:null,def:1,solidite:false,double:false,total:4},'',false);
     const li=[...jour.querySelectorAll('.j-attaque')].pop(),d=li&&li._rec&&li._rec.detail;o.journal=!!d&&d.def===0&&d.defV2&&d.defV2.blocage===0&&d.defV2.des[0]===4;
     admin=true;o.table=etatVivant().fogReset.v2===1;combatV2=false;o.tableOff=etatVivant().fogReset.v2===undefined;
     while(jour.children.length>n0)jour.lastElementChild.remove()}
    finally{combatV2=g.v2;admin=g.adm;e.armures=JSON.parse(g.ar)||[];e.shieldId=g.sh;e.def=g.def;if(g.ro)e.defRouge=g.ro;else delete e.defRouge;if(g.no)e.defNoire=g.no;else delete e.defNoire;if(g.bl)e.blocage=g.bl;else delete e.blocage;render()}return o});
   dit(r.absent||(r.seuil&&r.blanche&&r.rouge&&r.noire&&r.blocage&&r.ecu&&r.ignoree&&r.journal&&r.table&&r.tableOff),'Combat v2 : DEF lancée (blanche, rouge, noire, Blocage), écu, journal, table ; éteint, la DEF reste un seuil',JSON.stringify(r))}
  // v2.003 : la planche des écus de DEF, découpée d'office ; sous Combat v2, l'écu d'une couleur prend l'icône que le MJ lui donne, éteint l'écu bleu.
  {const r=await p.evaluate(async()=>{if(typeof fondEcu!=='function')return {absent:true};const g={v2:combatV2,lb:catalog.logosBonus},o={};
    try{const pl=plancheDe('planches/DEF.webp');o.planche=!!pl&&pl.cases.length===18&&pl.icones[17].nom==='DEF noire 6';
     catalog.logosBonus={...(g.lb||{}),defrouge:'planches/DEF.webp#2'};combatV2=true;fondEcu('2 rouge');
     for(let k=0;k<40&&!(fondEcu('2 rouge').dataset||{}).id;k++)await new Promise(f=>setTimeout(f,100));
     o.rouge=fondEcu('2 rouge').dataset.id==='planches/DEF.webp#2'&&fondEcu('2')===ecuVide&&ecuDef('2 rouge')!==ecuDef('2');
     combatV2=false;o.eteint=fondEcu('2 rouge')===ecuVide}
    finally{combatV2=g.v2;catalog.logosBonus=g.lb;rafraichitEcus()}return o});
   dit(r.absent||(r.planche&&r.rouge&&r.eteint),'Écus de DEF : planche découpée, icône par couleur sous Combat v2, écu bleu éteint',JSON.stringify(r))}
  // v2.004 : un écu se redessine à la taille du zoom à deux doigts, et ne pâlit plus quand la DEF vient de l'équipement.
  {const r=await p.evaluate(async()=>{if(typeof redessineEcus!=='function'||!window.visualViewport)return {absent:true};const a=actors.find(x=>x&&x.hero),c=ficheOnglet(a),o={};document.body.append(c);
    try{await new Promise(f=>setTimeout(f,500));const e=c.querySelector('.ecu'),im=e&&e.querySelector('img');if(!im||!im.dataset.px)return {absent:true};const [l]=im.dataset.px.split('x').map(Number);
     e.classList.add('verrou');o.opaque=getComputedStyle(e).opacity==='1';
     Object.defineProperty(visualViewport,'scale',{get:()=>2,configurable:true});redessineEcus();await new Promise(f=>setTimeout(f,300));o.zoom=Number(im.dataset.px.split('x')[0])===l*2}
    finally{delete visualViewport.scale;c.remove();redessineEcus()}return o});
   dit(r.absent||(r.opaque&&r.zoom),'Écu de DEF : net sous le zoom à deux doigts, jamais pâli',JSON.stringify(r))}
  // v2.005 : sous Combat v2, la DEF de la barre d'action prend l'écu de sa couleur, son chiffre à sa couleur, le Blocage en petit ; l'icône de la DEF, l'écu blanc.
  {const r=await p.evaluate(()=>{const i=actors.findIndex(x=>x&&x.hero&&!x.horsCarte),a=actors[i],w=items().find(o=>o&&o.category==='armor'&&o.def>0);if(!a||!w||typeof urlFondEcu!=='function')return {absent:true};
    const g={v2:combatV2,sel:selected,ar:JSON.stringify(a.armures||null),ro:w.defRouge,no:w.defNoire,bl:w.blocage,lb:catalog.logosBonus},o={};
    try{a.armures=[w.id];poseCouleurDef(w,'rouge');w.blocage=2;selected=i;combatV2=true;catalog.logosBonus={...(g.lb||{}),defblanche:'planches/DEF.webp#1'};render();
     const d=document.querySelector('.pa-def .stat-tile');o.barre=!!d&&!!d.querySelector('strong.def-rouge')&&d.querySelector('strong').textContent===String(defOf(a))&&d.querySelector('.def-blocage').textContent==='+2'&&d.querySelector('img[data-fond-ecu]').dataset.fondEcu===defAffichee(a);
     const ic=logoBonus({carac:'def'});o.icone=!!ic&&ic.tagName==='IMG'&&!String(ic.src).includes('BONUS_DEF');
     combatV2=false;render();const d2=document.querySelector('.pa-def .stat-tile');o.eteint=!!d2&&!d2.querySelector('.def-blocage,img[data-fond-ecu]');}
    finally{combatV2=g.v2;selected=g.sel;a.armures=JSON.parse(g.ar)||[];delete w.defRouge;delete w.defNoire;if(g.ro)w.defRouge=g.ro;if(g.no)w.defNoire=g.no;if(g.bl)w.blocage=g.bl;else delete w.blocage;catalog.logosBonus=g.lb;render()}return o});
   dit(r.absent||(r.barre&&r.icone&&r.eteint),'Barre d’action : DEF de Combat v2 à sa couleur, Blocage, icône de DEF ; éteint, comme avant',JSON.stringify(r))}
  // v2.007 : la bulle d'une armure porte son écu sur l'icône, plus de ligne de DEF en bas ; le prix reste dans la bulle.
  {const r=await p.evaluate(()=>{const w=items().find(o=>o&&o.category==='armor'&&o.def>0);if(!w||typeof gearDetail!=='function')return {absent:true};
    const d=gearDetail(w,null,false);return {ecu:!!d.querySelector('.gear-tete .gear-ico>.ecu'),ligne:!d.querySelector(':scope > .gear-def')}});
   dit(r.absent||(r.ecu&&r.ligne),'Bulle d’armure : écu de DEF sur l’icône, plus de ligne de DEF à part',JSON.stringify(r))}
  // v2.008 : le chiffre de l'écu de planche est centré. v2.012 : sans Combat actif, Début du combat au MJ hors combat, aucun bouton « Combat actif ».
  {const r=await p.evaluate(()=>{if(typeof chiffreEcu!=='function')return {absent:true};const g={v2:combatV2,m:mode,v:view},o={};
    try{combatV2=true;mode='exploration';view='mj';majMode();o.boutons=!$('combat-actif')&&!$('start-combat').hidden&&$('end-combat').hidden&&typeof caBoucle==='undefined';
     const c=document.createElement('canvas');c.width=116;c.height=140;const x=c.getContext('2d');chiffreEcu(x,'7',116,140,1,[.1,.1,.9,.9]);const d=x.getImageData(0,0,116,140).data;let x0=116,x1=0;
     for(let i=0;i<116*140;i++)if(d[i*4+3]>100){const xx=i%116;if(xx<x0)x0=xx;if(xx>x1)x1=xx}o.centre=Math.abs((x0+x1)/2/116-.5)<.04}
    finally{combatV2=g.v2;mode=g.m;view=g.v;majMode()}return o});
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
     idIconeMarque=()=>P[0].fichier+'#1';render();const m=document.querySelector('.map-panel>.barre-actions>.barre-xp-marque'),n=xpDisponible(actors[i],catalog.talents);o.apres=!!m&&!!m.querySelector(':scope>img.marque-ico')&&m.querySelectorAll('.marque-ico').length===1&&document.querySelectorAll('.barre-xp-marque').length===1&&m.querySelector('b').textContent===String(marquesGagnees(actors[i]))&&m.classList.contains('a-depenser')===(n>=1)}
    finally{idIconeMarque=f;selected=sel;render()}return o});
   dit(r.absent||(r.avant&&r.apres),'Jauge d’XP : l’icône de la Marque remplace l’étoile de secours une fois chargée ; les Marques à dépenser dessus',JSON.stringify(r))}
  // v1.589 : un coup, un chiffre — jamais de somme ; il grossit avec la part des PV retirée ; un critique a sa couleur ; rien ne se touche.
  {const r=await p.evaluate(async()=>{showPage('table');render();const m=actors.find(x=>!x.hero&&!x.horsCarte&&alive(x)),h=actors.filter(x=>x.hero),av={hp:m.hp,max:m.max,armure:m.armure,states:m.states};document.querySelectorAll('.floater').forEach(x=>x.remove());pilesFlottants.clear();
    m.max=m.hp=1000;m.states=[];delete m.armure;encaisse(m,10,h[0]);encaisse(m,10,h[1]||h[0]);encaisse(m,500,h[0]);encaisse(m,200,h[0],'critique');
    // Relevé à chaque image : une lame par coup, deux pour le critique, puis plus aucune ; aucun texte n'en croise un autre.
    let croise='';const lames=new Set(),t0=performance.now();while(performance.now()-t0<1400){await new Promise(requestAnimationFrame);
     document.querySelectorAll('.entaille').forEach(x=>lames.add(x));const v=[...document.querySelectorAll('.floater')].filter(x=>/^−/.test(x.textContent)&&+getComputedStyle(x).opacity>.3).map(x=>{const q=x.getBoundingClientRect(),z=x.offsetHeight?new DOMMatrix(getComputedStyle(x).transform).d:1;return {c:(q.top+q.bottom)/2,f:q.height*.65}});
     v.forEach((u,i)=>v.forEach((w,j)=>{if(i<j&&w.c-u.c<(u.f+w.f)/2)croise=croise||i+'/'+j+' à '+Math.round(performance.now()-t0)}))}
    const l=[...document.querySelectorAll('.floater')].filter(x=>/^−/.test(x.textContent)),b=l.map(x=>x.getBoundingClientRect()),o={lames:lames.size,reste:document.querySelectorAll('.entaille').length,croise,dit:l.map(x=>x.textContent).join(),crit:l.map(x=>+x.classList.contains('critique')).join(''),fs:l.map(x=>parseFloat(x.style.fontSize)),
     milieu:(z=>b.every(u=>Math.abs((u.left+u.right-z.left-z.right)/2)<3))(document.querySelector('#map-view .token[data-id="'+CSS.escape(m.id)+'"]').getBoundingClientRect()),
     bas:b.every((u,i)=>i===3||u.bottom<b[3].bottom),police:document.fonts.check("italic 900 22px 'Noto Sans Chiffres'"),
     touche:b.some((u,i)=>b.some((v,j)=>i<j&&Math.abs((u.top+u.bottom-v.top-v.bottom)/2)<(l[i].style.fontSize.slice(0,-2)*1+l[j].style.fontSize.slice(0,-2)*1)/2*u.height/l[i].offsetHeight*.95))};
    l.forEach(x=>x.remove());pilesFlottants.clear();Object.assign(m,av);if(av.armure===undefined)delete m.armure;render();return o});
   dit(r.dit==='−10,−10,−500,−200'&&r.crit==='0001'&&Math.abs(r.fs[2]/r.fs[0]-1.6/1.012)<.01&&r.fs[3]>r.fs[0]&&!r.touche&&r.lames===5&&!r.reste&&!r.croise&&r.milieu&&r.bas&&r.police,'Chiffres : un par coup, sans somme ; la taille suit le coup, le critique est à part ; le dernier en bas pousse les autres, une lame par coup, deux au critique, rien ne se croise',JSON.stringify(r))}
  // v1.582 : dés en relief — éteints d'origine ; allumés, le chiffre, le journal et les PV attendent l'arrêt des dés, qu'une touche avance.
  {const r=await p.evaluate(async()=>{const o={eteint:!desRelief()},b=$('des-relief-switch');b.click();o.allume=desRelief()&&b.textContent==='Désactiver';showPage('table');render();
    const h=actors.find(x=>x.hero&&!x.horsCarte),m=actors.find(x=>x!==h&&!x.horsCarte&&alive(x)),hp=m.hp,att=t=>new Promise(k=>setTimeout(k,t)),vu=()=>{const f=[...document.querySelectorAll('.floater')].some(x=>x.textContent==='−777'),l=[...document.querySelectorAll('#journal li')].find(x=>/Essai des dés/.test(x.textContent));return [f,!!l&&getComputedStyle(l).visibility==='visible',!!jetEnRelief&&jetEnRelief.rendu]};
    const jet=async()=>{document.querySelectorAll('.floater').forEach(x=>x.remove());floatNumber(m,'−777','perte');rollOnBoard([{dice:[[6,2],[5,3]]}],h,m);log('Essai des dés '+Math.random(),{local:true,toujours:true});render();await att(60)};
    await jet();o.pendant=vu();o.faces=[...document.querySelectorAll('.de-relief')].map(x=>x.dataset.v+x.querySelector('b:not(.cote)').textContent).join();await att(1300);o.apres=vu();
    [...document.querySelectorAll('#journal li')].forEach(x=>{if(/Essai des dés/.test(x.textContent))x.remove()});
    await jet();dispatchEvent(new KeyboardEvent('keydown',{key:'Shift'}));await att(30);o.touche=vu();
    b.click();document.querySelectorAll('.des-relief').forEach(x=>x.remove());floatNumber(m,'−777','perte');rollOnBoard([{dice:[[6,2]]}],h,m);o.off=!desRelief()&&!jetEnRelief&&!document.querySelector('.de-relief')&&vu()[0];
    [...document.querySelectorAll('#journal li')].forEach(x=>{if(/Essai des dés/.test(x.textContent))x.remove()});return o});
   dit(r.eteint&&r.allume&&r.pendant.join()==='false,false,true'&&r.faces==='66,55'&&r.apres.join()==='true,true,false'&&r.touche.join()==='true,true,false'&&r.off,
    'Dés en relief : rien ne dit le résultat avant l’arrêt des dés ; une touche les arrête ; éteints, tout paraît aussitôt',JSON.stringify(r))}
  // v1.561 : il ne reste que les Éclats : une bourse d'avant se convertit (1 Brisure = 1, 1 Brôme = 5) et un prix du sphérier une seule fois (×1, ×10, ×100).
  {const r=await p.evaluate(()=>{const a=structuredClone(actors.find(x=>x.hero));a.id=crypto.randomUUID();a.richesses={or:3,'brisure-rubis':2,'eclat-rubis':1,'brome-rubis':1};normalizeActor(a);
    const c={items:[],monsters:[],talents:[{id:'t-ecl',name:'Essai éclats',spherier:true,effet:'bonus',type:'pass',params:{carac:'pa',valeur:1},prixGemmes:{taille:'eclat',n:3,plus:[{taille:'brome',variete:'saphir',n:2},{variete:'rubis',n:4}]}}]};
    normalizeCatalog(c);const un=JSON.stringify(c.talents[0].prixGemmes);normalizeCatalog(c);
    return {rich:a.richesses,un,deux:JSON.stringify(c.talents[0].prixGemmes),cles:CLES_GEMMES.join(',')}});
   dit(JSON.stringify(r.rich)==='{"or":3,"eclat-rubis":8}'&&r.un==='{"n":30,"plus":[{"variete":"saphir","n":200},{"variete":"rubis","n":4}]}'&&r.un===r.deux&&!/brisure|brome/.test(r.cles),
    'Éclats seuls : la bourse se convertit, le prix du sphérier une seule fois',JSON.stringify(r))}
  // v1.562 : l'Arcaniste (d'abord « Magicien ») — seuls les sorts inscrits au Grimoire dans la barre ; un dé Bleu qui double vaut 1 Arcane ; Faille Permanente ; Trait amélioré en Rouge.
  {const r=await p.evaluate(()=>{const T=catalog.talents.filter(t=>t.famille==='Arcaniste');if(T.length<6||typeof grimoireDe!=='function')return {absent:true};
    const a=structuredClone(actors.find(x=>x.hero));a.id=crypto.randomUUID();a.role='Arcaniste';a.talents=T.filter(t=>t.effet!=='traitarcaniquerouge').map(t=>t.id);a.grimoire=['talent-magicien-trame','x','talent-magicien-trame'];a.arcanes=5000;a.arcanesPrets=9999;
    normalizeActor(a);const o={g:grimoireDe(a).join(),arc:a.arcanes,prets:a.arcanesPrets};o.barre=boutonsTalents(a).some(b=>b.code.cle==='forcertrame');a.grimoire=[];o.sans=boutonsTalents(a).some(b=>b.code.cle==='forcertrame');
    const res=resolveAttack({dice:[[4,3],[4,0],[2,3]],def:0,dmg:0,roll:()=>1});o.doubles=res.doublesBleus;a.arcanes=0;const ff=floatNumber;try{floatNumber=()=>{};gagneArcanes(a,res)}finally{floatNumber=ff}o.gain=a.arcanes;
    // v1.581 : la DEF lancée (Combat v2) garde le compte des doubles bleus ; douze Arcanes ne couvrent ni PA ni PM.
    {const v2=combatV2,b=actors.find(x=>!x.hero);try{combatV2=true;o.v2=resolveAttack({dice:[[5,3],[5,3],[1,3]],def:2,dmg:0,roll:()=>1,cible:b}).doublesBleus}finally{combatV2=v2}
     const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),s=h&&selected,g=h&&{t:h.talents,n:h.arcanes,r:h.role};if(h){h.role='Arcaniste';h.talents=a.talents;h.arcanes=12;showPage('table');pick(actors.indexOf(h));render();
      const R=e=>e.getBoundingClientRect(),d=[...document.querySelectorAll('.de-arcane')].map(R),pts=[...document.querySelectorAll('.portrait-actif>.pa-billes>*')].map(R);
      o.anneau=d.length===12&&!d.some(x=>pts.some(y=>x.left<y.right&&x.right>y.left&&x.top<y.bottom&&x.bottom>y.top));h.talents=g.t;h.role=g.r;if(g.n===undefined)delete h.arcanes;else h.arcanes=g.n;pick(s);render()}else o.anneau=true}
    o.faille=etatsTalentsCoup(a,actors.find(x=>!x.hero),res).includes('Faille');o.arbre=nbArbres('Arcaniste')===1&&(talentsFlottants('Arcaniste')[0]||{}).effet==='grimoirearcanique'&&T.every(t=>t.effects);{const c=structuredClone(catalog);c.classes.forEach(k=>{if(k.name==='Arcaniste')k.name='Magicien'});c.talents.forEach(t=>{if(t.famille==='Arcaniste')t.famille='Magicien'});c.nbArbres={...c.nbArbres,Magicien:1};delete c.nbArbres.Arcaniste;normalizeCatalog(c);const h=normalizeActor({...structuredClone(a),role:'Magicien'});o.renomme=c.classes.some(k=>k.name==='Arcaniste')&&!c.classes.some(k=>k.name==='Magicien')&&c.talents.filter(t=>t.famille==='Arcaniste').length>=6&&c.nbArbres.Arcaniste===1&&h.role==='Arcaniste'}o.blanc=JSON.stringify(desTrait(a));a.talents.push('talent-magicien-trait-rouge');o.rouge=JSON.stringify(desTrait(a));return o});
   dit(r.absent||(r.g==='talent-magicien-trame'&&r.arc===999&&r.prets===999&&r.barre&&!r.sans&&r.doubles===1&&r.gain===1&&r.v2===2&&r.anneau&&r.faille&&r.blanc==='{"blue":1,"white":1}'&&r.rouge==='{"blue":1,"red":1}'&&r.arbre&&r.renomme),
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
     o.mal=fond('adverses').includes('kit-barre-onglet-mal');o.bon=fond('allies').includes('kit-barre-onglet-bon');
     bulleEtat(document.querySelector('.o-etats .etat-tete'),a,'Nécrose');o.ico=!!document.querySelector('.bulle-etat .talent-tete>.talent-ico>*');fermerBulle();
     o.clic=document.querySelector('.map-panel>.barre-actions>.barre-xp-marque').classList.contains('cliquable')===peutVoirArbres(a)}
    finally{a.states=JSON.parse(sauve)||a.states;selected=se;marked=ma;render()}return o});
   dit(r.absent||(r.mal&&r.bon&&r.ico&&r.clic),'États : onglet rouge clair des subis, vert clair de ceux qui servent ; icône en grand dans la bulle ; Marque cliquable',JSON.stringify(r))}
  // v1.572 : la barre du Grimoire — les sorts inscrits y sont, à la taille des Actions, plus dans la barre d'action ; les onglets à sa droite.
  {const r=await p.evaluate(()=>{const i=actors.findIndex(x=>x.hero);if(i<0||typeof barreGrimoire!=='function'||!ongletsActifs()||!catalog.talents.some(t=>t.id==='talent-magicien-trame'))return {absent:true};
    const a=actors[i],sauve=JSON.stringify(a),se=selected,ma=new Set(marked),o={};
    try{a.role='Arcaniste';a.talents=catalog.talents.filter(t=>t.famille==='Arcaniste'&&t.effet!=='traitarcaniquerouge').map(t=>t.id);a.grimoire=['talent-magicien-trame'];selected=i;marked=new Set([i]);render();
     const g=document.querySelector('.map-panel>.barre-actions>.barre-grimoire'),b=g&&g.querySelector('button[data-talent="talent-magicien-trame"]'),act=document.querySelector('#attack-choices>button:not([data-talent])');
     o.g=!!g&&g.querySelectorAll('.grimoire-case').length===6;o.sort=!!b&&!b.dataset.place&&!!act&&Math.abs(b.offsetWidth-act.offsetWidth)<1;o.hors=!document.querySelector('#attack-choices>button[data-talent="talent-magicien-trame"]');
     o.onglets=document.querySelector('.barre-onglets').getBoundingClientRect().left>=g.getBoundingClientRect().right}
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
     appliqueNecrose(h,10);h.hp=0;setState(h,'Coma',true);const g0=applyHeal(h,h.max+14,true);o.soin=g0>0&&!hasState(h,'Coma')&&!necroseDe(h)&&radianceDe(h)>0&&h.hp===h.max;h.vie=0;h.hp=0;o.mort=applyHeal(h,5)===0&&h.hp===0;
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
   // Un dé Simple contre DEF 2 : 0 un coup sur trois, 3 en moyenne (4,5 × 2/3).
   dit(r.absent||(Math.abs(r.moy-3)<.35&&Math.abs(r.zero-1/3)<.05&&['Facile','Moyenne','Difficile','Mortelle'].includes(r.cote)&&r.h>0),'Équilibrage : duel et rencontre joués par le moteur',JSON.stringify(r))}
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
     const avant=await p.evaluate(m=>{mode=m;gelCombatJusqua=0;const a=actors[window.__fd.i];a.points={...(a.points||{})};render();return {x:a.x,y:a.y,pm:pointsRestants(a,'mouvement')}},m);
     await p.mouse.move(prep.x,prep.y);await p.mouse.down();for(let k=1;k<=6;k++){await p.mouse.move(prep.x+k*6,prep.y);await p.waitForTimeout(16)}for(let k=5;k>=0;k--){await p.mouse.move(prep.x+k*6+5,prep.y);await p.waitForTimeout(16)}await p.mouse.up();await p.waitForTimeout(250);
     o[m]=await p.evaluate(av=>{const a=actors[window.__fd.i];return {place:a.x===av.x&&a.y===av.y,pm:pointsRestants(a,'mouvement')===av.pm}},avant)}}
   await p.evaluate(()=>{if(!window.__fd)return;selected=window.__fd.sel;view=window.__fd.v;mode=window.__fd.m;render()});
   dit(!prep||(o.exploration.place&&o.exploration.pm&&o.combat.place&&o.combat.pm),'Faux départ : ni point de Mouvement, ni déplacement',JSON.stringify(o))}
  // v1.521 : le bouton « Tests » de la barre d'actions ouvre les huit compétences ; un clic lance le test et referme la bulle.
  {const r=await p.evaluate(()=>{const t=document.getElementById('tests-comp'),i=actors.findIndex(x=>x.hero&&!x.horsCarte);if(!t||i<0)return {absent:true};const sel=selected;selected=i;render();const o={visible:!t.hidden};
    if(typeof fermerBulle==='function')fermerBulle();t.onclick();const b=document.querySelector('.bulle .bulle-tests');o.ronds=b?b.querySelectorAll('.comp-rond').length:0;
    const j=document.getElementById('journal'),n0=j.children.length,rd=b&&[...b.querySelectorAll('.comp-rond')].find(x=>!x.classList.contains('sans-pa'));if(rd)rd.onclick();o.test=!rd||j.children.length>n0;o.ferme=!document.querySelector('.bulle .bulle-tests');
    selected=sel;render();return o});
   dit(r.absent||(r.visible&&r.ronds===8&&r.test&&r.ferme),'Bouton Tests : les huit compétences, un clic lance le test',JSON.stringify(r))}
  // v1.520 : chez un joueur, les déclencheurs de sphères de son aventurier comptent ; ceux d'un autre aventurier, non.
  {const r=await p.evaluate(()=>{if(typeof deGemme!=='function')return {absent:true};const hs=actors.filter(x=>x&&x.hero);if(hs.length<2)return {absent:true};const cle=Object.keys(reglesGemmes().declencheurs)[0];
    const sp=spectateur,am=aMoi,g=hs.map(h=>({r:structuredClone(h.richesses||{}),s:structuredClone(h.gemmesSuivi||{})})),o={};
    try{spectateur=()=>true;aMoi=x=>x===hs[0];o.mien=!!deGemme(hs[0],cle,{manuel:true});o.autre=deGemme(hs[1],cle,{manuel:true})===null}
    finally{spectateur=sp;aMoi=am;hs.slice(0,2).forEach((h,k)=>{h.richesses=g[k].r;h.gemmesSuivi=g[k].s});render()}return o});
   dit(r.absent||(r.mien&&r.autre),'Sphères : chez un joueur, son aventurier compte, pas celui d’un autre',JSON.stringify(r))}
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
  // v1.506 : hors combat, la bille de PM de la rosace reste pleine, un ∞ par-dessus ; en combat, rien de tel.
  {const r=await p.evaluate(()=>{const i=actors.findIndex(x=>x.hero&&!x.horsCarte&&alive(x));if(i<0||typeof basculerMode!=='function')return {absent:true};const sel=selected,m0=mode,caches=actors.filter(x=>!x.hero&&!x.horsCarte);
    selected=i;const o={avantCombat:m0==='combat'};caches.forEach(x=>x.horsCarte=true);mode='exploration';render();
    const b=document.querySelector('.portrait-actif .pa-billes .pt.mvt.infini');o.infini=!!b&&getComputedStyle(b,'::after').content.includes('∞');
    caches.forEach(x=>delete x.horsCarte);mode=m0;selected=sel;render();o.retour=document.querySelectorAll('.portrait-actif .pa-billes .pt.infini').length;return o});
   dit(r.absent||(r.infini&&(!r.avantCombat||r.retour===0)),'Rosace : hors combat, la bille de PM pleine avec ∞',JSON.stringify(r))}
  // v1.505 : la puce d'XP « 1 Marque tous les 100 XP » réécrite par le MJ se met à jour une fois ; la carte des Marques s'appelle Niveau.
  {const r=await p.evaluate(()=>{const c=structuredClone(catalog);c.semisForge=(c.semisForge||[]).filter(x=>x!=='texte-xp-niveaux');c.textesFiche={xp:['Vous gagnez 1 Marque tous les 100 XP','Autre ligne'],marques:['Vous achetez vos Talents avec les Marques']};
    normalizeCatalog(c);return {xp:c.textesFiche.xp.join(' | '),marques:c.textesFiche.marques.join(' | ')}});
   dit(/se cumule/.test(r.xp)&&/Autre ligne/.test(r.xp)&&!/tous les 100/.test(r.xp)&&/achetez vos Talents/.test(r.marques),'Texte de l’XP mis à jour, le reste des textes du MJ intact',JSON.stringify(r))}
  // v1.504 : la table des niveaux d'XP, chez le MJ, du niveau 2 au niveau maximum ; un palier changé règle le niveau des aventuriers.
  {const r=await p.evaluate(()=>{if(view!=='mj'||typeof renderSettings!=='function')return {absent:true};const avant=catalog.niveauxXp,a=actors.find(x=>x.hero),g=a&&{xp:a.xp,level:a.level};renderSettings();
    const l=[...document.querySelectorAll('#niveaux-xp input')],o={visible:!$('bloc-niveaux').hidden,n:l.length};
    if(a&&l[0]){a.xp=60;l[0].value='50';l[0].dispatchEvent(new Event('change'));o.niv=a.level;o.valide=niveauxXpValides(catalog.niveauxXp)&&catalog.niveauxXp[1]===50}
    if(avant===undefined)delete catalog.niveauxXp;else catalog.niveauxXp=avant;if(a){Object.assign(a,g);niveauxHeros()}renderSettings();return o});
   dit(r.absent||(r.visible&&r.n===29&&r.niv===2&&r.valide),'Niveaux d’XP réglables chez le MJ, niveaux 2 à 30',JSON.stringify(r))}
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
    const d=document.createElement('div');d.className='gear-detail r-rare';d.textContent='Essai';ouvrirBulle(t,d,'');const B=document.querySelector('.bulle');o.rarete=!!B&&B.dataset.genre==='rare'&&(!document.body.classList.contains('ui-refonte')||getComputedStyle(B.firstElementChild).borderImageSource.includes('kit-bulle-rare'));o.dbg=B?B.dataset.genre+'|'+document.body.className.slice(0,80):'pas de bulle';fermerBulle();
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
    const rv=document.getElementById('reveal');o.savoir=!rv||rv.hidden||getComputedStyle(rv).backgroundImage.includes('kit-btn-savoir')||!document.body.classList.contains('ui-refonte');return o});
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
  // v1.476 : onglet Talents d'un aventurier qui a un Bonus et une espèce : la fenêtre ne défile pas ; améliorations deux par ligne ; talents d'espèce en carrés deux par deux.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero);if(!a)return {absent:true};const esp=a.espece;a.espece='humain';showPage('table');arbresOnglet='classe';openArbres(a);await new Promise(ok=>setTimeout(ok,400));
    const D=arbresDialog,o={defile:D.scrollHeight-D.clientHeight};const am=[...D.querySelectorAll('.detail-amelioration')].map(x=>x.getBoundingClientRect());
    o.deuxParLigne=am.length<2||Math.abs(am[0].top-am[1].top)<2;const sq=[...D.querySelectorAll('.especes-detail .arbre-plan>.arbre-noeud .arbre-rond')].map(x=>x.getBoundingClientRect());
    o.carres=sq.every(q=>Math.abs(q.width-q.height)<1)&&(sq.length<4||Math.abs(sq[0].top-sq[1].top)<2&&sq[2].top>sq[0].bottom);o.n=sq.length;arbresDialog.close();if(esp===undefined)delete a.espece;else a.espece=esp;return o});
   dit(r.absent||(r.defile<=1&&r.deuxParLigne&&r.carres&&r.n===4),'onglet Talents : la fenêtre ne défile pas ; améliorations deux par ligne ; espèce en carrés deux par deux',JSON.stringify(r))}
  // v1.480 : le cercle de l'adversaire ciblé, dans la barre d'action, à la couleur de son type.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x)),e=actors.find(x=>!x.hero&&!x.horsCarte&&alive(x));if(!h||!e)return {absent:true};const t0=e.type,v0=e.vu,c0=h.cibles,o={};showPage('table');e.vu=true;
    ['solitaire','boss','alpha','standard'].forEach(t=>{e.type=t;h.cibles=[e.id];pick(actors.indexOf(h));render();const f=document.querySelector('.map-panel>.barre-actions .pa-focus');o[t]=f?getComputedStyle(f).backgroundImage.replace(/.*kit-focus-?/,'').replace(/\.webp.*/,''):'absent'});
    if(t0===undefined)delete e.type;else e.type=t0;e.vu=v0;h.cibles=c0;render();return o});
   dit(r.absent||Object.values(r).includes('absent')||(r.solitaire==='solitaire'&&r.boss==='boss'&&r.alpha==='alpha'&&r.standard==='gris'),'barre d’action : le cercle de l’adversaire ciblé à la couleur de son type',JSON.stringify(r))}
  // v1.500 : les PV d'un même combattant, coup sur coup et au même ton, sur une seule ligne — la dernière ; la fin du journal ne passe pas sous son cadre.
  {const r=await p.evaluate(()=>{const a=actors.find(x=>x.hero),j=document.getElementById('journal');if(!a||!j)return {absent:true};const n0=j.children.length;
    log(nomNum(a)+' : 5/31 PV.',{ton:'soin'});log(nomNum(a)+' : 6/31 PV.',{ton:'soin'});log(nomNum(a)+' : 7/31 PV.',{ton:'soin'});
    const l=[...j.children].slice(n0).filter(x=>/PV\./.test(x.textContent)),o={n:l.length,der:l.length?l[l.length-1]._brut:''};
    o.marge=parseFloat(getComputedStyle(j,'::after').height)>=10;l.forEach(x=>x.remove());return o});
   dit(r.absent||(r.n===1&&/7\/31 PV\.$/.test(r.der)&&r.marge),'Journal : PV successifs d’un combattant sur une ligne ; marge sous la dernière ligne',JSON.stringify(r))}
  // v1.496 : le talent de départ est tenu d'office, et ne se rend pas ; des Marques à dépenser, l'onglet Talents les montre — et rien sans Marque.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero);if(!a)return {absent:true};const g={classe:a.classe,talents:a.talents,espece:a.espece,xp:a.xp},b={famille:'Gardien',voie:'',effet:'',params:{},effects:'Essai.',couts:[1],paliers:{},prerequis:'',liens:[]};
    catalog.talents.push({...b,id:'ed-init',name:'Initial',type:'mait',flottant:true},{...b,id:'ed-dep',name:'Départ',type:'act',depart:true,groupe:1,ordreArbre:0,pos:{x:0,y:0}},{...b,id:'ed-x',name:'Payant',type:'pass',groupe:1,ordreArbre:0,pos:{x:3,y:0}});
    a.classe='Gardien';a.espece='';a.xp=0;a.talents=[];render();const o={depart:a.talents.includes('ed-dep')};
    arbresOnglet='classe';openArbres(a);await new Promise(ok=>setTimeout(ok,200));const badge=()=>{const t=document.querySelector('#arbres .arbres-onglets>.vit-onglet[data-onglet="classe"]');return !!t&&!!t.querySelector('.onglet-marques')&&t.classList.contains('marques-a-depenser')};
    const gris=()=>!!document.querySelector('#arbres .arbres-pt.marques-dispo.sans-marque');o.dispo=xpDisponible(a,catalog.talents);o.badge=badge()&&!gris();a.talents=[...a.talents,'ed-x'];renderArbres();o.dispo2=xpDisponible(a,catalog.talents);o.sansBadge=!badge()&&gris();
    arbresDialog.close();catalog.talents=catalog.talents.filter(t=>!String(t&&t.id).startsWith('ed-'));Object.assign(a,g);render();return o});
   dit(r.absent||(r.depart&&r.dispo>=1&&r.badge&&r.dispo2===0&&r.sansBadge),'Talent de départ tenu d’office ; Marques à dépenser sur l’onglet Talents, rien sans Marque, et la grosse Marque grisée',JSON.stringify(r))}
  // v1.494 : l'habillage des bulles et des boutons est chargé d'avance ; sur la page Caractéristiques, les talents sont des boutons carrés.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero);if(!a)return {absent:true};const o={};
    o.habillage=PRECHARGEES.length>20&&PRECHARGEES.some(im=>/kit-bulle-action\.webp/.test(im.src));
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
  // v1.481 : pas de tressautement — juste après un rendu de la fiche, l'arbre a déjà l'échelle qu'il garde.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero);if(!a)return {absent:true};const esp=a.espece;a.espece='humain';showPage('table');arbresOnglet='classe';openArbres(a);await new Promise(ok=>setTimeout(ok,400));
    const lis=()=>{const D=arbresDialog,e=D.querySelector('.arbre-roue'),z=D.querySelector('.especes-detail');return (e?e.style.transform:'')+'|'+(z?Math.round(z.getBoundingClientRect().top):'')+'|'+D.style.getPropertyValue('--taille-talent')};
    renderArbres();const tout=lis();await new Promise(ok=>setTimeout(ok,300));const apres=lis();arbresDialog.close();if(esp===undefined)delete a.espece;else a.espece=esp;return {tout,apres}});
   dit(r.absent||r.tout===r.apres,'fiche : l’arbre ne tressaute pas après un rendu (même cadrage tout de suite et 300 ms plus tard)',JSON.stringify(r))}
  // v1.479 : barème des Marques — 1 par niveau ; talent 1, amélioration 1 ou 2 (au choix du MJ), maîtrise et premier talent d'Action gratuits ; remboursement une fois ; prix cachés au joueur.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero),cl=(catalog.classes||[])[0];if(!a||!cl)return {absent:true};const o={},garde={role:a.role,talents:a.talents,pal:a.paliersTalents,xp:a.xp,b:a.baremeMarques},n0=catalog.talents.length;
    const b={famille:cl.name,voie:'',effet:'',params:{},effects:'Essai.',couts:[7],paliers:{},prerequis:'',liens:[]},autres=catalog.talents.filter(t=>t&&cleClasse(t.famille||'')===cleClasse(cl.name));autres.forEach(t=>{t._hors=t.horsArbre;t.horsArbre=true});
    const T=[{...b,id:'bm-ini',name:'Ini',type:'mait',flottant:true},{...b,id:'bm-a0',name:'A0',type:'act',groupe:1,ordreArbre:0,depart:true},{...b,id:'bm-a1',name:'A1',type:'act',groupe:1,ordreArbre:1},{...b,id:'bm-p',name:'P',type:'pass',groupe:1,ordreArbre:0},
     {...b,id:'bm-am',name:'Am',type:'ame',chemin:{de:'bm-a1',dir:'s',rang:1}}];catalog.talents.push(...T);
    o.prix=['bm-ini','bm-a0','bm-a1','bm-p','bm-am'].map(id=>coutPalier(talent(id),1)).join();
    openTalent(catalog.talents.indexOf(talent('bm-p')));await new Promise(ok=>setTimeout(ok,120));{const f=document.getElementById('talent-form'),cb=f&&f.elements.depart,lb=document.getElementById('talent-depart');o.depart=!!cb&&!lb.hidden&&!cb.checked;
     if(cb){cb.checked=true;f.requestSubmit();await new Promise(ok=>setTimeout(ok,120))}o.depart=o.depart&&coutPalier(talent('bm-p'),1)===0;talent('bm-p').depart=undefined;delete talent('bm-p').depart;const d=f&&f.closest('dialog');if(d&&d.open)d.close()}
    a.role=cl.name;a.xp=seuilsXp()[3];a.talents=['bm-ini','bm-a0','bm-a1','bm-p','bm-am','inconnu-garde'];delete a.baremeMarques;render();
    o.rembourse=[...a.talents].sort().join()+'|'+a.baremeMarques;o.marques=marquesGagnees(a)+'/'+xpDisponible(a,catalog.talents);
    a.talents=[...a.talents,'bm-a1','bm-am'];render();o.unefois=a.talents.includes('bm-am')&&xpDisponible(a,catalog.talents)===2;
    showPage('table');openArbresClasse(cl.name);arbreDetailId='bm-a1';renderArbres();await new Promise(ok=>setTimeout(ok,150));const pa=document.querySelector('#arbres .detail-amelioration .detail-prix');o.bascule=!!pa;if(pa){pa.click();await new Promise(ok=>setTimeout(ok,100))}
    o.majeure=talent('bm-am').majeure===true&&coutPalier(talent('bm-am'),1)===2&&xpDisponible(a,catalog.talents)===1;arbresDialog.close();
    arbresOnglet='classe';openArbres(a);arbreDetailId='bm-a1';renderArbres();await new Promise(ok=>setTimeout(ok,200));o.cache=!document.querySelector('#arbres .detail-amelioration .detail-prix')&&!document.querySelector('#arbres .sat-rangee')&&!!document.querySelector('#arbres .detail-amelioration');
    // v1.481 : « Majeure » sous le nom ; à acheter, deux Marques sur la carte ; une Marque à droite du bouton d'un talent à acheter, rien sur un gratuit ou un tenu ; l'éditeur propose Mineure / Majeure.
    o.genre=(document.querySelector('#arbres .detail-am-genre')||{}).textContent;a.talents=a.talents.filter(id=>id!=='bm-am');renderArbres();await new Promise(ok=>setTimeout(ok,150));
    o.deux=document.querySelectorAll('#arbres .detail-amelioration .cout-pieces .marque-ico').length;{const ctr=e=>{const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]},pr=document.querySelector('#arbres .detail-amelioration .cout-pieces'),cd=pr&&pr.closest('.detail-amelioration'),fc=document.querySelector('#arbres .arbre-roue.arbre-frise .frise-cout'),rd=fc&&fc.parentElement.querySelector(':scope>.arbre-rond');
     // v1.483 : à cheval sur le coin haut droit — de la carte d'amélioration, du bouton dans la frise.
     // v1.484 : centre 4 px en dedans de l'angle, sur l'arrondi ; 30 px à l'écran sur la carte comme sur le bouton.
     // v1.485 : la première Marque sur le coin, la seconde à sa gauche ; colorées sur un talent accessible.
     const pres=(e,b)=>{if(!e||!b)return false;const [x,y]=ctr(e.querySelector('.marque-ico')),r=b.getBoundingClientRect();return Math.abs(x-(r.right-4))<=1.5&&Math.abs(y-(r.top+4))<=1.5};
     {const m=pr?[...pr.querySelectorAll('.marque-ico')]:[];o.gauche=m.length===2&&ctr(m[1])[0]<ctr(m[0])[0]-10&&Math.abs(ctr(m[1])[1]-ctr(m[0])[1])<1;
      const nd=document.querySelector('#arbres .arbre-roue.arbre-frise>.arbre-noeud[data-id="bm-p"]');const fq=nd&&nd.querySelector('.frise-cout');let f='';for(let e=fq;e&&e!==nd.parentElement;e=e.parentElement)f+=getComputedStyle(e).filter;o.couleur=!!fq&&!nd.classList.contains('verrou')&&!/grayscale/.test(f)} // v1.486 : aucun filtre gris sur les Marques d'un talent accessible
     const taille=e=>e&&e.querySelector('.marque-ico')?Math.round(e.querySelector('.marque-ico').getBoundingClientRect().width):0;o.tailles=[taille(pr),taille(fc)].join();o.coin=pres(pr,cd)&&pres(fc,rd)&&o.tailles==='30,30'}const fc=id=>document.querySelectorAll('#arbres .arbre-roue.arbre-frise>.arbre-noeud[data-id="'+id+'"] .frise-cout .marque-ico').length;o.boutons=[fc('bm-p'),fc('bm-a0'),fc('bm-a1')].join();arbresDialog.close();
    openTalent(catalog.talents.indexOf(talent('bm-am')));await new Promise(ok=>setTimeout(ok,150));{const se=document.querySelector('#talent-form select[name="majeure"]');o.editeur=!!se&&se.value==='1'&&se.options.length===2;const d0=document.querySelector('#talent-depart');o.departAme=!!d0&&d0.hidden;const d=document.querySelector('#talent-form').closest('dialog');if(d&&d.open)d.close()}
    catalog.talents.length=n0;autres.forEach(t=>{if(t._hors===undefined)delete t.horsArbre;else t.horsArbre=t._hors;delete t._hors});a.role=garde.role;a.talents=garde.talents;a.paliersTalents=garde.pal;a.xp=garde.xp;if(garde.b===undefined)delete a.baremeMarques;else a.baremeMarques=garde.b;a.baremeMarques=2;render();return o});
   dit(r.absent||(r.prix==='0,0,1,1,1'&&r.rembourse==='bm-a0,bm-ini,inconnu-garde|2'&&r.marques==='4/4'&&r.unefois&&r.bascule&&r.majeure&&r.cache&&r.genre==='Amélioration Majeure'&&r.deux===2&&r.coin&&r.gauche&&r.couleur&&r.depart&&r.departAme&&r.boutons==='1,0,0'&&r.editeur),'Marques : 1 par niveau ; talent 1, amélioration 1 ou 2 (bascule du MJ), gratuits ; remboursement une seule fois ; prix cachés sur la fiche',JSON.stringify(r))}
  // v1.477 : fenêtre du navigateur rétrécie après l'ouverture de la fiche : l'onglet Talents ne défile toujours pas ; les talents d'espèce ont la taille de ceux de la frise.
  {const vp=p.viewportSize();await p.evaluate(async()=>{const a=actors.find(x=>x.hero);window.__esp=a.espece;a.espece='humain';showPage('table');arbresOnglet='classe';openArbres(a);await new Promise(ok=>setTimeout(ok,400))});
   await p.setViewportSize({width:vp.width,height:Math.max(560,vp.height-220)});await p.waitForTimeout(700);
   const r=await p.evaluate(()=>{const D=arbresDialog,o={defile:D.scrollHeight-D.clientHeight,zone:(z=>z?z.scrollHeight-z.clientHeight:0)(D.querySelector('.arbres-v2-arbre'))};{const c=D.querySelector('.arbre-col-groupes'),z=D.querySelector('.arbres-v2-arbre');o.cadre=!c||!z||c.getBoundingClientRect().bottom<=z.getBoundingClientRect().bottom+1}
    const e=D.querySelector('.especes-detail .arbre-plan>.arbre-noeud .arbre-rond'),tt=parseFloat(D.style.getPropertyValue('--taille-talent')),f=tt?{getBoundingClientRect:()=>({width:tt})}:null;o.frise=!!D.querySelector('.arbre-frise');
    o.tailles=f&&e?[Math.round(f.getBoundingClientRect().width),Math.round(e.getBoundingClientRect().width)]:null;const a=actors.find(x=>x.hero);arbresDialog.close();if(window.__esp===undefined)delete a.espece;else a.espece=window.__esp;return o});
   await p.setViewportSize(vp);await p.waitForTimeout(300);
   dit(r.defile<=1&&r.zone<=1&&r.cadre&&(!r.frise||(!!r.tailles&&Math.abs(r.tailles[0]-r.tailles[1])<=1)),'fiche rétrécie après ouverture : l’onglet Talents ne défile pas ; talents d’espèce à la taille de ceux de la frise',JSON.stringify(r))}
  // v1.475 : la Cellule à Plasma sur le quart bas droit du médaillon, ses dés centrés sur 45° ; « Vue joueur » sans bandeau au-dessus de la frise.
  {const r=await p.evaluate(async()=>{const a=actors.find(x=>x.hero&&!x.horsCarte&&alive(x));if(!a)return {absent:true};const pm=plasmaMax,role=a.role,o={};
    const mesure=n=>{plasmaMax=x=>x===a?n:pm(x);a.plasma=n;pick(actors.indexOf(a));render();const c=document.getElementById('cellule-plasma'),b=document.querySelector('.map-panel>.barre-actions>.portrait-actif>.pa-billes');
     if(!c||!b||c.parentElement!==b.parentElement)return null;const o0=b.getBoundingClientRect(),e=(o0.left+o0.right)/2,f=(o0.top+o0.bottom)/2;
     return [...c.children].map(d=>{const q=d.getBoundingClientRect(),x=(q.left+q.right)/2-e,y=(q.top+q.bottom)/2-f,t=document.elementFromPoint((q.left+q.right)/2,(q.top+q.bottom)/2);return [Math.round(Math.atan2(y,x)*180/Math.PI),t===d]})};
    o.deux=mesure(2);o.trois=mesure(3);plasmaMax=pm;a.role=role;render();
    showPage('table');openArbresClasse((catalog.classes||[])[0]&&catalog.classes[0].name||'Gardien');await new Promise(ok=>setTimeout(ok,150));const v=[...document.querySelectorAll('#arbres button')].find(b=>/Vue joueur/.test(b.textContent));
    if(v){v.click();await new Promise(ok=>setTimeout(ok,200));o.bandeau=[...document.querySelectorAll('#arbres .arbre-col-groupes:has(.arbre-frise)>.arbre-titre')].every(t=>getComputedStyle(t).display==='none');v.click()}else o.bandeau=true;arbresDialog.close();return o});
   const ok=a=>!!a&&a.every(([g,dessus])=>g>=105&&g<=165&&dessus)&&Math.abs(a.reduce((s,[g])=>s+g,0)/a.length-135)<=3; // v1.480 : quart bas gauche
   dit(r.absent||(ok(r.deux)&&ok(r.trois)&&r.bandeau),'Plasma sur le quart bas gauche du médaillon, centré ; pas de bandeau au-dessus de la frise en vue joueur',JSON.stringify(r))}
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
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero),J=document.getElementById('journal'),n0=J.children.length,o={};
    log('⁅Ronces⁆ blesse '+h.name+' : 2 dégâts + ⸢Saignée⸣.',{ton:'degats'});log('⁅Ronces⁆ blesse '+h.name+' : 1 dégât + ⸢Saignée⸣.',{ton:'degats'});const l=J.lastElementChild;
    o.cumul=l._brut==='⁅Ronces⁆ blesse '+h.name+' : 3 dégâts + ⸢Saignée⸣.'&&J.children.length===n0+1;log('⁅Ronces⁆ blesse '+h.name+' : 1 dégât.',{ton:'degats'});o.autre=J.children.length===n0+2;
    J.lastElementChild.remove();J.lastElementChild.remove();const t=document.querySelector('.journal-panel>.journal-title');o.titre=!t||getComputedStyle(t).display==='none';
    pick(actors.indexOf(h));render();const a=document.querySelector('.map-panel>.barre-actions .pa-chiffres .t-dmg strong'),b=document.querySelector('.map-panel>.barre-actions .pa-pv .lifebar-text');
    const st=e=>{const c=getComputedStyle(e);return [c.fontFamily,c.fontWeight,c.webkitTextStrokeWidth,c.webkitTextStrokeColor,c.color].join('|')};o.pv=!a||!b||st(a)===st(b);o.trait=a?getComputedStyle(a).webkitTextStrokeWidth:null;return o});
   dit(r.cumul&&r.autre&&r.titre&&r.pv&&r.trait==='3.5px','journal : dégâts identiques cumulés, autres à part, sans titre ; barre : PV à la police et au contour (3,5 px) des Dégâts',JSON.stringify(r))}
  // v1.469 : les fenêtres de la Table portent le cadre à fleuron (kit-fenetre) ; leur titre laisse le fleuron à gauche.
  {const r=await p.evaluate(()=>{showPage('table');const P=[...document.querySelectorAll('main.layout>.stack:is(.left,.right)>.panel')].filter(x=>x.offsetWidth&&!document.body.classList.contains('journal-translucide'));
    return P.map(x=>{const t=x.querySelector(':scope>:is(.turn-head,h2,.eyebrow)'),r=x.getBoundingClientRect(),ey=t&&t.querySelector('.eyebrow'),c=t&&t.offsetParent&&(ey&&ey.offsetParent?ey:t);let g=null;if(c){const rg=document.createRange();rg.selectNodeContents(c);g=Math.round(rg.getBoundingClientRect().left-r.left)}
     return {cadre:getComputedStyle(x).borderImageSource.includes('kit-fenetre'),titre:g}})});
   dit(r.length>=3&&r.every(x=>x.cadre&&(x.titre===null||x.titre>=40)),'Table : fenêtres au cadre à fleuron, titre à droite du fleuron',JSON.stringify(r))}
  // v1.468 : onglets de la barre d'action — Plasma à gauche, états au milieu, mouvement à droite ; un PA/PM dépensé laisse un vide noir ; vue des joueurs sans Tour de combat ni Combattants.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x));pick(actors.indexOf(h));render();const og=document.querySelector('.map-panel>.barre-actions>.barre-onglets');if(!og)return {absent:true};
    const k=['ressource','etats','mvt'].map(c=>og.querySelector(':scope>.o-'+c));k.forEach(o=>o.style.display='flex');const x=k.map(o=>o.getBoundingClientRect().left);k.forEach(o=>o.style.display='');
    const o={ordre:x[0]<x[1]&&x[1]<x[2]},b=document.querySelector('.map-panel>.barre-actions .pa-billes>.pt.vide');o.vide=!b||/rgb\(0, 0, 0\)/.test(getComputedStyle(b).backgroundImage);
    const v0=view;view='player';render();{const m=document.querySelector('.map-panel>.mapbar').getBoundingClientRect(),n=document.querySelector('header>nav.tabs'),rn=n.getBoundingClientRect(),dern=[...n.children].filter(x=>x.offsetWidth).pop(),ip=document.getElementById('indice-perf');
     o.barre=m.top>=rn.top&&m.bottom<=rn.bottom&&(!dern||m.left>dern.getBoundingClientRect().right)&&(!ip||!ip.getClientRects().length||m.right<=ip.getBoundingClientRect().left)}const vis=q=>{const e=document.querySelector(q);const pn=e&&e.closest('.panel');return !!pn&&getComputedStyle(pn).display!=='none'};o.joueur=[vis('#round'),vis('#actors'),vis('#journal')];view=v0;render();o.mj=[vis('#round'),vis('#actors')];return o});
   dit(r.absent||(r.ordre&&r.vide&&r.barre&&r.joueur.join()==='false,false,true'&&r.mj.join()==='true,true'),'barre d’action : onglets Plasma, états, mouvement de gauche à droite ; PA/PM dépensé en vide noir ; vue des joueurs : journal seul, outils de la carte dans la barre des menus',JSON.stringify(r))}
  // v1.467 : Dégâts, DEF et PV centrés sur l'intérieur dessiné du bandeau (milieu à 71 px des 192 de la barre ; v1.558, sous la jauge d'XP d'un aventurier : 78 px) ; Soin et camp à 100 % lèvent Armure et Nécrose.
  {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero&&!x.horsCarte&&alive(x));pick(actors.indexOf(h));render();const B=document.querySelector('.map-panel>.barre-actions'),P=B&&B.querySelector('.portrait-actif');if(!P||!P.querySelector('.pa-chiffres'))return {absent:true};
    const rb=B.getBoundingClientRect(),e=rb.height/192,m=rb.top+(B.classList.contains('adverse')?71:78)*e,ec=s=>{const x=P.querySelector(s).getBoundingClientRect();return Math.round((x.top+x.height/2-m)*10)/10};
    const o={dmg:ec('.t-dmg'),def:ec('.t-def'),pv:ec('.pa-pv')};h.armure=3;h.necrose=0;appliqueNecrose(h,2);h.hp=1;
    const b=[...document.querySelectorAll('#hp-buttons button')].find(x=>x.textContent==='Soin');markOnly(actors.indexOf(h));b.click();o.soin=[armureDe(h),necroseDe(h),h.hp===h.max];
    h.armure=2;appliqueNecrose(h,2);remettreCamp(true);o.camp=[armureDe(h),necroseDe(h),h.hp===h.max];return o});
   dit(r.absent||([r.dmg,r.def,r.pv].every(v=>Math.abs(v)<=1.5)&&r.soin.join()==='0,0,true'&&r.camp.join()==='0,0,true'),'barre d’action : Dégâts, DEF et PV centrés dans le bandeau ; Soin et 100 % lèvent Armure et Nécrose',JSON.stringify(r))}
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

 /* ---------- v1.420 — Le nouvel habillage : allumé par défaut, un réglage le retire, le mode nuit garde son interface ---------- */
 etape='Habillage';console.log(etape);
 {const r=await p.evaluate(()=>{showPage('table');const lit=()=>({on:document.body.classList.contains('ui-refonte'),haut:Math.round(document.querySelector('header').getBoundingClientRect().height),
    cadre:getComputedStyle(document.querySelector('main.layout>.stack.left>.panel')).borderImageSource.includes('kit-fenetre'),bouton:document.getElementById('habillage-switch').textContent});
   const a=lit();document.getElementById('habillage-switch').click();const b=lit();document.getElementById('habillage-switch').click();const c=lit();
   document.body.classList.add('sombre');poseHabillage();const nuit=document.body.classList.contains('ui-refonte');document.body.classList.remove('sombre');poseHabillage();return {a,b,c,nuit}});
  dit(r.a.on&&r.a.cadre&&r.a.bouton==='Désactiver','le nouvel habillage est là par défaut',JSON.stringify(r.a));
  dit(!r.b.on&&!r.b.cadre&&r.b.bouton==='Activer'&&r.b.haut>r.a.haut,'« Désactiver » rend l’interface d’avant',JSON.stringify(r.b));
  dit(r.c.on&&!r.nuit,'« Activer » le remet ; le mode nuit garde son interface',JSON.stringify({c:r.c,nuit:r.nuit}))}
 {const r=await p.evaluate(()=>{const v=[];showPage('armory');v.push(getComputedStyle(document.querySelector('#armory-page>.panel')).borderImageSource.includes('kit-panneau'));
   openItem(0);v.push(getComputedStyle(document.getElementById('item-editor')).borderImageSource.includes('kit-panneau'));document.getElementById('item-editor').close();
   showPage('table');document.getElementById('habillage-switch').click();v.push(getComputedStyle(document.querySelector('#armory-page>.panel')).borderImageSource==='none');document.getElementById('habillage-switch').click();return v});
  dit(r.every(Boolean),'phase 2 : les pages et les fenêtres prennent le cadre commun ; le réglage l’enlève partout',JSON.stringify(r))}
 {const r=await p.evaluate(()=>{const h=actors.find(x=>x.hero);if(!h)return null;openArbres(h);const D=document.getElementById('arbres'),fond=()=>getComputedStyle(D).borderImageSource.includes('kit-panneau');
   const v={fiche:D.classList.contains('fiche-aventurier'),on:fond()};document.getElementById('habillage-switch').click();v.off=fond();document.getElementById('habillage-switch').click();D.close();return v});
  dit(!!r&&r.fiche&&r.on===true&&r.off===false,'la fiche Aventurier au cadre du kit ; le réglage la rend comme avant',JSON.stringify(r))}
 {const r=await p.evaluate(()=>{showPage('heroes');const P=document.querySelector('#heroes-page>.panel'),c=document.querySelector('#hero-grid .hero-vignette'),lit=()=>[getComputedStyle(P).borderImageSource.includes('kit-panneau'),!!c&&getComputedStyle(c).borderImageSource.includes('kit-carte')];
   const on=lit();document.getElementById('habillage-switch').click();const off=lit();document.getElementById('habillage-switch').click();showPage('table');return {on,off}});
  dit(r.on.every(Boolean)&&!r.off.some(Boolean),'page Aventuriers : cadre bronze et cartes de la maquette ; le réglage les enlève',JSON.stringify(r))}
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
  dit(r.adverse&&r.heros&&r.lAdv<r.lHeros,'barre d’action d’un adversaire : à la largeur de ce qu’il a, sans places libres ni grands boutons',JSON.stringify(r));
  dit(Math.abs(r.r1[0]-r.r2[0])<=1&&Math.abs(r.r1[1]-r.r2[1])<=1&&r.bas>=9,'barre d’action : les deux rangées commencent et finissent au même endroit, de la marge sous la seconde',JSON.stringify(r));
  dit(r.gauche&&r.droite,'journal : plus de vignette ni de flèche, d’un camp comme de l’autre',JSON.stringify(r));
  dit(r.vfx.join()===(/[ÉE]p[ée]e/.test(r.vfxArme)?'taillade':r.vfx[0])+',estoc,contondant,contondant,griffes'&&r.vfxPose,'au contact, la planche VFX de l’arme sur la cible (taillade, estoc, choc, griffes)',JSON.stringify(r));
  // v1.444 : les VFX passent au-dessus des socles ; les chiffres des raccourcis, cachés sauf réglage ; la sphère gagnée sans « +1 ».
  {const r=await p.evaluate(()=>{const o={},b=document.querySelector('section.attack-card .choix-attaques button.btn-action[data-touche]'),chiffre=()=>b?getComputedStyle(b,'::after').display:'?';
    o.dessus=+getComputedStyle(document.getElementById('floaters')).zIndex>6;o.cache=chiffre()==='none';document.getElementById('raccourcis-chiffres-switch').click();o.montre=chiffre()!=='none';
    document.getElementById('raccourcis-chiffres-switch').click();o.recache=chiffre()==='none'&&!document.body.classList.contains('raccourcis-visibles');
    const h=actors.find(a=>a.hero&&!a.horsCarte),av=document.querySelector('#actors .actor[data-index="'+actors.indexOf(h)+'"] .avatar');flotteGemme(h,'eclat','rubis',1);const g=[...document.querySelectorAll('body>.flotte-sphere')].pop();
    o.gemme=!!g&&!!g.querySelector('img')&&!g.querySelector('b')&&!!av&&Math.abs(parseFloat(g.style.left)-(av.getBoundingClientRect().left+av.getBoundingClientRect().width/2))<1&&!document.querySelector('#couche-spheres .flotte-sphere');if(g)g.remove();o.touche=!!b;return o});
   dit(r.dessus&&r.touche&&r.cache&&r.montre&&r.recache&&r.gemme,'VFX au-dessus des socles ; « Afficher les raccourcis claviers » montre ou cache les chiffres ; la sphère gagnée sur le token de la liste, sans « +1 »',JSON.stringify(r))}
  dit(r.titre&&r.haut===260&&r.rendu!==260,'barre de carte sans le nom du lieu ; hauteur du journal réglable',JSON.stringify(r))}
 // v1.435 : barre grise d'un adversaire standard, jetons et taille du texte du journal, boîtes et barre d'action redimensionnables et déplaçables.
 {const r=await p.evaluate(()=>{showPage('table');const h=actors.find(x=>x.hero),e=actors.find(x=>!x.hero&&alive(x)&&(x.type||'standard')==='standard'),B=document.querySelector('.map-panel>.barre-actions'),L=document.querySelector('main.layout'),v={};
   if(e){pick(actors.indexOf(e));render();v.gris=B.classList.contains('type-standard')&&getComputedStyle(B,'::before').borderImageSource.includes('kit-barre-action-gris')}else v.gris=true;
   pick(actors.indexOf(h));render();v.beige=!B.classList.contains('type-standard');
   log(h.name+' fouille.',{ton:'carte',toujours:true});const li=document.getElementById('journal').lastElementChild,n=li.querySelector('.j-name');
   v.jeton=!!n&&n.dataset.qui===String(h.id)&&n.title.includes(h.name)&&n.getBoundingClientRect().width<40&&n.textContent===nomNum(h);
   const z0=getComputedStyle(li).zoom,bt=document.querySelectorAll('.journal-taille button');bt[1].click();v.grand=parseFloat(getComputedStyle(li).zoom)>parseFloat(z0);bt[0].click();v.rendu=getComputedStyle(li).zoom===z0;li.remove();
   const P=document.querySelector('main.layout>.stack.left>.panel:has(#actors)')||document.querySelector('main.layout>.stack.left>.panel'),k=P.dataset.fenetre /* v1.489 : la fenêtre des PV épouse ses boutons, on essaie sur Combattants */,f0=lisFenetres();v.coin=!!P.querySelector(':scope>.poignee-coin')&&!!B.querySelector(':scope>.poignee-coin');
   gardeFenetres({...f0,[k]:{x:300,y:200,w:333,h:222}});placeTablePleine();const q=P.getBoundingClientRect(),lr=L.getBoundingClientRect();v.boite=P.classList.contains('flottante')&&Math.round(q.width)===333&&Math.round(q.height)===222&&Math.round(q.left-lr.left)===300;
   gardeFenetres(f0);placeTablePleine();v.rangee=!P.classList.contains('flottante');
   const t0=lisTailles(),b0=B.getBoundingClientRect();gardeTailles({...t0,bx:-80,by:-120,be:.8});mesureZoneLibre(B.parentElement);const b1=B.getBoundingClientRect();
   v.barre=Math.abs(b1.width-B.offsetWidth*.8)<2&&b1.bottom<b0.bottom-100;gardeTailles(t0);mesureZoneLibre(B.parentElement);const b2=B.getBoundingClientRect();v.remise=Math.abs(b2.left-b0.left)<2&&Math.abs(b2.width-b0.width)<2;return v});
  dit(r.gris&&r.beige,'barre d’action d’un adversaire standard : le modèle gris',JSON.stringify(r));
  dit(r.jeton&&r.grand&&r.rendu,'journal : le combattant en jeton, son nom au survol (rétabli v1.489) ; la taille du texte se règle',JSON.stringify(r));
  dit(r.coin&&r.boite&&r.rangee&&r.barre&&r.remise,'mode ⇔ : boîtes et barre d’action redimensionnables et déplaçables, places gardées',JSON.stringify(r))}
 // v1.437 : huit places principales, un bouton déplacé garde sa place et son raccourci suit ; le focus dans sa sphère ; l'indice de performance dans la bande du menu.
 {const r=await p.evaluate(()=>{showPage('table');const h=actors.find(x=>x.hero),e=actors.findIndex(x=>!x.hero&&alive(x)),B=document.querySelector('.map-panel>.barre-actions'),v={};pick(actors.indexOf(h));render();tailleRondsBarre(B);
   const haut=()=>[...B.querySelectorAll('[data-place]')].filter(x=>x.offsetParent&&+x.dataset.place<8).length,b=B.querySelector('#attack-choices button.btn-action[data-place]'),cle=cleBouton(b),b0=h.barre;
   v.huit=haut()===8&&B.querySelectorAll('.gros-boutons>button').length===2&&getComputedStyle(document.getElementById('inventaire-table')).display==='none';
   h.barre={[cle]:5};tailleRondsBarre(B);v.place=b.dataset.place==='5'&&b.style.order==='105'&&b.dataset.touche==='1'&&haut()===8;h.barre={[cle]:12};tailleRondsBarre(B);v.bas=b.dataset.place==='12'&&b.style.getPropertyValue('--t')==='var(--b2)';
   if(b0===undefined)delete h.barre;else h.barre=b0;tailleRondsBarre(B);v.rendu=b.dataset.place==='0';
   const c0=ciblesDe(h).slice();poseCibles(h,[e]);render();const f=B.querySelector('.pa-focus');v.focus=!!f&&!f.classList.contains('auto')&&f.title===nomNum(actors[e])&&getComputedStyle(f).backgroundImage.includes('kit-focus');poseCibles(h,c0);render();
   const ip=document.getElementById('indice-perf');if(ip){placeIndicePerf();const q=ip.getBoundingClientRect(),n=document.querySelector('header>nav.tabs').getBoundingClientRect();v.indice=q.top>=n.top&&q.bottom<=n.bottom&&q.right>n.right-60}else v.indice=true;return v});
  dit(r.huit&&r.place&&r.bas&&r.rendu,'barre d’action : huit places principales, deux grands boutons ; un bouton déplacé garde sa place, son raccourci suit',JSON.stringify(r));
  dit(r.focus&&r.indice,'le focus dans sa sphère, sur le médaillon ; l’indice de performance dans la bande du menu',JSON.stringify(r))}
 // v1.438 : toutes les infobulles dans le cadre de la planche, la pointe raccordée ; la teinte en filet ; sans l'habillage, la bulle d'avant.
 {const r=await p.evaluate(()=>{showPage('table');const b=document.getElementById('crier')||document.querySelector('#attack-row button');const lit=()=>{const d=document.createElement('div');d.className='talent-detail large bulle-action';d.textContent='Essai';
    ouvrirBulle(b,d,'bulle-talent');const B=document.querySelector('.bulle'),c=B&&B.firstElementChild,v={cadre:!!c&&getComputedStyle(c).borderImageSource.includes('kit-bulle.webp'),pointe:!!B&&getComputedStyle(B,'::after').backgroundImage.includes('kit-bulle-pointe'),filet:!!c&&getComputedStyle(c,'::before').width==='3px'};fermerBulle();return v};
   const on=lit();document.getElementById('habillage-switch').click();const off=lit();document.getElementById('habillage-switch').click();return {on,off}});
  dit(r.on.cadre&&r.on.pointe&&r.on.filet&&!r.off.cadre&&!r.off.pointe,'infobulles : le cadre et la pointe de la planche, la teinte en filet ; le réglage rend celles d’avant',JSON.stringify(r))}
 {const r=await p.evaluate(()=>{showPage('table');const B=document.querySelector('.map-panel>.barre-actions'),b=B.querySelector('#attack-choices button[data-genre]');if(!b)return null;const g0=b.dataset.genre,v={};
   const ouvre=()=>{const d=document.createElement('div');d.className='talent-detail large bulle-action';d.textContent='Essai';ouvrirBulle(b,d,'bulle-talent');const L=document.querySelector('.bulle'),c=L.firstElementChild,o={g:L.dataset.genre,cadre:getComputedStyle(c).borderImageSource,pointe:getComputedStyle(L,'::after').backgroundImage,filet:getComputedStyle(c,'::before').display};fermerBulle();return o};
   b.dataset.genre='reaction';v.rea=ouvre();b.dataset.genre=g0;
   const t=document.createElement('div');t.className='talent-detail large t-mvt';t.textContent='Essai';ouvrirBulle(document.getElementById('round'),t,'bulle-talent');v.type=document.querySelector('.bulle').dataset.genre;fermerBulle();
   const f=B.querySelector('.pa-focus');v.focus=f?Math.round(parseFloat(getComputedStyle(f).width)):'—';return v});
  dit(!!r&&r.rea.g==='reaction'&&r.rea.cadre.includes('kit-bulle-reaction')&&r.rea.pointe.includes('kit-bulle-pointe-reaction')&&r.rea.filet==='none'&&r.type==='mouvement','infobulles teintées : la couleur du bouton survolé, sinon celle du type du talent',JSON.stringify(r))}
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
 {const r=await p.evaluate(async()=>{const css=await (await fetch('./refonte.css')).text(),urls=[...new Set([...css.matchAll(/url\(([^)]+)\)/g)].map(m=>m[1]))];
   const hors=urls.filter(u=>!/img\/ui\/(kit-[a-z-]+|casque)\.webp$/.test(u)),manque=[];for(const u of urls){const q=await fetch('./'+u,{method:'HEAD'});if(!q.ok)manque.push(u)}
   const c=document.createElement('input');c.type='checkbox';document.body.append(c);const img=getComputedStyle(c).backgroundImage.includes('kit-case');c.remove();return {n:urls.length,hors,manque,img}});
  dit(r.n>10&&!r.hors.length&&!r.manque.length&&r.img,'kit unique : toutes les boîtes de l’habillage sortent du kit, cases comprises',JSON.stringify(r))}
 {const r=await p.evaluate(()=>{showPage('table');const h=actors.find(x=>x.hero),k=actors.indexOf(h),avant=h.hp;h.hp=Math.max(1,Math.round(h.max/2));pick(k);render();
   const ligne=document.querySelector('#actors .actor[data-index="'+k+'"]'),pa=document.querySelector('.map-panel>.barre-actions>.portrait-actif');
   const av=ligne&&ligne.querySelector('.avatar'),v={pv:1,attendu:1,jeton:!!av&&getComputedStyle(av).borderTopColor==='rgb(159, 200, 177)'&&[...ligne.querySelectorAll('.pastilles .pt')].every(x=>x.classList.contains('mvt')?getComputedStyle(x).display==='none':getComputedStyle(x).display!=='none')&&!ligne.querySelector('.vie-ligne:not([style])')?.offsetParent,caches:getComputedStyle(document.getElementById('piste-des')).display==='none'&&getComputedStyle(document.getElementById('sheet')).display==='none',token:!!(pa&&pa.querySelector('.pa-token')),barre:!!(pa&&pa.querySelector('.lifebar')),
    pilules:pa?pa.parentElement.querySelectorAll('.barre-onglets .pa-pilule').length:0,billes:pa?pa.parentElement.querySelectorAll('.barre-onglets .pa-pilule .pt:not(.vide)').length:-1,places:pa?pa.parentElement.querySelectorAll('.barre-onglets .pa-pilule.pa-action .pt').length:-1,
    anneau:!!pa&&pa.querySelectorAll(':scope>.pa-billes>.pt').length===pa.parentElement.querySelectorAll('.barre-onglets .pa-pilule .pt').length&&pa.querySelectorAll(':scope>.pa-billes>.pt').length>0&&getComputedStyle(pa.parentElement.querySelector('.barre-onglets>.o-pa')).display==='none',
    onglets:(()=>{const B=pa.parentElement,og=B.querySelector(':scope>.barre-onglets'),o=og.querySelector('.o-pa'),b=B.getBoundingClientRect(),q=o.getBoundingClientRect();return getComputedStyle(o).backgroundImage.includes('kit-barre-onglet-g')&&q.bottom<=b.top+50*b.height/192&&q.top<b.top+41*b.height/192&&document.getElementById('targets').parentElement.classList.contains('o-etats')&&!pa.querySelector('.pa-pilule')})(),placesMax:pointsMax(h,'action'),
    libres:(()=>{const B=pa.parentElement;tailleRondsBarre(B);const r1=[...B.querySelectorAll('#attack-choices>button')].filter(x=>x.offsetParent&&x.dataset.genre!=='bonus').length;return B.querySelectorAll(':scope>.emplacement.r1').length+r1>=7&&B.querySelectorAll(':scope>.emplacement.r2').length>0})(),coins:getComputedStyle(pa.parentElement.querySelector('#attack-choices button')).borderTopLeftRadius==='11%',
    colonne:(()=>{const j=document.querySelector('main.layout>.stack.right>.panel'),B=pa.parentElement.getBoundingClientRect();return !j||j.getBoundingClientRect().left>B.right||j.getBoundingClientRect().bottom<=B.top+41*B.height/192+1})(),gros:pa.parentElement.querySelectorAll('.gros-boutons>*').length,talents:!!pa.parentElement.querySelector('.gros-boutons>button'),support:getComputedStyle(pa.parentElement.querySelector('#attack-choices button')).backgroundImage.includes('kit-btn-action'),attendues:(pastillesPoints(h).match(/class="pt /g)||[]).length,gabarit:/kit-barre-(action|xp)/.test(getComputedStyle(pa.parentElement,'::before').backgroundImage),dedans:(()=>{const B=pa.parentElement.getBoundingClientRect();return [...pa.parentElement.querySelectorAll('button.btn-action')].filter(x=>x.offsetParent).every(x=>{const q=x.getBoundingClientRect();return q.left>=B.left+170&&q.right<=B.right-20&&q.top>=B.top+90&&q.bottom<=B.bottom})})(),
    cachee:(()=>{document.body.classList.add('actions-autrui');const c=getComputedStyle(pa.parentElement).display==='none';document.body.classList.remove('actions-autrui');return c})()};h.hp=avant;render();return v});
  dit(r.pilules===2&&r.billes===r.attendues&&r.places===r.placesMax&&r.gabarit&&r.dedans&&r.cachee&&r.gros===2&&r.talents&&r.support&&r.libres&&r.coins&&r.colonne&&r.onglets&&r.anneau,'barre d’action : la barre dessinée, boutons carrés sur leur support, places libres montrées, PA et PM autour du médaillon, états dans les onglets au-dessus d’elle, deux grands boutons, le journal au-dessus d’elle ; cachée pour les actions d’un autre',JSON.stringify(r));
  dit(r.jeton&&r.caches&&r.token&&r.barre,'Table : combattants en simples jetons de la carte, piste de dés et fiche cachées, le sélectionné dans la barre d’action',JSON.stringify(r))}
 {const r=await p.evaluate(()=>{showPage('accueil');const B=document.getElementById('accueil-actifs'),n=()=>B.querySelectorAll('.accueil-heros').length,v={tous:n()};
   document.querySelector('#accueil-page [data-vue="liste"]').click();v.liste=B.classList.contains('en-liste');document.querySelector('#accueil-page [data-vue="grille"]').click();
   const h=actors.find(x=>x.hero),c=document.getElementById('accueil-cherche');c.value=h.name.slice(0,3);c.dispatchEvent(new Event('input'));v.cherche=n();c.value='zzzz';c.dispatchEvent(new Event('input'));v.aucun=n();c.value='';c.dispatchEvent(new Event('input'));
   v.joueurs=!!document.getElementById('accueil-joueurs');v.tuiles=document.querySelectorAll('.accueil-tuile').length;
   const b=B.querySelectorAll('.accueil-heros .accueil-actions .fiche-icone')[1];if(b)b.click();v.fiche=arbresDialog.open&&arbresOnglet;if(arbresDialog.open)arbresDialog.close();
   document.querySelectorAll('.accueil-tuile')[2].click();v.page=document.body.classList.contains('page-maps');showPage('table');return v});
  dit(r.tous>0&&r.liste&&r.cherche>=1&&r.cherche<=r.tous&&r.aucun===0&&!r.joueurs&&r.tuiles===6&&r.fiche==='inventaire'&&r.page,'Accueil à la maquette : grille / liste, recherche, bouton Inventaire de la carte, accès rapides',JSON.stringify(r))}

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
 await p.close();
}catch(e){soucis.push(etape+' : l’essai s’est arrêté — '+String(e.message).split('\n')[0])}
finally{await ctx.close().catch(()=>{});serveur.close();try{fs.rmSync(profil,{recursive:true,force:true})}catch(e){}}

const uniques=[...new Set(erreurs)];
if(uniques.length){console.log('Erreurs de page');uniques.forEach(e=>console.log('  ✗ '+e))}
if(soucis.length||uniques.length){console.error('✗ essai en navigateur : '+(soucis.length+uniques.length)+' souci(s)');soucis.forEach(s=>console.error('   '+s));process.exit(1)}
console.log('✓ essai en navigateur : tout passe');
