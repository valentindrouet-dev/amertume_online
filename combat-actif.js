/* v1.547 — Combat actif (bêta). Tout ce mode tient dans ce fichier, plus la section des Règles qui le lit (regles.js, « combatActif ») :
   retirer ce fichier et sa balise <script> rend le jeu exactement tel qu'avant. Éteint, rien ici ne touche au combat au tour par tour.
   Allumé par le MJ, en combat : plus de tour à cliquer. Chaque combattant frappe seul, à la cadence de son arme, l'adversaire le plus
   proche qu'il atteint (sa zone de contact, ou sa ligne de vue à distance) ; l'attaque ne coûte plus de PA. Les PA et PM dépensés
   reviennent avec le temps ; un tour passe de lui-même toutes les 6 s, pour ce qui dure « par tour » (états, brûlures, régénération).
   Tout se joue sur l'appareil du MJ ; les joueurs reçoivent le résultat par la table, et le drapeau par fogReset.ca. */
const CA_CLE='amertume:combat-actif';
// Les cadences, en millisecondes. shortcut: une seule valeur par sorte d'arme, à régler arme par arme quand la bêta le demandera.
const CA={pas:250,tour:6000,action:3000,mouvement:5000,contact:1500,distance:2000,deuxMains:2500};
let combatActif=(()=>{try{return localStorage.getItem(CA_CLE)==='1'}catch(e){return false}})();
const caProchain=new Map(),caCumul=new Map();let caTour=0,caAvant=0;
const caEnCours=()=>combatActif&&enCombat();
// Seul l'appareil qui mène le combat fait battre l'horloge : le MJ, pas un spectateur.
const caMeneur=()=>caEnCours()&&view==='mj'&&!(typeof spectateur==='function'&&spectateur());
// shortcut: « deux mains » = une arme de contact à deux mains équipée, même si l'adversaire frappe d'une autre variante ; à affiner avec les vitesses par arme.
function caCadence(a){if(rangeOf(a)==='distance')return CA.distance;
 const l=items();return (a.weapons||[]).map(id=>l.find(w=>w&&w.id===id)).some(w=>w&&w.category==='weapon'&&w.ranged!==true&&weaponHands(w)===2)?CA.deuxMains:CA.contact}
function caPeutFrapper(a){return a&&alive(a)&&!a.orbeStatique&&!hasState(a,'Au sol')&&!hasState(a,'Sommeil')&&!gelDebut(a)
 &&!(typeof enCombatPour==='function'&&!enCombatPour(a))&&attackChoices(a,items()).length>0}
// L'adversaire le plus proche que l'arme atteint maintenant, ou rien.
function caCible(a){const portee=rangeOf(a);let mieux=null,d=Infinity;
 actors.forEach((b,j)=>{if(!b||b===a||!alive(b)||!hostiles(a,b)||b.orbeStatique)return;const r=reachTo(a,b,j,portee);if(r&&!r.ok)return;
  const e=Math.hypot((b.x||0)-(a.x||0),(b.y||0)-(a.y||0));if(e<d){d=e;mieux=b}});return mieux}
function caRecharge(a,dt){['action','mouvement'].forEach(q=>{const k=a.id+'|'+q;
 if(pointsUses(a,q)<=0){caCumul.delete(k);return}
 let c=(caCumul.get(k)||0)+dt;if(c>=CA[q]){rendPoint(a,q);c-=CA[q]}caCumul.set(k,c)})}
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
function caBoucle(){const t=Date.now(),dt=caAvant?Math.min(1000,t-caAvant):0;caAvant=t;
 if(!caMeneur()){caProchain.clear();caCumul.clear();caTour=0;return}
 // Le temps ne compte pas pendant le gel du début de combat, un socle en main, un tir en vol ou une fenêtre ouverte.
 if(gelCombatActif()||window.socleEnMain||tirEnVol||document.querySelector('dialog[open]'))return;
 const tache=()=>{actors.forEach(a=>{if(a&&alive(a))caRecharge(a,dt)});
  actors.slice().forEach(a=>{if(!caPeutFrapper(a))return;if(!caProchain.has(a.id)){caProchain.set(a.id,t+caCadence(a));return}
   if(t<caProchain.get(a.id))return;const b=caCible(a);if(!b)return;caProchain.set(a.id,t+caCadence(a));caFrappe(a,b)});
  caTour+=dt;if(caTour>=CA.tour){caTour-=CA.tour;caTourInvisible()}};
 typeof groupeRendus==='function'?groupeRendus(tache):tache()}
setInterval(()=>{try{caBoucle()}catch(e){if(typeof signaleErreur==='function')signaleErreur(e,'combatActif')}},CA.pas);

// Le bouton, au MJ, dans le cadre du tour, en combat : bouton du site, principal quand le mode est allumé.
const caBouton=(()=>{const b=document.createElement('button');b.id='combat-actif';b.hidden=true;b.textContent='Combat actif';
 const fin=$('end-combat');if(fin)fin.before(b);
 b.onclick=()=>{if(view!=='mj')return;combatActif=!combatActif;try{localStorage.setItem(CA_CLE,combatActif?'1':'0')}catch(e){}
  caProchain.clear();caCumul.clear();caTour=0;majMode();render();scheduleSave()};return b})();
{const mm=majMode;majMode=function(...x){const r=mm.apply(this,x);caBouton.hidden=!enCombat()||view!=='mj';
 caBouton.classList.toggle('primary',combatActif);caBouton.setAttribute('aria-pressed',String(combatActif));
 // Plus de tour ennemi à lancer : tout le monde frappe en même temps.
 const te=$('tour-ennemi');if(te&&caEnCours())te.hidden=true;return r}}
majMode();
// Une attaque à la main ne part pas : elles partent seules. Celles qu'un talent fait porter, si (il a réglé ses PA).
{const at=attack;attack=function(opts={},...x){if(caEnCours()&&!(opts&&opts.talentCtx)&&!talentEnCours){
  const a=actors[selected];if(a)log(nomNum(a)+' frappe seul en Combat actif.',{local:true});return}return at.call(this,opts,...x)}}
// L'IA au tour par tour n'a plus de tour à jouer.
if(typeof triaTourne==='function'){const tt=triaTourne;triaTourne=function(...x){return !caEnCours()&&tt.apply(this,x)}}
// Pas de bandeau « Tour n » toutes les 6 s, ni chez le MJ ni chez les joueurs.
{const af=annonceFlottante;annonceFlottante=function(texte,...x){if(caEnCours()&&/^Tour \d+$/.test(texte))return;return af.call(this,texte,...x)}}
// Le drapeau voyage avec la table : le MJ l'écrit, un joueur le lit.
if(typeof etatVivant==='function'){const ev=etatVivant;etatVivant=function(...x){const o=ev.apply(this,x);
 if(combatActif&&o&&o.fogReset&&typeof estMJ==='function'&&estMJ())o.fogReset.ca=1;return o}}
if(typeof appliquerSalleSeule==='function'){const as=appliquerSalleSeule;appliquerSalleSeule=function(d,...x){
 if(d&&typeof estMJ==='function'&&!estMJ())combatActif=!!(d.fogReset&&d.fogReset.ca===1);return as.call(this,d,...x)}}
