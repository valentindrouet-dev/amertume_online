/* v2.001 — Combat v2 (bêta) : la DEF lancée, sous l'interrupteur « Combat v2 » du MJ (Paramètres, « combatV2 », index.html).
   Éteint, la DEF reste un seuil, comme avant. Les joueurs reçoivent l'interrupteur par fogReset.v2.
   v2.012 — Le Combat actif (temps réel, v1.547 à v2.011) est retiré ; ce fichier ne garde que la DEF lancée. */
// L'interrupteur voyage avec la table : le MJ l'écrit, un joueur le lit.
if(typeof etatVivant==='function'){const ev=etatVivant;etatVivant=function(...x){const o=ev.apply(this,x);
 if(combatV2&&o&&o.fogReset&&typeof estMJ==='function'&&estMJ())o.fogReset.v2=1;return o}}
if(typeof appliquerSalleSeule==='function'){const as=appliquerSalleSeule;appliquerSalleSeule=function(d,...x){
 if(d&&typeof estMJ==='function'&&!estMJ()){const v2=!!(d.fogReset&&d.fogReset.v2===1);
  if(v2!==combatV2){combatV2=v2;if(typeof renderHeroes==='function')renderHeroes();rafraichitEcus()}}return as.call(this,d,...x)}}
/* v2.001 — L'interrupteur « Combat v2 », chez le MJ, dans les Paramètres : un réglage de son appareil, que la table porte aux joueurs.
   Éteint (par défaut), la DEF redevient un seuil. shortcut: retenu par l'appareil du MJ, pas par la partie ;
   à ranger dans la partie si le MJ change d'appareil en cours de campagne. */
{const blocPerf=$('bloc-perf');if(blocPerf){const r=document.createElement('div');r.className='reglage';r.id='bloc-combat-v2';r.hidden=true;
 r.innerHTML='<div><strong>Combat v2 (bêta)</strong> : DEF lancée</div><button id="combat-v2-switch"></button>';blocPerf.after(r);
 $('combat-v2-switch').onclick=()=>{if(view!=='mj')return;combatV2=!combatV2;rafraichitEcus();try{localStorage.setItem('amertume:combat-v2',combatV2?'1':'0')}catch(e){}
  renderSettings();render();if(typeof renderHeroes==='function')renderHeroes();scheduleSave()}}
 const rs=renderSettings;renderSettings=function(...x){const r=rs.apply(this,x),b=$('bloc-combat-v2');
  if(b){b.hidden=view!=='mj';$('combat-v2-switch').textContent=combatV2?'Désactiver':'Activer';$('combat-v2-switch').classList.toggle('primary',combatV2)}return r}}
/* La DEF lancée : un coup contre une cible connue (« cible ») se joue sans DEF, puis la cible lance ses dés de DEF (defLancee, combat.js).
   Une DEF ignorée (Au sol, Brise…) ne lance rien, Blocage compris. shortcut: les dés isolés des talents (Repli violet, ronces, Fongicide,
   dés bleus) gardent le seuil ; à passer à la DEF lancée quand on reprendra les talents. */
const v2Des=new WeakMap();
{const ra=resolveAttack;resolveAttack=function(o,...x){if(!combatV2||!o||!o.cible)return ra.call(this,o,...x);
 const b=o.cible,ignoree=!(Number(o.def)>0)&&defOf(b)>0,r=ra.call(this,{...o,def:0},...x);if(ignoree)return r;const v=defV2De(b);
 const out=defLancee(r,{des:o.def,rouge:v.rouge,noire:v.noire,blocage:v.blocage,solidite:o.solidite,ethere:o.ethere,roll:o.rollDef||o.roll});if(out&&out.v2)v2Des.set(out.dice,out.v2.defV2);return out}}
/* Ce qu'on montre du coup : ses dés (le même tableau, « r.dice ») retrouvent la DEF lancée. Plus aucun dé barré par la DEF ; sur la piste,
   une seconde ligne, celle de la cible : ses dés de DEF, blancs ou rouges, et son Blocage en bonus ; au journal, les mêmes dans la bulle. */
function v2Detail(o){const x=o&&Array.isArray(o.dice)&&v2Des.get(o.dice);return x?{...o,def:0,defV2:x}:o}
{const lo=logAttaque;logAttaque=function(a,b,logo,corps,detail,...x){return lo.call(this,a,b,logo,corps,v2Detail(detail),...x)}}
{const rb=rollOnBoard;rollOnBoard=function(lignes,from,to,...x){
 if(Array.isArray(lignes)&&lignes.some(l=>l&&!l.v2fait&&Array.isArray(l.dice)&&v2Des.has(l.dice)))lignes=lignes.flatMap(l=>{const v=l&&!l.v2fait&&Array.isArray(l.dice)&&v2Des.get(l.dice);if(!v)return [l];
  const L={...l,def:0,v2fait:true};return v.des.length?[L,{dice:v.des.map(d=>[d,v.noire?5:v.rouge?2:0]),bonus:v.blocage,de:l.vers||to,vers:l.de||from}]:[L]});
 return rb.call(this,lignes,from,to,...x)}}
// La couleur et le Blocage d'un adversaire de la fiche voyagent avec lui : un joueur qui frappe doit les connaître.
if(typeof CHAMPS_VIVANTS!=='undefined')CHAMPS_VIVANTS.push('defRouge','defNoire','blocage');
