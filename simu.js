/* v2.001 — Simu : le laboratoire d'équilibrage du MJ. Deux combattants face à face — une arme de l'Armurerie, un aventurier de la table
   ou un monstre du Bestiaire, puis tout se règle à la main : dés, bonus de Dégâts, vitesse, PV, DEF, couleur (blanche, rouge, noire), Blocage. Chaque coup est
   joué par le moteur (resolveAttack, comme le banc d'équilibrage du Bestiaire), sous la DEF actuelle (un seuil) et sous la DEF lancée de
   Combat v2 (defLancee), côte à côte : dégâts moyens, DPS, temps pour abattre, dans les deux sens. Sans talents ni états qui durent. */
const simuPage=document.createElement('main');simuPage.id='simu-page';document.body.append(simuPage);
// L'onglet, après le Bestiaire ; le MJ seul le voit (il n'est pas parmi les onglets qu'on ouvre aux joueurs).
PAGES.push('simu');{const b=document.createElement('button');b.dataset.page='simu';b.textContent='Simu';b.onclick=()=>showPage('simu');const be=tabs.querySelector('button[data-page="bestiary"]');if(be)be.after(b);else tabs.append(b);if(typeof majOnglets==='function')majOnglets()}
const SIMU_N=4000,SIMU_ABATTRE=1000;
// La vitesse d'une arme, selon sa sorte, en millisecondes : 2 s à une main, 3 s à distance, 3,5 s à deux mains.
const SIMU_CADENCES={contact:2000,distance:3000,deuxMains:3500};
const simuVitesse=w=>(w&&w.ranged===true?SIMU_CADENCES.distance:w&&weaponHands(w)===2?SIMU_CADENCES.deuxMains:SIMU_CADENCES.contact)/1000;
function simuSources(){const l=items(),armes=l.filter(o=>o&&o.category==='weapon'&&o.dice).sort((x,y)=>String(x.name).localeCompare(String(y.name),'fr'));
 const heros=actors.filter(a=>a&&a.hero),monstres=(catalog.monsters||[]).filter(m=>m&&!m.pnj).sort((x,y)=>String(x.name).localeCompare(String(y.name),'fr'));
 return {armes,heros,monstres}}
// Ce qu'un combattant apporte : son attaque de base et sa défense.
function simuProfil(a){const p=eqProfil(a,''),v=defV2De(a);return {pool:p.pool.slice(),bonus:p.bonus,vitesse:caCadence(a)/1000,pv:p.pv,def:p.def,couleur:v.couleur,blocage:v.blocage}}
// Un coup, sous l'une ou l'autre DEF.
function simuCoup(at,ci,v2){const dice=[];EQ_COULEURS.forEach(c=>{for(let k=0;k<(at.pool[c]|0);k++)dice.push([eqDe(),c])});if(!dice.length)return {d:0,echec:false,crit:false};
 try{let r=resolveAttack({dice,def:v2?0:ci.def,dmg:at.bonus,round:1,criticalColor:criticalColor(at.pool),roll:eqDe});
  if(v2)r=defLancee(r,{des:ci.def,rouge:ci.couleur==='rouge',noire:ci.couleur==='noire',blocage:ci.blocage,roll:eqDe});return {d:r.failed?0:Math.max(0,r.damage|0),echec:!!r.failed,crit:!!r.critical}}
 catch(e){return {d:0,echec:false,crit:false}}}
function simuDuel(at,ci,v2){let s=0,zero=0,ech=0,crit=0;for(let i=0;i<SIMU_N;i++){const c=simuCoup(at,ci,v2);s+=c.d;if(!c.d)zero++;if(c.echec)ech++;if(c.crit)crit++}
 const moy=s/SIMU_N,coups=[];if(moy>0)for(let i=0;i<SIMU_ABATTRE;i++){let pv=ci.pv,k=0;while(pv>0&&k<EQ_TOURS_MAX){pv-=simuCoup(at,ci,v2).d;k++}coups.push(pv>0?EQ_TOURS_MAX+1:k)}
 const jamais=!coups.length||coups.filter(x=>x>EQ_TOURS_MAX).length/coups.length>.5,n=eqMoy(coups);
 return {moy,zero:zero/SIMU_N,echec:ech/SIMU_N,crit:crit/SIMU_N,dps:at.vitesse>0?moy/at.vitesse:0,coups:jamais?null:n,temps:jamais?null:n*at.vitesse}}
const simu={A:null,B:null};
function simuCamp(cle,titre){const P=simu[cle],{armes,heros,monstres}=simuSources(),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
 const sec=el('section','eq-bloc'),choix=document.createElement('select');choix.setAttribute('aria-label',titre);
 choix.append(new Option('—',''));[['Armurerie',armes.map(o=>['w:'+o.id,o.name])],['Aventuriers',heros.map(a=>['h:'+a.id,a.name])],['Bestiaire',monstres.map(m=>['m:'+m.id,m.name])]]
  .forEach(([n,l])=>{if(!l.length)return;const g=document.createElement('optgroup');g.label=n;l.forEach(([k,t])=>g.append(new Option(t,k)));choix.append(g)});
 choix.value=P.source||'';
 // Une arme ne change que l'attaque ; un combattant change tout.
 choix.onchange=()=>{const k=choix.value,id=k.slice(2);P.source=k;
  if(k.startsWith('w:')){const w=items().find(o=>o&&o.id===id);if(w){P.nom=w.name;P.pool=diceToPool(w.dice)||P.pool;P.bonus=0;P.vitesse=simuVitesse(w)}}
  else if(k.startsWith('h:')){const a=actors.find(o=>o&&o.id===id);if(a)Object.assign(P,simuProfil(a),{nom:a.name})}
  else if(k.startsWith('m:')){const m=(catalog.monsters||[]).find(o=>o&&o.id===id);if(m)try{Object.assign(P,simuProfil(fromMonster(m,true)),{nom:m.name})}catch(e){}}
  renderSimu()};
 // v2.002 : des pastilles au dessin des dés (la face, la teinte, − / champ / +) ; les autres chiffres portent leur icône.
 const pastille=(teinte,clair,icone,nom,get,set,min,max,pas=1)=>{const d=el('div','die-pick'+(clair?' clair':''));d.style.setProperty('--teinte',teinte);d.title=nom;
  const sq=el('i','die-sq');sq.setAttribute('aria-hidden','true');if(typeof icone==='string')sq.style.setProperty('--face',icone);else if(icone)sq.append(icone);
  const i=document.createElement('input');i.type='number';i.min=String(min);i.max=String(max);i.step=String(pas);i.value=String(get());i.setAttribute('aria-label',nom);
  const pose=v=>{if(!Number.isFinite(v))return;v=Math.max(min,Math.min(max,Math.round(v/pas)*pas));v=Math.round(v*10)/10;set(v);simuCalculeBientot();return v};
  i.oninput=()=>pose(Number(i.value));i.onchange=()=>{i.value=String(get())};
  const bouton=(t,k)=>{const b=el('button','',t);b.type='button';b.setAttribute('aria-label',nom+(k<0?' : moins':' : plus'));b.onclick=()=>{i.value=String(pose(get()+k*pas))};return b};
  d.append(sq,bouton('−',-1),i,bouton('+',1));return d};
 const legende=(p,lib)=>{const f=el('div','simu-champ');f.append(p,el('span','',lib));return f};
 const des=el('div','mini-pool');EQ_COULEURS.forEach(c=>des.append(pastille(colors[c],!DARK_DIE.includes(c),dieFace(c),types[c],()=>P.pool[c]|0,v=>{P.pool[c]=v},0,12)));
 const teinte=k=>'rgb('+STAT_TINTS[k]+')',ico=c=>logoBonus({carac:c}),horloge=el('span','simu-horloge','⏱');
 const attaque=el('div','simu-ligne');attaque.append(legende(pastille(teinte('dmg'),false,iconeDegats(),'Bonus de Dégâts',()=>P.bonus,v=>{P.bonus=v},0,99),'Bonus de Dégâts'),
  legende(pastille(teinte('pa'),false,horloge,'Vitesse (s)',()=>P.vitesse,v=>{P.vitesse=v},.1,30,.1),'Vitesse (s)'));
 const defense=el('div','simu-ligne');defense.append(legende(pastille(teinte('pv'),false,ico('pv'),'PV',()=>P.pv,v=>{P.pv=v},1,9999),'PV'),
  legende(pastille(teinte('def'),false,ico('def'),'DEF',()=>P.def,v=>{P.def=v;majEcus()},0,DEF_MAX),'DEF'),
  legende(pastille(teinte('def'),false,ico('def'),'Blocage',()=>P.blocage,v=>{P.blocage=v},0,20),'Blocage'));
 // La couleur de la DEF : trois écus, celui choisi cerclé d'or.
 const couleurs=el('div','simu-couleurs');couleurs.setAttribute('role','radiogroup');couleurs.setAttribute('aria-label','Couleur de DEF');
 const majEcus=()=>couleurs.replaceChildren(...COULEURS_DEF.map(([c,lib])=>{const b=el('button','simu-couleur'+((P.couleur||'')===c?' on':''));b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',String((P.couleur||'')===c));
  b.append(shieldBadge(ecuTexte(Math.max(1,P.def|0),c,0)),el('span','','DEF '+lib.toLowerCase()));b.onclick=()=>{P.couleur=c;majEcus();simuCalculeBientot()};return b}));
 majEcus();
 sec.append(el('h3','',titre),choix,el('p','etiquette','Attaque'),des,attaque,el('p','etiquette','Défense'),defense,couleurs);return sec}
let simuMinuterie=0;
function simuCalculeBientot(){clearTimeout(simuMinuterie);simuMinuterie=setTimeout(simuCalcule,150)}
function simuCalcule(){const out=$('simu-resultats');if(!out)return;const A=simu.A,B=simu.B,el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
 const s=x=>x===null?'jamais':eqNb(x)+' s',tableau=(at,ci)=>{const r1=simuDuel(at,ci,false),r2=simuDuel(at,ci,true),t=el('table','eq-table');
  t.innerHTML='<caption></caption><thead><tr><th></th><th>DEF actuelle</th><th>DEF v2</th></tr></thead><tbody></tbody>';t.caption.textContent=(at.nom||'A')+' frappe '+(ci.nom||'B');
  [['Dégâts moyens par coup',r=>eqNb(r.moy)],['Coups à 0',r=>eqPct(r.zero)],['Échecs · critiques',r=>eqPct(r.echec)+' · '+eqPct(r.crit)],['Dégâts par seconde',r=>eqNb(r.dps)],
   ['Coups pour abattre ('+ci.pv+' PV)',r=>r.coups===null?'jamais':eqNb(r.coups)],['Temps pour abattre',r=>s(r.temps)]]
   .forEach(([k,f])=>{const tr=t.tBodies[0].insertRow();if(k==='Dégâts par seconde')tr.className='simu-fort';tr.insertCell().textContent=k;tr.insertCell().textContent=f(r1);tr.insertCell().textContent=f(r2)});return t};
 out.replaceChildren(tableau(A,B),tableau(B,A))}
function renderSimu(){const {armes,heros,monstres}=simuSources();
 // Au premier passage : la première arme contre le premier monstre.
 const vide=()=>({nom:'',source:'',pool:[0,0,0,0,0,0,0,0],bonus:0,vitesse:SIMU_CADENCES.contact/1000,pv:20,def:0,couleur:'',blocage:0});
 if(!simu.A){simu.A=vide();if(armes[0]){const w=armes[0];Object.assign(simu.A,{source:'w:'+w.id,nom:w.name,pool:diceToPool(w.dice),vitesse:simuVitesse(w)})}}
 if(!simu.B){simu.B=vide();const m=monstres[0];if(m)try{Object.assign(simu.B,simuProfil(fromMonster(m,true)),{source:'m:'+m.id,nom:m.name})}catch(e){}}
 const p=document.createElement('section');p.className='cat-panel panel';const h=document.createElement('header');h.className='cat-head';h.innerHTML='<h2>Simu</h2>';
 const camps=document.createElement('div');camps.className='simu-camps';camps.append(simuCamp('A','Attaquant'),simuCamp('B','En face'));
 const res=document.createElement('div');res.id='simu-resultats';res.className='eq-resultat';
 const box=document.createElement('div');box.className='equilibrage';box.append(camps,res);p.append(h,box);simuPage.replaceChildren(p);simuCalcule()}
{const sp=showPage;showPage=function(p,...x){const r=sp(p,...x);if(p==='simu'&&view==='mj')renderSimu();return r}}
