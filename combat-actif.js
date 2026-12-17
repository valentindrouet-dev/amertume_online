/* v1.547 — Combat actif (bêta). Tout ce mode tient dans ce fichier, plus la section des Règles qui le lit (regles.js, « combatActif ») :
   retirer ce fichier et sa balise <script> rend le jeu exactement tel qu'avant. Éteint, rien ici ne touche au combat au tour par tour.
   Allumé par le MJ, en combat : plus de tour à cliquer. Chaque combattant frappe seul, à la cadence de son arme, l'adversaire le plus
   proche qu'il atteint (sa zone de contact, ou sa ligne de vue à distance) ; l'attaque ne coûte plus de PA. Les PA et PM dépensés
   reviennent avec le temps ; un tour passe de lui-même toutes les 6 s, pour ce qui dure « par tour » (états, brûlures, régénération).
   Tout se joue sur l'appareil du MJ ; les joueurs reçoivent le résultat par la table, et le drapeau par fogReset.ca.
   v2.001 — Tout ceci, et la DEF lancée, n'existe que sous l'interrupteur « Combat v2 » du MJ (Paramètres, « combatV2 », index.html) :
   éteint, le bouton s'en va et le combat est celui d'avant le Combat actif. Les joueurs le reçoivent par fogReset.v2. */
// Les cadences, en millisecondes. shortcut: une seule valeur par sorte d'arme, à régler arme par arme quand la bêta le demandera.
// v2.001 : 2 s pour une arme à une main, 3 s à distance, 3,5 s à deux mains.
const CA={pas:250,tour:6000,action:3000,mouvement:5000,contact:2000,distance:3000,deuxMains:3500,marche:3000};
/* v2.011 — Un seul interrupteur : « Combat v2 » allumé, le combat se joue toujours en temps réel. Le bouton « Combat actif » n'est plus ;
   chez un joueur, le drapeau arrive par fogReset.ca. L'ancien réglage de l'appareil (« amertume:combat-actif ») n'est plus lu. */
let combatActif=combatV2;
/* v1.549 — Des échéances plutôt que des compteurs : l'heure du prochain coup de chacun (caProchain), du prochain PA ou PM rendu
   (caRetour, « id|action »), du prochain tour (caFinTour). Elles voyagent aux joueurs ; les roues de chargement les lisent. */
const caProchain=new Map(),caRetour=new Map();let caFinTour=0,caPause=0;
function caOublie(){caProchain.clear();caRetour.clear();caFinTour=0;caPause=0;caBloque.clear();caPiloteT=0;caMarche.forEach((v,k)=>{if(v.ia)caMarche.delete(k)})}
const caEnCours=()=>combatV2&&combatActif&&enCombat();
// v2.008 : le mode allumé, en combat ou non — la marche au clic et le combat réglé sur les monstres révélés en dépendent.
const caMode=()=>combatV2&&combatActif;
// Seul l'appareil qui mène le combat fait battre l'horloge : le MJ, pas un spectateur.
const caMeneur=()=>caEnCours()&&view==='mj'&&!(typeof spectateur==='function'&&spectateur());
// shortcut: « deux mains » = une arme de contact à deux mains équipée, même si l'adversaire frappe d'une autre variante ; à affiner avec les vitesses par arme.
function caCadence(a){if(rangeOf(a)==='distance')return CA.distance;
 const l=items();return (a.weapons||[]).map(id=>l.find(w=>w&&w.id===id)).some(w=>w&&w.category==='weapon'&&w.ranged!==true&&weaponHands(w)===2)?CA.deuxMains:CA.contact}
/* v2.010 — Seuls les monstres révélés (vus des aventuriers, pas cachés par le MJ : adversaireRevele) prennent part au combat : les autres
   du donjon ne frappent, ne marchent ni ne servent de cible. Alliés et PNJ ne changent pas. */
/* v2.011 : « vu » est un souvenir de toute la carte ; ne compte que ce que la troupe voit pendant ce combat. Un monstre vu une fois reste
   engagé jusqu'à la fin du combat (« engageCombat » = numeroCombat), même s'il sort du champ. */
const caEngage=a=>!!a&&a.engageCombat===numeroCombat&&adversaireRevele(a);
function caMarqueEngages(){if(!combatV2||!enCombat()||(typeof spectateur==='function'&&spectateur())||typeof troupeVoit!=='function')return;
 actors.forEach(a=>{if(a&&a.engageCombat!==numeroCombat&&adversaireRevele(a)&&troupeVoit(a))a.engageCombat=numeroCombat})}
const caEnJeu=a=>!!a&&(a.hero||campDe(a)!=='adverse'||caEngage(a));
function caPeutFrapper(a){return a&&caEnJeu(a)&&alive(a)&&!a.orbeStatique&&!hasState(a,'Au sol')&&!hasState(a,'Sommeil')&&!gelDebut(a)
 &&!(typeof enCombatPour==='function'&&!enCombatPour(a))&&attackChoices(a,items()).length>0}
// L'adversaire le plus proche que l'arme atteint maintenant, ou rien.
function caCible(a,portee=rangeOf(a)){let mieux=null,d=Infinity;
 actors.forEach((b,j)=>{if(!b||b===a||!alive(b)||!hostiles(a,b)||b.orbeStatique||!caEnJeu(b))return;const r=reachTo(a,b,j,portee);if(r&&!r.ok)return;
  const e=Math.hypot((b.x||0)-(a.x||0),(b.y||0)-(a.y||0));if(e<d){d=e;mieux=b}});return mieux}
/* v2.009 — Les adversaires se battent en bande. Chacun vise comme au tour par tour (triaCible : sa Menace, sinon le plus proche).
   Par aventurier visé, deux au plus vont le bloquer au contact — d'abord ceux qui n'ont pas d'arme à distance, puis les plus proches ;
   les autres tirent, et marchent vers lui tant qu'ils ne l'ont pas en vue. La priorité réglée au bestiaire (« contact », « distance »)
   l'emporte. Chaque coup part de l'arme qui porte (caChoix). shortcut: deux bloqueurs par aventurier, ni repli ni prise de champ du tireur. */
const CA_BLOQUEURS=2,caBloque=new Set();let caPiloteT=0;
const caSorte=at=>(at&&at.range||'contact')==='distance'?'distance':'contact';
// Le coup d'un adversaire : l'arme de son rôle si elle atteint quelqu'un, sinon l'autre ; elle devient l'attaque en main. Un aventurier garde la sienne.
function caChoix(a){if(a.hero){const b=caCible(a);return b&&{b}}
 const l=attackChoices(a,items()),ordre=a.priorite==='contact'||caBloque.has(a.id)?['contact','distance']:['distance','contact'];
 for(const s of ordre){const k=l.findIndex(at=>caSorte(at)===s);if(k<0||(s==='distance'&&blinded(a)))continue;const b=caCible(a,s);if(b)return {b,k}}return null}
// Vers la cible, par le chemin qui contourne murs et socles (ses coudes seulement), puis droit sur elle : on s'arrête devant.
function caVers(m,b,size){const e=(cheminVersContact(m,b,size)||[]).slice(1),dir=(p,q)=>Math.sign(Math.round(q[0]-p[0]))+','+Math.sign(Math.round(q[1]-p[1]));
 const suite=e.filter((p,i)=>i===e.length-1||!i||dir(e[i-1],p)!==dir(p,e[i+1])).map(([x,y])=>({x:x/size.width*100,y:y/size.height*100}));
 suite.push({x:b.x,y:b.y});caMarche.set(m.id,{...suite.shift(),bute:0,suite,ia:true,bx:b.x,by:b.y})}
function caPilote(t){if(t<caPiloteT||typeof triaAdversaires!=='function')return;caPiloteT=t+500;const size=mapSize();if(!size.width)return;
 const vise=new Map(),px=(o,p)=>Math.hypot((o.x-p.x)/100*size.width,(o.y-p.y)/100*size.height);
 triaAdversaires().forEach(m=>{const ordre=caMarche.get(m.id);if(window.socleEnMain===m.id||(ordre&&!ordre.ia)||!caPeutMarcher(m)||!caPeutFrapper(m))return;
  const j=triaCible(m);if(j===null)return;const l=attackChoices(m,items()),C=l.some(at=>caSorte(at)==='contact'),D=l.some(at=>caSorte(at)==='distance');
  if(!vise.has(j))vise.set(j,[]);vise.get(j).push({m,j,tire:D&&!(m.priorite==='contact'&&C),frappe:C&&!(m.priorite==='distance'&&D),d:px(m,actors[j])})});
 const avant=new Set(caBloque);caBloque.clear();
 vise.forEach(g=>{const bloc=g.filter(o=>o.frappe&&(!o.tire||avant.has(o.m.id)));
  g.filter(o=>o.frappe&&o.tire&&!avant.has(o.m.id)).sort((x,y)=>x.d-y.d).forEach(o=>{if(bloc.length<CA_BLOQUEURS)bloc.push(o)});
  bloc.forEach(o=>caBloque.add(o.m.id));
  g.forEach(({m,j})=>{const b=actors[j],arrive=caBloque.has(m.id)?triaContact(m,j):triaVue(m,j),ordre=caMarche.get(m.id);
   if(arrive){if(ordre)caMarche.delete(m.id);return}
   // Le chemin se refait quand la cible a bougé d'un demi-socle, ou qu'il n'y en a plus.
   if(!ordre||px(b,{x:ordre.bx,y:ordre.by})>tokenOf(b)/2)caVers(m,b,size)})})}
// Un point dépensé revient au bout de sa période ; le suivant repart de là. Rend vrai si un point est revenu.
function caRecharge(a,t){let rendu=false;['action','mouvement'].forEach(q=>{const k=a.id+'|'+q;
 if(pointsUses(a,q)<=0){caRetour.delete(k);return}
 if(!caRetour.has(k)){caRetour.set(k,t+CA[q]);return}
 if(t<caRetour.get(k))return;rendPoint(a,q);rendu=true;if(pointsUses(a,q)>0)caRetour.set(k,t+CA[q]);else caRetour.delete(k)});return rendu}
// Le tour invisible : tourSuivant fait ce qui se fait « par tour », mais les PA et PM dépensés et le mouvement en cours se gardent.
function caTourInvisible(){const avant=round,garde=actors.map(a=>[a,pointsUses(a,'action'),pointsUses(a,'mouvement'),a.mvtTour===avant]);
 tourSuivant();if(round===avant)return;
 garde.forEach(([a,pa,pm,bouge])=>{depensePoint(a,'action',pa-pointsUses(a,'action'));depensePoint(a,'mouvement',pm-pointsUses(a,'mouvement'));if(bouge)a.mvtTour=round});render();scheduleSave()}
/* v1.548 — Le coup se voit comme une attaque à la main, chez tous : élan et planche de l'arme au contact, flèche ou orbe à distance ;
   les dégâts tombent à l'arrivée. */
function caFrappe(a,b){let duree=0;const fx=(t,c)=>{if(typeof diffuserEffet==='function')diffuserEffet(t,a,b,c)};
 if(rangeOf(a)!=='distance'){duree=coupDeToken(a,b);fx('balayage',null)}
 else{const elem=(activeAttack(a).etats||[]).find(e=>['Feu','Gel','Foudre'].includes(e));
  if(elem){duree=volOrbe(a,b,'',elem)||0;fx('orbe','|'+elem)}else{duree=volFleche(a,b);fx('fleche',null)}}
 if(!(duree>0)){coupGratuit(a,b);return}
 setTimeout(()=>{try{if(caMeneur()&&alive(a)&&alive(b))coupGratuit(a,b)}catch(e){if(typeof signaleErreur==='function')signaleErreur(e,'combatActif')}},duree)}
function caBoucle(){const t=Date.now();
 if(!caMeneur()){caOublie();return}
 caMarqueEngages();
 // Le temps ne compte pas pendant le gel du début de combat, un socle en main, un tir en vol ou une fenêtre ouverte : à la reprise, toutes les échéances reculent d'autant.
 if(gelCombatActif()||window.socleEnMain||tirEnVol||document.querySelector('dialog[open]')){if(!caPause)caPause=t;return}
 if(caPause){const d=t-caPause;caPause=0;[caProchain,caRetour].forEach(m=>m.forEach((v,k)=>m.set(k,v+d)));if(caFinTour)caFinTour+=d}
 if(!caFinTour)caFinTour=t+CA.tour;
 const tache=()=>{let rendu=false;actors.forEach(a=>{if(a&&alive(a)&&caRecharge(a,t))rendu=true});
  caPilote(t);
  actors.slice().forEach(a=>{if(!caPeutFrapper(a))return;if(!caProchain.has(a.id)){caProchain.set(a.id,t+caCadence(a));return}
   if(t<caProchain.get(a.id))return;const c=caChoix(a);if(!c)return;if(c.k!==undefined)a.activeAttack=c.k;caProchain.set(a.id,t+caCadence(a));caFrappe(a,c.b)});
  if(t>=caFinTour){caFinTour=t+CA.tour;caTourInvisible()}else if(rendu){render();scheduleSave()}};
 typeof groupeRendus==='function'?groupeRendus(tache):tache()}
setInterval(()=>{try{caBoucle()}catch(e){if(typeof signaleErreur==='function')signaleErreur(e,'combatActif')}},CA.pas);

/* v2.011 — En temps réel, le cadre du combat ne garde que « Début du combat » (hors combat) et « Fin du combat » (en combat) : ni numéro
   de tour (il en passe un toutes les 6 s), ni « Tour suivant », ni ↺, ni « Tour ennemi ». */
{const st=document.createElement('style');st.textContent='body.temps-reel :is(#round,#tour-ennemi,.turn-actions){display:none!important}';document.head.append(st)}
{const mm=majMode;majMode=function(...x){const r=mm.apply(this,x);document.body.classList.toggle('temps-reel',caEnCours());return r}}
majMode();
// Une attaque à la main ne part pas : elles partent seules. Celles qu'un talent fait porter, si (il a réglé ses PA).
{const at=attack;attack=function(opts={},...x){if(caEnCours()&&!(opts&&opts.talentCtx)&&!talentEnCours){
  const a=actors[selected];if(a)log(nomNum(a)+' frappe seul en Combat actif.',{local:true});return}return at.call(this,opts,...x)}}
// L'IA au tour par tour n'a plus de tour à jouer.
if(typeof triaTourne==='function'){const tt=triaTourne;triaTourne=function(...x){return !caEnCours()&&tt.apply(this,x)}}
// Pas de bandeau « Tour n » toutes les 6 s, ni chez le MJ ni chez les joueurs.
{const af=annonceFlottante;annonceFlottante=function(texte,...x){if(caEnCours()&&/^Tour \d+$/.test(texte))return;return af.call(this,texte,...x)}}
/* Le mode et ses échéances voyagent avec la table : le MJ les écrit, un joueur les lit. Elles partent comptées depuis le dernier
   changement (« e », l'heure du MJ, qui ne part pas) : tant que rien ne change, le document non plus ; le joueur les recale sur
   l'heure où il reçoit le changement. shortcut: le délai du réseau (≈ 0,2 s) n'est pas compté, à corriger si les roues retardent trop. */
let caEnvoi={json:'',e:0},caVu=null;
function caEcheancesMJ(){return {f:caFinTour,s:Object.fromEntries(caProchain),r:Object.fromEntries(caRetour)}}
function caPaquet(){const E=caEcheancesMJ(),json=JSON.stringify(E);if(json!==caEnvoi.json)caEnvoi={json,e:Date.now()};const e=caEnvoi.e,rel=v=>Math.round(v-e);
 return {f:E.f?rel(E.f):0,s:Object.fromEntries(Object.entries(E.s).map(([k,v])=>[k,rel(v)])),r:Object.fromEntries(Object.entries(E.r).map(([k,v])=>[k,rel(v)]))}}
function caRecoit(ca){if(!ca||typeof ca!=='object'){caVu=null;return}const json=JSON.stringify(ca);if(caVu&&caVu.json===json)return;
 const ici=Date.now(),abs=o=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([,v])=>Number.isFinite(v)).map(([k,v])=>[k,ici+v]));
 caVu={json,E:{f:Number.isFinite(ca.f)&&ca.f?ici+ca.f:0,s:abs(ca.s),r:abs(ca.r)}}}
// Les échéances, à l'heure de cet appareil : celles du MJ qui mène, ou celles reçues de lui.
function caEcheances(){return caMeneur()?caEcheancesMJ():caVu?caVu.E:{f:0,s:{},r:{}}}
if(typeof etatVivant==='function'){const ev=etatVivant;etatVivant=function(...x){const o=ev.apply(this,x);
 if(combatV2&&o&&o.fogReset&&typeof estMJ==='function'&&estMJ()){o.fogReset.v2=1;if(combatActif)o.fogReset.ca=caPaquet()}return o}}
if(typeof appliquerSalleSeule==='function'){const as=appliquerSalleSeule;appliquerSalleSeule=function(d,...x){
 if(d&&typeof estMJ==='function'&&!estMJ()){const ca=d.fogReset&&d.fogReset.ca,v2=!!(d.fogReset&&d.fogReset.v2===1);combatActif=!!ca;caRecoit(ca);
  if(v2!==combatV2){combatV2=v2;if(typeof renderHeroes==='function')renderHeroes();rafraichitEcus()}}return as.call(this,d,...x)}}

/* v1.549 — Les roues de chargement, à la manière des jeux de rôle en ligne : un voile sombre qui se retire dans le sens des aiguilles
   d'une montre, sur ce qui attend son heure dans la barre du combattant sélectionné — le rond d'Attaque (prochain coup), la bille du
   prochain PA ou PM rendu, un talent qui attend ses points ou le tour suivant (une fois par tour), et les états (le tour suivant). */
{const st=document.createElement('style');st.textContent='.ca-roue{position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:3;'
 +'background:conic-gradient(transparent calc(var(--ca,0)*360deg),color-mix(in srgb,#000 55%,transparent) 0)}'
 // Une bille dépensée est déjà sombre : elle se remplit de clair à mesure que son point revient.
 +'.ca-roue.ca-remplit{background:conic-gradient(color-mix(in srgb,#fff 60%,transparent) calc(var(--ca,0)*360deg),transparent 0)}.ca-porte{position:relative}';document.head.append(st)}
// Combien de temps avant que « n » points de « q » soient là, et sur quelle durée en tout ; rien s'ils y sont.
function caAttentePoints(a,q,n,E,t){const manque=n-pointsRestants(a,q);if(!(manque>0))return null;const dl=E.r[a.id+'|'+q],p=CA[q];
 return {reste:(dl?Math.max(0,dl-t):p)+(manque-1)*p,total:manque*p}}
function caRoues(){const B=document.querySelector('.map-panel>.barre-actions'),a=actors[selected],poses=new Set();
 if(B&&a&&caEnCours()){const E=caEcheances(),t=Date.now(),tour=E.f?{reste:E.f-t,total:CA.tour}:null;
  const roue=(el,w,remplit)=>{if(!el||!w||!(w.reste>0)||!(w.total>0))return;let r=el.querySelector(':scope>.ca-roue');
   if(!r){if(getComputedStyle(el).position==='static')el.classList.add('ca-porte');r=document.createElement('span');r.className='ca-roue'+(remplit?' ca-remplit':'');el.append(r)}
   r.style.setProperty('--ca',Math.max(0,Math.min(1,1-w.reste/w.total)).toFixed(3));poses.add(r)};
  if(E.s[a.id])B.querySelectorAll('#attack-choices>button.choix-attaque:not([data-talent])').forEach(b=>roue(b,{reste:E.s[a.id]-t,total:caCadence(a)}));
  [['action','.o-pa'],['mouvement','.o-pm']].forEach(([q,o])=>{const dl=E.r[a.id+'|'+q];if(!dl)return;const w={reste:dl-t,total:CA[q]};
   roue(B.querySelector(o+' .pt.vide'),w,true);roue(B.querySelector('.pa-billes>.pt.vide[data-sorte="'+(q==='action'?'action':'mvt')+'"]'),w,true)});
  // Ce qui coûte des points sans être un talent : Analyser, Tests de Compétence…
  B.querySelectorAll('button[data-cout-pa]:not([data-talent]),button[data-cout-pm]:not([data-talent])').forEach(b=>roue(b,[caAttentePoints(a,'action',+b.dataset.coutPa||0,E,t),caAttentePoints(a,'mouvement',+b.dataset.coutPm||0,E,t)].filter(Boolean).sort((x,y)=>y.reste-x.reste)[0]));
  B.querySelectorAll('button[data-talent]').forEach(b=>{const tl=talent(b.dataset.talent);if(!tl)return;
   const k=TYPES_LIMITES.includes(tl.type)?limiteTalent(tl):'tour',code=typeof TALENTS_CODES!=='undefined'?TALENTS_CODES[tl.effet]:null;
   if(k==='tour'&&dejaJoue(a,tl,code)){roue(b,tour);return}
   const c=coutTalent(tl);if(!c)return;const w=[caAttentePoints(a,'action',c.pa,E,t),caAttentePoints(a,'mouvement',c.pm,E,t)].filter(Boolean).sort((x,y)=>y.reste-x.reste)[0];roue(b,w)});
  B.querySelectorAll('#targets .etat-tete').forEach(e=>roue(e,tour))}
 document.querySelectorAll('.ca-roue').forEach(r=>{if(!poses.has(r))r.remove()})}
/* v1.550 — En Combat actif, on marche au clic : un clic sur le décor envoie le combattant sélectionné (le sien, pour un joueur ; n'importe
   lequel, pour le MJ) vers ce point, à sa vitesse : la distance d'un PM — espèce, objets, Gel compris (distanceMouvement) — en 3 s,
   soit 3 m/s pour 9 m. Il longe les murs et s'arrête devant un adversaire, comme un socle glissé (moveActor). Marcher ne coûte rien
   pour l'instant. Chaque appareil fait marcher ceux qu'il mène ; la position part à la table comme pendant un glisser. Le glisser des
   socles reste au MJ. shortcut: ni opportunité, ni piège, ni terrain dangereux en chemin — à brancher quand la marche aura ses règles. */
const caMarche=new Map();let caMarcheAvant=0,caMarcheRendu=0;
const caVitesse=a=>Math.max(0,distanceMouvement(a,items()))*1000/CA.marche;
function caPeutMarcher(a){return !!a&&alive(a)&&!a.horsCarte&&!hasState(a,'Au sol')&&!hasState(a,'Sommeil')&&!gelImmobile(a)&&!gelDebut(a)&&!(typeof tenuParPiege==='function'&&tenuParPiege(a))}
function caArrive(a){caMarche.delete(a.id);settleActor(a);afterMove(a);render();scheduleSave()}
function caPas(t){const dt=caMarcheAvant?Math.min(100,t-caMarcheAvant):0;caMarcheAvant=t;if(!caMarche.size)return;
 if(!caMode()){caMarche.clear();return}
 const size=mapSize(),m=tokenPx();if(!size.width||!dt||gelCombatActif())return;let bouge=false;
 caMarche.forEach((but,id)=>{const a=actors.find(o=>o&&o.id===id);if(!a){caMarche.delete(id);return}if(!caPeutMarcher(a)){caArrive(a);return}
  const d=Math.hypot((but.x-a.x)/100*size.width,(but.y-a.y)/100*size.height),pas=caVitesse(a)*m*dt/1000;
  if(window.socleEnMain===id){caMarche.delete(id);return}
  // v2.009 : un chemin d'adversaire, étape après étape.
  if(d<.5&&but.suite&&but.suite.length){Object.assign(but,but.suite.shift(),{bute:0});return}
  if(d<.5||!(pas>0)){caArrive(a);return}
  const k=Math.min(1,pas/d),av={x:a.x,y:a.y};moveActor(a,a.x+(but.x-a.x)*k,a.y+(but.y-a.y)*k,false,null,true);
  const fait=Math.hypot((a.x-av.x)/100*size.width,(a.y-av.y)/100*size.height);bouge=bouge||fait>0;
  // Contre un mur ou un adversaire, il n'avance plus : il s'arrête là.
  if(k>=1&&but.suite&&but.suite.length){Object.assign(but,but.suite.shift(),{bute:0})}
  else if(k>=1||(fait<pas*.2&&++but.bute>3)){caArrive(a);return}if(fait>=pas*.2)but.bute=0;
  const el=document.querySelector('#map-view .token[data-id="'+CSS.escape(id)+'"]');if(el){el.style.left=a.x+'%';el.style.top=a.y+'%';if(typeof suitLaJauge==='function')suitLaJauge(el)}});
 if(!bouge)return;
 figeCadre(()=>{if(typeof vueEnGeste==='function')vueEnGeste();if(typeof visibilitesEnGeste==='function')visibilitesEnGeste();updateRing();updateSight();if(typeof renderEnjamber==='function')renderEnjamber();if(typeof renderNuit==='function'){renderHalos();renderNuit()}});
 if(t-caMarcheRendu>250){caMarcheRendu=t;render()}
 if(typeof pousserBientot==='function')pousserBientot()}
$('map').addEventListener('pointerdown',e=>{if(!caMode()||e.button!==0||e.altKey||e.shiftKey||e.metaKey||e.ctrlKey||/\bpage-/.test(document.body.className))return;
 if(e.target.closest&&e.target.closest('.token, #map-doors, #map-fenetres, #map-coffres, #map-pieges'))return;
 if((typeof placementEnCours!=='undefined'&&placementEnCours)||(typeof choixCourse!=='undefined'&&choixCourse)||talentEnCours||(typeof apercuZone!=='undefined'&&apercuZone)||(typeof zoneLancerIds!=='undefined'&&zoneLancerIds))return;
 const a=actors[selected];if(!a||!controlled(selected)||!caPeutMarcher(a))return;
 e.preventDefault();e.stopImmediatePropagation();const q=mapPct(e);caMarche.set(a.id,{x:q.x,y:q.y,bute:0})},{capture:true});
// Le clic remplace le glisser chez les joueurs ; le MJ garde le sien, pour placer à la main. v2.008 : hors combat aussi, le mode allumé.
{const cm=canMove;canMove=function(i,...x){if(caMode()&&view!=='mj')return false;return cm.call(this,i,...x)}}
(function caAnime(){try{caPas(performance.now());if(caEnCours()||document.querySelector('.ca-roue'))caRoues()}catch(e){if(typeof signaleErreur==='function')signaleErreur(e,'roues')}requestAnimationFrame(caAnime)})();

/* v2.001 — L'interrupteur « Combat v2 », chez le MJ, dans les Paramètres : un réglage de son appareil, que la table porte aux joueurs.
   Éteint (par défaut), le Combat actif s'arrête et la DEF redevient un seuil. shortcut: retenu par l'appareil du MJ, pas par la partie ;
   à ranger dans la partie si le MJ change d'appareil en cours de campagne. */
{const blocPerf=$('bloc-perf');if(blocPerf){const r=document.createElement('div');r.className='reglage';r.id='bloc-combat-v2';r.hidden=true;
 r.innerHTML='<div><strong>Combat v2 (bêta)</strong> : combat en temps réel et DEF lancée</div><button id="combat-v2-switch"></button>';blocPerf.after(r);
 $('combat-v2-switch').onclick=()=>{if(view!=='mj')return;combatV2=!combatV2;combatActif=combatV2;rafraichitEcus();try{localStorage.setItem('amertume:combat-v2',combatV2?'1':'0')}catch(e){}
  caOublie();majMode();renderSettings();render();if(typeof renderHeroes==='function')renderHeroes();scheduleSave()}}
 const rs=renderSettings;renderSettings=function(...x){const r=rs.apply(this,x),b=$('bloc-combat-v2');
  if(b){b.hidden=view!=='mj';$('combat-v2-switch').textContent=combatV2?'Désactiver':'Activer';$('combat-v2-switch').classList.toggle('primary',combatV2)}return r}}
/* La DEF lancée : un coup contre une cible connue (« cible ») se joue sans DEF, puis la cible lance ses dés de DEF (defLancee, combat.js).
   Une DEF ignorée (Au sol, Brise…) ne lance rien, Blocage compris. shortcut: les dés isolés des talents (Repli violet, ronces, Fongicide,
   dés bleus) gardent le seuil ; à passer à la DEF lancée quand on reprendra les talents. */
const caV2Des=new WeakMap();
{const ra=resolveAttack;resolveAttack=function(o,...x){if(!combatV2||!o||!o.cible)return ra.call(this,o,...x);
 const b=o.cible,ignoree=!(Number(o.def)>0)&&defOf(b)>0,r=ra.call(this,{...o,def:0},...x);if(ignoree)return r;const v=defV2De(b);
 const out=defLancee(r,{des:o.def,rouge:v.rouge,noire:v.noire,blocage:v.blocage,solidite:o.solidite,ethere:o.ethere,roll:o.rollDef||o.roll});if(out&&out.v2)caV2Des.set(out.dice,out.v2.defV2);return out}}
/* Ce qu'on montre du coup : ses dés (le même tableau, « r.dice ») retrouvent la DEF lancée. Plus aucun dé barré par la DEF ; sur la piste,
   une seconde ligne, celle de la cible : ses dés de DEF, blancs ou rouges, et son Blocage en bonus ; au journal, les mêmes dans la bulle. */
function caV2Detail(o){const x=o&&Array.isArray(o.dice)&&caV2Des.get(o.dice);return x?{...o,def:0,defV2:x}:o}
{const lo=logAttaque;logAttaque=function(a,b,logo,corps,detail,...x){return lo.call(this,a,b,logo,corps,caV2Detail(detail),...x)}}
{const rb=rollOnBoard;rollOnBoard=function(lignes,from,to,...x){
 if(Array.isArray(lignes)&&lignes.some(l=>l&&!l.v2fait&&Array.isArray(l.dice)&&caV2Des.has(l.dice)))lignes=lignes.flatMap(l=>{const v=l&&!l.v2fait&&Array.isArray(l.dice)&&caV2Des.get(l.dice);if(!v)return [l];
  const L={...l,def:0,v2fait:true};return v.des.length?[L,{dice:v.des.map(d=>[d,v.noire?5:v.rouge?2:0]),bonus:v.blocage,de:l.vers||to,vers:l.de||from}]:[L]});
 return rb.call(this,lignes,from,to,...x)}}
// La couleur et le Blocage d'un adversaire de la fiche voyagent avec lui : un joueur qui frappe doit les connaître.
if(typeof CHAMPS_VIVANTS!=='undefined')CHAMPS_VIVANTS.push('defRouge','defNoire','blocage','engageCombat');
/* v2.011 — La fin du combat, en temps réel : quand plus un monstre engagé n'est debout (pas les monstres aperçus ailleurs sur la carte).
   Le combat ouvert à la main sans monstre en vue attend « Fin du combat » (combatEngage, index.html). */
{const ad=adversairesDebout;adversairesDebout=function(...x){if(!combatV2)return ad.apply(this,x);caMarqueEngages();return actors.filter(a=>caEngage(a)).length}}
if(typeof adversairesDeboutTable==='function'){const at=adversairesDeboutTable;adversairesDeboutTable=function(...x){if(!combatV2)return at.apply(this,x);
 if(!enLigne||!dernierDoc||!dernierDoc.actors)return 0;return Object.entries(dernierDoc.actors).filter(([id,e])=>{const a=actors.find(o=>o&&o.id===id);return caEngage(a)&&e&&Number(e.hp)>0}).length}}
