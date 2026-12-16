/* v2.001 — Simu : le laboratoire d'équilibrage du MJ. Deux combattants face à face — une arme de l'Armurerie, un aventurier de la table
   ou un monstre du Bestiaire, puis tout se règle à la main : dés, bonus de Dégâts, vitesse, PV, DEF, couleur, Blocage. Chaque coup est
   joué par le moteur (resolveAttack, comme le banc d'équilibrage du Bestiaire), sous la DEF actuelle (un seuil) et sous la DEF lancée de
   Combat v2 (defLancee), côte à côte : dégâts moyens, DPS, temps pour abattre, dans les deux sens. Sans talents ni états qui durent. */
const simuPage=document.createElement('main');simuPage.id='simu-page';document.body.append(simuPage);
// L'onglet, après le Bestiaire ; le MJ seul le voit (il n'est pas parmi les onglets qu'on ouvre aux joueurs).
PAGES.push('simu');{const b=document.createElement('button');b.dataset.page='simu';b.textContent='Simu';b.onclick=()=>showPage('simu');const be=tabs.querySelector('button[data-page="bestiary"]');if(be)be.after(b);else tabs.append(b);if(typeof majOnglets==='function')majOnglets()}
const SIMU_N=4000,SIMU_ABATTRE=1000;
// La vitesse d'une arme : celle du Combat actif, selon sa sorte.
const simuVitesse=w=>(w&&w.ranged===true?CA.distance:w&&weaponHands(w)===2?CA.deuxMains:CA.contact)/1000;
function simuSources(){const l=items(),armes=l.filter(o=>o&&o.category==='weapon'&&o.dice).sort((x,y)=>String(x.name).localeCompare(String(y.name),'fr'));
 const heros=actors.filter(a=>a&&a.hero),monstres=(catalog.monsters||[]).filter(m=>m&&!m.pnj).sort((x,y)=>String(x.name).localeCompare(String(y.name),'fr'));
 return {armes,heros,monstres}}
// Ce qu'un combattant apporte : son attaque de base et sa défense.
function simuProfil(a){const p=eqProfil(a,''),v=defV2De(a);return {pool:p.pool.slice(),bonus:p.bonus,vitesse:caCadence(a)/1000,pv:p.pv,def:p.def,rouge:v.rouge,blocage:v.blocage}}
// Un coup, sous l'une ou l'autre DEF.
function simuCoup(at,ci,v2){const dice=[];EQ_COULEURS.forEach(c=>{for(let k=0;k<(at.pool[c]|0);k++)dice.push([eqDe(),c])});if(!dice.length)return {d:0,echec:false,crit:false};
 try{let r=resolveAttack({dice,def:v2?0:ci.def,dmg:at.bonus,round:1,criticalColor:criticalColor(at.pool),roll:eqDe});
  if(v2)r=defLancee(r,{des:ci.def,rouge:ci.rouge,blocage:ci.blocage,roll:eqDe});return {d:r.failed?0:Math.max(0,r.damage|0),echec:!!r.failed,crit:!!r.critical}}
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
 const grille=el('div','edit-grid'),nombre=(lib,get,set,min,max,pas)=>{const l=el('label');l.append(lib);const i=document.createElement('input');i.type='number';i.min=String(min);i.max=String(max);if(pas)i.step=String(pas);i.value=String(get());
  i.oninput=()=>{const v=Number(i.value);if(Number.isFinite(v)){set(Math.max(min,Math.min(max,v)));simuCalculeBientot()}};l.append(i);grille.append(l)};
 EQ_COULEURS.forEach(c=>nombre(types[c],()=>P.pool[c]|0,v=>{P.pool[c]=Math.round(v)},0,12));
 nombre('Bonus de Dégâts',()=>P.bonus,v=>{P.bonus=Math.round(v)},0,99);nombre('Vitesse (s)',()=>P.vitesse,v=>{P.vitesse=v},.1,30,.1);
 nombre('PV',()=>P.pv,v=>{P.pv=Math.round(v)},1,9999);nombre('DEF',()=>P.def,v=>{P.def=Math.round(v)},0,DEF_MAX);nombre('Blocage',()=>P.blocage,v=>{P.blocage=Math.round(v)},0,20);
 const rouge=el('label','field-check'),cb=document.createElement('input');cb.type='checkbox';cb.checked=!!P.rouge;cb.onchange=()=>{P.rouge=cb.checked;simuCalculeBientot()};rouge.append(cb,'DEF rouge');grille.append(rouge);
 sec.append(el('h3','',titre),choix,grille);return sec}
let simuMinuterie=0;
function simuCalculeBientot(){clearTimeout(simuMinuterie);simuMinuterie=setTimeout(simuCalcule,150)}
function simuCalcule(){const out=$('simu-resultats');if(!out)return;const A=simu.A,B=simu.B,el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
 const s=x=>x===null?'jamais':eqNb(x)+' s',tableau=(at,ci)=>{const r1=simuDuel(at,ci,false),r2=simuDuel(at,ci,true),t=el('table','eq-table');
  t.innerHTML='<caption></caption><thead><tr><th></th><th>DEF actuelle</th><th>DEF v2</th></tr></thead><tbody></tbody>';t.caption.textContent=(at.nom||'A')+' frappe '+(ci.nom||'B');
  [['Dégâts moyens par coup',r=>eqNb(r.moy)],['Coups à 0',r=>eqPct(r.zero)],['Échecs · critiques',r=>eqPct(r.echec)+' · '+eqPct(r.crit)],['Dégâts par seconde',r=>eqNb(r.dps)],
   ['Coups pour abattre ('+ci.pv+' PV)',r=>r.coups===null?'jamais':eqNb(r.coups)],['Temps pour abattre',r=>s(r.temps)]]
   .forEach(([k,f])=>{const tr=t.tBodies[0].insertRow();tr.insertCell().textContent=k;tr.insertCell().textContent=f(r1);tr.insertCell().textContent=f(r2)});return t};
 out.replaceChildren(tableau(A,B),tableau(B,A))}
function renderSimu(){const {armes,heros,monstres}=simuSources();
 // Au premier passage : la première arme contre le premier monstre.
 const vide=()=>({nom:'',source:'',pool:[0,0,0,0,0,0,0,0],bonus:0,vitesse:CA.contact/1000,pv:20,def:0,rouge:false,blocage:0});
 if(!simu.A){simu.A=vide();if(armes[0]){const w=armes[0];Object.assign(simu.A,{source:'w:'+w.id,nom:w.name,pool:diceToPool(w.dice),vitesse:simuVitesse(w)})}}
 if(!simu.B){simu.B=vide();const m=monstres[0];if(m)try{Object.assign(simu.B,simuProfil(fromMonster(m,true)),{source:'m:'+m.id,nom:m.name})}catch(e){}}
 const p=document.createElement('section');p.className='cat-panel panel';const h=document.createElement('header');h.className='cat-head';h.innerHTML='<h2>Simu</h2>';
 const camps=document.createElement('div');camps.className='simu-camps';camps.append(simuCamp('A','Attaquant'),simuCamp('B','En face'));
 const res=document.createElement('div');res.id='simu-resultats';res.className='eq-resultat';
 const box=document.createElement('div');box.className='equilibrage';box.append(camps,res);p.append(h,box);simuPage.replaceChildren(p);simuCalcule()}
{const sp=showPage;showPage=function(p,...x){const r=sp(p,...x);if(p==='simu'&&view==='mj')renderSimu();return r}}
