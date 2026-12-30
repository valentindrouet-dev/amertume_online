/* ---------- Le Creuset (Bestiaire, MJ) ----------
   Une forge d'adversaires : profil, attaques, équipement et talents se règlent à gauche, sur un modèle du Bestiaire ; sa fiche suit à droite,
   avec son coût en XP. Le même fichier sert Amertume Online et Amertume Active Online.
   Les prix viennent du « Créateur d'ennemis » de Valentin, adapté de la Forge de Sprueborn (Bitter Old Painters, CC BY-NC-SA 4.0) :
   16 points pour un adversaire de 14 PV et DEF 2, puis tant de points par écart ; 1 point vaut 0,5 XP, à l'échelle du Bestiaire. */
const CREUSET_DES={bone:0,white:2,red:5,blue:7,yellow:7,black:10,purple:7,green:2};
const CREUSET_TYPES={standard:1,alpha:2,solitaire:3,boss:4};
let creusetOuvert=false,creuset=null,creusetDuels=0;
// Les prix que le MJ a changés, gardés avec la campagne : { des, talents, xp }.
function creusetReglages(){const r=(typeof catalog!=='undefined'&&catalog&&catalog.creuset)||{};return {des:{...CREUSET_DES,...r.des},talents:{...r.talents},xp:Number(r.xp)>0?Number(r.xp):.5}}
/* Ce qu'une DEF laisse passer d'un coup de référence — 2 dés blancs, 1 rouge, 1 noir et 3 de bonus, 17 en moyenne —, calculé exactement :
   la DEF est lancée, et sa couleur dit combien de ces dés elle réduit.
   shortcut: un seul coup de référence pour tous les niveaux d'aventuriers, à revoir si les prix de DEF sonnent faux à haut niveau. */
function creusetPasse(des,couleur,blocage){const somme=n=>{let d=[1];for(;n>0;n--){const e=Array(d.length+6).fill(0);d.forEach((p,s)=>{for(let f=1;f<7;f++)e[s+f]+=p/6});d=e}return d};
 const n=couleur==='noire'?4:couleur==='rouge'?3:2,jet=somme(des);let t=3.5*(4-n);
 somme(n).forEach((p,i)=>jet.forEach((q,j)=>{t+=p*q*Math.max(0,i+3-j-(blocage||0))}));return Math.max(.05,t/17)}
// Les crans d'états d'une attaque : 2 points le premier, 4 de plus à chacun des suivants.
function creusetCrans(at){return (at.etats||[]).reduce((t,e)=>{const q=(at.crans||{})[e],d=q&&q.degatsDes;return t+(d?Math.max(1,Math.round((d.n||1)*((d.f||6)+1)/2)):Math.max(1,Number(q&&q.degats)||1))},0)}
/* Le prix d'une attaque : ses dés (doublés si elle vise plusieurs cibles), à la mesure des dégâts et du rythme, 2 points compris dans la base,
   puis ses états et l'Armure qu'elle donne. */
function creusetAttaque(at,R,kd=1,rythme=1){const des=Object.entries(at.dice||{}).reduce((t,[k,n])=>t+(Number(n)||0)*(R.des[k]||0),0),c=creusetCrans(at);
 return Math.max(0,Math.round(des*(at.targets==='all'?2:1)*kd*rythme-2+(c?2+(c-1)*4:0)+(Number(at.armure)||0)/2))}
/* Un talent : le prix que le MJ lui a donné, sinon 4 points (5 pour une Action, 0 pour une Amélioration ou une faiblesse), plus la moitié des dés que dit son texte. */
const CREUSET_FAIBLESSES=['vulnerablefeu','sensiblefongicide','hantisesel','enracine'];
const CREUSET_COULEURS=[['white','blanc'],['bone','os'],['red','rouge'],['blue','bleu'],['black','noir'],['yellow','jaune'],['purple','violet'],['green','vert']];
function creusetTalent(t,R){const v=R.talents[t.id];if(v!==undefined&&Number.isFinite(Number(v)))return Number(v);if(t.type==='ame'||CREUSET_FAIBLESSES.includes(t.effet))return 0;
 const des=CREUSET_COULEURS.reduce((s,[k,nom])=>{const m=new RegExp('(\\d+)\\s*(?:dés?\\s*(?:d’)?)?\\{?'+nom,'i').exec(String(t.effects||''));return s+(m?Math.min(9,Number(m[1]))*(R.des[k]||0):0)},0);
 return (t.type==='act'?5:4)+Math.round(des/2)}
/* Le prix entier, ligne par ligne. x : pv, def, couleur, blocage, esquive, dmg, kd, pa, attaques (chacune son « rythme »), talents. */
function creusetPrix(x,R){const hp=Math.floor(x.pv/2),kd=x.kd||1,def=Math.round(hp*creusetPasse(2,'',0)/creusetPasse(x.def,x.couleur,x.blocage))-hp;
 const l=[['Base',16],['PV',hp-7],['DEF',def],['Esquive',x.esquive>=2?Math.round((hp+def)*((7-x.esquive)/(x.esquive-1))):0],['PA',((x.pa||1)-1)*14],['Bonus de dégâts',Math.round(x.dmg*2*(x.dmg>0?kd:1))],
  ...x.attaques.map(at=>[at.name||'Attaque',creusetAttaque(at,R,kd,at.rythme||1),true]),...x.talents.map(t=>[t.name,creusetTalent(t,R),true])];
 const total=l.reduce((s,y)=>s+y[1],0);return {total,xp:Math.max(1,Math.round(total*R.xp)),lignes:l.filter(y=>y[1]||y[2]||y[0]==='Base')}}

/* ---------- L'écran ---------- */
const attaqueNeuve=()=>({name:'Nouvelle attaque',dice:diceFrom([1,0,0,0,0,0,0]),range:'contact',targets:'one',useOwnDamage:true,effects:{}});
function creusetNeuf(m){const base=m?structuredClone(m):{...toMonster(baseActor(false)),name:'Nouvel adversaire',family:'',type:'standard',attacks:[attaqueNeuve()]};
 if(m)Object.assign(base,{id:crypto.randomUUID(),name:m.name+' (copie)'});const t=CREUSET_TYPES[base.type]||1;return {m:base,xpv:1,xdg:1,depart:m?t:1}}
// Le rythme d'une attaque : 1 à la cadence ordinaire ; dans le jeu en temps réel, plus lent ou plus rapide, son prix suit.
function creusetRythme(at,eq){if(typeof MoteurTR==='undefined')return 1;const distance=trSorte(at)==='distance';
 return MoteurTR.cadenceMoyenne({rapidite:0,arme:{distance}})/creusetCadence(at,eq)}
const creusetCadence=(at,eq)=>MoteurTR.cadenceMoyenne({rapidite:rapiditeDe(eq),arme:{distance:trSorte(at)==='distance',lourde:Number(at.dice&&at.dice.red)>0}});
/* Le modèle tel qu'il entrera au Bestiaire : PV multipliés ; dégâts multipliés, rendus en bonus fixe d'après sa plus grosse attaque (3,5 par dé). */
function creusetModele(){const c=creuset,m=structuredClone(c.m),R=creusetReglages();m.pv=Math.max(1,Math.round(m.pv*c.xpv));
 const {eq,dmg,attaques}=infosModele(m,1),def=defV2De(eq);
 const prix=creusetPrix({pv:m.pv,def:defPlafonnee(defenseOf(eq,catalog.items)+bonusFiche(eq).def),couleur:def.couleur,blocage:def.blocage,esquive:esquiveDe(m),dmg,kd:c.xdg,pa:m.pa,
  attaques:attaques.map(at=>({...at,rythme:creusetRythme(at,eq)})),talents:(m.talents||[]).map(talent).filter(Boolean).map(t=>({...t,name:nomEnClair(t.name)}))},R);
 if(c.xdg!==1)m.damage=Math.max(0,Math.round(m.damage*c.xdg+(c.xdg-1)*3.5*Math.max(0,...attaques.map(at=>DICE_KEYS.reduce((t,k)=>t+(Number(at.dice&&at.dice[k])||0),0)))));
 m.xp=prix.xp;return {m,prix}}
function ajouteDuCreuset(){const {m}=creusetModele();catalog.monsters.push(m);creuset=null;creusetOuvert=false;$('creuset').remove();
 livreVu.bestiary=m.id;livreChoix.bestiary='';['bestiary-search','bestiary-family','bestiary-lieu'].forEach(id=>{if($(id))$(id).value=''});sauveBestiaire([]);renderBestiary()}
// La fiche, à droite : ses chiffres, ses attaques, le détail du prix, puis ses duels contre les aventuriers.
function ficheCreuset(){const boite=$('bestiary-fiche'),el=(tag,cls,...x)=>{const e=document.createElement(tag);e.className=cls;e.append(...x);return e},{m,prix}=creusetModele(),infos=infosModele(m,1),R=creusetReglages();
 const groupe=(titre,...x)=>el('div','cat-detail livre-groupe',el('p','livre-rubrique',titre),...x),lignes=l=>el('div','livre-lignes',...l.map(([k,v])=>el('p','',el('span','',k),el('b','',String(v)))));
 const tuiles=tuilesModele(infos);tuiles.lastChild.remove();
 const att=groupe('Attaques');rangAttaques(att,infos.attaques,infos.dmg,typeof MoteurTR==='undefined'?infos.eq:at=>lignesDegats(at.dice,at.useOwnDamage===false?0:infos.dmg,creusetCadence(at,infos.eq)));
 if(!infos.attaques.length)att.append(el('p','bulle-inconnu','Aucune attaque'));
 const duels=el('div','creuset-duels');
 boite.replaceChildren(...ficheLivre('',jetonRond(m.image,m.name,'plein',m.cadrage),m.name,[],[tuiles,el('div','fiche-niveaux',att,groupe('Prix',lignes([...prix.lignes.map(([k,v])=>[k,v]),...(R.xp===1?[]:[['Total',prix.total+' × '+String(R.xp).replace('.',',')]])])),duels)],
  [['Ajouter au Bestiaire',ajouteDuCreuset,'or']],el('p','creuset-xp',el('b','',prix.xp.toLocaleString('fr-FR')),' XP')));
 clearTimeout(creusetDuels);creusetDuels=setTimeout(()=>{const tous=actors.filter(a=>a&&a.hero),h=tous.some(a=>!a.horsCarte)?tous.filter(a=>!a.horsCarte):tous;if(!h.length||!duels.isConnected)return;
  const moi=eqProfil(fromMonster(m,true)),t=el('table','eq-table'),tete=t.createTHead().insertRow();['Duel','Il tombe en','Il abat en'].forEach(x=>tete.append(el('th','',x)));const corps=t.createTBody();
  h.forEach(a=>{const lui=eqProfil(a),ab=eqDuel(lui,moi,200),ba=infos.attaques.length?eqDuel(moi,lui,200):{jamais:1},nous=ab.jamais>.5?99:ab.tours,eux=ba.jamais>.5?99:ba.tours,q=eux/Math.max(.1,nous),tr=corps.insertRow(),dit=r=>r.jamais>.5?'jamais':eqNb(r.tours)+' coups';
   tr.append(el('th','',a.name));[ab,ba].forEach(r=>{const td=tr.insertCell();td.className='eq-cellule '+(q>=2?'eq-facile':q>=1?'eq-juste':'eq-dur');td.append(dit(r))})});
  duels.replaceChildren(groupe('Contre les aventuriers',el('div','equilibrage',t)))},250)}
// Ce que les champs disent, reporté sur le modèle.
function lisCreuset(){const f=$('creuset-form'),e=f.elements,c=creuset,m=c.m,n=(k,min,max)=>num(e[k].value,min,max);
 m.name=e.nom.value.trim().slice(0,120)||'Nouvel adversaire';
 if(e.type.value!==m.type){m.type=e.type.value;c.xpv=c.xdg=CREUSET_TYPES[m.type]/c.depart;e.xpv.value=c.xpv;e.xdg.value=c.xdg}
 const fois=k=>{const v=Number(e[k].value);return v>=.1&&v<=50?v:1};c.xpv=fois('xpv');c.xdg=fois('xdg');
 m.pv=n('pv',1,99999);m.damage=n('dmg',0,999);if(!e.def.disabled){m.def=n('def',0,DEF_MAX);poseCouleurDef(m,e.couleur.value);const b=n('blocage',0,20);if(b)m.blocage=b;else delete m.blocage}
 if(e.pa){delete m.pa;delete m.pm;Object.assign(m,pointsDuModele({pa:e.pa.value,pm:e.pm.value}))}
 if(e.rapidite){const r=rapiditePropre(e.rapidite.value);if(r)m.rapidite=r;else delete m.rapidite}
 const v=Number(e.mouvement.value);if(e.mouvement.value===''||!Number.isFinite(v)||v===DISTANCE_MOUVEMENT)delete m.mouvement;else m.mouvement=Math.max(0,Math.min(99,v));
 m.esquive=Number(e.esquive.value)||0;m.socle=e.socle.value;m.menace=e.menace.value;if(['contact','distance'].includes(e.priorite.value))m.priorite=e.priorite.value;else delete m.priorite;
 if(e.nature.value==='vivant')delete m.nature;else m.nature=e.nature.value;
 const fam=normaliseFamillesMonstre([...f.querySelectorAll('input[name="famille"]:checked')].map(x=>x.value));if(fam.length)m.familles=fam;else delete m.familles;
 if(e.an0)m.attacks=lisAttaques(f,m.attacks)}
// Une armure portée fait la DEF à elle seule : les champs se taisent et montrent ce qu'elle donne.
function creusetDefPortee(){const e=$('creuset-form').elements,m=creuset.m,porte=equippedDef(m,catalog.items),d=porte===null?null:defV2De({...m,hero:false});
 e.def.value=porte===null?defPlafonnee(m.def):porte;e.couleur.value=d?d.couleur:couleurDef(m);e.blocage.value=d?d.blocage:blocageDe(m);
 ['def','couleur','blocage'].forEach(k=>{e[k].disabled=porte!==null;e[k].title=porte===null?'':'DEF donnée par l’armure portée.'})}
function dessineCreuset(){const c=creuset,m=c.m,f=$('creuset-form'),R=creusetReglages(),nombre=(nom,k,v,min,max,pas=1)=>field(nom,k,v,'number','min="'+min+'" max="'+max+'" step="'+pas+'"');
 const bloc=(titre,corps)=>'<section class="eq-bloc"><h3>'+titre+'</h3>'+corps+'</section>';
 f.innerHTML=bloc('Le Creuset','<div class="edit-grid">'+sel('Partir de','partir','',[['','—'],['neuf','Adversaire vierge'],...catalog.monsters.filter(x=>x&&!x.pnj).map(x=>[x.id,x.name]).sort((a,b)=>a[1].localeCompare(b[1],'fr'))])
   +field('Nom','nom',m.name,'text','maxlength="120"')+sel('Type','type',m.type||'standard',TYPES_ADVERSAIRE)+nombre('PV ×','xpv',c.xpv,.1,50,'any')+nombre('Dégâts ×','xdg',c.xdg,.1,50,'any')+'</div>')
  +bloc('Profil','<div class="edit-grid">'+nombre('PV','pv',m.pv,1,99999)+nombre('Bonus de dégâts','dmg',m.damage||0,0,999)+nombre('DEF','def',0,0,DEF_MAX)+sel('Couleur de DEF','couleur','',[['','Blanche'],['rouge','Rouge'],['noire','Noire']])+nombre('Blocage','blocage',0,0,20)
   +sel('Esquive','esquive',String(esquiveDe(m)),[['0','Aucune'],...[2,3,4,5,6].map(x=>[String(x),x+'+'])])
   +(typeof rapiditePropre==='function'?nombre('Rapidité','rapidite',m.rapidite||0,0,300):nombre('PA','pa',pointsDuModele(m).pa||1,1,POINTS_MAX.action)+nombre('PM','pm',pointsDuModele(m).pm||1,1,POINTS_MAX.mouvement))
   +nombre('Mouvement (m)','mouvement',mouvementPropre(m),0,99,.5)+sel('Taille du socle','socle',m.socle,SOCLES_ADVERSAIRE)+sel('Nature','nature',m.nature||'vivant',[['vivant','Vivant'],['mortvivant','Mort-vivant'],['mecanique','Mécanique']])
   +sel('Focus','menace',MENACE_NOMS[m.menace]?m.menace:'closest',Object.entries(MENACE_NOMS))+sel('Priorité d’action','priorite',prioriteDe(m),PRIORITES_IA)+'</div>'+htmlFamillesAdv(m))
  +bloc('Attaques','<div id="creuset-attaques"></div><button type="button" id="creuset-attaque">+ Attaque</button>')
  +bloc('Équipement','<div id="creuset-stuff"></div>')
  +bloc('Talents','<div id="creuset-choisis" class="livre-lignes"></div><input id="creuset-filtre" type="search" placeholder="Filtrer les talents" aria-label="Filtrer les talents"><div id="creuset-talents" class="talent-picker"></div>')
  +bloc('Prix','<div class="edit-grid" id="creuset-prix">'+DIE_ORDER.map(k=>nombre('Dé '+esc(types[k]),'prix-'+DICE_KEYS[k],R.des[DICE_KEYS[k]]||0,0,99,'any')).join('')+nombre('XP par point','prix-xp',R.xp,.1,20,'any')+'</div><button type="button" id="creuset-prix-depart">Prix de départ</button>');
 const suit=()=>{lisCreuset();ficheCreuset()},attaques=()=>{const b=$('creuset-attaques');b.innerHTML=htmlAttaques(m.attacks||[]);habilleDes(b);
   b.querySelectorAll('[data-remove-attack]').forEach(x=>x.onclick=()=>{lisCreuset();m.attacks.splice(Number(x.dataset.removeAttack),1);attaques();ficheCreuset()})};
 const regle=fn=>{const r=structuredClone(catalog.creuset||{});fn(r);catalog.creuset=r;scheduleSave();ficheCreuset()};
 const choisis=()=>{const R=creusetReglages();$('creuset-choisis').replaceChildren(...(m.talents||[]).map(talent).filter(Boolean).map(t=>{const p=document.createElement('p'),r=talentRond(t),n=document.createElement('span'),l=document.createElement('label'),i=document.createElement('input');r.classList.add('mini');n.textContent=nomEnClair(t.name);
   Object.assign(i,{type:'number',min:-99,max:999,value:creusetTalent(t,R)});i.setAttribute('aria-label','Prix de '+nomEnClair(t.name));i.onchange=e=>{e.stopPropagation();const v=i.value;regle(x=>{x.talents={...x.talents};if(v===''||!Number.isFinite(Number(v)))delete x.talents[t.id];else x.talents[t.id]=Number(v)});i.value=creusetTalent(t,creusetReglages())};
   l.append(i,' points');p.append(r,n,l);return p}))};
 const talents=()=>choixTalents($('creuset-talents'),m,$('creuset-filtre').value,[ADVERSAIRES,...talentFamilies().filter(x=>x!==ADVERSAIRES)],()=>{choisis();ficheCreuset()});
 attaques();talents();choisis();creusetDefPortee();
 inventaireAdversaire($('creuset-stuff'),m,()=>{equipeAdversaire(m);m.butin=normaliseButin(m.butin,m.inventaire);creusetDefPortee();ficheCreuset()},'inventaire');
 $('creuset-filtre').oninput=e=>{e.stopPropagation();talents()};
 $('creuset-attaque').onclick=()=>{lisCreuset();(m.attacks??=[]).push(attaqueNeuve());attaques();ficheCreuset()};
 $('creuset-prix').onchange=e=>{e.stopPropagation();const k=e.target.name.slice(5),v=Number(e.target.value);if(!(v>=0))return;regle(r=>{if(k==='xp')r.xp=v;else r.des={...r.des,[k]:v}});choisis()};
 $('creuset-prix-depart').onclick=()=>{regle(r=>{delete r.des;delete r.xp});dessineCreuset()};
 f.elements.partir.onchange=e=>{e.stopPropagation();const v=e.target.value;if(!v)return;creuset=creusetNeuf(v==='neuf'?null:catalog.monsters.find(x=>x.id===v));dessineCreuset()};
 f.onsubmit=e=>e.preventDefault();f.onchange=suit;f.oninput=e=>{if(e.target.name==='nom')suit()};ficheCreuset()}
// Appelé par le Bestiaire à chaque affichage : la saisie en cours reste, la fiche revient si une autre a pris sa place.
function montreCreuset(cols){cols.hidden=true;cols.closest('.livre-cols').classList.remove('sans-fiche');let s=$('creuset');
 if(!s){creuset??=creusetNeuf();s=document.createElement('section');s.id='creuset';s.className='equilibrage';s.innerHTML='<form id="creuset-form"></form>';cols.after(s);dessineCreuset()}
 else if(!$('bestiary-fiche').querySelector('.creuset-xp'))ficheCreuset();s.hidden=false}
