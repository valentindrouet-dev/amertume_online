/* v2.001 — La DEF lancée (v1.606 : la seule règle, sans interrupteur). Un coup contre une cible connue (« cible ») se joue sans DEF, puis la cible
   lance ses dés de DEF (defLancee, combat.js). Une DEF ignorée (Au sol, Brise…) ne lance rien, Blocage compris. */
const v2Des=new WeakMap();
{const ra=resolveAttack;resolveAttack=function(o,...x){if(!o||!o.cible)return ra.call(this,o,...x);
 const b=o.cible,ignoree=!(Number(o.def)>0)&&defOf(b)>0,r=ra.call(this,{...o,def:0},...x);if(ignoree)return r;const v=defV2De(b);
 const out=defLancee(r,{des:o.def,rouge:v.rouge,noire:v.noire,blocage:v.blocage,solidite:o.solidite,ethere:o.ethere,dixiemes:o.dixiemes,roll:o.rollDef||o.roll});if(out&&out.v2)v2Des.set(out.dice,out.v2.defV2);return out}}
// Les dés isolés d'un talent (Repli, souffle, ronces, Fongicide, dés bleus) : la cible lance aussi sa DEF. Rend les dégâts qui restent ; à appeler avant rollOnBoard.
function contreDef(o,dice){const r=defLancee({dice,damage:dice.reduce((t,[v])=>t+v,0)},{des:defOf(o),...defV2De(o),roll:d6});if(r.v2)v2Des.set(dice,r.v2.defV2);return r.damage}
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
