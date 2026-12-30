/* Conventions provisoires de résolution, détaillées dans l'interface. */
(function(root){
/* Résolution d'une attaque.
   « faille » ajoute un dé rose : il ne blesse jamais, mais tous les dés qui tombent sur
   sa valeur sortent du compte des dégâts. « bleed » est la saignée de la cible, qui
   s'ajoute à tout coup qui passe. */
/* « doublesCritiques » : Destructeur — n'importe quel double vaut un critique, pas
   seulement deux 6 ; un double 1 reste un échec, il est jugé avant. */
/* « facesEnPlus » (v0.873) : les faces de dés lancés à part — les dés de Plasma —, avec lesquelles un dé Mystique (bleu) double aussi. */
/* v1.006 : le dé de Poison (violet, 7) blesse comme un dé Simple et, s'il passe la DEF, empoisonne la cible de sa face :
   « poison » somme les faces des dés violets qui passent. */
/* v1.601 : « dixiemes » — le niveau d'un adversaire (dixiemesNiveau) : la somme de ses dés qui passent monte de 10 % par niveau au-delà du
   premier ; « niveau » dit ce qu'il ajoute. */
/* v1.535 : « ethere » — la cible est Éthérée : seuls les dés Mystiques (bleus) et Mortels (noirs) blessent ; les dés physiques
   (Simple, Léger, Lourd, Phase, Poison) touchent sans blesser — le coup porte ses états non physiques. Le bonus de Dégâts s'ajoute
   si un dé non physique passe ; ni saignée ni Poison. */
function resolveAttack({dice,def,dmg,round=1,criticalColor=0,roll,faille=false,bleed=0,doublesCritiques=false,solidite=false,sansEchec=false,sansCritique=false,facesEnPlus=[],ethere=false,dixiemes=10}){
 const all=dice.map(d=>[...d]);
 if(!all.length||all.some(([v,c])=>!Number.isInteger(v)||v<1||v>6||![0,1,2,3,5,6,7].includes(c)))throw Error('Réserve offensive invalide');
 /* Un dé d'os qui double avec un autre dé lancé s'en va d'abord, avant tout le reste :
    il ne compte ni pour l'échec, ni pour le critique, ni pour les dégâts. Un 6 d'os et
    un 6 blanc ne font donc pas de critique — l'os est parti avant qu'on les compte. */
 const faces0={};all.forEach(([v])=>faces0[v]=(faces0[v]||0)+1);
 const vifs=all.filter(([v,c])=>!(c===1&&faces0[v]>1));
 // Dominateur : contre un adversaire au sol, le double 1 n'est pas un échec.
 // v1.332 : les 1 du dé violet, comme ceux du Mortel, ne comptent pas pour l'échec.
 if(!sansEchec&&vifs.filter(([v,c])=>v===1&&c!==5&&c!==7).length>=2)return {dice:all,failleFace:null,bleed:0,damage:0,failed:true,critical:false,poison:0};
 const faces={};vifs.forEach(([v])=>faces[v]=(faces[v]||0)+1);
 // « sansCritique » : un orbe ne fait pas de critique, sauf amélioration (Orbes critiques).
 const critical=!sansCritique&&(faces[6]>=2||(doublesCritiques&&Object.keys(faces).some(v=>Number(v)!==1&&faces[v]>=2)));
 if(critical){if(!vifs.some(([,c])=>c===criticalColor))throw Error('Couleur critique absente');let v;let count=0;do{v=roll();all.push([v,criticalColor]);vifs.push([v,criticalColor]);if(++count>=100&&v===6)throw Error('Limite de relances atteinte, attaque non appliquée');}while(v===6)}
 const failleFace=faille?roll():null;
 const kept=vifs.filter(([v])=>v!==failleFace);const remaining={};kept.forEach(([v])=>remaining[v]=(remaining[v]||0)+1);
 (Array.isArray(facesEnPlus)?facesEnPlus:[]).forEach(v=>{if(Number.isInteger(v)&&v>=1&&v<=6&&v!==failleFace)remaining[v]=(remaining[v]||0)+1});
 /* La DEF écarte les dés : un dé dont la face est égale ou inférieure à sa valeur ne compte
    pas. Le Lourd (rouge) et le Mortel (noir) passent toujours ; sous Solidité, le Lourd la
    subit comme les autres. Sans un dé qui passe, pas de coup : ni bonus, ni saignée. */
 const seuil=defPlafonnee(def);let damage=0,hit=false,poison=0;
 let blesse=false;
 // v1.562 : « doublesBleus » — les dés Bleus dont la face sort aussi sur un autre dé (Arcaniste, index.html).
 const doublesBleus=kept.filter(([v,c])=>c===3&&remaining[v]>1).length;
 kept.forEach(d=>{if(!passeDef(d,seuil,solidite))return;const [v,c]=d;hit=true;if(ethere&&c!==3&&c!==5)return;blesse=true;damage+=v*(c===3&&remaining[v]>1?2:c===6?Math.min(3,Math.max(1,round)):1);if(c===7)poison+=v});
 if(ethere)poison=0;const saignee=hit&&!ethere?Math.max(0,Math.trunc(bleed)||0):0;
 /* v1.183 : « detail », hors des champs comptés — les dés qui passent la DEF, ceux qu'elle arrête, les couleurs qui blessent, et les
    dégâts qu'elle a bloqués (les faces arrêtées, et les Dégâts si rien ne passe) ; les titres le lisent. */
 const passes=kept.filter(d=>passeDef(d,seuil,solidite)),arretes=kept.filter(d=>!passeDef(d,seuil,solidite));
 const detail={passes:passes.length,arretes:arretes.length,couleurs:[...new Set(passes.map(([,c])=>c))],bloque:arretes.reduce((n,[v])=>n+v,0)+(hit?0:Math.max(0,Math.trunc(dmg)||0))};
 const niveau=Math.round(damage*(dixiemes-10)/10);
 // Hors des champs comptés : le résultat se compare toujours tel quel.
 return Object.defineProperties({dice:all,failleFace,bleed:saignee,damage:damage+niveau+((ethere?blesse:hit)?dmg:0)+saignee,failed:false,critical,hit,poison,...(niveau?{niveau}:{})},{detail:{value:detail,enumerable:false},doublesBleus:{value:doublesBleus,enumerable:false}});
}
/* La DEF va de 0 à 6 : ce sont des dés que la cible lance (defLancee). Le seuil de passeDef est l'ancienne règle (v1.606) : le jeu résout
   toujours avec def 0 ; il ne sert plus qu'à relire les vieilles lignes du journal. */
const DEF_MAX=6;
function defPlafonnee(def){return Math.max(0,Math.min(DEF_MAX,Math.trunc(Number(def))||0))}
// v1.105 : « solidite » vaut true (le Lourd est écarté) ou 'noir' (le Lourd et le Mortel le sont).
function passeDef([v,c],def,solidite=false){return (c===5&&solidite!=='noir')||(c===2&&!solidite)||v>=6||v>defPlafonnee(def)}
/* v2.001 — La DEF se lance. « r » est le coup joué sans DEF (def 0) : la cible lance autant de dés que sa DEF (0 à 6) et
   ôte leur somme, plus son Blocage, aux dégâts. Blanche, elle n'ôte rien aux dés Lourds (rouges) ni Mortels (noirs) ; rouge, elle ôte
   aussi les Lourds ; noire (v2.002), les Lourds et les Mortels. Le bonus de Dégâts se réduit comme les dés blancs ; la Saignée, jamais. Solidité rend les Lourds réductibles, et les
   Mortels, améliorée. Un coup dont la DEF ôte tout n'a pas touché (« hit »). « dixiemes » : la part de niveau des dés, irréductible avec eux. « r.v2 » (hors des champs comptés) dit ce qui a été lancé, pour la piste et le journal. */
function defLancee(r,{des=0,rouge=false,noire=false,blocage=0,solidite=false,ethere=false,dixiemes=10,roll}){const n=defPlafonnee(des),b=Math.max(0,Math.trunc(Number(blocage))||0);
 if(!r||r.failed||(!n&&!b))return r;const jets=Array.from({length:n},()=>roll());
 const fixe=Math.round((r.dice||[]).reduce((t,[v,c])=>t+(v!==r.failleFace&&((c===5&&!noire&&solidite!=='noir')||(c===2&&!rouge&&!noire&&!solidite&&!ethere))?v:0),0)*dixiemes/10);
 const reduit=Math.min(Math.max(0,r.damage-(r.bleed||0)-fixe),jets.reduce((t,v)=>t+v,0)+b);
 return Object.defineProperties({...r,damage:r.damage-reduit,...(reduit&&reduit===r.damage?{hit:false,poison:0}:{})},{detail:{value:{...(r.detail||{}),bloque:reduit},enumerable:false},doublesBleus:{value:r.doublesBleus,enumerable:false},
  v2:{value:{def:0,defV2:{des:jets,rouge:!!rouge&&!noire,noire:!!noire,blocage:b,reduit}},enumerable:false}})}
/* Portée : le rayon de contact vaut 3 tailles de token en diamètre. Les positions
   sont en pourcentage de la carte, converties en pixels avec sa taille affichée. */
function mapPoint(a,size){return [a.x/100*size.width,a.y/100*size.height]}
function contactRadius(token){return token*3/2}
/* La taille d'un socle. Le petit valait la moitié du moyen : c'était un quart de sa
   surface, et l'illustration n'y survivait pas. Aux sept dixièmes il reste franchement
   plus petit — on ne s'y trompe pas côte à côte — mais on voit encore qui il est. Grand
   et énorme existaient dans les fiches sans jamais rien changer au dessin ; ils comptent
   enfin. Tout ce qui mesure une portée prend le socle de celui qu'il mesure. */
const SOCLE_TAILLES={small:.7,medium:1,large:1.5,huge:2};
function socleFacteur(a){return SOCLE_TAILLES[a&&a.socle]||1}
function tokenDistance(a,b,size){const [ax,ay]=mapPoint(a,size),[bx,by]=mapPoint(b,size);return Math.hypot(bx-ax,by-ay)}
/* L'unité de distance du jeu : le diamètre d'un socle moyen vaut 1 m. La distance entre deux combattants se
   mesure de centre à centre ; « token » est le socle moyen de la carte, en pixels. Les talents s'en serviront. */
function metres(a,b,size,token){return token>0?tokenDistance(a,b,size)/token:0}
// Le socle de la cible doit toucher le disque, pas seulement son centre y tomber.
// « token » est le socle de celui qui tend le bras, « cible » celui qu'il cherche à toucher.
function inContact(a,b,size,token,cible){return tokenDistance(a,b,size)<=contactRadius(token)+(cible||token)/2}
// Ligne de vue : segment entre les deux tokens ; un combattant traversé la bloque.
function sightBlockers(a,b,others,size,token){const [ax,ay]=mapPoint(a,size),[bx,by]=mapPoint(b,size);const dx=bx-ax,dy=by-ay,len2=dx*dx+dy*dy,r=token/2;
 return others.filter(o=>{const [ox,oy]=mapPoint(o,size);const t=len2?Math.max(0,Math.min(1,((ox-ax)*dx+(oy-ay)*dy)/len2)):0;return Math.hypot(ox-(ax+t*dx),oy-(ay+t*dy))<r})}
function hasLineOfSight(a,b,others,size,token){return sightBlockers(a,b,others,size,token).length===0}
// Croisement de deux segments par orientation. Invariant par mise à l'échelle des axes :
// murs et combattants sont comparés en pourcentages de carte, sans passer par les pixels.
function crosses(p,q,r,s){const side=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const d1=side(p,q,r),d2=side(p,q,s),d3=side(r,s,p),d4=side(r,s,q);
 return d1!==0&&d2!==0&&d3!==0&&d4!==0&&(d1>0)!==(d2>0)&&(d3>0)!==(d4>0)}
// Un segment franchit-il un côté de polygone ? Sert à la vue comme au déplacement.
/* Un obstacle est une forme : une liste de contours, la matière étant définie par la
   règle pair-impair. Un creux est donc un contour comme un autre. Un polygone simple
   reste accepté tel quel, ce qui laisse tout le code d'avant valable. */
function contoursOf(s){return Array.isArray(s)?[s]:(s&&s.contours)||[]}
function shapeContains(s,p){let dedans=false;
 for(const c of contoursOf(s))if(pointInPolygon(p,c))dedans=!dedans;
 return dedans}
function segmentHitsPolys(p,q,shapes){return (shapes||[]).some(s=>contoursOf(s).some(poly=>
 poly.some((pt,i)=>crosses(p,q,pt,poly[(i+1)%poly.length]))))}
// walls : polygones fermés en pourcentages de carte. Un côté traversé coupe la vue.
function wallsBetween(a,b,walls){return segmentHitsPolys([a.x,a.y],[b.x,b.y],walls)}
/* Équipement : l'arme confère les dés, l'armure la DEF. Renvoient null quand rien
   n'est équipé, pour laisser les valeurs propres du combattant (monstres). */
// v1.006 : « purple », le dé de Poison — violet, à la place 7 ; la Faille, qui n'est pas une réserve, passe à la place 8 de « types ».
const DICE_KEYS=['white','bone','red','blue','green','black','yellow','purple'];
function gearOf(ids,items){return (ids||[]).filter(Boolean).map(id=>(items||[]).find(w=>w&&w.id===id)).filter(Boolean)}
function equippedPool(actor,items){const worn=gearOf(actor&&actor.weapons,items);if(!worn.length)return null;
 return DICE_KEYS.map(k=>Math.min(12,worn.reduce((sum,w)=>sum+(Number(w.dice&&w.dice[k])||0),0)))}
function equippedRanged(actor,items){const worn=gearOf(actor&&actor.weapons,items);return worn.length?worn.some(w=>w.ranged===true):null}
/* ---------- Les emplacements d'équipement ----------
   Ce qu'un corps peut porter, et combien de chaque : deux mains pour les armes et le
   bouclier, puis un torse, un dos, une tête, trois anneaux, une amulette et des bottes.
   Une cape et une armure se portent donc ensemble ; deux armures, jamais. */
const MAINS_MAX=2;
const EMPLACEMENTS=[['torse','Torse',1],['dos','Dos',1],['tete','Tête',1],
 ['anneau','Anneaux',3],['amulette','Amulette',1],['bottes','Bottes',1],['mains','Mains',1]];
const NOM_EMPLACEMENT=s=>s==='shield'?'Bouclier':(EMPLACEMENTS.find(([k])=>k===s)||[])[1]||'';
function placesEmplacement(s){const e=EMPLACEMENTS.find(([k])=>k===s);return e?e[2]:0}
/* Où se porte une pièce : à l'emplacement qu'elle nomme, au torse à défaut — c'est là que
   se rangent les armures d'avant les emplacements — et aux mains pour un bouclier. */
function emplacementDe(o){if(!o||o.category!=='armor')return '';
 if(o.slot==='shield')return 'shield';
 const s=String(o.slot||'').trim();
 return EMPLACEMENTS.some(([k])=>k===s)?s:'torse'}
/* Ce qu'un combattant porte, hors mains : une liste, car les emplacements se cumulent. Une
   fiche d'avant les emplacements n'avait qu'une armure — on la lit comme une liste d'une. */
function armuresDe(a){const l=a&&a.armures;
 if(Array.isArray(l))return l.filter(Boolean);
 return a&&a.armorId?[a.armorId]:[]}
// Ce qui occupe un emplacement donné, dans l'ordre où cela a été mis.
function portesA(a,slot,items){return armuresDe(a).filter(id=>emplacementDe((items||[]).find(o=>o&&o.id===id))===slot)}
// Les places qui restent à un emplacement : zéro quand il est plein.
function placesLibres(a,slot,items){return Math.max(0,placesEmplacement(slot)-portesA(a,slot,items).length)}
function equippedDef(actor,items){const worn=gearOf(actor&&[...armuresDe(actor),actor&&actor.shieldId],items);
 return worn.length?worn.reduce((sum,w)=>sum+(Number(w.def)||0),0):null}
/* Porter une arme, c'est savoir s'en servir — adversaires compris. L'équipement ne
   fait donc plus taire la fiche : il ajoute une attaque de plus, à côté des crocs, des
   griffes et des souffles, et c'est le joueur qui choisit laquelle part. Les armes
   portées se cumulent en une seule attaque, comme depuis la v0.30, la même arme en
   double comptant deux fois (v0.69).
   L'attaque d'équipement vient en tête : une fiche enregistrée avant ce choix a
   « activeAttack » à zéro, et retrouve ainsi l'arme qui décidait pour elle. */
/* Une arme à deux mains s'emploie seule : elle vaut donc une attaque à elle. Les armes
   à une main se tiennent ensemble et n'en font qu'une, dés cumulés — et deux exemplaires
   du même modèle cumulent aussi les leurs (v0.69). Une arme à distance se tient toujours
   à deux mains : rapière et arc court sont deux boutons, l'un au contact, l'autre au loin. */
/* Une arme à distance se tient à deux mains ; une arme de contact à une main, sauf si sa fiche
   dit deux. Sans précision, une main — comme l'affichent le formulaire et la bulle : l'écart
   faisait passer pour une arme à deux mains une épée qu'on lisait « 1 main », et elle chassait
   le bouclier. */
// v1.026 : une arme à distance tient à deux mains, sauf réglée à une main (les armes de lancer) ; une arme de mêlée, à une, sauf réglée à deux.
function weaponHands(w){const h=Number(w&&w.hands);return w&&w.ranged===true?(h===1?1:2):(h===2?2:1)}
function poolOfWeapons(armes){const dice={};
 DICE_KEYS.forEach(k=>dice[k]=Math.min(12,armes.reduce((somme,w)=>somme+(Number(w.dice&&w.dice[k])||0),0)));
 return dice}
/* Ce qu'une arme pose sur qui elle touche. Deux armes en main, deux états : la liste
   sans doublon de ce que le coup inflige. */
const etatsDArmes=armes=>[...new Set((armes||[]).map(w=>w&&w.etat).filter(Boolean))];
function attaqueMainsNues(){const dice={};DICE_KEYS.forEach(k=>{dice[k]=0});dice.bone=1;
 return {name:'Attaque',dice,range:'contact',targets:'one',useOwnDamage:true,effects:{},etats:[],logos:[],gear:true,munition:null,mainsNues:true}}
function gearAttacks(actor,items){
 // Seule une arme frappe : un objet rangé là par erreur ne crée pas une attaque sans dés.
 const armes=gearOf(actor&&actor.weapons,items).filter(w=>w.category==='weapon'&&w.horsService!==true);
 /* Sans arme, un aventurier frappe quand même : l'Attaque à mains nues, un dé Os et ses dégâts. S'il a ses propres attaques
    sur sa fiche, ce sont elles qui frappent, comme avant. */
 if(!armes.length){if(!(actor&&actor.hero===true&&!(Array.isArray(actor.attacks)&&actor.attacks.length)))return [];
  // v0.883 : Griffes (Lupin) — sans arme, 1 dé rouge plus ses dégâts, et Saignée.
  return [attaqueMainsNues()]}
 /* Les armes d'une même portée font une seule attaque : dés cumulés, un seul bouton, le
    nom les énumère, et les logos sont ceux des armes du lot qui en ont un — deux au plus,
    que le bouton croise. Contact et distance ne se cumulent pas : une épée et un arc font
    deux boutons, le contact d'abord. */
 /* La munition portée sert les armes à distance : un dé de plus, de sa couleur, et l'état
    qu'elle inflige. Le contact n'en a que faire. */
 const mun=actor&&actor.munitionId?gearOf([actor.munitionId],items).find(m=>m.category==='ammo')||null:null;
 const attaque=(lot,range,sansMunition)=>{const groupes=new Map();lot.forEach(w=>groupes.set(w,(groupes.get(w)||0)+1));
  const tire=range==='distance'&&mun&&!sansMunition,dice=poolOfWeapons(lot);
  if(tire&&DICE_KEYS.includes(mun.munDe))dice[mun.munDe]=Math.min(12,(dice[mun.munDe]||0)+1);
  const etats=[...new Set([...etatsDArmes(lot),...(tire&&mun.etat?[mun.etat]:[])])];
  return {name:[...groupes].map(([w,n])=>w.name+(n>1?' ×'+n:'')).join(' + ')+(tire?' · '+mun.name:''),dice,range,
   targets:'one',useOwnDamage:!lot.some(w=>w.sansBonusDegats===true),effects:{},etats,typeArme:lot.map(typeArmeDe).find(Boolean)||'',logos:lot.filter(w=>w.logo).map(w=>String(w.logo)).slice(0,2),gear:true,munition:tire?mun.id:null,...(lot.some(w=>w.armeFeu===true)?{armeFeu:true}:{})}};
 /* v0.862 : une Invention du Mécaniste frappe de ses propres dés, seule : elle ne se cumule pas avec les autres armes en main. */
 const inventions=armes.filter(w=>w.invention===true);
 const contact=armes.filter(w=>w.ranged!==true&&w.invention!==true),distance=armes.filter(w=>w.ranged===true&&w.lancer!==true&&w.invention!==true);
 /* Une arme de lancer a son bouton à elle, sans munition : lancée au loin, ou maniée au contact — la table
    tranche selon la cible. « lancer » dit laquelle part. */
 const lancers=[...new Set(armes.filter(w=>w.ranged===true&&w.lancer===true))],lance=w=>({...attaque([w],'distance',true),lancer:w.id});
 /* Un adversaire porte tout ce qu'il possède, sans compter ses mains : chaque arme est une
    variante, son bouton à elle. Mais deux armes de contact à une main se manient ensemble (v0.611) :
    les deux premières, dans l'ordre où son inventaire les montre, exemplaires d'un même modèle
    ensemble, font une seule attaque à la place de la première, dés cumulés — « Dague ×2 », « Dague + Épée ». Une troisième
    garde sa variante, comme une arme à deux mains. Les exemplaires se comptent dans l'inventaire,
    où ils sont tous ; « weapons » n'en garde qu'un. */
 if(actor&&actor.hero===false){const seules=[...new Set(contact)],inv=Array.isArray(actor.inventaire)?actor.inventaire:null;
  const exemplaires=w=>inv?Math.max(1,inv.filter(id=>id===w.id).length):contact.filter(x=>x===w).length;
  const uneMain=seules.filter(w=>weaponHands(w)===1).flatMap(w=>Array(exemplaires(w)).fill(w)),paire=uneMain.length>=2?uneMain.slice(0,2):null;
  const variantes=[];seules.forEach(w=>{if(!paire||!paire.includes(w))variantes.push(attaque([w],'contact'));else if(w===paire[0])variantes.push(attaque(paire,'contact'))});
  return variantes.concat([...new Set(distance)].map(w=>attaque([w],'distance')),lancers.map(lance))}
 /* v1.467 : un aventurier frappe de toutes ses armes à la fois — un seul bouton, tous les dés : au contact s'il tient une arme de
    contact (l'arme de lancer s'y manie), sinon à distance. Seule, une arme de lancer garde son lancer. */
 const lot=[...contact,...distance,...armes.filter(w=>w.ranged===true&&w.lancer===true&&w.invention!==true)],sorties=[];
 if(lot.length)sorties.push(!contact.length&&!distance.length&&lancers.length===1?lance(lancers[0]):attaque(lot,contact.length?'contact':'distance'));
 if(inventions.length)sorties.push({...attaque(inventions,inventions.some(w=>w.ranged===true)?'distance':'contact',true),invention:true});
 return sorties}
/* Une attaque de fiche — l'attaque spéciale d'un adversaire — peut poser une affliction,
   tout comme une arme. On lui donne la même forme qu'à une attaque d'équipement, « etats »,
   pour que le moteur n'ait pas à connaître deux façons de dire la même chose. */
function attackChoices(actor,items){
 return gearAttacks(actor,items).concat((actor&&actor.attacks||[])
  .map(at=>at&&at.etat&&!at.etats?{...at,etats:[at.etat]}:at))}
/* L'attaque retenue, quoi qu'il arrive : un choix devenu caduc — l'arme retirée, une
   attaque effacée — retombe sur la première offerte plutôt que sur rien du tout. */
function chosenAttack(actor,items){const liste=attackChoices(actor,items);
 if(!liste.length)return {range:'contact',useOwnDamage:true,dice:null};
 const i=Math.trunc(actor&&actor.activeAttack)||0;
 return liste[i>=0&&i<liste.length?i:0]}
/* La DEF d'un aventurier est ce que porte son armure et son bouclier, zéro compris :
   elle ne se saisit jamais à la main. Celle d'un adversaire lui est propre — écailles,
   cuir épais — et son équipement s'y ajoute s'il en porte. */
/* Un adversaire qui porte une armure tire sa DEF d'elle seule : c'est l'armure qui dit
   ce qu'il encaisse, et son chiffre propre — écailles, cuir épais — ne s'y ajoute plus.
   Sans armure, ce chiffre fait foi : c'est celui d'un ours. Un aventurier n'a jamais eu
   de DEF propre : la sienne est toujours celle de ce qu'il porte, zéro compris. */
/* v1.602 : le niveau d'un adversaire. Sa fiche du Bestiaire vaut au niveau 1. PV, Dégâts et XP : + 10 % par niveau, sur le niveau précédent
   (× 1,1 à chaque fois) ; la DEF, plafonnée à 6, et la somme des dés (resolveAttack) : + 10 % de la fiche par niveau, en dixièmes.
   Chaque valeur se recalcule depuis celle du niveau 1, qu'on retrouve sans perte. */
const niveauAdv=a=>Math.max(1,Math.min(NIVEAU_MAX,Math.trunc(Number(a&&a.level))||1)),croitNiveau=n=>1.1**(n-1);
const dixiemesNiveau=a=>a&&!a.hero?9+niveauAdv(a):10;
function poseNiveauAdv(a,n){if(!a||a.hero)return a;
 const f0=croitNiveau(niveauAdv(a)),d0=dixiemesNiveau(a),max=Number(a.max)||1;a.level=niveauAdv({level:n});a.echelle=2;const f=croitNiveau(a.level),d=dixiemesNiveau(a);
 ['max','dmg','xp'].forEach(k=>{a[k]=Math.round(Math.round((Number(a[k])||0)/f0)*f)});a.def=Math.round(Math.round((Number(a.def)||0)*10/d0)*d/10);
 // Un blessé garde sa part de PV ; un tombé reste à terre.
 if(a.hp>0)a.hp=Math.max(1,Math.round(a.hp*a.max/max));
 return a}
// Un adversaire déjà en jeu, ou gardé avec une carte, à l'ancienne échelle (10 % de la fiche par niveau) : une fois, ses valeurs passent à la nouvelle.
function migreNiveau(a){if(!a||a.hero||a.echelle===2)return a;const n=niveauAdv(a),max=Number(a.max)||1;a.echelle=2;if(n<2)return a;
 ['max','dmg','xp'].forEach(k=>{if(Number.isFinite(a[k]))a[k]=Math.round(Math.round(a[k]*10/(9+n))*croitNiveau(n))});
 if(a.hp>0)a.hp=Math.max(1,Math.round(a.hp*a.max/max));return a}
/* Tous les 5 niveaux, un adversaire lance un dé de plus à chaque attaque : deux blancs, deux bleus (niveau 15), trois rouges (25), et les
   noirs, les plus puissants, à partir du niveau 40. Un dé de Soin ne se mêle pas aux dés qui blessent. */
const DES_NIVEAU=['white','white','blue','blue','red','red','red','black','black','black'];
function avecDesNiveau(a,dice){const n=a&&!a.hero?Math.floor(niveauAdv(a)/5):0;if(!n||!dice||dice.green>0||!Object.values(dice).some(v=>v>0))return dice;
 const d={...dice};DES_NIVEAU.slice(0,n).forEach(k=>{d[k]=(Number(d[k])||0)+1});return d}
/* La couleur que la DEF d'un adversaire prend avec son niveau : rouge, puis noire ; un Boss ou un Solitaire plus tôt, un Sbire plus tard. */
const SEUILS_DEF={boss:[15,35],solitaire:[15,35],alpha:[20,40]};
function couleurDefNiveau(a){if(!a||a.hero)return '';const [r,n]=SEUILS_DEF[a.type]||[25,45],v=niveauAdv(a);return v>=n?'noire':v>=r?'rouge':''}
function defenseOf(actor,items){const porte=equippedDef(actor,items),niv=v=>Math.round(v*dixiemesNiveau(actor)/10);
 if(actor&&actor.hero)return porte||0;
 // Un adversaire : ce qu'il porte, sinon sa fiche ; puis son bonus de DEF, qui s'ajoute dans les deux cas.
 return (porte===null||porte===undefined?(Number(actor&&actor.def)||0):niv(porte))+niv(Math.max(0,Math.trunc(Number(actor&&actor.defBonus))||0))}
/* Un passage secret est un mur pour la troupe tant qu'il est clos : il ne se dessine
   pas et le MJ seul le manœuvre. Ouvert, ce n'est plus qu'une porte — visible de tous
   et refermable par qui l'atteint, comme n'importe quelle autre. */
/* Un passage secret découvert (« decouvert ») par un test de Perception devient une porte comme une autre. */
function doorHiddenFrom(d,estMJ){return !!(d&&d.secret&&!d.open&&!d.decouvert&&!estMJ)}
function doorLockedFor(d,estMJ){return !estMJ&&!!(d&&((d.keyLocked&&!d.crochetee)||(d.secret&&!d.open&&!d.decouvert)))}
/* Déplacement : le socle est un disque repoussé hors des murs. Le mouvement restant
   subsiste le long de l'obstacle, ce qui produit le glissement. */
function closestOnSegment(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],len2=dx*dx+dy*dy;
 const t=len2?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/len2)):0;return [a[0]+t*dx,a[1]+t*dy]}
function pointInPolygon(p,poly){let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];
  if((yi>p[1])!==(yj>p[1])&&p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi)inside=!inside}return inside}
/* ---------- Les socles occupent la place ----------
   Un combattant vivant tient sa place sur le plateau : on ne finit jamais à cheval sur lui,
   et le camp d'en face barre le passage — comme la matière. Un corps à zéro point de vie ne
   tient plus rien : on lui passe dessus et on s'y arrête. Les socles sont donnés en pixels
   de carte, {x,y,r}, et « r » est le rayon de celui qui bouge. */
/* Écarter un point des socles qu'il chevauche : juste assez pour que les deux se touchent
   sans se couvrir, en s'éloignant du centre. Quelques passes, car sortir de l'un peut
   entrer dans l'autre ; deux centres confondus partent vers la droite, faute de direction. */
function ecarteDesSocles(p,cercles,r){let x=p[0],y=p[1];
 for(let pass=0;pass<4;pass++){let touche=false;
  for(const c of cercles||[]){if(!c)continue;
   const dx=x-c.x,dy=y-c.y,d=Math.hypot(dx,dy),min=r+c.r;
   if(d>=min-1e-9)continue;
   const nx=d>1e-6?dx/d:1,ny=d>1e-6?dy/d:0;
   x=c.x+nx*min;y=c.y+ny*min;touche=true}
  if(!touche)break}
 return [x,y]}
/* Le point tombe-t-il sur un socle ? Vrai dès que les deux se couvriraient. La marge laisse
   passer celui qui s'arrête pile au bord : il touche, il ne recouvre pas. */
function dansUnSocle(p,cercles,r,marge=.5){
 return (cercles||[]).some(c=>c&&Math.hypot(p[0]-c.x,p[1]-c.y)<r+c.r-marge)}
/* Un pas qui traverse un socle : le segment passe sous les deux rayons réunis. La marge
   laisse longer un socle sans s'y coller — un point posé pile au bord ne se bloque pas
   lui-même. */
function segmentCoupeSocles(p,q,cercles,r,marge=.5){const seuil=(c)=>r+c.r-marge;
 return (cercles||[]).some(c=>{if(!c)return false;
  const proche=closestOnSegment([c.x,c.y],p,q);
  return Math.hypot(c.x-proche[0],c.y-proche[1])<seuil(c)})}
/* Où poser un socle pour qu'il ne couvre ni la matière ni un autre : on écarte, on remet
   hors des murs, et on recommence tant que l'un défait l'autre — trois passes suffisent,
   et dans un couloir trop étroit c'est le mur qui l'emporte. */
/* v1.010 : jamais de l'autre côté d'un mur. Écarté d'un socle puis remis hors de la matière, un point pouvait passer une ligne
   de blocage fine — et le socle se retrouvait dans la pièce voisine. Si le trajet de son point de départ à sa place franchit
   la matière, il prend la place libre la plus proche de ce côté-ci ; à défaut, il reste où il est. */
function poserHorsDesSocles(p,cercles,shapes,r){let q=p;
 for(let pass=0;pass<3;pass++){const avant=q;
  q=slideOutOfWalls(ecarteDesSocles(q,cercles,r),shapes,r);
  if(Math.abs(q[0]-avant[0])<.01&&Math.abs(q[1]-avant[1])<.01)break}
 if(!(shapes&&shapes.length)||!segmentHitsPolys(p,q,shapes))return q;
 return placeLibreDeCeCote(p,cercles,shapes,r)}
// La place libre la plus proche de « p » que l'on atteint en ligne droite sans franchir la matière : des anneaux de plus en plus larges.
function placeLibreDeCeCote(p,cercles,shapes,r){
 const libre=c=>{if(dansUnSocle(c,cercles,r)||segmentHitsPolys(p,c,shapes))return false;const s=slideOutOfWalls(c,shapes,r);return Math.hypot(s[0]-c[0],s[1]-c[1])<.5};
 const pas=Math.max(2,r*.35);
 for(let k=1;k<=30;k++){const rad=k*pas,n=Math.max(8,Math.ceil(2*Math.PI*rad/pas));
  for(let i=0;i<n;i++){const t=i/n*2*Math.PI,c=[p[0]+Math.cos(t)*rad,p[1]+Math.sin(t)*rad];if(libre(c))return c}}
 return p}
function slideOutOfWalls(p,shapes,r){let x=p[0],y=p[1];
 for(let pass=0;pass<4;pass++){let touched=false;
  for(const s of shapes||[]){const contours=contoursOf(s).filter(c=>c&&c.length>=3);
   if(!contours.length)continue;
   // Le point de bord le plus proche, tous contours confondus : un creux compte comme un bord.
   let best=null,bd=Infinity;
   for(const poly of contours)for(let i=0;i<poly.length;i++){
    const c=closestOnSegment([x,y],poly[i],poly[(i+1)%poly.length]);const d=Math.hypot(x-c[0],y-c[1]);
    if(d<bd){bd=d;best=c}}
   const inside=shapeContains(s,[x,y]);
   if(!inside&&bd>=r)continue;
   let nx=0,ny=-1;
   if(bd>1e-6){nx=(x-best[0])/bd;ny=(y-best[1])/bd;if(inside){nx=-nx;ny=-ny}}
   x=best[0]+nx*r;y=best[1]+ny*r;touched=true}
  if(!touched)break}
 return [x,y]}
/* Cartes de combat : les zones de blocage sont des rectangles en pourcentages.
   Une porte ouverte ne bloque plus rien, ni la vue ni le passage. */
function rectPolygon(r){return [[r.x,r.y],[r.x+r.w,r.y],[r.x+r.w,r.y+r.h],[r.x,r.y+r.h]]}
/* Un trait de blocage : deux points et une épaisseur. Ce n'est pas un rectangle aligné
   sur les axes — une cloison en biais n'en est pas un —, il vit donc à part, comme une
   forme à quatre sommets. L'épaisseur se compte en pour cent de la largeur de la carte et
   reste constante à l'écran quel que soit le rapport de celle-ci : la normale est prise
   dans le repère de l'écran, puis ramenée en pour cent. */
const TRAIT_EPAISSEUR=.3;
function traitPolygon(t,ratio){if(!t)return null;
 const r=Math.max(.05,Number(ratio)||16/9);
 const sx=(t.x2-t.x1)*r,sy=t.y2-t.y1,L=Math.hypot(sx,sy);
 if(!(L>1e-6))return null;
 const e=Math.max(.05,Number(t.e)||TRAIT_EPAISSEUR)/2;
 const hx=-sy/L*e,hy=sx/L*e*r;
 return [[t.x1+hx,t.y1+hy],[t.x2+hx,t.y2+hy],[t.x2-hx,t.y2-hy],[t.x1-hx,t.y1-hy]]}
/* Recalage des cartes tracées quand l'éditeur réduisait l'image dans son cadre :
   les positions enregistrées étaient comprimées vers le centre. On inverse. */
// La même correction, point par point, pour les anneaux de la matière.
function uncontainPoints(pts,frameRatio,imageRatio){let sx=1,sy=1;
 if(imageRatio<frameRatio)sx=imageRatio/frameRatio;else sy=frameRatio/imageRatio;
 const ox=(1-sx)/2*100,oy=(1-sy)/2*100;
 return (pts||[]).map(([x,y])=>[(x-ox)/sx,(y-oy)/sy])}
function uncontain(shapes,frameRatio,imageRatio){
 let sx=1,sy=1;
 if(imageRatio<frameRatio)sx=imageRatio/frameRatio;else sy=frameRatio/imageRatio;
 const ox=(1-sx)/2*100,oy=(1-sy)/2*100;
 return (shapes||[]).map(r=>{const o={...r};o.x=(r.x-ox)/sx;o.y=(r.y-oy)/sy;
  if(typeof r.w==='number')o.w=r.w/sx;if(typeof r.h==='number')o.h=r.h/sy;return o})}
// Trois points alignés : celui du milieu ne dit rien, on l'enlève.
function fuseAligned(pts){const out=[];
 for(let i=0;i<pts.length;i++){const a=pts[(i+pts.length-1)%pts.length],b=pts[i],c=pts[(i+1)%pts.length];
  const d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  if(Math.abs(d)>1e-12)out.push(b)}
 return out.length>=3?out:pts}
/* Douglas-Peucker à seuil fixe ne distingue pas un tremblement d'une courbe : pour
   redresser un trait tracé à la main il faut un seuil plus large que le tremblement, et
   ce même seuil rabote alors les courbes voulues. Or les deux ne se ressemblent que de
   près : le tremblement de la main garde toujours la même amplitude, quelle que soit la
   longueur du geste, tandis que le ventre d'une courbe grandit avec elle. On juge donc
   l'écart *relativement à la corde qui le porte* — un demi-pourcent de travers sur un
   long trait est un tremblement, le même écart sur une corde courte est une courbe. Le
   seuil reste borné des deux côtés : jamais plus fin que le quart du seuil demandé,
   jamais plus large que son double. Sans proportion donnée, le seuil fixe d'origine. */
function simplifyClosed(pts,tol,relatif){
 if(!pts||pts.length<4||!(tol>0))return pts;
 let loin=0,dmax=-1;
 for(let i=1;i<pts.length;i++){const d=Math.hypot(pts[i][0]-pts[0][0],pts[i][1]-pts[0][1]);
  if(d>dmax){dmax=d;loin=i}}
 const garde=new Uint8Array(pts.length);garde[0]=1;garde[loin]=1;
 const pile=[[0,loin],[loin,pts.length]];
 while(pile.length){const [i,j]=pile.pop();const fin=j===pts.length?0:j;
  const corde=Math.hypot(pts[fin][0]-pts[i][0],pts[fin][1]-pts[i][1]);
  const seuil=relatif>0?Math.min(tol*2,Math.max(tol*.18,relatif*corde)):tol;
  let best=-1,bd=seuil;
  for(let k=i+1;k<j;k++){const c=closestOnSegment(pts[k],pts[i],pts[fin]);
   const d=Math.hypot(pts[k][0]-c[0],pts[k][1]-c[1]);
   if(d>bd){bd=d;best=k}}
  if(best>=0){garde[best]=1;pile.push([i,best],[best,j])}}
 const out=pts.filter((_,i)=>garde[i]);
 return out.length>=3?out:pts}
/* Export et import des couches d'une carte : matière de blocage, portes, zone de départ,
   adversaires pré-placés. Le même nettoyage sert dans les deux sens — ce qui sort est
   déjà propre, ce qui entre le devient. Rien de ce qui vient d'un fichier n'est cru sur
   parole : nombres bornés, textes coupés, image vérifiée. Un fichier d'avant, fait de
   rectangles et de traits, est fondu en matière à la lecture. */
const MAP_FORMAT='amertume-cartes';
const IMAGE_RE=/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
function borne(v,min=-1,max=101){const n=Number(v);return Number.isFinite(n)?Math.max(min,Math.min(max,n)):0}
function cleanRect(r,porte){if(!r)return null;
 const o={x:borne(r.x),y:borne(r.y),w:borne(r.w,0,102),h:borne(r.h,0,102)};
 if(!(o.w>0&&o.h>0))return null;
 if(r.locked)o.locked=true;
 if(porte){o.open=false;if(r.keyLocked)o.keyLocked=true;if(r.secret)o.secret=true;
  // La clé qui l'ouvre, une pièce de l'armurerie de la catégorie Clés.
  if(r.cleId)o.cleId=texte(r.cleId,60);
  // v1.350 : la clé s'use à l'ouverture, si le MJ l'a voulu.
  if(r.cleId&&r.cleConsommee===true)o.cleConsommee=true;
  // Les réussites de Perception qu'il faut pour trouver un passage secret.
  if(r.secret&&Number(r.perception)>1)o.perception=Math.min(9,Math.trunc(Number(r.perception)));
  // v0.899 : un passage secret dans la pierre (Vision des profondeurs du Nain).
  if(r.secret&&r.pierre===true)o.pierre=true;
  // v1.173 : une fenêtre reste une fenêtre, avec son état de départ ; une porte garde la difficulté de son crochetage.
  if(r.fenetre===true){const e=r.etatInitial==='ouverte'||r.etatInitial==='verrouillee'?r.etatInitial:'fermee';o.fenetre=true;o.etatInitial=e;o.open=e==='ouverte';if(e==='verrouillee')o.keyLocked=true}
  if(Number(r.crochetage)>1)o.crochetage=Math.min(9,Math.trunc(Number(r.crochetage)));
  // L'angle d'une porte de biais voyage avec elle ; une porte droite n'en porte pas.
  const a=Number(r.a);if(Number.isFinite(a)&&((a%180)+180)%180!==0)o.a=((a%180)+180)%180}
 return o}
function cleanRects(list,porte){return (Array.isArray(list)?list:[]).map(r=>cleanRect(r,porte)).filter(Boolean).slice(0,2000)}
function texte(v,n=200){return String(v==null?'':v).slice(0,n)}
/* v1.071 — Les PA et PM d'un modèle d'adversaire, de 1 au plafond ; 1 ne s'écrit pas. */
function pointsDuModele(t){const n=(v,max)=>Math.max(1,Math.min(max,Math.trunc(Number(v))||1)),pa=n(t&&t.pa,POINTS_MAX.action),pm=n(t&&t.pm,POINTS_MAX.mouvement);
 return {...(pa>1?{pa}:{}),...(pm>1?{pm}:{})}}
function cleanMonster(t){const dés={};
 for(const k of DICE_KEYS)dés[k]=Math.max(0,Math.min(12,Math.round(borne(t&&t.dice&&t.dice[k],0,12))));
 const attaques=(Array.isArray(t&&t.attacks)?t.attacks:[]).slice(0,6).map(a=>{const d={};
  for(const k of DICE_KEYS)d[k]=Math.max(0,Math.min(12,Math.round(borne(a&&a.dice&&a.dice[k],0,12))));
  const o={name:texte(a&&a.name,100)||'Attaque',dice:d,range:a&&a.range==='distance'?'distance':'contact',
   targets:a&&a.targets==='all'?'all':'one',useOwnDamage:!(a&&a.useOwnDamage===false)};
  // Plusieurs états se gardent tous ; l'état unique d'avant reste lu.
  const etats=[...new Set((Array.isArray(a&&a.etats)?a.etats:[a&&a.etat]).filter(e=>ETATS_JEU.includes(e)))].slice(0,6);
  if(etats.length){o.etats=etats;o.etat=etats[0]}
  // v1.073 : la quantité d'un état cumulable, « x » ou « xdy ».
  const cr={};etats.forEach(e=>{const q=a&&a.crans&&a.crans[e],d=cleanDesDegats(q&&q.degatsDes),n=Math.max(0,Math.min(99,Math.trunc(Number(q&&q.degats))||0));if(cumulable(e)&&(d||n>1))cr[e]=d?{degats:0,degatsDes:d}:{degats:n}});
  if(Object.keys(cr).length)o.crans=cr;
  return o});
 return {name:texte(t&&t.name,120)||'Adversaire',type:['standard','alpha','solitaire','boss'].includes(t&&t.type)?t.type:'standard',
  socle:texte(t&&t.socle,20)||'medium',family:texte(t&&t.family,60),
  pv:Math.round(borne(t&&t.pv,0,9999))||1,def:Math.round(borne(t&&t.def,0,DEF_MAX)),
  damage:Math.round(borne(t&&t.damage,0,999)),xp:Math.round(borne(t&&t.xp,0,9999)),
  menace:texte(t&&t.menace,30)||'closest',...(t&&(t.priorite==='contact'||t.priorite==='distance')?{priorite:t.priorite}:{}),esquive:esquiveDe(t),rapide:!!(t&&t.rapide),...(t&&t.nyctalope===false?{nyctalope:false}:{}),
  ...(t&&t.mouvement!=null&&t.mouvement!==''&&Number.isFinite(Number(t.mouvement))&&Number(t.mouvement)!==DISTANCE_MOUVEMENT?{mouvement:Math.max(0,Math.min(99,Math.round(Number(t.mouvement)*2)/2))}:{}),
  ...(t&&t.pnj?{pnj:true,alignement:alignementDe({pnj:true,alignement:t.alignement}),...(t.unique===true?{unique:true}:{})}:{}),...(normaliseBourse(t&&t.bourse).length?{bourse:normaliseBourse(t.bourse)}:{}),
  /* Un adversaire peut n'avoir aucune attaque : c'est au maître du jeu d'en décider, et
     un monstre qui ne frappe pas est un monstre comme un autre. Un modèle d'avant, qui
     portait ses dés à la racine sans liste d'attaques, garde pourtant les siens —
     sinon il les perdrait sans rien dire. */
  ...pointsDuModele(t),notes:texte(t&&t.notes,2000),
  attacks:attaques.length||Array.isArray(t&&t.attacks)||!DICE_KEYS.some(k=>dés[k]>0)?attaques
   :[{name:'Attaque',dice:dés,range:'contact',targets:'one',useOwnDamage:true}]}}
function cleanAnneau(r){return (Array.isArray(r)?r:[]).slice(0,4000).map(p=>[borne(p&&p[0]),borne(p&&p[1])])}
function cleanMatiere(list){return (Array.isArray(list)?list:[]).slice(0,600).map(p=>{
 const anneaux=(Array.isArray(p&&p.anneaux)?p.anneaux:[]).slice(0,200).map(cleanAnneau).filter(r=>r.length>=3);
 if(!anneaux.length)return null;const o={anneaux};if(p&&p.verrou)o.verrou=true;return o}).filter(Boolean)}
function cleanTraits(list){return (Array.isArray(list)?list:[]).slice(0,600).map(t=>({x1:borne(t&&t.x1),y1:borne(t&&t.y1),
 x2:borne(t&&t.x2),y2:borne(t&&t.y2),e:Math.max(.05,Math.min(5,Number(t&&t.e)||TRAIT_EPAISSEUR))}))}
/* Un objet posé sur la carte : un coffre, un levier, un trésor sous une dalle. Un nom, une
   description que la troupe lira, des objets de l'armurerie à prendre, un trésor en
   toutes lettres ; visible, ou caché derrière un test de compétence — la compétence est
   un rang de la liste (Perception vaut 3), et il faut tant de réussites. */
const TAILLES_OBJET=['small','medium','large'];
/* v1.012 — Les Ressources de la carte : leurs types, partagés par toutes les cartes, et leur Récolte. Une quantité
   se donne fixe, « 3 », ou aux dés, « 1d6 », « 2d6+1 ». */
const TYPES_RESSOURCE_BASE=['Filon','Plante','Bête','Mystique'];
function normaliseTypesRessources(l){if(!Array.isArray(l))return [...TYPES_RESSOURCE_BASE];const vus=new Set();
 return l.filter(t=>typeof t==='string'&&t.trim()).map(t=>t.trim().slice(0,40)).filter(t=>{const k=t.toLowerCase();if(vus.has(k))return false;vus.add(k);return true}).slice(0,60)}
function normaliseQuantite(q){const m=/^(\d{1,3})?(d6?)?(?:\+(\d{1,3}))?$/.exec(String(q==null?'':q).toLowerCase().replace(/\s+/g,''));
 if(!m||(!m[1]&&!m[2]))return '1';
 if(!m[2])return String(Math.max(1,Math.min(99,Number(m[1])+(Number(m[3])||0))));
 const n=Math.max(1,Math.min(20,Number(m[1])||1)),p=Math.min(99,Number(m[3])||0);return n+'d6'+(p?'+'+p:'')}
function tireQuantite(q,roll){const s=normaliseQuantite(q),m=/^(\d+)d6(?:\+(\d+))?$/.exec(s);if(!m)return Number(s);
 let t=Number(m[2])||0;for(let i=0;i<Number(m[1]);i++)t+=roll();return t}
function normaliseRecolte(r){r=r&&typeof r==='object'?r:{};const p=Array.isArray(r.paliers)?r.paliers:[];
 return {comp:Math.max(0,Math.min(7,Math.trunc(Number(r.comp??7))||0)),reussites:Math.max(1,Math.min(9,Math.trunc(Number(r.reussites))||1)),
  paliers:[0,1,2].map(i=>(Array.isArray(p[i])?p[i]:[]).filter(x=>x&&typeof x.id==='string'&&x.id).slice(0,12).map(x=>({id:texte(x.id,60),q:normaliseQuantite(x.q)})))}}
function cleanObjet(o){const t=o&&o.test||{};
 return {id:texte(o&&o.id,40),nom:texte(o&&o.nom,60)||'Objet',desc:texte(o&&o.desc,600),
  x:borne(o&&o.x,0,100),y:borne(o&&o.y,0,100),taille:TAILLES_OBJET.includes(o&&o.taille)?o.taille:'medium',
  visible:!(o&&o.visible===false),...(o&&o.pierre===true?{pierre:true}:{}),
  // v0.9992 : révélé ou caché en partie, sans toucher au choix de l'éditeur.
  ...(o&&o.revele===true?{revele:true}:{}),...(o&&o.voile===true?{voile:true}:{}),
  // Récupéré par un aventurier : il reste hors de la carte jusqu'à ce qu'elle soit rechargée sur la table.
  ...(o&&o.pris===true?{pris:true}:{}),
  items:(Array.isArray(o&&o.items)?o.items:[]).filter(x=>typeof x==='string').slice(0,20).map(x=>texte(x,60)).filter(Boolean),
  tresor:texte(o&&o.tresor,200),...(o&&typeof o.quete==='string'&&o.quete?{quete:texte(o.quete,60)}:{}),
  test:{comp:Math.max(0,Math.min(7,Math.trunc(Number(t.comp))||0)),
   reussites:Math.max(1,Math.min(9,Math.trunc(Number(t.reussites))||1))},
  // v1.012 : une Ressource — son icône, son type, et sa Récolte : la compétence, les réussites, les trois paliers.
  ...(o&&o.ressource===true?{ressource:true,logo:texte(o.logo,120),type:texte(o.type,40).trim(),recolte:normaliseRecolte(o.recolte)}:{}),
  // v1.011 : un Coffre de Groupe posé comme un objet, et l'icône de son jeton.
  ...(o&&o.groupe===true?{groupe:true,logo:texte(o.logo,120)}:{}),
  // v0.998 : un Indice — son icône, sa phrase au journal, et l'examen qui livre son secret (un test, ou un objet à utiliser).
  ...(o&&o.indice===true?(()=>{const x=o.examen||{},mode=['comp','objet'].includes(x.mode)?x.mode:'';
   return {indice:true,logo:texte(o.logo,120),journal:texte(o.journal,400),secret:texte(o.secret,600),...(o.examine===true?{examine:true}:{}),
    examen:{mode,comp:Math.max(0,Math.min(7,Math.trunc(Number(x.comp))||0)),reussites:Math.max(1,Math.min(9,Math.trunc(Number(x.reussites))||1)),item:texte(x.item,60)}}})():{})}}
/* Une lumière sur la carte : une torche au mur, une lampe, un feu. Un point, un rayon en mètres, et l'objet qu'elle
   contient, que la troupe peut prendre — la lumière s'éteint alors. Sans objet, elle brûle pour de bon. */
function cleanLumiere(l){return {id:texte(l&&l.id,40),nom:texte(l&&l.nom,60)||'Torche',x:borne(l&&l.x,0,100),y:borne(l&&l.y,0,100),
  rayon:Math.max(.5,Math.min(40,Number(l&&l.rayon)||3)),
  items:(Array.isArray(l&&l.items)?l.items:[]).filter(x=>typeof x==='string').slice(0,12).map(x=>texte(x,60)).filter(Boolean),
  ...(l&&l.eteinte===true?{eteinte:true}:{}),...(l&&l.prise===true?{prise:true}:{}),...(l&&l.pose===true?{pose:true}:{})}}
// La lumière qu'un objet donne, en mètres de rayon autour de qui le porte ; rien d'ordinaire.
function lumiereDe(o){return Math.max(0,Math.min(40,Number(o&&o.lumiere)||0))}
/* Jusqu'où un combattant éclaire, en mètres : sa pièce la plus lumineuse. Une arme, une armure, une munition n'éclairent
   qu'équipées ; tout le reste — objet, trésor, clé, ressource — éclaire depuis l'inventaire. Un adversaire porte tout
   ce qu'il possède. */
/* Ce qui agit sur un porteur, une pièce par objet : ce qu'un aventurier tient ou porte, et tout objet de son inventaire ; un
   adversaire, tout ce qu'il a. « garde » dit quelles pièces comptent. */
function objetsQuiComptent(a,items,garde){if(!a||!Array.isArray(items))return [];const de=id=>items.find(o=>o&&o.id===id);
 const portes=new Set([...(a.weapons||[]),...armuresDe(a),a.shieldId,a.munitionId].filter(Boolean)),vus=new Set(),out=[];
 (a.inventaire||[]).forEach(id=>{if(vus.has(id))return;vus.add(id);const o=de(id);if(!o||!garde(o))return;
  if(EQUIPEMENTS.includes(o.category)&&a.hero&&!portes.has(id))return;out.push(o)});
 return out}
// Ce qui éclaire sur un porteur.
function objetsLumineux(a,items){return objetsQuiComptent(a,items,o=>lumiereDe(o)>0)}
/* La distance de mouvement, en mètres : neuf pour tous, aventuriers comme créatures ; une créature peut en avoir une autre,
   réglée au bestiaire. Un objet coché « Bonus de Mouvement » l'allonge de ses mètres, porté comme une lumière. */
const DISTANCE_MOUVEMENT=9;
function bonusMouvementDe(o){return Math.max(0,Math.min(40,Number(o&&o.bonusMouvement)||0))}
function mouvementPropre(a){const v=a&&!a.hero&&a.mouvement!=null&&a.mouvement!==''?Number(a.mouvement):NaN;if(Number.isFinite(v))return Math.max(0,Math.min(99,v));
 // v0.883 : la Vitesse de son espèce, quand elle en a une (le Lupin, 10 m).
 const e=a&&a.hero&&typeof especeDe==='function'?especeDe(a.espece):null;if(e&&a.socle==='small'&&Number(e.vitessePetit)>0)return Number(e.vitessePetit);
 // v0.902 : Forme de Géant (Goliath), +3 m.
 return (e&&Number(e.vitesse)>0?Number(e.vitesse):DISTANCE_MOUVEMENT)+(a&&a.formeGeant?3:0)}
// v0.904 : chaque point de Gel retire 1 m au mouvement propre ; les bonus d'objets restent entiers.
function distanceMouvement(a,items){return Math.max(0,mouvementPropre(a)-compteEtat(a,'Gel'))+objetsQuiComptent(a,items,o=>bonusMouvementDe(o)>0).reduce((s,o)=>s+bonusMouvementDe(o),0)}
function lumierePortee(a,items){return objetsLumineux(a,items).reduce((m,o)=>Math.max(m,lumiereDe(o)),0)}
/* Un coffre : un rectangle, comme une porte. Son nom et sa description ; caché (« cache »), un test de
   Perception de tant de réussites le révèle ; verrouillé (« verrou » : réussites de Ruse ou de Technique,
   0 s'il ne l'est pas) ; piégé (« piege » : de même), le piège infligeant des dégâts et des états à qui est
   au contact ; dedans, des pièces de l'armurerie et de l'or. Ce qui lui arrive en partie —
   révélé, déverrouillé, désamorcé, ouvert — ne voyage pas avec la carte. */
function cleanCoffre(c){const r=cleanRect(c);if(!r)return null;const n=(v,max)=>Math.max(0,Math.min(max,Math.trunc(Number(v))||0));
 const a=Number(c.a);if(Number.isFinite(a)&&((a%180)+180)%180!==0)r.a=((a%180)+180)%180;if(c.rond===true)r.rond=true;if(c.cleId)r.cleId=texte(c.cleId,60);
 const or=n((c.richesses||{}).or,99999),rich=or?{or}:{},bourse=normaliseBourse(c.bourse,false);
 return {...r,id:texte(c.id,40),nom:texte(c.nom,60)||'Coffre',desc:texte(c.desc,600),...(c.cache===true?{cache:true}:{}),...(c.pierre===true?{pierre:true}:{}),...(c.groupe===true?{groupe:true}:{}),
  perception:Math.max(1,n(c.perception,9)),verrou:n(c.verrou,9),piege:n(c.piege,9),degats:n(c.degats,99),...(cleanDesDegats(c.degatsDes)?{degatsDes:cleanDesDegats(c.degatsDes)}:{}),
  etats:(Array.isArray(c.etats)?c.etats:[]).filter(e=>ETATS_JEU.includes(e)).slice(0,8),
  items:(Array.isArray(c.items)?c.items:[]).filter(x=>typeof x==='string').slice(0,99).map(x=>texte(x,60)).filter(Boolean),richesses:rich,...(bourse.length?{bourse}:{}),
  ...(typeof c.code==='string'&&c.code.trim()?{code:texte(c.code.trim(),40)}:{}),...cleanCrans(c)}}
// v1.173 : la quantité de chaque état cumulable qu'un coffre piégé inflige, « x » ou « xdy », voyage avec lui.
function cleanCrans(o){const cr={},etats=Array.isArray(o&&o.etats)?o.etats:[];Object.entries(o&&o.crans&&typeof o.crans==='object'?o.crans:{}).forEach(([e,q])=>{if(!etats.includes(e)||!cumulable(e))return;
 const d=cleanDesDegats(q&&q.degatsDes),n=Math.max(0,Math.min(99,Math.trunc(Number(q&&q.degats))||0));if(d||n>1)cr[e]=d?{degats:0,degatsDes:d}:{degats:n}});return Object.keys(cr).length?{crans:cr}:{}}
/* Un piège (v0.615) : un rectangle de la carte, comme un coffre, montré en jeton rond — son icône ou son image dedans — ou en
   image seule, sur fond transparent. Caché ou visible : un test de Perception ou de Ruse, au choix du MJ, le détecte. Il part
   au contact de sa forme, ou à distance par ses déclencheurs liés, des zones et des fils. Désamorçable (Ruse, Technique ou
   Force), évitable et enjambable, chacun par le test que le MJ prépare ; il inflige des dégâts, des états, des pertes de
   caractéristique, permanentes ou jusqu'au prochain repos. Déclenché ou désamorcé, il reste grisé ; réamorçable, le porteur
   du talent Réamorceur le rearme. Ce qui lui arrive en partie — révélé, déclenché, désamorcé — ne voyage pas avec la carte. */
/* Le bruit : des pas s'entendent à 5 m, à 10 m à travers une porte close ; un coup au contact à 15 m, un cri à 20 m. Un test de
   Ruse réussi rend discret le temps de tant de mètres : 50 pour une réussite, 100 pour deux, et 100 de plus par réussite au-delà. */
const BRUIT_PAS=5,BRUIT_PAS_PORTE=10,BRUIT_ATTAQUE=15,BRUIT_CRI=20;
function metresDiscretion(n){n=Math.max(0,Math.trunc(Number(n))||0);return n<=0?0:n===1?50:100*(n-1)}
const DETECTION_PIEGE=[3,5],DESAMORCAGE_PIEGE=[5,7,1];
/* Les dégâts d'un piège, posé ou de coffre : un nombre fixe, ou « xdy », tant de dés de tant de faces, tirés à chaque fois
   qu'il part. Un dé d'une seule face n'en est pas un : « 3d1 », c'est 3. */
function cleanDesDegats(d){if(!d||typeof d!=='object')return null;const f=Math.trunc(Number(d.f))||0;
 return f>=2?{n:Math.max(1,Math.min(20,Math.trunc(Number(d.n))||1)),f:Math.min(100,f)}:null}
function formuleDegats(o){const d=cleanDesDegats(o&&o.degatsDes);return d?d.n+'d'+d.f:String(Math.max(0,Math.trunc(Number(o&&o.degats))||0))}
function lisFormuleDegats(t){const m=/^\s*(\d{1,2})\s*(?:[dD]\s*(\d{1,3}))?\s*$/.exec(String(t??''));if(!m)return null;const n=Number(m[1]),f=Number(m[2]||0);
 return n>=1&&f>=2?{degats:0,degatsDes:{n:Math.min(20,n),f:Math.min(100,f)}}:{degats:Math.min(99,n)}}
function tireDegats(o,tirage=Math.random){const d=cleanDesDegats(o&&o.degatsDes);if(!d)return {total:Math.max(0,Math.trunc(Number(o&&o.degats))||0),jets:[]};
 const jets=Array.from({length:d.n},()=>1+Math.min(d.f-1,Math.floor(tirage()*d.f)));return {total:jets.reduce((s,v)=>s+v,0),jets}}
function cleanTestPiege(t,liste,def){const k=Math.trunc(Number(t&&t.comp));
 return {comp:(liste||COMPETENCES.map((_,i)=>i)).includes(k)?k:def,reussites:Math.max(1,Math.min(9,Math.trunc(Number(t&&t.reussites))||1))}}
// Un déclencheur lié : une zone, rectangle de la carte ; ou un fil, d'un point à un autre.
function cleanDeclencheur(d){if(!d||typeof d!=='object')return null;const id=texte(d.id,40);
 if(d.type==='fil'){const o={x1:borne(d.x1),y1:borne(d.y1),x2:borne(d.x2),y2:borne(d.y2)};return Math.hypot(o.x2-o.x1,o.y2-o.y1)>0?{id,type:'fil',...o}:null}
 // « bloc » : la hitbox du piège, un rectangle qu'on étire à part de son icône ; elle compte comme le piège lui-même.
 const r=cleanRect(d);return r?{id,type:d.type==='bloc'?'bloc':'zone',x:r.x,y:r.y,w:r.w,h:r.h}:null}
// Les pertes de caractéristique d'un piège, une ligne chacune, comme les bonus d'un objet ; permanentes, ou jusqu'au repos.
function cleanPertes(l){return (Array.isArray(l)?l:[]).filter(b=>b&&typeof b==='object').slice(0,6).map(b=>({
 carac:CARACS_EQUIP.some(([k])=>k===b.carac)?b.carac:'pv',valeur:Math.max(1,Math.min(99,Math.trunc(Number(b.valeur))||1)),
 comp:String(Math.max(0,Math.min(COMPETENCES.length-1,Math.trunc(Number(b.comp))||0))),duree:b.duree==='repos'?'repos':'perm'}))}
function cleanPiege(p){const r=cleanRect(p);if(!r)return null;const n=(v,max)=>Math.max(0,Math.min(max,Math.trunc(Number(v))||0));
 const img=typeof (p&&p.image)==='string'&&IMAGE_RE.test(p.image)?p.image:null;
 return {...r,id:texte(p.id,40),nom:texte(p.nom,60)||'Piège',desc:texte(p.desc,600),...(p.cache===true?{cache:true}:{}),
  ...(img?{image:img}:{}),...(p.logo?{logo:texte(p.logo,160)}:{}),affichage:p.affichage==='image'?'image':'jeton',
  contact:p.contact!==false,declencheurs:(Array.isArray(p.declencheurs)?p.declencheurs:[]).slice(0,12).map(cleanDeclencheur).filter(Boolean),
  detection:cleanTestPiege(p.detection,DETECTION_PIEGE,3),
  ...(p.desamorcage?{desamorcage:cleanTestPiege(p.desamorcage,DESAMORCAGE_PIEGE,5)}:{}),
  ...(p.evitement?{evitement:{...cleanTestPiege(p.evitement,null,0),issue:p.evitement.issue==='moitie'?'moitie':'esquive'}}:{}),
  // Toujours actif, il ne se grise pas en partant : on ne le franchit qu'en l'enjambant.
  ...(p.enjambement||p.actif===true?{enjambement:cleanTestPiege(p.enjambement,null,0)}:{}),...(p.actif===true?{actif:true}:{}),
  degats:n(p.degats,99),...(cleanDesDegats(p.degatsDes)?{degatsDes:cleanDesDegats(p.degatsDes)}:{}),etats:(Array.isArray(p.etats)?p.etats:[]).filter(e=>ETATS_JEU.includes(e)).slice(0,8),caracs:cleanPertes(p.caracs),
  ...(p.reamorcable===true?{reamorcable:true}:{})}}
// Ce que les pièges ont ôté à un combattant, ligne par ligne : la fiche les retranche de ses bonus.
function malusDe(a){return a&&Array.isArray(a.malusPieges)?cleanPertes(a.malusPieges):[]}
/* Ce qu'un adversaire posé porte en propre, en plus de son modèle — une clé, un message —, et la chance,
   pièce par pièce, que cela tombe à sa mort. */
function portePropre(f){const inv=(Array.isArray(f&&f.inventaire)?f.inventaire:[]).filter(x=>typeof x==='string').slice(0,30).map(x=>texte(x,60)).filter(Boolean);
 const bourse=normaliseBourse(f&&f.bourse),fo=forgePropre(f);if(!inv.length&&!bourse.length)return fo;const butin={};
 Object.entries(f.butin&&typeof f.butin==='object'?f.butin:{}).forEach(([id,v])=>{const n=Math.max(0,Math.min(100,Math.round(Number(v))||0));if(n&&inv.includes(id))butin[id]=n});
 return {...fo,...(inv.length?{inventaire:inv}:{}),...(Object.keys(butin).length?{butin}:{}),...(bourse.length?{bourse}:{})}}
// Ce qu'un adversaire ou un coffre dit de son loot forgé, s'il en dit quelque chose.
const forgePropre=f=>{const x=normaliseForgeAdv(f&&f.forge);return x?{forge:x}:{}}
function cleanMap(m){const img=typeof (m&&m.image)==='string'&&IMAGE_RE.test(m.image)?m.image:null;
 const ratio=Math.max(.2,Math.min(6,Number(m&&m.ratio)||16/9));
 const matiere=Array.isArray(m&&m.matiere)?cleanMatiere(m.matiere)
  :migreMatiere({ratio,walls:cleanRects(m&&m.walls),visions:cleanRects(m&&m.visions),traits:cleanTraits(m&&m.traits)}).matiere;
 // Le lieu qui la rassemble avec d'autres cartes — étages, grands lieux —, s'il en a un.
 return {name:texte(m&&m.name,80)||'Carte',...(m&&typeof m.code==='string'&&m.code.trim()?{code:texte(m.code.trim(),24)}:{}),...(m&&m.jcj===true?{jcj:true}:{}),...(m&&typeof m.lieu==='string'&&m.lieu.trim()?{lieu:texte(m.lieu.trim(),60)}:{}),...(m&&typeof m.batiment==='string'&&m.batiment?{batiment:texte(m.batiment,60)}:{}),ratio,
  fitted:!(m&&m.fitted===false),image:img,
  matiere,obscurite:cleanMatiere(m&&m.obscurite).map(p=>({anneaux:p.anneaux})),...(m&&Array.isArray(m.impraticable)&&m.impraticable.length?{impraticable:cleanMatiere(m.impraticable).map(p=>({anneaux:p.anneaux}))}:{}),...(m&&Array.isArray(m.dangers)&&m.dangers.length?{dangers:m.dangers.slice(0,24).map(cleanDanger).filter(Boolean)}:{}),...(m&&Array.isArray(m.difficile)&&m.difficile.length?{difficile:cleanMatiere(m.difficile).map(p=>({anneaux:p.anneaux}))}:{}),lumieres:(Array.isArray(m&&m.lumieres)?m.lumieres:[]).slice(0,100).map(cleanLumiere),doors:cleanRects(m&&m.doors,true),
  start:cleanRect(m&&m.start),
  foes:(Array.isArray(m&&m.foes)?m.foes:[]).slice(0,200).map(f=>({x:borne(f&&f.x),y:borne(f&&f.y),
   hidden:!!(f&&f.hidden),...(f&&f.cache===true?{cache:true}:{}),...(f&&typeof f.id==='string'&&f.id?{id:texte(f.id,40)}:{}),...portePropre(f),...(f&&typeof f.quete==='string'&&f.quete?{quete:texte(f.quete,60)}:{}),...(f&&['allie','neutre','adverse'].includes(f.alignement)?{alignement:f.alignement}:{}),...(f&&Number.isInteger(f.niveau)&&f.niveau>1&&f.niveau<=NIVEAU_MAX?{niveau:f.niveau}:{}),locked:!!(f&&f.locked),tpl:modelePose(f&&f.tpl)})),
  coffres:(Array.isArray(m&&m.coffres)?m.coffres:[]).slice(0,100).map(cleanCoffre).filter(Boolean),
  pieges:(Array.isArray(m&&m.pieges)?m.pieges:[]).slice(0,100).map(cleanPiege).filter(Boolean),
  objets:(Array.isArray(m&&m.objets)?m.objets:[]).slice(0,200).map(cleanObjet),
  // Les zones que le MJ a séparées ou regroupées voyagent avec la carte.
  zonesCoupures:cleanSegments(m&&m.zonesCoupures),zonesLiens:cleanSegments(m&&m.zonesLiens),zonesNoms:cleanEtiquettes(m&&m.zonesNoms),
  // v1.173 : un paysage revient paysage, voile levé ; un lieu garde son rang ; l'obscurité éteinte par le MJ le reste.
  ...(m&&m.paysage===true?{paysage:true,fogOff:true}:{}),...(m&&typeof m.lieu==='string'&&m.lieu.trim()&&Number.isFinite(m.lieuRang)?{lieuRang:Math.max(0,Math.min(999,Math.trunc(m.lieuRang)))}:{}),...(m&&m.obscuriteOff===true?{obscuriteOff:true}:{}),
  // Le socle témoin voyage avec la carte : c'est lui qui dit à quelle échelle elle est tracée.
  echelle:{x:borne(m&&m.echelle&&m.echelle.x),y:borne(m&&m.echelle&&m.echelle.y),
   t:Math.max(.6,Math.min(40,Number(m&&m.echelle&&m.echelle.t)||100*46/810))}}}
/* v1.173 : le modèle d'un adversaire posé voyage entier — son identifiant, qui le relie au bestiaire, ses talents, son portrait —,
   ses chiffres repassés au crible ; un portrait qui n'est pas une image reste à la porte. */
const CLES_MODELE_CRIBLE=['name','type','socle','family','pv','def','damage','xp','menace','esquive','rapide','nyctalope','mouvement','pnj','alignement','unique','bourse','notes','attacks','dice','pa','pm'];
function modelePose(t){let brut={};try{brut=t&&typeof t==='object'?JSON.parse(JSON.stringify(t)):{}}catch(e){}
 if(!brut||typeof brut!=='object'||Array.isArray(brut))brut={};CLES_MODELE_CRIBLE.forEach(k=>delete brut[k]);if('image' in brut&&!(typeof brut.image==='string'&&IMAGE_RE.test(brut.image)))delete brut.image;
 return {...brut,...(typeof brut.id==='string'&&brut.id?{id:texte(brut.id,60)}:{}),...cleanMonster(t)}}
function packMaps(maps){return {format:MAP_FORMAT,version:1,exporte:new Date().toISOString(),
 maps:(Array.isArray(maps)?maps:[]).map(cleanMap)}}
function readMapsFile(texteBrut){let data;
 try{data=JSON.parse(texteBrut)}catch(e){throw Error('Fichier illisible : ce n’est pas du JSON.')}
 if(!data||data.format!==MAP_FORMAT)throw Error('Ce fichier ne vient pas de l’éditeur de cartes d’Amertume.');
 if(!Array.isArray(data.maps)||!data.maps.length)throw Error('Aucune carte dans ce fichier.');
 return data.maps.slice(0,60).map(cleanMap)}
/* ====================================================================================
   LA MATIÈRE DE BLOCAGE : DES POLYGONES EXACTS
   ------------------------------------------------------------------------------------
   Une carte porte une seule couche de blocage — la matière — faite de polygones à trous,
   exacts au millième, sans grille ni trame. Chaque outil est une opération booléenne sur
   cette couche : bloquer, c'est unir la forme de l'outil à la matière ; découper, c'est
   l'en soustraire. La forme obtenue est donc exactement celle du geste — un rectangle
   reste un rectangle, une ligne en biais reste droite, un rond reste rond — et deux
   morceaux qui se touchent ne font plus qu'un polygone, sans couture ni marche.
   Les opérations booléennes viennent de polygon-clipping (Martinez-Rueda), chargé avant
   ce fichier dans la page, et requis ici sous Node pour les vérifications.
   Un polygone de matière : { anneaux:[extérieur, trou, trou…], verrou? }. Les anneaux
   sont ouverts (le dernier point ne répète pas le premier) et la matière se lit à la
   règle pair-impair, comme partout dans le moteur.
   ==================================================================================== */
const Clipper=typeof polygonClipping!=='undefined'?polygonClipping:require('./polygon-clipping.umd.min.js');
function anneauFerme(r){const n=r.length;
 return n&&(r[0][0]!==r[n-1][0]||r[0][1]!==r[n-1][1])?[...r,r[0]]:r}
function anneauOuvert(r){const n=r.length;
 return n>1&&r[0][0]===r[n-1][0]&&r[0][1]===r[n-1][1]?r.slice(0,n-1):r}
function versClip(polys){return (polys||[]).map(p=>(p&&p.anneaux||[]).filter(r=>r&&r.length>=3).map(anneauFerme)).filter(p=>p.length)}
/* Ce qui sort d'une opération est remis au propre : anneaux ouverts, sommets alignés fondus
   (la jonction de deux rectangles laisse un sommet au milieu d'un côté droit : il ne dit
   rien, on l'enlève sans déplacer le bord d'un iota), poussières d'aire nulle jetées. */
function depuisClip(mp){return (mp||[]).map(p=>({anneaux:p.map(r=>fuseAligned(anneauOuvert(r))).filter(r=>r.length>=3&&polygonArea(r)>1e-7)}))
 .filter(p=>p.anneaux.length)}
/* Un verrou tient une masse : si elle grandit par union, ou fond avec une autre, le
   polygone né de la fusion hérite du verrou de ce qu'il a absorbé. */
function garderVerrous(polys,avant){const verrous=(avant||[]).filter(p=>p.verrou).map(p=>versClip([p]));
 if(!verrous.length)return polys;
 return polys.map(p=>verrous.some(v=>Clipper.intersection(versClip([p]),v).length)?{...p,verrou:true}:p)}
function matiereDe(map){if(!map)return [];
 if(!Array.isArray(map.matiere))migreMatiere(map);
 return map.matiere}
/* Les cartes d'avant stockaient des rectangles, des traits, des découpes rastérisées et
   des zones de vision : on les fond une fois pour toutes en polygones exacts — l'union
   des rectangles et des traits, moins les zones de vision. Les crans que la trame y avait
   laissés restent tels quels : c'est la géométrie que la carte avait, il n'y a pas à
   l'inventer ; on la reprend à l'outil, qui désormais taille net. */
function migreMatiere(map){const r=Math.max(.05,Number(map.ratio)||16/9);
 const rects=(map.walls||[]).filter(w=>w&&w.w>0&&w.h>0);
 const morceaux=[...rects.map(w=>[[anneauFerme(rectPolygon(w))]]),
  ...(map.traits||[]).map(t=>traitPolygon(t,r)).filter(Boolean).map(p=>[[anneauFerme(p)]])];
 let mp=morceaux.length?Clipper.union(...morceaux):[];
 const trous=(map.visions||[]).filter(v=>v&&v.w>0&&v.h>0).map(v=>[[anneauFerme(rectPolygon(v))]]);
 if(mp.length&&trous.length)mp=Clipper.difference(mp,...trous);
 const verrous=rects.filter(w=>w.locked).map(w=>({anneaux:[rectPolygon(w)],verrou:true}));
 map.matiere=garderVerrous(depuisClip(mp),verrous);
 delete map.walls;delete map.traits;delete map.carves;delete map.cuts;delete map.visions;
 return map}
/* Bloquer : la forme de l'outil rejoint la matière. Ce qui la touche fond avec elle en un
   seul polygone ; ce qui ne la touche pas devient un polygone à part. */
/* v1.406 : les murs détectés sur l'image (« auto ») restent à part de ceux tracés à la main : le bloc tracé ne fond qu'avec la
   matière tracée, un mur détecté garde sa marque, et « Effacer les murs automatiques » ne touche jamais au reste. Deux masses
   qui se chevauchent bloquent comme une seule. v1.408 : la détection est retirée ; ceci reste pour les cartes qui portent déjà
   des murs détectés, que l'on peut toujours effacer d'un coup. Sans mur « auto », rien ne change. */
const matiereAuto=l=>l.map(p=>({...p,auto:true}));
function ajouteMatiere(map,forme){return !forme||forme.length<3?matiereDe(map):ajoutePolygones(map,[{anneaux:[forme]}])}
// La même union, pour des polygones entiers, trous compris : l'import d'un masque les pose tous d'un coup.
function ajoutePolygones(map,polys){const avant=matiereDe(map);
 const autos=avant.filter(p=>p.auto),siens=avant.filter(p=>!p.auto);
 map.matiere=[...autos,...garderVerrous(depuisClip(Clipper.union(versClip(siens),versClip(polys))),siens)];
 return map.matiere}
/* ---------- v1.584 — Le masque de collision : une image dont les murs sont peints en magenta (#FF00FF) ----------
   L'image devient un masque de zéros et de uns, le masque des contours, les contours des polygones de matière, à trous, en pour
   cent de carte : les mêmes que ceux des outils. Rien d'autre ne reste de l'image. */
function masqueMagenta(rgba,tolerance){const n=rgba.length>>2,t=Math.max(0,Math.min(120,Number(tolerance)||0)),out=new Uint8Array(n);
 for(let i=0,k=0;i<n;i++,k+=4)out[i]=rgba[k]>=255-t&&rgba[k+1]<=t&&rgba[k+2]>=255-t&&rgba[k+3]>=128?1:0;
 return out}
/* Les contours suivent les bords des pixels, le plein à main droite : un extérieur a une aire positive, un trou une aire négative.
   Deux pixels qui ne se touchent que par la pointe sont soudés d'abord : aucun coin n'est ambigu, et un trait en biais reste d'un tenant. */
function soudeMasque(masque,w,h){const m=masque.slice();
 for(let bouge=true;bouge;){bouge=false;for(let k=0,y=0;y<h-1;y++,k++)for(let x=0;x<w-1;x++,k++){
  if(m[k]!==m[k+1]&&m[k]===m[k+w+1]&&m[k+1]===m[k+w]){m[k]=m[k+1]=1;bouge=true}}}
 return m}
function contoursMasque(masque,w,h){const m=soudeMasque(masque,w,h),plein=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&m[y*w+x]===1;
 const vus=new Uint8Array(w*h),out=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!plein(x,y)||plein(x,y-1)||vus[y*w+x])continue;
  const pts=[];let px=x,py=y,dx=1,dy=0,aire=0;
  do{if(dx===1)vus[py*w+px]=1;
   const nx=px+dx,ny=py+dy;aire+=px*ny-nx*py;px=nx;py=ny;
   // Au bout du côté : les deux pixels devant, à main gauche puis à main droite, disent s'il faut tourner.
   const g=plein(px+(dx+dy-1)/2,py+(dy-dx-1)/2),d=plein(px+(dx-dy-1)/2,py+(dy+dx-1)/2);
   if(g){pts.push([px,py]);[dx,dy]=[dy,-dx]}else if(!d){pts.push([px,py]);[dx,dy]=[-dy,dx]}
  }while(px!==x||py!==y||dx!==1||dy!==0);
  out.push({pts:[pts.pop(),...pts],aire:aire/2})}
 return out}
/* La simplification ne change jamais ce que le plan dit : autant de murs et autant de vides qu'avant. Un mur percé, un passage
   bouché ou une pièce comblée se voit à ce compte ; la tolérance est alors réduite, jusqu'au contour au pixel près. */
const MASQUE_MAX={polygones:600,trous:199,sommets:4000};
const mietteMasque=(w,h)=>Math.max(9,w*h*1e-5);
// Les contours simplifiés, dans les pixels du masque : une liste de polygones, chacun ses anneaux fermés, l'extérieur d'abord.
function traceMasque(masque,w,h,simplification,miette=mietteMasque(w,h)){
 const boucles=contoursMasque(masque,w,h).filter(c=>Math.abs(c.aire)>=miette);
 if(boucles.reduce((t,c)=>t+c.pts.length,0)>2e5)throw Error('Masque trop complexe : ses contours sont trop découpés. Peins des aplats nets, sans texture.');
 const ext=boucles.filter(c=>c.aire>0).map(c=>({...c,trous:[],b:c.pts.reduce((b,[x,y])=>[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)],[w,h,0,0])}))
  .sort((a,b)=>a.aire-b.aire);
 if(ext.length>MASQUE_MAX.polygones)throw Error('Trop de surfaces séparées : '+ext.length+', pour '+MASQUE_MAX.polygones+' au plus. Le masque est sans doute bruité.');
 // Un trou revient au plus petit extérieur qui contient le pixel plein sous son premier coin.
 boucles.filter(c=>c.aire<0).forEach(c=>{const x=c.pts[0][0]+.5,y=c.pts[0][1]+.5;
  const e=ext.find(e=>x>e.b[0]&&y>e.b[1]&&x<e.b[2]&&y<e.b[3]&&pointInPolygon([x,y],e.pts));if(e)e.trous.push(c)});
 const contour=(e,t)=>[e,...e.trous].map(c=>anneauFerme(simplifyClosed(c.pts,t)));
 // Le contour simplifié d'un mur, à la plus forte tolérance qui lui laisse ses vides et le garde d'un seul tenant.
 const simple=e=>{for(;e.t>=.5;e.t*=.75){try{const mp=Clipper.union([contour(e,e.t)]);if(mp.length===1&&mp[0].length===1+e.trous.length)return mp[0]}catch(x){}}
  return contour(e,0)};
 ext.forEach(e=>{e.t=Math.max(0,Number(simplification)||0);e.poly=simple(e)});
 // Deux murs séparés le restent : ceux que la simplification a fait se toucher reprennent plus finement.
 const touche=(a,b)=>{if(a.b[0]-a.t>b.b[2]+b.t||b.b[0]-b.t>a.b[2]+a.t||a.b[1]-a.t>b.b[3]+b.t||b.b[1]-b.t>a.b[3]+a.t)return false;
  try{return Clipper.union([a.poly],[b.poly]).length!==2}catch(x){return true}};
 ext.forEach((a,i)=>ext.slice(0,i).forEach(b=>{while((a.t>=.5||b.t>=.5)&&touche(a,b))[a,b].forEach(e=>{e.t*=.75;e.poly=simple(e)})}));
 return ext.map(e=>e.poly)}
function polygonesDuMasque(masque,w,h,simplification){return poseMasque(traceMasque(masque,w,h,simplification),w,h).polys}
/* v1.585 — Le recalage. Un repère va des fractions du masque (0 à 1) aux pixels de la carte, et retour : échelles en pour cent,
   rotation en degrés autour du centre du masque, décalage en pixels de carte. Il s'applique toujours aux contours d'origine. */
const RECALAGE_NEUTRE={x:0,y:0,ex:100,ey:100,a:0};
const recalageNeutre=r=>!r||Object.keys(RECALAGE_NEUTRE).every(k=>r[k]===RECALAGE_NEUTRE[k]);
function repereMasque(r,cw,ch){const t=r.a*Math.PI/180,c=Math.cos(t),s=Math.sin(t),W=cw*r.ex/100,H=ch*r.ey/100,cx=cw/2+r.x,cy=ch/2+r.y;
 return {aller:([u,v])=>{const p=(u-.5)*W,q=(v-.5)*H;return [cx+p*c-q*s,cy+p*s+q*c]},
  retour:([X,Y])=>{const p=X-cx,q=Y-cy;return [(p*c+q*s)/W+.5,(q*c-p*s)/H+.5]}}}
// Des pixels du masque aux pour cent de la carte, au millième. Ce qui sort de la carte est coupé, et dit (« hors »).
function poseMasque(traces,w,h,r,cw,ch){const mil=v=>Math.round(v*1e5)/1e3,rep=recalageNeutre(r)?null:repereMasque(r,cw,ch);
 let hors=false,mp=traces.map(p=>p.map(a=>a.map(([x,y])=>{if(!rep)return [mil(x/w),mil(y/h)];
  const [X,Y]=rep.aller([x/w,y/h]),q=[mil(X/cw),mil(Y/ch)];if(q[0]<0||q[1]<0||q[0]>100||q[1]>100)hors=true;return q})));
 if(hors)mp=Clipper.intersection(mp,[[[0,0],[100,0],[100,100],[0,100],[0,0]]]);
 return {polys:depuisClip(mp),hors}}
/* Une poignée du cadre, tirée de (dx, dy) pixels de carte : sx et sy disent laquelle (-1, 0 ou 1). Le côté opposé ne bouge pas ;
   proportions verrouillées, les deux échelles suivent ensemble. Tout part du recalage d'avant le geste. */
function etireRecalage(r,cw,ch,sx,sy,dx,dy,verrou){const t=r.a*Math.PI/180,c=Math.cos(t),s=Math.sin(t),W=cw*r.ex/100,H=ch*r.ey/100;
 let fx=sx?1+sx*(dx*c+dy*s)/W:1,fy=sy?1+sy*(dy*c-dx*s)/H:1;
 if(verrou)fx=fy=sx&&sy?(fx*W*W+fy*H*H)/(W*W+H*H):sx?fx:fy;
 const borneE=(f,e)=>Math.max(10,Math.min(400,e*f))/e;
 if(verrou)fx=fy=borneE(fx,r.ex)===fx?borneE(fy,r.ey):borneE(fx,r.ex);else{fx=borneE(fx,r.ex);fy=borneE(fy,r.ey)}
 const p=sx*W*(fx-1)/2,q=sy*H*(fy-1)/2;
 return {...r,ex:r.ex*fx,ey:r.ey*fy,x:r.x+p*c-q*s,y:r.y+p*s+q*c}}
/* v1.585 — Le retrait : la bordure des murs recule vers l'intérieur, de « retrait » pixels de carte ; l'axe ne bouge pas.
   kx et ky : la taille d'un pixel du masque, en pixels de carte. « fixe » : les portes et les bloqueurs en place, contre lesquels
   un mur ne recule pas. Les pixels s'en vont du bord vers le cœur, et jamais celui qui couperait un mur, ouvrirait une pièce ou
   effacerait un pilier. Un mur garde ainsi six pixels de carte d'épaisseur, ou la moitié de la sienne s'il est plus fin (« reduit »). */
const MASQUE_MUR=3;
function retraitMasque(brut,w,h,kx,ky,retrait,fixe){const n=w*h,m=nettoieMasque(soudeMasque(brut,w,h),w,h,144/kx/ky),coeur=retrait+MASQUE_MUR,R=coeur+Math.max(kx,ky),demi=Math.min(kx,ky)/2;
 const plein=new Uint8Array(n),g=new Float32Array(n),d=new Float32Array(n);for(let i=0;i<n;i++)plein[i]=m[i]||(fixe&&fixe[i])?1:0;
 // La distance au vide : par colonne d'abord, puis par ligne, sans regarder plus loin que R. Hors de l'image, rien ne ronge.
 for(let i=0;i<n;i++)g[i]=!plein[i]?0:i<w?R:Math.min(R,g[i-w]+ky);
 for(let i=n-w-1;i>=0;i--)if(g[i+w]+ky<g[i])g[i]=g[i+w]+ky;
 const rives=Array.from({length:Math.ceil(coeur*4)+3},()=>[]);for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){if(!m[i])continue;let b=g[i]*g[i];
  for(let t=1,q=kx;q*q<b;t++,q+=kx){const u=x>=t?g[i-t]:R,v=x+t<w?g[i+t]:R,c=(u<v?u*u:v*v)+q*q;if(c<b)b=c}
  d[i]=Math.sqrt(b)-demi;if(d[i]<coeur)rives[Math.max(0,Math.round(d[i]*4))].push(i)}
 // Le halo d'une porte (2) garde l'épaisseur, il n'attache rien : un mur doit tenir à la porte elle-même, par sa propre pierre.
 for(let i=0;i<n;i++)plein[i]=m[i]||(fixe&&fixe[i]===1)?1:0;
 const val=(x,y)=>x<0||y<0||x>=w||y>=h?0:plein[y*w+x],T=[[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1],[0,1],[1,1]];
 const fx=Math.ceil(1.5*coeur/kx),fy=Math.ceil(1.5*coeur/ky);
 // Le bout d'un mur fin, loin de tout cœur épais : on l'arrête là, sinon le mur se raccourcirait jusqu'au point.
 const bout=(i,x,y)=>{for(let v=Math.max(0,y-fy);v<=Math.min(h-1,y+fy);v++)for(let u=Math.max(0,x-fx);u<=Math.min(w-1,x+fx);u++){
   const e=d[v*w+u];if(e>=coeur||d[i]<.8*e)return false}return true};
 const z=new Uint8Array(8);let reste=rives.flat(),avant=-1;
 while(reste.length!==avant){avant=reste.length;reste=reste.filter(i=>{const x=i%w,y=(i-x)/w;let liens=0,voisins=0;for(let k=0;k<8;k++)voisins+=z[k]=val(x+T[k][0],y+T[k][1]);
   for(let k=0;k<8;k+=2)if(!z[k]&&(z[k+1]||z[(k+2)%8]))liens++;
   if(liens!==1||(voisins<=2&&bout(i,x,y)))return true;plein[i]=0;return false})}
 const out=new Uint8Array(n);for(let i=0;i<n;i++)if(m[i]&&d[i]>=retrait-1e-3)out[i]=1;
 // Autour de l'axe des murs fins, ce qu'il leur faut garder.
 let reduit=false;
 for(const i of reste){const x=i%w,y=(i-x)/w,r=Math.max(0,Math.min(MASQUE_MUR,d[i]/2)),ax=Math.floor(r/kx),ay=Math.floor(r/ky);out[i]=1;
  for(let v=Math.max(0,y-ay);v<=Math.min(h-1,y+ay);v++)for(let u=Math.max(0,x-ax);u<=Math.min(w-1,x+ax);u++){const j=v*w+u;
   if(m[j]&&((u-x)*kx)**2+((v-y)*ky)**2<=r*r)out[j]=1}
  if(!reduit)reduit=(()=>{for(let v=Math.max(0,y-fy);v<=Math.min(h-1,y+fy);v++)for(let u=Math.max(0,x-fx);u<=Math.min(w-1,x+fx);u++){const j=v*w+u;
   if(d[j]>=coeur||(fixe&&fixe[j]))return false}return true})()}
 // Une poche fermée par le retrait lui-même n'est pas une pièce : on la rebouche.
 const file=[],libre=new Uint8Array(n);for(let i=0;i<n;i++)if(!m[i]&&!(fixe&&fixe[i])){libre[i]=1;file.push(i)}
 while(file.length){const i=file.pop(),x=i%w;for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<n&&!libre[j]&&m[j]&&!out[j]){libre[j]=1;file.push(j)}}
 for(let i=0;i<n;i++)if(m[i]&&!libre[i])out[i]=1;
 return {masque:out,reduit}}
/* Les poussières s'en vont avant le retrait : taches isolées, et piqûres dans les murs. Une piqûre s'élargirait d'autant de chaque côté :
   un vide clos de moins de 12 × 12 px de carte (« piqure », en pixels du masque) n'est pas une pièce, on le bouche. */
function nettoieMasque(m,w,h,piqure){const n=w*h,miette=mietteMasque(w,h),trou=Math.max(miette,piqure),vu=new Uint8Array(n),file=new Int32Array(n);
 for(let s=0;s<n;s++){if(vu[s])continue;const v=m[s];let q=0,fin=1,bord=false;file[0]=s;vu[s]=1;
  while(q<fin){const i=file[q++],x=i%w;if(!x||x===w-1||i<w||i>=n-w)bord=true;
   if(x&&!vu[i-1]&&m[i-1]===v){vu[i-1]=1;file[fin++]=i-1}if(x<w-1&&!vu[i+1]&&m[i+1]===v){vu[i+1]=1;file[fin++]=i+1}
   if(i>=w&&!vu[i-w]&&m[i-w]===v){vu[i-w]=1;file[fin++]=i-w}if(i<n-w&&!vu[i+w]&&m[i+w]===v){vu[i+w]=1;file[fin++]=i+w}}
  if(v?fin<miette:!bord&&fin<trou)for(let k=0;k<fin;k++)m[file[k]]=1-v}
 return m}
/* Une porte, réduite à une bande de six pixels au plus dans son axe, et élargie de a dans sa longueur, de b dans son épaisseur : assez
   pour que le mur la touche encore, sans lui rendre toute son épaisseur. */
function bandePorte(d,cw,ch,a,b){let w=d.w/100*cw,h=d.h/100*ch;if(w>=h){h=Math.min(h,2*MASQUE_MUR)+2*b;w+=2*a}else{w=Math.min(w,2*MASQUE_MUR)+2*b;h+=2*a}
 const W=w/cw*100,H=h/ch*100;return doorPolygon({...d,x:d.x+(d.w-W)/2,y:d.y+(d.h-H)/2,w:W,h:H},cw/ch)}
// Un polygone de la carte (en pour cent), rempli sur la grille du masque.
const surMasque=(g,w,h,r,cw,ch,anneaux)=>{const rep=repereMasque(r,cw,ch);rempliAnneaux(g,w,h,anneaux.map(a=>a.map(([x,y])=>rep.retour([x/100*cw,y/100*ch]).map(v=>v*100))),1)};
/* Ce contre quoi un mur ne recule pas, sur la grille du masque : les portes, élargies d'un peu plus que le retrait pour que le
   mur garde le contact (ce halo vaut 2, le corps de la porte 1), et les bloqueurs en place, d'un pixel. D'un bloqueur en place ne compte que ce qui part du mur, comme un mur qui
   bute contre un autre : un ancien tracé des mêmes murs, qui les longe et en dépasse à peine, hérisserait le retrait de dents. */
function fixesDuMasque(map,polys,w,h,r,cw,ch,retrait,masque){const g=new Uint8Array(w*h),marge=retrait+3,pose=anneaux=>surMasque(g,w,h,r,cw,ch,anneaux);
 (polys||[]).forEach(p=>pose(p.anneaux));
 if((polys||[]).length){const a=g.slice();for(let i=0,y=0;y<h;y++)for(let x=0;x<w;x++,i++)if(a[i]){if(x)g[i-1]=1;if(x<w-1)g[i+1]=1;if(y)g[i-w]=1;if(y<h-1)g[i+w]=1}
  const file=new Int32Array(w*h),vu=new Uint8Array(w*h),bout=(retrait+3)/Math.max(cw*r.ex/100/w,ch*r.ey/100/h);
  for(let s=0;s<g.length;s++){if(vu[s]||!g[s])continue;if(masque[s]){g[s]=0;continue}
   let q=0,fin=1,contact=0;file[0]=s;vu[s]=1;
   while(q<fin){const i=file[q++],x=i%w;let touche=0;for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w]){if(j<0||j>=g.length)continue;if(masque[j])touche=1;else if(g[j]&&!vu[j]){vu[j]=1;file[fin++]=j}}contact+=touche}
   // Sa longueur, hors du mur : son aire sur sa largeur de contact.
   if(fin<contact*Math.max(bout,contact/2))for(let k=0;k<fin;k++)g[file[k]]=0}}
 const portes=(map&&map.doors||[]).filter(d=>d&&d.w>0&&d.h>0),halo=new Uint8Array(portes.length?w*h:0);
 portes.forEach(d=>surMasque(halo,w,h,r,cw,ch,[bandePorte(d,cw,ch,marge,marge)]));for(let i=0;i<halo.length;i++)if(halo[i]&&!g[i])g[i]=2;
 portes.forEach(d=>pose([bandePorte(d,cw,ch,1.5,0)]));
 return g}
/* L'import complet, jusqu'aux contours en pixels du masque. Sans retrait, le chemin de la v1.584. Avec, un masque plus grossier que
   la carte est d'abord agrandi, pour qu'un pixel de carte reste mesurable. */
function contoursRetraites(masque,w,h,simplification,retrait,map,polys,r,cw,ch){
 if(!(retrait>0))return {traces:traceMasque(masque,w,h,simplification),w,h,reduit:false};
 const px=cw*r.ex/100/w,py=ch*r.ey/100/h,k=Math.max(1,Math.min(Math.ceil(Math.max(px,py)-.2),Math.floor(Math.sqrt(9e6/(w*h))))),W=w*k,H=h*k;
 let gros=masque;if(k>1){gros=new Uint8Array(W*H);for(let y=0,i=0;y<H;y++){const l=Math.floor(y/k)*w;for(let x=0;x<W;x++,i++)gros[i]=masque[l+Math.floor(x/k)]}}
 const e=retraitMasque(gros,W,H,px/k,py/k,retrait,fixesDuMasque(map,polys,W,H,r,cw,ch,retrait,gros));
 // Le contact avec un bloqueur en place dépasse d'un retrait à peine : la simplification reste en dessous.
 const s=simplification>.7*retrait&&polys&&polys.length&&fixesDuMasque(null,polys,W,H,r,cw,ch,retrait,gros).some(v=>v)?.7*retrait:simplification;
 let traces=traceMasque(e.masque,W,H,s*k,1);
 // Elle a pu raboter les quelques pixels qui touchent une porte : le contour d'origine les rend, dans l'axe de la porte d'abord.
 const marge=retrait+3,rep=repereMasque(r,cw,ch),portes=(map&&map.doors||[]).filter(d=>d&&d.w>0&&d.h>0);
 // Arrondis au millième de pixel (1/1024, exact en machine) : deux bords presque confondus font échouer l'union.
 const net=v=>Math.round(v*1024)/1024,nets=mp=>mp.map(p=>p.map(c=>c.map(q=>q.map(net))));
 const contacts=large=>nets(Clipper.intersection(origine,Clipper.union(...portes.map(d=>
  [[anneauFerme(bandePorte(d,cw,ch,marge,large?marge:0).map(([x,y])=>{const [u,v]=rep.retour([x/100*cw,y/100*ch]);return [net(u*W),net(v*H)]}))]]))));
 const origine=portes.length&&traces.length?traceMasque(gros,W,H,simplification*k):[];
 if(origine.length){const avec=c=>c.length?Clipper.union(traces,c):traces;let t=avec(contacts(false));if(t.length>traces.length)t=avec(contacts(true));traces=t}
 // Ce que le retrait dégage, un bloqueur en place le recouvre-t-il encore ? Alors le retrait ne se verra pas (« couvert »).
 let ote=0,dessous=0;if(polys&&polys.length){const g=new Uint8Array(W*H);polys.forEach(p=>surMasque(g,W,H,r,cw,ch,p.anneaux));for(let i=0;i<g.length;i++)if(gros[i]&&!e.masque[i]){ote++;dessous+=g[i]}}
 return {traces,w:W,h:H,reduit:e.reduit,couvert:dessous>.2*ote}}
/* ---------- v1.587 — Le masque bicolore : les portes, en orange (#FF6600) ----------
   Un rectangle orange plein, droit, dont le grand axe joint deux murs magenta : une porte close, une seule, même à double battant.
   Sous elle, le mur reprend un trait de « trait » pixels qui joint les deux jambages : la porte native perce la matière quand elle
   s'ouvre et la laisse barrer quand elle est close (trouPorte, porteSurMatiere). Une autre forme orange qui touche un mur reste un mur,
   pour ne rien ouvrir ; loin de tout mur, elle est ignorée. Les deux se signalent. En pixels du masque, bornes hautes exclues. */
const PORTE_TOLERANCE=32,PORTE_JEU=12;
function portesDuMasque(rgba,w,h,murs,trait=8){const n=w*h,t=PORTE_TOLERANCE,masque=murs.slice(),portes=[],ambigues=[],isolees=[],o=new Uint8Array(n),file=new Int32Array(n);
 for(let i=0,k=0;i<n;i++,k+=4)o[i]=rgba[k]>=255-t&&Math.abs(rgba[k+1]-102)<=t&&rgba[k+2]<=t&&rgba[k+3]>=128?1:0;
 const mur=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&murs[y*w+x]===1;
 for(let s=0;s<n;s++){if(o[s]!==1)continue;
  let q=0,fin=1,x0=w,y0=h,x1=0,y1=0;file[0]=s;o[s]=2;
  while(q<fin){const i=file[q++],x=i%w,y=(i-x)/w;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1);
   for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<n&&o[j]===1){o[j]=2;file[fin++]=j}}
  if(fin<mietteMasque(w,h))continue;
  const L=x1-x0,H=y1-y0,large=L>=H,court=Math.min(L,H),e=Math.min(court,Math.max(2,trait)),forme={x0,y0,x1,y1};
  // Le trait, au milieu de l'épaisseur, et de chaque bout l'écart jusqu'au mur : une bordure adoucie laisse un ou deux pixels vides.
  const b=Math.round((large?y0+y1:x0+x1)/2-e/2),ecart=(depart,sens)=>{for(let d=0;d<=PORTE_JEU;d++)for(let k=b;k<b+e;k++)if(large?mur(depart+sens*d,k):mur(k,depart+sens*d))return d;return -1};
  const a=ecart((large?x0:y0)-1,-1),z=ecart(large?x1:y1,1);
  if(fin>=.9*L*H&&Math.max(L,H)>=1.2*court&&court>=4&&a>=0&&z>=0){portes.push(forme);
   for(let u=(large?x0:y0)-a;u<(large?x1:y1)+z;u++)for(let k=b;k<b+e;k++)masque[large?k*w+u:u*w+k]=1;continue}
  let touche=false;const bord=f=>{for(let q=0;q<fin;q++){const x=file[q]%w,y=(file[q]-x)/w;for(let v=-3;v<=3;v++)for(let u=-3;u<=3;u++)if(x+u>=0&&y+v>=0&&x+u<w&&y+v<h)f((y+v)*w+x+u)}};
  bord(j=>{if(murs[j])touche=true});if(touche)bord(j=>{masque[j]=1});(touche?ambigues:isolees).push(forme)}
 return {masque,portes,ambigues,isolees}}
/* Du masque à la carte : les quatre coins passent une fois par le repère du recalage ; un rectangle étiré puis tourné reste un
   rectangle, donc une porte native {x,y,w,h,a}. Son grand axe suit. */
function posePorte(f,w,h,r,cw,ch){const mil=v=>Math.round(v*1e5)/1e3,rep=repereMasque(r,cw,ch);
 const px=[[f.x0,f.y0],[f.x1,f.y0],[f.x1,f.y1],[f.x0,f.y1]].map(([x,y])=>rep.aller([x/w,y/h])),[A,B,C,D]=px;
 const W=Math.hypot(B[0]-A[0],B[1]-A[1])/cw,H=Math.hypot(D[0]-A[0],D[1]-A[1])/ch,a=((Math.round(Math.atan2(B[1]-A[1],B[0]-A[0])*18000/Math.PI)/100)%180+180)%180;
 return {coins:px.map(([x,y])=>[x/cw*100,y/ch*100]),porte:{x:mil((A[0]+C[0])/2/cw-W/2),y:mil((A[1]+C[1])/2/ch-H/2),w:mil(W),h:mil(H),locked:false,open:false,...(a?{a}:{})}}}
/* Ce qu'une porte du masque devient sur cette carte : « pose », ou la raison de ne pas la poser — « deja » une porte là, « conflit »
   avec une porte ou une fenêtre qu'elle chevauche, « hors » de la carte. Ce qui est en place n'est jamais touché. */
function jugePorte(p,map){const d=p.porte,ratio=map.ratio||16/9;
 if(p.coins.some(q=>q.some(v=>v<0||v>100))||d.x<0||d.y<0||d.x+d.w>100||d.y+d.h>100)return 'hors';
 const aire=mp=>mp.reduce((s,q)=>s+q.reduce((t,a,k)=>t+(k?-1:1)*Math.abs(a.reduce((u,c,i)=>{const n=a[(i+1)%a.length];return u+c[0]*n[1]-n[0]*c[1]},0)/2),0),0);
 const mien=[anneauFerme(doorPolygon(d,ratio))],moi=aire([mien]);let dit='pose';
 for(const x of map.doors||[]){if(!x||!(x.w>0&&x.h>0))continue;const autre=[anneauFerme(doorPolygon(x,ratio))],lui=aire([autre]),commun=aire(Clipper.intersection([mien],[autre]));
  if(commun>.5*Math.max(moi,lui)&&!x.fenetre)return 'deja';if(commun>.05*Math.min(moi,lui))dit='conflit'}
 return dit}
// Au-delà, la carte ne pourrait plus se publier (shared-data.js) : l'import le dit plutôt que de couper.
function matiereTropLourde(polys){return polys.length>MASQUE_MAX.polygones||polys.some(p=>p.anneaux.length-1>MASQUE_MAX.trous||p.anneaux.some(r=>r.length>MASQUE_MAX.sommets))}
/* Découper : la forme de l'outil est ôtée de la matière libre. Un polygone verrouillé
   résiste : la découpe passe à côté sans l'entamer. */
function retireMatiere(map,forme){const avant=matiereDe(map);
 if(!forme||forme.length<3)return avant;
 const libres=avant.filter(p=>!p.verrou),tenus=avant.filter(p=>p.verrou);
 if(!libres.length)return avant;
 // v1.406 : la découpe entame les murs détectés comme les autres ; ce qui en reste garde sa marque.
 const coupe=l=>l.length?depuisClip(Clipper.difference(versClip(l),[[anneauFerme(forme)]])):[];
 map.matiere=[...tenus,...coupe(libres.filter(p=>!p.auto)),...matiereAuto(coupe(libres.filter(p=>p.auto)))];
 return map.matiere}
/* Après un déplacement ou une mise à l'échelle, le polygone bougé peut en recouvrir un
   autre : on refond toute la matière pour qu'ils n'en fassent qu'un — et non un trou,
   comme le voudrait la règle pair-impair de deux contours superposés. */
function refondMatiere(map){const avant=matiereDe(map);if(avant.length<2)return avant;
 // v1.406 : chacune de son côté, la matière tracée et les murs détectés.
 const fond=l=>l.length<2?l:garderVerrous(depuisClip(Clipper.union(...l.map(p=>versClip([p])))),l);
 map.matiere=[...fond(avant.filter(p=>!p.auto)),...matiereAuto(fond(avant.filter(p=>p.auto)))];
 return map.matiere}
/* L'obscurité : une seconde couche de polygones, à part de la matière, qui ne bloque rien mais plonge dans le noir ce
   qu'elle couvre. Les mêmes opérations exactes : un rectangle ou un contour s'y unit, une gomme l'en ôte. */
function obscuriteDe(map){if(!map)return [];if(!Array.isArray(map.obscurite))map.obscurite=[];return map.obscurite}
function ajouteObscurite(map,formes){const avant=obscuriteDe(map);
 const morceaux=(Array.isArray(formes&&formes[0]&&formes[0][0])?formes:[formes]).filter(f=>f&&f.length>=3).map(f=>[[anneauFerme(f)]]);
 if(!morceaux.length)return avant;
 map.obscurite=depuisClip(Clipper.union(...(avant.length?[versClip(avant)]:[]),...morceaux)).map(p=>({anneaux:p.anneaux}));
 return map.obscurite}
function retireObscurite(map,forme){const avant=obscuriteDe(map);
 if(!forme||forme.length<3||!avant.length)return avant;
 map.obscurite=depuisClip(Clipper.difference(versClip(avant),[[anneauFerme(forme)]])).map(p=>({anneaux:p.anneaux}));
 return map.obscurite}
function dansObscurite(map,pt){return obscuriteDe(map).some(p=>polygoneContient(p,pt))}
/* Le terrain impraticable : une troisième couche, que le MJ seul voit. Elle arrête le pas comme un mur, sans couper la vue ;
   on y pose un rectangle, un contour, un trait, et la gomme l'en ôte. */
function impraticableDe(map){if(!map)return [];if(!Array.isArray(map.impraticable))map.impraticable=[];return map.impraticable}
function ajouteImpraticable(map,formes){const avant=impraticableDe(map);
 const morceaux=(Array.isArray(formes&&formes[0]&&formes[0][0])?formes:[formes]).filter(f=>f&&f.length>=3).map(f=>[[anneauFerme(f)]]);
 if(!morceaux.length)return avant;
 map.impraticable=depuisClip(Clipper.union(...(avant.length?[versClip(avant)]:[]),...morceaux)).map(p=>({anneaux:p.anneaux}));
 return map.impraticable}
function retireImpraticable(map,forme){const avant=impraticableDe(map);
 if(!forme||forme.length<3||!avant.length)return avant;
 map.impraticable=depuisClip(Clipper.difference(versClip(avant),[[anneauFerme(forme)]])).map(p=>({anneaux:p.anneaux}));
 return map.impraticable}
/* v0.896 — Le terrain difficile : une quatrième couche, que tout le monde voit. Chaque mètre parcouru dedans en coûte deux ;
   il se trace et se gomme comme l'impraticable. */
function difficileDe(map){if(!map)return [];if(!Array.isArray(map.difficile))map.difficile=[];return map.difficile}
function ajouteDifficile(map,formes){const avant=difficileDe(map);
 const morceaux=(Array.isArray(formes&&formes[0]&&formes[0][0])?formes:[formes]).filter(f=>f&&f.length>=3).map(f=>[[anneauFerme(f)]]);
 if(!morceaux.length)return avant;
 map.difficile=depuisClip(Clipper.union(...(avant.length?[versClip(avant)]:[]),...morceaux)).map(p=>({anneaux:p.anneaux}));
 return map.difficile}
/* v1.014 — Le terrain dangereux : des types (Ronces, Haie vivante…), chacun sa couleur, ses dégâts — fixes ou en d6, sans
   DEF, comme un piège —, ses états, qui il frappe (aventuriers, adversaires, tous) et ses formes, qui se tracent et se gomment
   comme le terrain difficile. Coché « ronces », les Gants de ronceur en protègent ; coché « sel », le Sel de racine en détruit
   la forme qu'il touche. Une forme détruite en jeu se retient sur la carte (« dangersDetruits ») jusqu'à son rechargement. */
const SENSIBLES_DANGER=[['heros','Aventuriers'],['adversaires','Adversaires'],['tous','Tous']];
function cleanDanger(d){if(!d||typeof d!=='object')return null;const des=cleanDesDegats(d.degatsDes);
 return {id:texte(d.id,40)||('danger-'+Math.random().toString(36).slice(2,10)),nom:texte(d.nom,40)||'Terrain dangereux',
  couleur:/^#[0-9a-fA-F]{6}$/.test(String(d.couleur||''))?d.couleur:'#9c3b2b',degats:Math.max(0,Math.min(99,Math.trunc(Number(d.degats))||0)),...(des?{degatsDes:des}:{}),
  etats:(Array.isArray(d.etats)?d.etats:[]).filter(e=>ETATS_JEU.includes(e)).slice(0,6),sensibles:SENSIBLES_DANGER.some(([k])=>k===d.sensibles)?d.sensibles:'tous',
  ...(d.ronces===true?{ronces:true}:{}),...(d.sel===true?{sel:true}:{}),formes:cleanMatiere(d.formes).map(p=>({anneaux:p.anneaux}))}}
function dangersDe(map){if(!map)return [];if(!Array.isArray(map.dangers))map.dangers=[];return map.dangers}
function ajouteDanger(type,formes){if(!type)return [];const avant=Array.isArray(type.formes)?type.formes:[];
 const morceaux=(Array.isArray(formes&&formes[0]&&formes[0][0])?formes:[formes]).filter(f=>f&&f.length>=3).map(f=>[[anneauFerme(f)]]);
 if(!morceaux.length)return avant;type.formes=depuisClip(Clipper.union(...(avant.length?[versClip(avant)]:[]),...morceaux)).map(p=>({anneaux:p.anneaux}));return type.formes}
function retireDanger(type,forme){if(!type)return [];const avant=Array.isArray(type.formes)?type.formes:[];if(!forme||forme.length<3||!avant.length)return avant;
 type.formes=depuisClip(Clipper.difference(versClip(avant),[[anneauFerme(forme)]])).map(p=>({anneaux:p.anneaux}));return type.formes}
// Une forme se nomme par son type et le coin de sa boîte : c'est ce qui voyage quand le Sel la détruit.
function cleFormeDanger(type,p){const r=(p&&p.anneaux&&p.anneaux[0])||[];let x=Infinity,y=Infinity;r.forEach(q=>{x=Math.min(x,q[0]);y=Math.min(y,q[1])});
 return type.id+'@'+(Number.isFinite(x)?x.toFixed(2):'0')+','+(Number.isFinite(y)?y.toFixed(2):'0')}
function formesActives(map,type){const det=new Set(Array.isArray(map&&map.dangersDetruits)?map.dangersDetruits:[]);return (type.formes||[]).filter(p=>!det.has(cleFormeDanger(type,p)))}
function retireDifficile(map,forme){const avant=difficileDe(map);
 if(!forme||forme.length<3||!avant.length)return avant;
 map.difficile=depuisClip(Clipper.difference(versClip(avant),[[anneauFerme(forme)]])).map(p=>({anneaux:p.anneaux}));
 return map.difficile}
/* Le remplissage : la zone libre sous le point — bornée par la matière, les portes et l'obscurité déjà posée — devient
   noire d'un coup. Elle se cherche sur une grille fine, puis ses cases se fondent en rectangles, et les rectangles en
   un polygone exact. Rien si le point est dans un mur, ou déjà dans le noir. */
/* Le remplissage va par zone : celle que découpent les murs, les portes et les séparations, et que réunissent les
   regroupements, comme à la table. La case d'une séparation qui touche la zone en fait partie : aucune fente claire entre
   deux zones noires. Dans une miette, un recoin trop petit pour faire une zone, il inonde de case en case, borné par les
   murs, les portes, les séparations et l'obscurité déjà posée. */
function remplitObscurite(map,pt,cols=320){const ratio=Math.max(.05,Number(map&&map.ratio)||16/9),rows=Math.max(16,Math.round(cols/ratio)),n=cols*rows;
 const i0=Math.min(cols-1,Math.max(0,Math.floor(pt[0]/100*cols))),j0=Math.min(rows-1,Math.max(0,Math.floor(pt[1]/100*rows))),k0=j0*cols+i0;
 const portes=(map.doors||[]).map(d=>doorPolygon(d,ratio)).filter(Boolean),coupures=cleanSegments(map.zonesCoupures);
 const z=calculeZones(matiereDe(map),portes,cols,rows,10,coupures,map.zonesLiens),zc=z.zone[k0],dedans=new Uint8Array(n);
 if(zc>0){const coupe=new Uint8Array(n);coupures.forEach(c=>traceCoupure(coupe,cols,rows,c));
  for(let k=0;k<n;k++){if(z.zone[k]===zc)dedans[k]=1;else if(coupe[k]){const i=k%cols,j=(k-i)/cols;
   if((i>0&&z.zone[k-1]===zc)||(i<cols-1&&z.zone[k+1]===zc)||(j>0&&z.zone[k-cols]===zc)||(j<rows-1&&z.zone[k+cols]===zc))dedans[k]=1}}}
 else{const bouche=new Uint8Array(n);
  matiereDe(map).forEach(p=>rempliAnneaux(bouche,cols,rows,p.anneaux,1));portes.forEach(q=>rempliAnneaux(bouche,cols,rows,[q],1));
  coupures.forEach(c=>traceCoupure(bouche,cols,rows,c));obscuriteDe(map).forEach(p=>rempliAnneaux(bouche,cols,rows,p.anneaux,1));
  if(bouche[k0])return obscuriteDe(map);
  const pile=new Int32Array(n);let haut=0;pile[haut++]=k0;dedans[k0]=1;
  while(haut){const k=pile[--haut],i=k%cols,j=(k-i)/cols;
   for(const v of [i>0?k-1:-1,i<cols-1?k+1:-1,j>0?k-cols:-1,j<rows-1?k+cols:-1])if(v>=0&&!bouche[v]&&!dedans[v]){dedans[v]=1;pile[haut++]=v}}}
 /* Le bord : une case dont le centre tombe dans un mur ou une porte reste hors de la zone, et laissait le long des murs
    un mince liseré clair. Deux rangs de cases de mur ou de porte qui touchent la zone s'y ajoutent : le noir mord un peu
    dans la pierre, jamais dans une autre zone. */
 {const dur=new Uint8Array(n);matiereDe(map).forEach(p=>rempliAnneaux(dur,cols,rows,p.anneaux,1));portes.forEach(q=>rempliAnneaux(dur,cols,rows,[q],1));
  for(let pas=0;pas<2;pas++){const ajout=[];
   for(let k=0;k<n;k++){if(dedans[k]||!dur[k])continue;const i=k%cols,j=(k-i)/cols;let touche=false;
    for(let dj=-1;dj<=1&&!touche;dj++)for(let di=-1;di<=1;di++){const ii=i+di,jj=j+dj;if(ii>=0&&jj>=0&&ii<cols&&jj<rows&&dedans[jj*cols+ii]){touche=true;break}}
    if(touche)ajout.push(k)}
   ajout.forEach(k=>{dedans[k]=1})}}
 /* Plus loin dans la pierre : chaque case de mur ou de porte va à l'espace libre le plus proche. Celles qui sont plus près
    de la zone, ou d'une obscurité déjà posée, que de tout espace clair s'y ajoutent : un mur entre deux pièces noires est noir
    de part en part, un mur qui donne au dehors garde sa face claire. Aucun mur clair ne se devine plus entre deux salles. */
 {const dur=new Uint8Array(n),noir=new Uint8Array(n),proche=new Uint8Array(n),file=new Int32Array(n);let tete=0,queue=0;
  matiereDe(map).forEach(p=>rempliAnneaux(dur,cols,rows,p.anneaux,1));portes.forEach(q=>rempliAnneaux(dur,cols,rows,[q],1));
  obscuriteDe(map).forEach(p=>rempliAnneaux(noir,cols,rows,p.anneaux,1));
  for(let k=0;k<n;k++)if(!dur[k]){proche[k]=dedans[k]||noir[k]?1:2;file[queue++]=k}
  while(tete<queue){const k=file[tete++],i=k%cols,j=(k-i)/cols;
   for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const ii=i+di,jj=j+dj;if((!di&&!dj)||ii<0||jj<0||ii>=cols||jj>=rows)continue;
    const v=jj*cols+ii;if(dur[v]&&!proche[v]){proche[v]=proche[k];file[queue++]=v}}}
  for(let k=0;k<n;k++)if(dur[k]&&proche[k]===1)dedans[k]=1}
 // Les cases, en rectangles : une suite de cases sur une ligne, prolongée sur les lignes du dessous tant qu'elle y est identique.
 const rects=[],ouverts=new Map();
 for(let j=0;j<=rows;j++){const vus=new Set();
  if(j<rows)for(let i=0;i<cols;){if(!dedans[j*cols+i]){i++;continue}const a=i;while(i<cols&&dedans[j*cols+i])i++;
   const cle=a+':'+i,r=ouverts.get(cle);if(r)r.j1=j;else ouverts.set(cle,{i0:a,i1:i,j0:j,j1:j});vus.add(cle)}
  for(const [cle,r] of [...ouverts]){if(!vus.has(cle)){rects.push(r);ouverts.delete(cle)}}}
 const polys=rects.map(r=>[[anneauFerme([[r.i0/cols*100,r.j0/rows*100],[r.i1/cols*100,r.j0/rows*100],[r.i1/cols*100,(r.j1+1)/rows*100],[r.i0/cols*100,(r.j1+1)/rows*100]])]]);
 if(!polys.length)return obscuriteDe(map);
 const zone=depuisClip(Clipper.union(...polys)).map(p=>p.anneaux);
 return ajouteObscurite(map,zone.flat())}
/* Le noir de la pierre, pour l'affichage seul. Dans une carte obscure, chaque case de mur ou de porte close va à l'espace
   libre le plus proche, et noircit s'il est noir ; un mince filet clair — coincé contre la pierre par un remplissage d'avant,
   ou laissé entre deux obscurités par un rectangle qui ne touche pas tout à fait — compte pour noir : l'espace clair, érodé
   puis regonflé de deux cases, perd ses filets. Le calque du noir peint ce que la grille marque, et aucun bord de mur ne se
   devine plus dans le noir. La règle n'en sait rien : l'obscurité de la carte reste celle qu'on a dessinée. */
function noirDeLaPierre(map,cols=320){const ratio=Math.max(.05,Number(map&&map.ratio)||16/9),rows=Math.max(16,Math.round(cols/ratio)),n=cols*rows;
 const mur=new Uint8Array(n),noir=new Uint8Array(n),clair=new Uint8Array(n);
 rempliAnneaux(mur,cols,rows,wallShape(map).contours,1);doorBlocks(map).forEach(q=>rempliAnneaux(mur,cols,rows,[q],1));
 obscuriteDe(map).forEach(p=>rempliAnneaux(noir,cols,rows,p.anneaux,1));
 for(let k=0;k<n;k++)clair[k]=!mur[k]&&!noir[k]?1:0;
 // Un pas d'érosion (« et ») ou de dilatation (« ou ») sur les huit voisines ; hors de la carte ne compte pas.
 const pas=(src,et)=>{const out=new Uint8Array(n);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){let tous=1,un=0;
   for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const ii=i+di,jj=j+dj;if(ii<0||jj<0||ii>=cols||jj>=rows)continue;if(src[jj*cols+ii])un=1;else tous=0}
   out[j*cols+i]=et?(tous&src[j*cols+i]):un}
  return out};
 const ouvert=pas(pas(pas(pas(clair,true),true),false),false);for(let k=0;k<n;k++)ouvert[k]&=clair[k];
 const proche=new Uint8Array(n),file=new Int32Array(n);let tete=0,queue=0;
 for(let k=0;k<n;k++)if(!mur[k]){proche[k]=ouvert[k]?2:1;file[queue++]=k}
 while(tete<queue){const k=file[tete++],i=k%cols,j=(k-i)/cols;
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const ii=i+di,jj=j+dj;if((!di&&!dj)||ii<0||jj<0||ii>=cols||jj>=rows)continue;
   const v=jj*cols+ii;if(mur[v]&&!proche[v]){proche[v]=proche[k];file[queue++]=v}}}
 const data=new Uint8Array(n);for(let k=0;k<n;k++)data[k]=proche[k]===1?1:0;
 return {cols,rows,data}}
function polygoneContient(p,pt){return (p&&p.anneaux||[]).reduce((v,r)=>pointInPolygon(pt,r)?!v:v,false)}
// Le polygone de matière sous ce point, ou -1 : c'est lui qu'un clic désigne.
function matiereSous(map,pt){return matiereDe(map).findIndex(p=>polygoneContient(p,pt))}
function boitePolygone(p){const pts=(p&&p.anneaux&&p.anneaux[0])||[];if(!pts.length)return null;
 const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);
 const x=Math.min(...xs),y=Math.min(...ys);
 return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y}}
function transformePolygone(p,fn){return {...p,anneaux:p.anneaux.map(r=>r.map(q=>fn(q)))}}
function contoursMatiere(map){return matiereDe(map).flatMap(p=>p.anneaux)}
/* Le pinceau laisse une touche ronde à l'écran ; entre deux pas, une capsule qui relie les
   deux touches, pour que le geste soit continu. Tout se calcule dans le repère de l'écran
   (abscisse multipliée par le rapport de la carte) puis se ramène en pour cent : un rond
   reste rond, quel que soit le format de la carte. L'épaisseur, comme celle d'un trait,
   se compte en pour cent de la largeur. */
function capsulePolygon(a,b,e,ratio,n=12){const r=Math.max(.05,Number(ratio)||16/9),demi=Math.max(.02,e*r/2);
 const ax=a.x*r,ay=a.y,bx=b.x*r,by=b.y,dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy),pts=[];
 if(L<1e-9)for(let i=0;i<2*n;i++){const t=i/n*Math.PI;pts.push([ax+Math.cos(t)*demi,ay+Math.sin(t)*demi])}
 else{const ang=Math.atan2(dy,dx);
  for(let i=0;i<=n;i++){const t=ang+Math.PI/2+i/n*Math.PI;pts.push([ax+Math.cos(t)*demi,ay+Math.sin(t)*demi])}
  for(let i=0;i<=n;i++){const t=ang-Math.PI/2+i/n*Math.PI;pts.push([bx+Math.cos(t)*demi,by+Math.sin(t)*demi])}}
 return pts.map(([x,y])=>[x/r,y])}
/* La main tremble. Un glissement que l'on croit bien droit arrive en quarante points qui
   serpentent d'un tiers de pourcent ; comme la découpe suit désormais le tracé au sommet
   près, ce tremblement ressortirait en dents. On redresse donc l'encre avant de s'en
   servir. Le seuil est fin — moins d'un demi pour cent —, et proportionné à la corde :
   les angles voulus, eux, dépassent largement le seuil et tiennent bon. */
const ENCRE_TOL=.44,ENCRE_PART=.012;
function encreDroite(carves,tol){return (carves||[]).map(p=>{
 const d=simplifyClosed(p,tol>0?tol:ENCRE_TOL,ENCRE_PART);return d&&d.length>=3?d:p})}
/* Les portes. Une porte percée — ouverte, ou ordinaire — ôte son rectangle à la matière ;
   close, elle rebouche exactement ce même rectangle. Un passage secret ne perce qu'une
   fois ouvert : tant qu'il est clos, la matière reste pleine et rien — ni le mur peint,
   ni la vue, ni le passage — ne trahit son emplacement.
   Une porte tracée à la main couvre rarement le mur pile d'un bord à l'autre : il restait
   dans l'embrasure un fil de matière large d'un cheveu, invisible et pourtant opaque. On
   prolonge donc la porte sur son petit côté, de chaque côté, jusqu'à ce que la matière
   s'arrête — et au plus de sa propre épaisseur : si l'on ne ressort pas dans cette
   limite, c'est un gros bloc et non un mur, on n'y creuse que la porte elle-même. */
// v0.988 : une fenêtre close ne perce pas le mur : la ligne de blocage dessous tient seule ; ouverte, elle s'ouvre comme une porte.
/* v0.993 : une porte close ne perce pas le mur non plus : la ligne de blocage dessous arrête la vue et le passage ; ouverte,
   elle s'ouvre. Une porte posée dans un vide du mur, sans matière dessous, se bouche encore de son seul rectangle.
   v1.588 : une porte close arrête aussi d'elle-même, sur tout son rectangle, et cache la ligne de blocage dessous (murPeint). La matière
   reste entière sous elle : aucun jour aux jambages. Une fenêtre, et un passage secret que nul n'a découvert, restent du mur. */
const porteCouvre=d=>!!d&&!d.fenetre&&!d.open&&(!d.secret||!!d.decouvert)&&d.w>0&&d.h>0;
function doorPierces(d){return !!d&&!!d.open}
function porteSurMatiere(d,map){return matiereDe(map).some(p=>polygoneContient(p,[d.x+d.w/2,d.y+d.h/2]))}
function rectsOverlap(a,b){return a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h}
/* Une porte de biais. Elle garde son rectangle {x,y,w,h} et gagne un angle « a », en
   degrés, qui la tourne autour de son centre — dans le repère de l'écran, sinon elle se
   déformerait avec le format de la carte. Sans angle, c'est la porte d'avant, bit pour
   bit. Le repère de la porte : son centre, ses demi-côtés et ses deux axes, en unités
   d'écran (l'abscisse multipliée par le rapport). */
function doorFrame(d,ratio){const r=Math.max(.05,Number(ratio)||16/9),a=(Number(d&&d.a)||0)*Math.PI/180;
 const ux=Math.cos(a),uy=Math.sin(a);
 return {r,cx:(d.x+d.w/2)*r,cy:d.y+d.h/2,hw:d.w*r/2,hh:d.h/2,ux,uy,vx:-uy,vy:ux}}
/* La forme d'un coffre, en pour cent de carte : son rectangle, tourné comme une porte, ou l'ellipse qu'il
   enferme (« rond »), tournée de même — vingt-quatre points, mesurés dans le vrai rapport de la carte. */
function coffrePolygon(c,ratio){if(!c)return null;if(!c.rond)return doorPolygon(c,ratio);
 const f=doorFrame(c,ratio),pts=[];for(let i=0;i<24;i++){const t=i/24*Math.PI*2,s=Math.cos(t),u=Math.sin(t);
  pts.push([(f.cx+s*f.hw*f.ux+u*f.hh*f.vx)/f.r,f.cy+s*f.hw*f.uy+u*f.hh*f.vy])}return pts}
// Les quatre coins de la porte, en pour cent de carte. Sans angle : ceux de son rectangle.
function doorPolygon(d,ratio){if(!d)return null;if(!(Number(d.a)||0))return rectPolygon(d);
 const f=doorFrame(d,ratio);
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>[(f.cx+s*f.hw*f.ux+t*f.hh*f.vx)/f.r,f.cy+s*f.hw*f.uy+t*f.hh*f.vy])}
/* Tourner une porte par sa poignée : la poignée est posée au-dessus de son centre, dans
   son repère ; l'angle est donc celui qui amène cette direction sur le curseur. Maj
   avance par crans de quinze degrés ; sans rien, une porte presque droite ou presque à
   quarante-cinq degrés s'y aimante. Entre 0 et 180 : une porte n'a pas de sens. */
function anglePoignee(centre,p,ratio,crans){const r=Math.max(.05,Number(ratio)||16/9);
 const dx=(p.x-centre.x)*r,dy=p.y-centre.y;if(Math.hypot(dx,dy)<1e-9)return 0;
 let a=Math.atan2(dy,dx)*180/Math.PI+90;
 if(crans)a=Math.round(a/15)*15;
 else{const proche=Math.round(a/45)*45;if(Math.abs(a-proche)<=4)a=proche}
 return ((a%180)+180)%180}
/* Redimensionner une porte tournée par un coin : le curseur est ramené dans le repère de
   la porte, le coin opposé y reste fixe, puis le rectangle obtenu est reposé dans le
   monde autour de son nouveau centre. Sans angle, c'est le redimensionnement ordinaire. */
function redimPorteTournee(orig,grip,p,ratio){const r=Math.max(.05,Number(ratio)||16/9),deg=Number(orig.a)||0,a=deg*Math.PI/180;
 const cx=(orig.x+orig.w/2)*r,cy=orig.y+orig.h/2;
 const dx=p.x*r-cx,dy=p.y-cy,c=Math.cos(a),s=Math.sin(a);
 const lx=deg?(cx+dx*c+dy*s)/r:p.x,ly=deg?cy-dx*s+dy*c:p.y;   // le curseur, dans le repère de la porte
 const est=grip.includes('e'),sud=grip.includes('s');
 const x1=est?orig.x:lx,x2=est?lx:orig.x+orig.w,y1=sud?orig.y:ly,y2=sud?ly:orig.y+orig.h;
 const w=Math.abs(x2-x1),h=Math.abs(y2-y1),nx=Math.min(x1,x2),ny=Math.min(y1,y2);
 if(!deg)return {x:nx,y:ny,w,h,a:0};
 const ncx=(nx+w/2)*r-cx,ncy=ny+h/2-cy;                // le nouveau centre, retourné dans le monde
 const wx=(cx+ncx*c-ncy*s)/r,wy=cy+ncx*s+ncy*c;
 return {x:wx-w/2,y:wy-h/2,w,h,a:Number(orig.a)||0}}
/* Le trou qu'une porte perce : son rectangle, prolongé sur son petit côté de chaque côté
   jusqu'à ce que la matière s'arrête — et au plus de sa propre épaisseur : si l'on ne
   ressort pas dans cette limite, c'est un gros bloc et non un mur. Le tout dans le
   repère de la porte, donc valable de biais comme droit. Renvoie les quatre coins. */
function trouPorte(d,map){if(!d||!(d.w>0&&d.h>0))return null;
 const f=doorFrame(d,map&&map.ratio),polys=matiereDe(map);
 const large=f.hw>=f.hh,demi=large?f.hh:f.hw,autre=large?f.hw:f.hh,n=12;
 // L'axe court, celui qu'on prolonge, et l'axe long, celui qu'on garde.
 const kx=large?f.vx:f.ux,ky=large?f.vy:f.uy,lx=large?f.ux:f.vx,ly=large?f.uy:f.vy;
 const dedans=(x,y)=>polys.some(p=>polygoneContient(p,[x/f.r,y]));
 const sonde=sens=>{if(!polys.length)return 0;
  for(let k=1;k<=n;k++){const s=demi*2*k/n;
   if(!dedans(f.cx+kx*sens*(demi+s),f.cy+ky*sens*(demi+s)))return s}
  return 0};
 const lo=-(demi+sonde(-1)),hi=demi+sonde(1);
 const pt=(k,o)=>[(f.cx+kx*k+lx*o)/f.r,f.cy+ky*k+ly*o];
 return [pt(lo,-autre),pt(hi,-autre),pt(hi,autre),pt(lo,autre)]}
// Une porte close rebouche exactement le trou qu'elle avait percé, prolongement compris.
function doorBlocks(map){const l=(map&&map.doors||[]).filter(d=>d&&d.w>0&&d.h>0);
 return [...l.filter(d=>d.fenetre&&d.open).map(d=>trouPorte(d,map)),...l.filter(d=>!d.fenetre&&!d.open&&(porteCouvre(d)||!porteSurMatiere(d,map))).map(d=>doorPolygon(d,map.ratio))].filter(Boolean)}
/* v0.971 : une fenêtre ne se traverse jamais, et on ne tire pas à travers ; ouverte, elle laisse passer le regard et la lumière.
   Le regard et la lumière n'ont donc pour bouchons que les portes et les fenêtres closes. */
function doorBlocksVue(map){return (map&&map.doors||[]).filter(d=>d&&!d.fenetre&&!d.open&&d.w>0&&d.h>0&&(porteCouvre(d)||!porteSurMatiere(d,map))).map(d=>doorPolygon(d,map.ratio)).filter(Boolean)}
/* Géométrie effectivement opposée au regard et aux tirs : la matière percée de ses portes,
   puis chaque porte close. Dessin et calcul y puisent ensemble, donc l'ombre commence
   exactement là où le mur est peint. */
function wallShape(map){const polys=matiereDe(map);
 const trous=(map&&map.doors||[]).filter(d=>doorPierces(d)&&d.w>0&&d.h>0).map(d=>trouPorte(d,map)).filter(Boolean);
 let mp=versClip(polys);
 if(mp.length&&trous.length)mp=Clipper.difference(mp,...trous.map(t=>[[anneauFerme(t)]]));
 return {contours:depuisClip(mp).flatMap(p=>p.anneaux)}}
// Le mur tel qu'il se peint à la table : sans ce que ses portes closes recouvrent.
function murPeint(map,murs){const l=(map&&map.doors||[]).filter(porteCouvre);if(!l.length||!murs.contours.length)return murs;
 // Si la découpe échoue, le mur se peint entier : l'affichage de la table n'en dépend pas.
 try{return {contours:depuisClip(Clipper.difference(Clipper.xor(...murs.contours.map(c=>[anneauFerme(c)])),...l.map(d=>[anneauFerme(doorPolygon(d,map.ratio))]))).flatMap(p=>p.anneaux)}}catch(e){return murs}}
function obstaclesFrom(map){if(!map)return [];
 return [wallShape(map),...doorBlocks(map).map(t=>({contours:[t]}))]}
// Une porte se manœuvre au contact : son rectangle doit entrer dans le rayon du token.
function rectInReach(actor,rect,size,token){
 const cx=Math.max(rect.x,Math.min(actor.x,rect.x+rect.w));
 const cy=Math.max(rect.y,Math.min(actor.y,rect.y+rect.h));
 return tokenDistance(actor,{x:cx,y:cy},size)<=contactRadius(token)}
// La même portée pour une porte de biais : le point du polygone le plus proche, en pixels.
function polyInReach(actor,poly,size,token){if(!poly||poly.length<3)return false;
 if(pointInPolygon([actor.x,actor.y],poly))return true;
 const [ax,ay]=mapPoint(actor,size),pts=poly.map(q=>mapPoint({x:q[0],y:q[1]},size));
 let best=Infinity;
 for(let i=0,j=pts.length-1;i<pts.length;j=i++){const q=closestOnSegment([ax,ay],pts[j],pts[i]);
  best=Math.min(best,Math.hypot(ax-q[0],ay-q[1]))}
 return best<=contactRadius(token)}
// Répartit n combattants en grille dans la zone de départ, sans sortir de ses bords.
/* v1.064 : une zone nettement plus haute que large (à l'écran, selon le ratio largeur / hauteur de la carte) les met en file
   indienne, de haut en bas ; une zone à peu près carrée garde sa grille. */
function spreadInZone(n,zone,ratio){if(!zone||n<1)return [];
 const r=Number(ratio)>0?Number(ratio):16/9,enFile=zone.h>=1.5*zone.w*r;
 const cols=enFile?1:Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols),out=[];
 for(let i=0;i<n;i++){const c=i%cols,r=Math.floor(i/cols);
  out.push({x:zone.x+zone.w*(c+.5)/cols,y:zone.y+zone.h*(r+.5)/rows})}
 return out}
/* Brouillard de guerre : la zone vue depuis un héros est calculée exactement,
   sous forme de polygone. On tire un rayon vers chaque coin d'obstacle — et de
   part et d'autre, pour contourner l'angle — on garde la première rencontre, puis
   on relie les points par angle croissant. Le bord obtenu est une vraie droite :
   aucune grille, donc aucun escalier de pixels. */
// Distance à laquelle un rayon entre dans un rectangle, l'infini s'il le manque.
function rayHitsRect(ox,oy,dx,dy,r){let t0=0,t1=Infinity;
 if(dx>-1e-12&&dx<1e-12){if(ox<=r.x||ox>=r.x+r.w)return Infinity}
 else{let a=(r.x-ox)/dx,b=(r.x+r.w-ox)/dx;if(a>b){const t=a;a=b;b=t}
  if(a>t0)t0=a;if(b<t1)t1=b}
 if(dy>-1e-12&&dy<1e-12){if(oy<=r.y||oy>=r.y+r.h)return Infinity}
 else{let a=(r.y-oy)/dy,b=(r.y+r.h-oy)/dy;if(a>b){const t=a;a=b;b=t}
  if(a>t0)t0=a;if(b<t1)t1=b}
 return t1>=t0&&t1>=0?Math.max(t0,0):Infinity}
// Distance à laquelle un rayon quitte le cadre de la carte.
function rayLeavesBox(ox,oy,dx,dy,B){let t=Infinity;
 if(dx>1e-12)t=Math.min(t,(B.x+B.w-ox)/dx);else if(dx<-1e-12)t=Math.min(t,(B.x-ox)/dx);
 if(dy>1e-12)t=Math.min(t,(B.y+B.h-oy)/dy);else if(dy<-1e-12)t=Math.min(t,(B.y-oy)/dy);
 return t===Infinity?0:Math.max(0,t)}
// Distance à laquelle un rayon coupe un segment, l'infini s'il le manque.
function rayHitsSegment(ox,oy,dx,dy,a,b){
 const ex=b[0]-a[0],ey=b[1]-a[1],den=dx*ey-dy*ex;
 if(den>-1e-12&&den<1e-12)return Infinity;
 const t=((a[0]-ox)*ey-(a[1]-oy)*ex)/den;
 if(t<=0)return Infinity;
 const u=((a[0]-ox)*dy-(a[1]-oy)*dx)/den;
 return u>=0&&u<=1?t:Infinity}
function contourBox(c){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
 for(const p of c){if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];if(p[1]<y0)y0=p[1];if(p[1]>y1)y1=p[1]}
 return {x:x0,y:y0,w:x1-x0,h:y1-y0}}
/* ---------- L'index des murs : les arêtes par paquets, chaque paquet sous sa boîte ----------
   Un rayon ne testait un contour qu'après sa boîte englobante ; mais une matière d'un seul
   tenant — un long geste de pinceau, une carte fondue — n'est qu'un contour de mille
   arêtes, et sa boîte ne rejette rien : chaque rayon les parcourait toutes, et le
   brouillard prenait deux cents millisecondes par observateur. Les arêtes sont donc
   groupées par huit, et les groupes par huit, chacun sous sa boîte : un rayon n'ouvre que
   les paquets qu'il traverse, et n'ouvre plus rien dès qu'un mur est plus près que le
   paquet suivant. L'index est gardé tant que ce sont les mêmes formes. */
const INDEX_MURS=new WeakMap();
function boiteAretes(lot){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
 for(const [a,b] of lot)for(const p of [a,b]){if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];if(p[1]<y0)y0=p[1];if(p[1]>y1)y1=p[1]}
 // Un cheveu de marge : une feuille d'arêtes toutes verticales aurait une boîte sans largeur.
 return {x:x0-1e-7,y:y0-1e-7,w:x1-x0+2e-7,h:y1-y0+2e-7}}
function indexMurs(shapes){if(!Array.isArray(shapes))return {groupes:[]};
 let idx=INDEX_MURS.get(shapes);if(idx)return idx;
 const groupes=[];
 shapes.forEach((s,forme)=>{for(const c of contoursOf(s)){if(!c||c.length<3)continue;
  const aretes=[];for(let i=0,j=c.length-1;i<c.length;j=i++)aretes.push([c[j],c[i]]);
  for(let g=0;g<aretes.length;g+=64){const lot=aretes.slice(g,g+64),feuilles=[];
   for(let f=0;f<lot.length;f+=8){const petit=lot.slice(f,f+8);feuilles.push({box:boiteAretes(petit),aretes:petit})}
   groupes.push({forme,box:boiteAretes(lot),feuilles})}}});
 idx={groupes};INDEX_MURS.set(shapes,idx);return idx}
// Le premier mur qu'un rayon rencontre avant t, les formes exclues mises à part.
function rayonContre(idx,ox,oy,dx,dy,t,exclues){
 for(const g of idx.groupes){if((exclues&&exclues.has(g.forme))||rayHitsRect(ox,oy,dx,dy,g.box)>=t)continue;
  for(const f of g.feuilles){if(rayHitsRect(ox,oy,dx,dy,f.box)>=t)continue;
   for(const [a,b] of f.aretes){const u=rayHitsSegment(ox,oy,dx,dy,a,b);if(u<t)t=u}}}
 return t}
// Un héros poussé dans la matière verrait le noir : les formes qui le contiennent sont ignorées.
function formesAutour(o,shapes){const ex=new Set();
 (shapes||[]).forEach((s,i)=>{if(shapeContains(s,[o.x,o.y]))ex.add(i)});return ex}
/* Un observateur dont le centre tombe dans la matière — un socle collé au mur, une zone de départ qui
   mord sur la pierre — regarde depuis le point libre le plus proche, à trois unités au plus ; sans
   point libre, il ne voit rien. Écarter la forme entière, comme avant, lui ouvrait d'un coup toutes
   les salles d'un donjon d'un seul tenant, et révélait chaque adversaire de la carte. */
function pointLibre(o,shapes){const dedans=p=>(shapes||[]).some(s=>shapeContains(s,p));
 if(!dedans([o.x,o.y]))return o;
 for(let r=.25;r<=3;r+=.25)for(let k=0;k<24;k++){const a=k/24*Math.PI*2,p=[o.x+Math.cos(a)*r,o.y+Math.sin(a)*r];if(!dedans(p))return {...o,x:p[0],y:p[1]}}
 return null}
function visionPolygon(o,shapes,box){
 const libre=pointLibre(o,shapes);if(!libre)return [[o.x,o.y],[o.x+.01,o.y],[o.x,o.y+.01]];o=libre;
 const B=box||{x:0,y:0,w:100,h:100},exclues=new Set(),idx=indexMurs(shapes);
 const coins=[[B.x,B.y],[B.x+B.w,B.y],[B.x+B.w,B.y+B.h],[B.x,B.y+B.h]];
 (shapes||[]).forEach((s,i)=>{if(exclues.has(i))return;
  for(const c of contoursOf(s))if(c&&c.length>=3)for(const p of c)coins.push(p)});
 const E=2e-5,pts=[];
 for(const c of coins){const base=Math.atan2(c[1]-o.y,c[0]-o.x);
  for(const a of [base-E,base,base+E]){const dx=Math.cos(a),dy=Math.sin(a);
   const t=rayonContre(idx,o.x,o.y,dx,dy,rayLeavesBox(o.x,o.y,dx,dy,B),exclues);
   pts.push([a,o.x+t*dx,o.y+t*dy])}}
 pts.sort((p,q)=>p[0]-q[0]);
 return pts.map(p=>[p[1],p[2]])}
/* Le rayon de contact tel qu'on le voit : un disque, mais coupé par la matière — un mur
   arrête le bras comme il arrête le regard. On tire des rayons depuis le socle, chacun
   arrêté au premier obstacle ou à la portée, la plus courte des deux.
   Les directions sont données en pour cent de carte pour un pas d'un pixel d'écran, si
   bien que « t » se compte en pixels : le disque reste rond à l'écran, même sur une carte
   qui n'est pas carrée. */
function reachPolygon(o,shapes,rayon,largeur,hauteur,pas){
 const n=Math.max(24,Math.min(360,pas||72)),pts=[];
 if(!(rayon>0)||!(largeur>0)||!(hauteur>0))return pts;
 const exclues=formesAutour(o,shapes),idx=indexMurs(shapes);
 for(let i=0;i<n;i++){const a=i/n*Math.PI*2;
  const dx=Math.cos(a)*100/largeur,dy=Math.sin(a)*100/hauteur;
  pts.push((t=>[o.x+t*dx,o.y+t*dy])(rayonContre(idx,o.x,o.y,dx,dy,rayon,exclues)))}
 return pts}
// Un socle est vu dès qu'il mord sur la zone éclairée, pas seulement par son centre.
/* v1.159 : chaque polygone garde son rectangle englobant ; un disque qui en est loin ne le touche pas, sans parcourir ses bords.
   Le rectangle se refait si le polygone change de longueur. */
const boitesPoly=new WeakMap();
function boitePoly(poly){let b=boitesPoly.get(poly);if(b&&b.n===poly.length)return b;let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const q of poly){if(q[0]<x0)x0=q[0];if(q[0]>x1)x1=q[0];if(q[1]<y0)y0=q[1];if(q[1]>y1)y1=q[1]}b={n:poly.length,x0,y0,x1,y1};boitesPoly.set(poly,b);return b}
function polyTouchesDisc(poly,c,r){if(!poly||poly.length<3)return false;
 {const b=boitePoly(poly);if(c[0]+r<b.x0||c[0]-r>b.x1||c[1]+r<b.y0||c[1]-r>b.y1)return false}
 /* v1.159 : un seul tour des bords, sans tableau intermédiaire — dedans (parité des croisements) ou un bord à moins de r ; mêmes
    calculs que pointInPolygon et closestOnSegment. */
 const cx=c[0],cy=c[1],r2=r*r;let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){const xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1];
  if((yi>cy)!==(yj>cy)&&cx<(xj-xi)*(cy-yi)/(yj-yi)+xi)inside=!inside;
  const dx=xi-xj,dy=yi-yj,l2=dx*dx+dy*dy,t=l2?Math.max(0,Math.min(1,((cx-xj)*dx+(cy-yj)*dy)/l2)):0,ex=xj+t*dx-cx,ey=yj+t*dy-cy;
  if(ex*ex+ey*ey<=r2)return true}
 return inside}
// Aire d'un polygone : sert à comparer une vision à celle d'une carte dégagée.
function polygonArea(poly){let a=0;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++)a+=(poly[j][0]+poly[i][0])*(poly[j][1]-poly[i][1]);
 return Math.abs(a/2)}
/* Mémoire d'exploration : une grille de bits, remplie par balayage du polygone vu.
   Elle survit à la partie, donc elle voyage compressée en base64. */
// Renvoie le nombre de cellules nouvellement marquées : de quoi savoir si la mémoire a bougé.
function fillPolygonGrid(grid,cols,rows,poly){let neuf=0;
 if(!poly||poly.length<3)return neuf;
 for(let j=0;j<rows;j++){const y=(j+.5)/rows*100,xs=[];
  for(let i=0,k=poly.length-1;i<poly.length;k=i++){const a=poly[k],b=poly[i];
   if((a[1]>y)!==(b[1]>y))xs.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]))}
  xs.sort((u,v)=>u-v);
  for(let t=0;t+1<xs.length;t+=2){
   const i0=Math.max(0,Math.ceil(xs[t]/100*cols-.5)),i1=Math.min(cols-1,Math.floor(xs[t+1]/100*cols-.5));
   for(let i=i0;i<=i1;i++){const k=j*cols+i;if(!grid[k]){grid[k]=1;neuf++}}}}
 return neuf}
// La même chose, avec un juge par case : seules les cases qu'il accepte entrent dans la grille.
function fillPolygonGridSi(grid,cols,rows,poly,ok){let neuf=0;
 if(!poly||poly.length<3)return neuf;
 for(let j=0;j<rows;j++){const y=(j+.5)/rows*100,xs=[];
  for(let i=0,k=poly.length-1;i<poly.length;k=i++){const a=poly[k],b=poly[i];
   if((a[1]>y)!==(b[1]>y))xs.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]))}
  xs.sort((u,v)=>u-v);
  for(let t=0;t+1<xs.length;t+=2){
   const i0=Math.max(0,Math.ceil(xs[t]/100*cols-.5)),i1=Math.min(cols-1,Math.floor(xs[t+1]/100*cols-.5));
   for(let i=i0;i<=i1;i++){const k=j*cols+i;if(!grid[k]&&ok(i,j)){grid[k]=1;neuf++}}}}
 return neuf}
function maskChars(n){return Math.ceil(Math.ceil(n/8)/3)*4}
function packMask(grid,n){let s='';
 for(let i=0;i<n;i+=8){let b=0;for(let k=0;k<8&&i+k<n;k++)if(grid[i+k])b|=1<<k;s+=String.fromCharCode(b)}
 return btoa(s)}
function unpackMask(str,n){const out=new Uint8Array(n),s=atob(str);
 for(let i=0;i<n;i++)if(s.charCodeAt(i>>3)&(1<<(i&7)))out[i]=1;
 return out}
/* La mémoire d'exploration est une grille : quand la finesse du brouillard change,
   on la ré-échantillonne au lieu de la jeter — les joueurs gardent ce qu'ils ont vu. */
function regridMask(seen,fromW,fromH,toW,toH){const out=new Uint8Array(toW*toH);
 for(let j=0;j<toH;j++){const sj=Math.min(fromH-1,Math.floor((j+.5)/toH*fromH));
  for(let i=0;i<toW;i++){const si=Math.min(fromW-1,Math.floor((i+.5)/toW*fromW));
   if(seen[sj*fromW+si]==='1')out[j*toW+i]=1}}
 return out}
/* Test de compétence. Le chiffre d'une compétence est un bonus, pas un nombre de dés :
   on lance 1 dé plus ce bonus. Chaque 4+ est une réussite ; chaque 6 relance un dé de
   plus, qui compte à son tour et peut relancer lui aussi. Le plafond arrête une série
   qui s'emballe — elle est finie avec probabilité 1, mais pas bornée. */
function skillRoll(bonus,roll,plafond=1000){const des=[];let reussites=0,reste=1+Math.max(0,Math.trunc(bonus)||0);
 while(reste>0&&des.length<plafond){reste--;const v=roll();des.push(v);if(v>=4)reussites++;if(v===6)reste++}
 return {des,reussites,reste}}
/* Les états d'un combattant. Il en porte plusieurs à la fois, dans l'ordre où on les
   pose : le dernier venu se range à gauche des précédents sur le socle. Poser un état
   déjà porté ne le double pas, et le lever quand il est absent ne fait rien. */
function statesOf(a){return Array.isArray(a&&a.states)?a.states:[]}
function hasState(a,etat){return statesOf(a).includes(etat)}
function setState(a,etat,pose){const reste=statesOf(a).filter(x=>x!==etat);
 a.states=pose?[...reste,etat]:reste;
 // v0.889 : qui s'endort tombe Au sol.
 if(pose&&etat==='Sommeil'&&!a.states.includes('Au sol'))a.states=[...a.states,'Au sol'];
 // Un état qui s'en va emporte son compte : il ne doit pas revenir chargé de ses crans.
 if(!pose&&a){if(etat==='Saignée')a.bleed=0;else if(a.cumuls)delete a.cumuls[etat]}
 return a.states}
/* Les états et ce qu'ils empêchent ou déclenchent. Tout ce qui se calcule vit ici ;
   l'interface ne fait que déclencher au bon moment et raconter. */
const ONDE_EXCLUS=['Blindage','Invisible','Onde','Vie','Coma','Furie','Rage'];
function frozenSolid(a){return hasState(a,'Gel')||hasState(a,'Au sol')}
function blinded(a){return hasState(a,'Aveugle')}
/* Furie s'empile aussi : chaque cran donne +1 aux dégâts du combattant. Quatre autres états s'empilent : chaque aggravation vaut un cran, et à zéro l'état s'en va.
   Leur effet joue autant de fois qu'ils portent de crans — trois crans de Feu, trois dés
   de brûlure. La saignée garde le champ qui était le sien avant les autres : les parties
   déjà enregistrées le portent, et tout ce qui s'appuie dessus continue de le lire. Les
   trois autres logent ensemble dans « cumuls ». */
// La Rage du Destructeur (v0.783) s'empile comme la Furie : chaque cran, +1 aux dégâts.
// v0.904 : le Gel se cumule ; la Corruption aussi.
const ETATS_CUMULES=['Saignée','Feu','Foudre','Poison','Furie','Rage','Gel','Corruption'];
function cumulable(etat){return ETATS_CUMULES.includes(etat)}
function compteEtat(a,etat){if(!hasState(a,etat))return 0;
 if(!cumulable(etat))return 1;
 const v=etat==='Saignée'?(a&&a.bleed):(a&&a.cumuls&&a.cumuls[etat]);
 return Math.max(1,Math.trunc(v)||1)}
function ajouteEtat(a,etat,n){if(!a||!cumulable(etat))return 0;
 const v=Math.max(0,Math.min(99,compteEtat(a,etat)+Math.trunc(n)));
 if(etat==='Saignée')a.bleed=v;
 else{const c=a.cumuls||(a.cumuls={});if(v>0)c[etat]=v;else delete c[etat]}
 setState(a,etat,v>0);return v}
function bleedOf(a){return compteEtat(a,'Saignée')}
function addBleed(a,n){return ajouteEtat(a,'Saignée',n)}
/* Poser sur un combattant l'affliction qu'on vient de lui infliger, d'une arme ou de la
   main du MJ. L'Onde est un bouclier : elle absorbe celle qui arrive et se consume, d'où
   qu'elle vienne. Les états empilables prennent un cran de plus, les autres se posent une
   fois et y restent. Trois réponses, pour que le journal ne raconte que ce qui est
   arrivé : vrai si l'état est posé, « onde » s'il a été absorbé, faux s'il était déjà là. */
function infligeEtat(a,etat){if(!a||!etat)return false;
 if(!ONDE_EXCLUS.includes(etat)&&hasState(a,'Onde')){setState(a,'Onde',false);return 'onde'}
 if(cumulable(etat)){ajouteEtat(a,etat,1);return true}
 if(hasState(a,etat))return false;
 setState(a,etat,true);return true}
/* Les talents dont l'effet est écrit dans le code. Un talent créé à la main dans l'onglet
   Talents s'y reconnaît à son nom réduit — sans accents, sans casse, sans ponctuation —
   de sorte qu'il n'a aucun identifiant particulier à porter : « Lamevent », « lame-vent »
   ou « LAMEVENT » trouvent le même effet. Ce que le code sait faire est déclaré ici ; ce
   qu'il en fait à l'écran vit dans la table de jeu. */
function cleTalent(nom){return String(nom||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 .toLowerCase().replace(/[^a-z0-9]/g,'')}
/* La mécanique qu'un nom désigne : sa clé — « lamevent », « gardien » — ou le nom même de
   l'effet, tel que la bibliothèque l'écrit. Un talent appelé « Orbes de feu » ou « Orbes
   mystiques » se câblait jusque-là sur rien : leurs clés sont « orbesfeu » et « orbes »,
   que leurs noms ne donnent pas. Chaîne vide si aucun effet ne répond à ce nom. */
function effetParNom(nom){const k=cleTalent(nom);if(!k)return '';
 if(TALENTS_CODES[k])return k;
 const c=Object.values(TALENTS_CODES).find(x=>cleTalent(x.nom)===k)||Object.values(TALENTS_CODES).find(x=>(x.anciens||[]).some(a=>cleTalent(a)===k));return c?c.cle:''}
/* Chaque effet sait se dire en une phrase, avec ses parties réglables en gras : c'est
   ainsi qu'on le lit dans la bibliothèque comme sur la fiche du talent, et qu'on voit d'un
   coup ce qu'un réglage change. Le texte est bâti par le moteur, donc il ne peut pas
   mentir sur ce qu'il fera. */
/* Les états qu'un effet peut poser. Le coma n'en est pas : c'est ce qui arrive à zéro
   point de vie. La liste complète, avec « Aucun » et « Coma », vit dans la table de jeu —
   elle y sert le menu du clic droit, qui n'a pas le même office. */
// Les huit compétences, dans l'ordre des fiches : la table les nomme depuis le moteur.
const COMPETENCES=['Agilité','Force','Mysticisme','Perception','Robustesse','Ruse','Savoir','Technique'];
const ETATS_JEU=['Au sol','Aveugle','Blindage','Ciblage','Faille','Feu','Foudre','Furie','Gel',
 'Invisible','Onde','Poison','Saignée','Vie','Affaibli','Rage','Sommeil','Nécrose','Corruption','Surpris','Charme','Caché','Entravé','Tangible','Immobilisé'];
// v1.018 : Esquive x+ — sur un d6 de x ou plus, le combattant ignore tout d'une attaque ; 0, il n'esquive pas. L'ancienne case cochée vaut 6+.
function esquiveDe(o){const v=o&&o.esquive;if(v===true)return 6;const n=Math.trunc(Number(v));return n>=2&&n<=6?n:0}
const CHOIX_ETAT=[['','— aucun —'],...ETATS_JEU.map(e=>[e,e])];
// Les dés qu'une amélioration « Ajustement » peut ajouter, sous le nom que les accolades d'un texte lisent ({blanc}).
const DES_AJUSTE=[['white','blanc'],['bone','beige'],['red','rouge'],['blue','bleu'],['black','noir'],['yellow','jaune'],['purple','violet']];
// Les réglages de Dominateur, bornés : l'état visé, x, et les dés de xdx.
function dominateurDe(p){const n=(v,a,b,d)=>Math.max(a,Math.min(b,Math.trunc(Number(v))||d));
 return {mode:(p&&p.mode)||'sansechec',etat:(p&&p.etat)||'Au sol',x:n(p&&p.x,1,20,1),nb:n(p&&p.nb,1,9,1),faces:[4,6,8,10,12,20].includes(Math.trunc(Number(p&&p.faces)))?Math.trunc(Number(p.faces)):6}}
/* Ce que blessent Dévorant, Épines et Éclaboussure : le bonus de dégâts du porteur, ce bonus + x, son double,
   ou x dégâts tout court. */
const PARAMS_MONTANT=[{cle:'montant',nom:'Dégâts',type:'choix',defaut:'bonus',options:[['bonus','son bonus de dégâts'],['plus','son bonus de dégâts + x'],['double','le double de son bonus de dégâts'],['fixe','x dégâts']]},
 {cle:'x',nom:'x',type:'nombre',defaut:1,min:1,max:20}];
function phraseMontant(p){const x=Math.max(1,Math.min(20,Math.trunc(Number(p&&p.x))||1)),m=(p&&p.montant)||'bonus';
 return m==='plus'?'<b>son bonus de dégâts + '+x+'</b>':m==='double'?'<b>le double de son bonus de dégâts</b>':m==='fixe'?'<b>'+x+' dégât'+(x>1?'s':'')+'</b>':'<b>son bonus de dégâts</b>'}
// Ce que le Prédateur des Ombres ajoute : en mots, et en nombre pour un combattant donné (ses dés se lancent à part).
const CARACS_PREDATEUR={niveau:'son Niveau',vie:'sa VIE',endu:'son ENDU',pv:'ses PV maximum',def:'sa DEF',degats:'son bonus de dégâts'};
function predateurDe(p){const n=(v,a,b,d)=>Math.max(a,Math.min(b,Math.trunc(Number(v))||d));
 const forme=p&&(p.forme==='des'||CARACS_PREDATEUR[p.forme])?p.forme:'fixe';
 return {forme,x:n(p&&p.x,1,20,1),nb:n(p&&p.nb,1,9,1),faces:[4,6,8,10,12,20].includes(Math.trunc(Number(p&&p.faces)))?Math.trunc(Number(p.faces)):6}}
function phrasePredateur(p){const d=predateurDe(p);
 return d.forme==='des'?'<b>'+d.nb+'d'+d.faces+'</b>':d.forme==='fixe'?'<b>'+d.x+'</b>':'<b>'+CARACS_PREDATEUR[d.forme]+'</b>'}
// Le nombre que ces mots valent, le bonus de dégâts du porteur donné.
function montantDegats(p,bonus){const x=Math.max(1,Math.min(20,Math.trunc(Number(p&&p.x))||1)),b=Math.max(0,Math.trunc(Number(bonus))||0),m=(p&&p.montant)||'bonus';
 return m==='plus'?b+x:m==='double'?2*b:m==='fixe'?x:b}
// Péril : les dégâts d'un porteur sous son seuil de PV, doublés ou divisés par deux (arrondis au-dessus).
function degatsPeril(n,a,p){if(!a||!(Number(a.max)>0))return n;const s=Math.max(5,Math.min(95,Math.trunc(Number(p&&p.seuil))||50));
 if(Number(a.hp)/Number(a.max)*100>=s)return n;return p&&p.effet==='moitie'?Math.ceil(n/2):n*2}
/* Les dés qu'un orbe peut lancer : ceux de l'attaque, moins le dé de Soin, qui ne frappe pas. */
const DES_ORBE=[['white','Simple'],['bone','Léger'],['red','Lourd'],['blue','Mystique'],['black','Mortel'],['yellow','Phase'],['purple','Poison']];
const TALENTS_CODES={lamevent:{cle:'lamevent',nom:'Coupure',anciens:['Lamevent','Ombrelame'],type:'mait',bouton:'⚡ Coupure',
 aide:'Automatique, une fois par tour : un mouvement (PM) qui s’arrête au contact d’un adversaire rejoint ce tour lui inflige ton bonus de dégâts.',
 params:[{cle:'bonus',nom:'Dégâts en plus du bonus',type:'nombre',defaut:0,min:0,max:99},
  {cle:'etat',nom:'État infligé',type:'choix',defaut:'',options:CHOIX_ETAT},
  {cle:'mode',nom:'Cet état vient',type:'choix',defaut:'plus',
   options:[['plus','en plus des dégâts'],['place','à la place des dégâts']]}],
 phrase(p){const q=p&&p.cibles,b=(p&&p.bonus)|0,e=p&&p.etat,place=e&&(p&&p.mode)==='place';
  const qui=q==='tous'?'<b>tous les adversaires</b> au contact'
   :'<b>'+(q==='2'?'deux':'un')+'</b> adversaire'+(q==='2'?'s':'')+' au contact';
  if(place)return 'En terminant un mouvement, le porteur inflige <b>'+e+'</b> à '+qui
   +', <b>sans dégâts</b>.';
  return 'En terminant un mouvement, le porteur inflige son <b>bonus de dégâts'
   +(b?' + '+b:'')+'</b>'+(e?' et <b>'+e+'</b>':'')+' à '+qui+'.'}},
 /* Rebond : une action. Le porteur attaque ; s'il tue la cible, il gagne 1 point de Mouvement. */
 rebond:{cle:'rebond',nom:'Rebond',type:'act',bouton:'⚔ Rebond',attaque:true,
  aide:'Action : le porteur effectue une attaque ; s’il tue la cible, il gagne 1 point de Mouvement.',
  params:[],phrase(){return 'Le porteur effectue <b>une attaque</b>. S’il <b>tue la cible</b>, il gagne <b>1 point de Mouvement</b>.'}},
 /* Revanche : une réaction, gratuite. Après l'échec d'un adversaire, le porteur le rejoint au contact
    d'un Mouvement qui ne coûte rien. */
 revanche:{cle:'revanche',nom:'Revanche',type:'reac',bouton:'↯ Revanche',gratuit:true,
  aide:'Réaction : après l’échec d’un adversaire, le porteur effectue un Mouvement gratuit jusqu’à son contact.',
  params:[],phrase(){return 'Après qu’un adversaire réalise <b>un échec</b>, le porteur effectue <b>un Mouvement gratuit</b> jusqu’à son contact.'}},
 /* v0.851 — Le Mécaniste. La Cellule à Plasma : 2 dés de Plasma, rechargés à chaque tour ; ses améliorations. */
 cellule:{cle:'cellule',nom:'Cellule à Plasma',type:'mait',
  aide:'Maîtrise : le porteur dispose de 2 dés de Plasma pour alimenter ses Inventions. Un dé de Plasma qui fait 1 provoque un Incident.',
  params:[],phrase(){return 'Vous disposez de <b>2 dés de Plasma</b> pour alimenter vos Inventions. Si un dé de Plasma fait <b>1</b>, <b>Incident</b>.'}},
 // v1.340 : Régénération — 1 dé de Plasma revient dans la Cellule au début de chaque tour.
 celluleregen:{cle:'celluleregen',nom:'Cellule à Plasma — Régénération',court:'Régénération',type:'ame',
  aide:'Amélioration de Cellule à Plasma : le porteur régénère 1 dé de Plasma au début de chaque tour.',params:[],phrase(){return 'Vous régénérez <b>1 dé de Plasma</b> au début de chaque tour.'}},
 grandecellule:{cle:'grandecellule',nom:'Cellule à Plasma — Grande Cellule',court:'Grande Cellule',type:'ame',
  aide:'Amélioration de la Cellule à Plasma : 3 dés de Plasma.',params:[],phrase(){return 'Vous disposez de <b>3 dés de Plasma</b>.'}},
 condensateur:{cle:'condensateur',nom:'Cellule à Plasma — Condensateur',court:'Condensateur',type:'ame',
  aide:'Amélioration de la Cellule à Plasma : chaque dé de Plasma ajoute +1 à son résultat ; l’Incident se vérifie avant.',params:[],phrase(){return 'Chaque dé de Plasma ajoute <b>+1</b> à son résultat (l’Incident se vérifie avant le bonus).'}},
 valvesecours:{cle:'valvesecours',nom:'Cellule à Plasma — Valve de Secours',court:'Valve de Secours',type:'ame',
  aide:'Amélioration de la Cellule à Plasma : après un Incident, le porteur recharge 1 Plasma.',params:[],phrase(){return 'Après un <b>Incident</b>, vous rechargez <b>1 Plasma</b>.'}},
 /* v0.852 — Les Inventions du Mécaniste. Gantelets-Tonnerre : fabriqués et équipés au premier usage, ils frappent ensuite, Plasma
    compris, et la cible subit Foudre ; Incident : le porteur subit Foudre et les Gantelets sont hors service. Clé à Molette : une
    Attaque au contact qui recharge 1 Plasma ; tous, ou une Invention réparée, avec ses améliorations. */
 gantelets:{cle:'gantelets',nom:'Gantelets-Tonnerre',type:'act',bouton:'Gantelets-Tonnerre',attaque:true,invention:'gantelets',
  aide:'Action, Invention : le porteur fabrique et équipe des Gantelets-Tonnerre (1 dé Bleu, plus le bonus de dégâts), puis effectue une Attaque au contact, plus la somme des dés de Plasma ; la cible subit Foudre. Incident : le porteur subit Foudre et les Gantelets sont hors service pour le combat.',
  params:[],phrase(){return 'Vous fabriquez et équipez des <b>Gantelets-Tonnerre</b> (dégâts 1 dé Bleu, plus le bonus de dégâts). Vous effectuez <b>1 Attaque</b> au contact, plus la somme des dés de Plasma ; la cible subit <b>Foudre</b>. <b>Incident</b> : vous subissez aussi Foudre et l’Invention est hors service pour le reste du combat.'}},
 /* v0.861 — Améliorations des Gantelets-Tonnerre : un dé Bleu de plus, plus d'Incident, deux Gantelets, un dans chaque main. */
 ganteletsbleu:{cle:'ganteletsbleu',nom:'Gantelets-Tonnerre — Dé Bleu',court:'Dé Bleu',type:'ame',
  aide:'Amélioration de Gantelets-Tonnerre : +1 dé Bleu aux dégâts.',params:[],phrase(){return '<b>+1 dé Bleu</b> aux dégâts.'}},
 ganteletssur:{cle:'ganteletssur',nom:'Gantelets-Tonnerre — Sans Incident',court:'Sans Incident',type:'ame',
  aide:'Amélioration de Gantelets-Tonnerre : les Gantelets ne font plus d’Incident.',params:[],phrase(){return 'Les Gantelets-Tonnerre ne font plus d’<b>Incident</b>.'}},
 ganteletsdeux:{cle:'ganteletsdeux',nom:'Gantelets-Tonnerre — Paire',court:'Paire',type:'ame',
  aide:'Amélioration de Gantelets-Tonnerre : le porteur fabrique 2 Gantelets-Tonnerre, 1 dans chaque main.',params:[],phrase(){return 'Vous fabriquez <b>2 Gantelets-Tonnerre</b>, 1 dans chaque main.'}},
 /* v1.337 — Mécaniste. Pistolet à Rivet : Action bonus, 3 dés d'Os à distance (le Plasma s'y ajoute si le talent l'accepte) ;
    améliorations : Foudre ; 1 Plasma rechargé. Diagnostic : Action bonus, 1 Information sur un adversaire visible, comme 1 réussite
    d'Analyse ; améliorations : 2 Informations ; 1 dé rouge et Foudre à la cible. Armure Prototype : passif, DEF +1 par Plasma tenu ;
    améliorations : +2 Dégâts par Plasma ; {vert} de soin par Plasma à la fin du tour. */
 pistoletrivet:{cle:'pistoletrivet',nom:'Pistolet à Rivet',type:'abon',bouton:'Pistolet à Rivet',attaque:true,
  aide:'Action bonus : le porteur inflige 3 dés d’Os de dégâts à distance à un adversaire, plus la somme des dés de Plasma posés.',
  params:[],phrase(){return 'Vous infligez <b>3 dés d’Os</b> de dégâts <b>à distance</b> à un adversaire.'}},
 pistoletfoudre:{cle:'pistoletfoudre',nom:'Pistolet à Rivet — Foudre',court:'Foudre',type:'ame',
  aide:'Amélioration de Pistolet à Rivet : la cible touchée subit Foudre.',params:[],phrase(){return 'Le <b>Pistolet à Rivet</b> inflige <b>Foudre</b>.'}},
 pistoletrecharge:{cle:'pistoletrecharge',nom:'Pistolet à Rivet — Recharge',court:'Recharge',type:'ame',
  aide:'Amélioration de Pistolet à Rivet : si le tir inflige des dégâts, le porteur recharge 1 dé de Plasma.',params:[],phrase(){return 'Si vous infligez des <b>dégâts</b>, vous rechargez <b>1 dé de Plasma</b>.'}},
 diagnostic:{cle:'diagnostic',nom:'Diagnostic',type:'abon',bouton:'Diagnostic',
  aide:'Action bonus : le porteur obtient 1 Information sur un adversaire visible, comme avec 1 réussite d’Analyse.',
  params:[],phrase(){return 'Vous obtenez <b>1 Information</b> sur un adversaire visible, comme avec 1 réussite d’<b>Analyse</b>.'}},
 diagnosticdeux:{cle:'diagnosticdeux',nom:'Diagnostic — 2 Informations',court:'2 Informations',type:'ame',
  aide:'Amélioration de Diagnostic : 2 Informations.',params:[],phrase(){return 'Vous obtenez <b>2 Informations</b>.'}},
 diagnosticfoudre:{cle:'diagnosticfoudre',nom:'Diagnostic — Décharge',court:'Décharge',type:'ame',
  aide:'Amélioration de Diagnostic : la cible subit 1 dé rouge de dégâts et Foudre.',params:[],phrase(){return 'Vous infligez <b>1 dé rouge</b> de dégâts et <b>Foudre</b> à la cible.'}},
 armureprototype:{cle:'armureprototype',nom:'Armure Prototype',type:'pass',
  aide:'Passif : la DEF du porteur augmente de +1 par Plasma en sa possession.',params:[],phrase(){return 'Votre <b>DEF</b> augmente de <b>+1</b> par <b>Plasma</b> en votre possession.'}},
 armureprotodegats:{cle:'armureprotodegats',nom:'Armure Prototype — Dégâts',court:'Dégâts',type:'ame',
  aide:'Amélioration d’Armure Prototype : +2 Dégâts par Plasma en sa possession.',params:[],phrase(){return '<b>+2 Dégâts</b> par <b>Plasma</b> en votre possession.'}},
 armureprotosoin:{cle:'armureprotosoin',nom:'Armure Prototype — Réparation',court:'Réparation',type:'ame',
  aide:'Amélioration d’Armure Prototype : à la fin du tour, le porteur se soigne d’1 dé vert par Plasma en sa possession.',params:[],phrase(){return 'Vous vous soignez de <b>1 dé vert</b> par <b>Plasma</b> en votre possession à la fin du tour.'}},
 clemolette:{cle:'clemolette',nom:'Clé à Molette',type:'act',bouton:'Clé à Molette',attaque:true,
  aide:'Action : le porteur effectue une Attaque au contact, puis recharge 1 Plasma.',
  params:[],phrase(){return 'Vous effectuez <b>1 Attaque</b> au contact. Vous rechargez <b>1 Plasma</b>.'}},
 // v1.340 : Clé à Molette devient une Action bonus.
 clemolettebonus:{cle:'clemolettebonus',nom:'Clé à Molette — Action bonus',court:'Action bonus',type:'ame',
  aide:'Amélioration de Clé à Molette : elle devient une Action bonus, une fois par tour.',params:[],phrase(){return '<b>Clé à Molette</b> devient une <b>Action bonus</b>.'}},
 clemolettetout:{cle:'clemolettetout',nom:'Clé à Molette — Recharge complète',court:'Recharge complète',type:'ame',
  aide:'Amélioration de Clé à Molette : le porteur recharge tous ses Plasma.',params:[],phrase(){return 'Vous rechargez <b>tous les Plasma</b>.'}},
 clemolettereparer:{cle:'clemolettereparer',nom:'Clé à Molette — Réparation',court:'Réparation',type:'ame',
  aide:'Amélioration de Clé à Molette : le porteur répare 1 Invention hors service.',params:[],phrase(){return 'Vous réparez <b>1 Invention</b> hors service.'}},
 /* v0.881 — Stimulant : une Action du Mécaniste qui soigne un allié au contact d'1 dé vert, plus le Plasma ; Incident, l'allié subit
    le total en dégâts. Améliorations : le porteur se soigne aussi (et subit aussi l'Incident), l'allié reçoit Onde, 1 Plasma revient. */
 stimulant:{cle:'stimulant',nom:'Stimulant',type:'act',bouton:'Stimulant',
  aide:'Action : le porteur soigne un allié au contact d’1 dé vert, plus la somme des dés de Plasma. Incident : l’allié subit ce total en dégâts au lieu d’être soigné.',
  params:[],phrase(){return 'Vous soignez un <b>allié au contact</b> de <b>1 dé vert</b>.'}},
 stimulantsoi:{cle:'stimulantsoi',nom:'Stimulant — Vous aussi',court:'Vous aussi',type:'ame',
  aide:'Amélioration de Stimulant : le porteur se soigne aussi du même total ; lors d’un Incident, il en subit aussi les dégâts.',params:[],phrase(){return 'Vous soigne également.'}},
 stimulantonde:{cle:'stimulantonde',nom:'Stimulant — Onde',court:'Onde',type:'ame',
  aide:'Amélioration de Stimulant : l’allié soigné reçoit Onde.',params:[],phrase(){return 'L’allié ciblé reçoit <b>Onde</b>.'}},
 stimulantplasma:{cle:'stimulantplasma',nom:'Stimulant — Recharge',court:'Recharge',type:'ame',
  aide:'Amélioration de Stimulant : avec des dés de Plasma et sans Incident, le porteur récupère 1 Plasma.',params:[],phrase(){return 'Vous récupérez <b>1 Plasma</b> si tout se passe sans <b>Incident</b>.'}},
 /* v0.844 — Vengeance : une réaction du Destructeur, gratuite. Blessé par un adversaire au contact, le porteur lui rend une Attaque gratuite. */
 vengeance:{cle:'vengeance',nom:'Vengeance',type:'reac',bouton:'⚔ Vengeance',gratuit:true,
  aide:'Réaction : après qu’un adversaire au contact inflige des dégâts au porteur, celui-ci effectue une Attaque gratuite contre lui.',
  params:[],phrase(){return 'Après qu’un <b>adversaire au contact</b> vous inflige des <b>dégâts</b>, vous effectuez une <b>Attaque gratuite</b> contre ce dernier.'}},
 /* Traction : une réaction, gratuite. Blessé par une attaque à distance, le porteur rejoint le tireur. */
 /* v1.332 — Repli : une réaction. Après les dégâts d'une attaque au contact, le porteur gagne 1 PM Bonus. Améliorations : contre les
    attaques à distance aussi ; un allié au contact de l'adversaire l'attaque gratuitement ; 1 dé violet de dégâts à l'adversaire. */
 repli:{cle:'repli',nom:'Repli',type:'reac',bouton:'↶ Repli',gratuit:true,
  aide:'Réaction : après avoir subi les dégâts d’une attaque au contact, le porteur gagne 1 PM.',
  params:[],phrase(){return 'Après avoir subi les dégâts d’une <b>attaque au contact</b>, le porteur gagne <b>1 PM</b>.'}},
 repliadistance:{cle:'repliadistance',nom:'Repli — à distance',court:'à distance',type:'ame',
  aide:'Amélioration de Repli : il s’ouvre aussi après les dégâts d’une attaque à distance.',
  params:[],phrase(){return 'Le porteur effectue <b>Repli</b> contre les <b>attaques à distance</b> également.'}},
 repliallie:{cle:'repliallie',nom:'Repli — allié',court:'allié',type:'ame',
  aide:'Amélioration de Repli : un allié au contact de l’adversaire l’attaque aussitôt, gratuitement.',
  params:[],phrase(){return 'Un <b>allié au contact</b> de l’adversaire effectue une <b>attaque gratuite</b> contre lui.'}},
 repliviolet:{cle:'repliviolet',nom:'Repli — dé violet',court:'dé violet',type:'ame',
  aide:'Amélioration de Repli : le porteur inflige 1 dé violet de dégâts à l’adversaire.',
  params:[],phrase(){return 'Le porteur inflige <b>1 dé violet</b> de dégâts à l’adversaire.'}},
 traction:{cle:'traction',nom:'Traction',type:'reac',bouton:'⇢ Traction',gratuit:true,
  aide:'Réaction : après avoir subi les dégâts d’une attaque à distance, le porteur effectue un Mouvement gratuit jusqu’au contact du tireur.',
  params:[],phrase(){return 'Après avoir subi les dégâts d’une <b>attaque à distance</b>, le porteur effectue <b>un Mouvement gratuit</b> jusqu’au contact de l’adversaire.'}},
 /* Rapide : un passif. Un point de Mouvement en plus, au premier tour du combat ou à chaque tour. Désactivé : retiré de la
    bibliothèque, il ne donne plus rien à la table. */
 rapide:{cle:'rapide',nom:'Rapide',type:'pass',retire:true,
  aide:'Passif : le porteur gagne 1 point de Mouvement supplémentaire au premier tour de combat, ou au début de chaque tour.',
  params:[{cle:'quand',nom:'Quand',type:'choix',defaut:'premier',options:[['premier','au premier tour de combat'],['chaque','au début de chaque tour']]}],
  phrase(p){return 'Le porteur gagne <b>1 point de Mouvement</b> supplémentaire '+((p&&p.quand)==='chaque'?'<b>au début de chaque tour</b>':'<b>au premier tour de combat</b>')+'.'}},
 /* Larcin : une action. Le porteur attaque, puis un test de Ruse dérobe à la cible ce que ses
    réussites atteignent — le plus précieux : arme, armure, objet, ressource, ou de l'or. */
 /* v1.007 — Larcin : une action bonus, au contact. Un test de Ruse contre l'adversaire — 1 réussite contre un sbire, 2 contre
    une Élite, 3 contre un Solitaire, 4 contre un Boss — ; réussi, le porteur lui dérobe 1d6 or, s'il en a dans son loot.
    Améliorations : réussi, un test de loot comme si l'adversaire était vaincu ; +1 réussite au test. */
 larcin:{cle:'larcin',nom:'Larcin',type:'abon',bouton:'✋ Larcin',
  aide:'Action bonus, au contact : un test de Ruse contre l’adversaire (1 réussite contre un sbire, 2 contre une Élite, 3 contre un Solitaire, 4 contre un Boss) ; réussi, le porteur lui dérobe 1d6 or, s’il en a dans son loot.',
  params:[],phrase(){return 'Au contact, le porteur fait un <b>test de Ruse</b> contre l’adversaire — <b>1</b> réussite contre un sbire, <b>2</b> contre une Élite, <b>3</b> contre un Solitaire, <b>4</b> contre un Boss. Réussi, il lui dérobe <b>1d6 or</b>, s’il en a dans son loot.'}},
 larcinloot:{cle:'larcinloot',nom:'Larcin — Butin',court:'Butin',type:'ame',
  aide:'Amélioration de Larcin : réussi, le porteur fait aussi un test de loot contre l’adversaire, comme s’il était vaincu.',
  params:[],phrase(){return 'Réussi, <b>Larcin</b> fait aussi un <b>test de loot</b> contre l’adversaire, comme s’il était vaincu.'}},
 larcinruse:{cle:'larcinruse',nom:'Larcin — Main sûre',court:'Main sûre',type:'ame',
  aide:'Amélioration de Larcin : +1 réussite au test de Ruse.',
  params:[],phrase(){return '<b>+1 réussite</b> au test de Ruse de <b>Larcin</b>.'}},
 /* Pris en tenailles : une amélioration. Des dégâts en plus par adversaire au contact, au-delà du premier. */
 tenailles:{cle:'tenailles',nom:'Pris en tenailles',type:'ame',
  aide:'Amélioration : le porteur augmente son bonus de dégâts pour chaque adversaire au contact au-delà du premier.',
  params:[{cle:'bonus',nom:'Dégâts par adversaire en plus',type:'nombre',defaut:1,min:1,max:9}],
  phrase(p){const n=Math.max(1,(p&&p.bonus)|0);return 'Le porteur augmente son bonus de dégâts de <b>+'+n+'</b> par adversaire au contact <b>au-delà du premier</b>.'}},
 /* Dominateur : un passif générique. Contre les adversaires qui portent l'état réglé — Au sol d'origine —,
    le porteur double ses dégâts, les augmente de x ou de xdx, ou ne fait pas d'échec. */
 dominateur:{cle:'dominateur',nom:'Dominateur',type:'pass',
  aide:'Passif : contre les adversaires qui portent l’état réglé, le porteur double ses dégâts, les augmente de x ou de xdx, ou ne fait pas d’échec.',
  params:[{cle:'mode',nom:'Contre eux, le porteur',type:'choix',defaut:'sansechec',options:[['double','double ses dégâts'],['plus','augmente ses dégâts de x'],['des','augmente ses dégâts de xdx'],['sansechec','ne fait pas d’échec']]},
   {cle:'etat',nom:'Adversaires avec',type:'choix',defaut:'Au sol',options:CHOIX_ETAT.slice(1)},
   {cle:'x',nom:'x',type:'nombre',defaut:1,min:1,max:20},
   {cle:'nb',nom:'Nombre de dés',type:'nombre',defaut:1,min:1,max:9},
   {cle:'faces',nom:'Faces',type:'choix',defaut:'6',options:[['4','d4'],['6','d6'],['8','d8'],['10','d10'],['12','d12'],['20','d20']]}],
  phrase(p){const m=(p&&p.mode)||'sansechec',e='contre les adversaires avec <b>'+((p&&p.etat)||'Au sol')+'</b>.',d=dominateurDe(p);
   return m==='double'?'Le porteur <b>double ses dégâts</b> '+e:m==='plus'?'Le porteur augmente ses dégâts de <b>+'+d.x+'</b> '+e
    :m==='des'?'Le porteur augmente ses dégâts de <b>+'+d.nb+'d'+d.faces+'</b> '+e:'Le porteur <b>n’effectue pas d’échec</b> '+e}},
 /* Déception : un passif. Un critique adverse contre le porteur devient un échec — ou lui vaut une
    attaque gratuite en retour. */
 deception:{cle:'deception',nom:'Déception',type:'pass',
  aide:'Passif : les critiques adverses contre le porteur deviennent des échecs, ou lui valent une attaque gratuite en retour.',
  params:[{cle:'mode',nom:'Un critique adverse contre le porteur',type:'choix',defaut:'echec',options:[['echec','devient un échec'],['riposte','lui vaut une attaque gratuite en retour']]}],
  phrase(p){return (p&&p.mode)==='riposte'?'Le porteur effectue <b>une attaque gratuite</b> contre l’adversaire qui réalise <b>un critique</b> contre lui.':'Les <b>attaques critiques</b> adverses contre le porteur deviennent des <b>échecs</b>.'}},
 /* Ombrelame élémentaire : une amélioration d’Ombrelame. Ses dégâts infligent aussi l'état réglé. */
 /* v1.308 — Corps de Feu : un passif. Le porteur ne subit jamais Feu, et les adversaires qui arrivent à son contact le subissent ;
    ses améliorations le donnent aussi à qui l'attaque au contact, et lui font ignorer la DEF des adversaires qui le portent. */
 corpsfeu:{cle:'corpsfeu',nom:'Corps de Feu',type:'pass',
  aide:'Passif : le porteur ne subit jamais Feu, et les adversaires qui arrivent à son contact subissent Feu.',params:[],
  phrase(){return 'Vous ne subissez jamais <b>Feu</b> et vous infligez <b>FEU</b> aux adversaires qui arrivent au contact.'}},
 corpsfeuattaque:{cle:'corpsfeuattaque',nom:'Corps de Feu — Riposte',court:'attaque au contact',type:'ame',
  aide:'Amélioration de Corps de Feu : les adversaires qui attaquent le porteur au contact subissent Feu.',params:[],
  phrase(){return 'Les adversaires qui effectuent une <b>attaque au contact</b> contre vous subissent <b>FEU</b>.'}},
 corpsfeudef:{cle:'corpsfeudef',nom:'Corps de Feu — Brèche',court:'DEF ignorée',type:'ame',
  aide:'Amélioration de Corps de Feu : le porteur ignore la DEF des adversaires qui portent Feu.',params:[],
  phrase(){return 'Vous ignorez la <b>DEF</b> des adversaires avec <b>FEU</b>.'}},
 /* Corps élémentaire : une amélioration d'Invulnérable. Qui attaque le porteur en garde l'état, au
    moment même où il attaque, qu'il le touche ou non : au contact, puis toute attaque au palier 2. */
 corpselem:{cle:'corpselem',nom:'Corps élémentaire',court:'Corps élémentaire',type:'ame',
  aide:'Les adversaires qui attaquent le porteur au contact subissent un état dès qu’ils attaquent ; toute attaque, même à distance, au palier 2.',
  params:[{cle:'etat',nom:'État infligé',type:'choix',defaut:'Feu',options:ETATS_JEU.map(e=>[e,e])}],
  volets:[{cle:'distance',nom:'Toute attaque, même à distance',palier:2}],
  phrase(p,palier,v){const n=Math.max(1,Math.trunc(Number(palier))||1),k=(v||{distance:2}).distance;
   return 'Les adversaires qui attaquent le porteur'+(k>0&&n>=k?', <b>même à distance</b>,':' <b>au contact</b>')+' subissent <b>'+((p&&p.etat)||'Feu')+'</b>.'}},
 /* Ombrelame — adversaires frappés : une amélioration d'Ombrelame. Il frappe deux adversaires au contact, ou tous. */
 lameventcibles:{cle:'lameventcibles',nom:'Coupure — adversaires frappés',anciens:['Ombrelame — adversaires frappés'],court:'adversaires frappés',type:'ame',
  aide:'Amélioration de Coupure : elle frappe deux adversaires au contact, ou tous.',
  params:[{cle:'cibles',nom:'Adversaires frappés',type:'choix',defaut:'2',options:[['2','Deux'],['tous','Tous ceux au contact']]}],
  phrase(p){return '<b>Coupure</b> frappe '+((p&&p.cibles)==='tous'?'<b>tous les adversaires</b> au contact':'<b>deux</b> adversaires au contact')+'.'}},
 /* Course mortelle : une action. Le porteur attaque ; s'il tue la cible, il rejoint d'un mouvement gratuit l'adversaire en vue
    le plus proche. Améliorations : il choisit qui il rejoint ; il y inflige Ombrelame. */
 coursemortelle:{cle:'coursemortelle',nom:'Course mortelle',type:'act',bouton:'☠ Course mortelle',attaque:true,
  aide:'Action : le porteur effectue une attaque ; s’il tue la cible, il se déplace aussitôt au contact de l’adversaire le plus proche.',
  params:[],phrase(){return 'Le porteur effectue <b>une attaque</b>. S’il <b>tue la cible</b>, il se déplace aussitôt <b>au contact de l’adversaire le plus proche</b>.'}},
 coursechoix:{cle:'coursechoix',nom:'Course mortelle — choix de l’adversaire',court:'choix de l’adversaire',type:'ame',
  aide:'Amélioration de Course mortelle : le porteur choisit l’adversaire qu’il rejoint.',
  params:[],phrase(){return 'Après <b>Course mortelle</b>, le porteur <b>choisit l’adversaire</b> qu’il rejoint parmi ceux qui s’éclairent.'}},
 courseombrelame:{cle:'courseombrelame',nom:'Course mortelle — Coupure',anciens:['Course mortelle — Ombrelame'],court:'Coupure',type:'ame',
  aide:'Amélioration de Course mortelle : arrivé au contact du nouvel adversaire, le porteur lui inflige Coupure.',
  params:[],phrase(){return 'Arrivé au contact du nouvel adversaire, le porteur lui inflige <b>Coupure</b>, avec ses améliorations.'}},
 /* Bondissement : une réaction, gratuite. Visé par une attaque à distance, le porteur rejoint le tireur d'un mouvement gratuit,
    s'il est à sa portée de mouvement. Améliorations : quelle que soit la distance ; puis il l'attaque. */
 bondissement:{cle:'bondissement',nom:'Bondissement',type:'reac',bouton:'⤴ Bondissement',gratuit:true,
  aide:'Réaction : après avoir reçu une attaque à distance, le porteur effectue un déplacement gratuit au contact du tireur, s’il est à sa portée de mouvement.',
  params:[],phrase(){return 'Après avoir reçu <b>une attaque à distance</b>, le porteur effectue <b>un déplacement gratuit</b> au contact de l’adversaire qui l’a attaqué, s’il est à sa <b>portée de mouvement</b>.'}},
 bondissementlibre:{cle:'bondissementlibre',nom:'Bondissement — sans limite',court:'sans limite',type:'ame',
  aide:'Amélioration de Bondissement : quelle que soit sa portée de mouvement.',
  params:[],phrase(){return '<b>Bondissement</b> rejoint le tireur <b>quelle que soit sa portée de mouvement</b>.'}},
 bondissementfrappe:{cle:'bondissementfrappe',nom:'Bondissement — attaque',court:'attaque',type:'ame',
  aide:'Amélioration de Bondissement : arrivé au contact, le porteur attaque le tireur.',
  params:[],phrase(){return 'Arrivé au contact du tireur, le porteur lui inflige <b>une attaque</b>.'}},
 /* Découpe : un passif. Chaque attaque du porteur contre un adversaire augmente de +1 ses dégâts contre lui, jusqu'à la fin du
    combat. Améliorations : chaque fois qu'il lui inflige des dégâts, de toute source ; +2, puis +3 au palier 2. */
 decoupe:{cle:'decoupe',nom:'Découpe',type:'pass',
  aide:'Passif : à chaque attaque contre un adversaire, le porteur augmente ses dégâts contre lui de +1, cumulable.',
  params:[],phrase(){return 'À chaque fois que le porteur inflige <b>une attaque</b> contre un adversaire, il augmente ses <b>dégâts</b> contre lui de <b>+1</b>, cumulable.'}},
 decoupedegats:{cle:'decoupedegats',nom:'Découpe — toute source de dégâts',court:'toute source de dégâts',type:'ame',
  aide:'Amélioration de Découpe : elle monte à chaque fois que le porteur inflige des dégâts à l’adversaire, de toute source.',
  params:[],phrase(){return '<b>Découpe</b> monte à chaque fois que le porteur inflige des <b>dégâts</b> à l’adversaire, de toute source : attaque, Coupure et le reste.'}},
 decoupeplus:{cle:'decoupeplus',nom:'Découpe — dégâts accrus',court:'dégâts accrus',type:'ame',
  aide:'Amélioration de Découpe : chaque cran vaut +2, puis +3 au palier 2.',
  params:[{cle:'n1',nom:'Dégâts par cran au palier 1',type:'nombre',defaut:2,min:1,max:9},{cle:'n2',nom:'Dégâts par cran au palier 2',type:'nombre',defaut:3,min:1,max:9}],
  volets:[{cle:'fort',nom:'Valeur du palier 2',palier:2}],
  phrase(p,palier,v){const n=(k,d)=>Math.max(1,Math.min(9,Math.trunc(Number(p&&p[k]))||d)),k=(v||{fort:2}).fort,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return '<b>Découpe</b> augmente les dégâts du porteur de <b>+'+n(deux?'n2':'n1',deux?3:2)+'</b> à chaque fois.'}},
 /* Lame empoisonnée : une action. Le porteur attaque, et la cible touchée reçoit Poison. Améliorations : Poison 2, puis 3 au
    palier 2 ; le Poison gagne aussi un autre adversaire de sa zone de contact. */
 lameempoisonnee:{cle:'lameempoisonnee',nom:'Lame empoisonnée (ancienne)',type:'act',bouton:'🗡 Lame Empoisonnée',attaque:true,retire:true,
  aide:'Action : le porteur effectue une attaque, qui inflige Poison à la cible.',
  params:[],phrase(){return 'Le porteur effectue <b>une attaque</b>, qui inflige <b>Poison</b> à la cible.'}},
 lamepoisonplus:{cle:'lamepoisonplus',nom:'Lame empoisonnée — Poison renforcé',court:'Poison renforcé',type:'ame',
  aide:'Amélioration de Lame empoisonnée ou d’Attaque Empoisonnée : elle inflige Poison 2, puis Poison 3 au palier 2 ; sur Attaque Empoisonnée, en plus du Poison des dés violets.',
  params:[{cle:'n1',nom:'Poison au palier 1',type:'nombre',defaut:2,min:1,max:9},{cle:'n2',nom:'Poison au palier 2',type:'nombre',defaut:3,min:1,max:9}],
  volets:[{cle:'fort',nom:'Valeur du palier 2',palier:2}],
  phrase(p,palier,v){const n=(k,d)=>Math.max(1,Math.min(9,Math.trunc(Number(p&&p[k]))||d)),k=(v||{fort:2}).fort,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return '<b>Lame empoisonnée</b> inflige <b>Poison '+n(deux?'n2':'n1',deux?3:2)+'</b>.'}},
 lamepoisoncontact:{cle:'lamepoisoncontact',nom:'Lame empoisonnée — Poison au contact',court:'Poison au contact (ancienne)',type:'ame',retire:true,
  aide:'Amélioration de Lame empoisonnée : le même Poison touche aussi l’adversaire le plus proche dans la zone de contact ; tous au palier 2.',
  params:[],volets:[{cle:'tous',nom:'Tous les adversaires de la zone de contact',palier:2}],
  phrase(p,palier,v){const k=(v||{tous:2}).tous,tous=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'Le même <b>Poison</b> touche aussi '+(tous?'<b>tous les adversaires</b>':'<b>l’adversaire le plus proche</b>')+' dans la zone de contact du porteur.'}},
 lameventelem:{cle:'lameventelem',nom:'Lamevent élémentaire',court:'état infligé',anciens:['Lamevent — état infligé','Ombrelame — état infligé'],type:'ame',
  aide:'Amélioration de Coupure : ses dégâts infligent aussi l’état réglé.',
  params:[{cle:'etat',nom:'État infligé',type:'choix',defaut:'Feu',options:ETATS_JEU.map(e=>[e,e])}],
  phrase(p){return 'Le porteur inflige <b>'+((p&&p.etat)||'Feu')+'</b> lorsqu’il inflige les dégâts de <b>Coupure</b>.'}},
 /* Impulsion : un passif. La première fois que le porteur tue un adversaire dans un combat, il gagne 1 PA. Améliorations : la
    première fois à chaque tour, puis les deux premières au palier 2 ; un allié au contact gagne aussi 1 PA, tous au palier 2. */
 impulsion:{cle:'impulsion',nom:'Impulsion',type:'pass',
  aide:'Passif : la première fois que le porteur tue un adversaire pendant un combat, il gagne 1 PA.',
  params:[],phrase(){return 'La première fois que le porteur <b>tue un adversaire</b> pendant un combat, il gagne <b>1 PA</b>.'}},
 impulsiontour:{cle:'impulsiontour',nom:'Impulsion — à chaque tour',court:'à chaque tour',type:'ame',
  aide:'Amélioration d’Impulsion : 1 PA la première fois que le porteur tue un adversaire à chaque tour ; les deux premières fois au palier 2.',
  params:[],volets:[{cle:'deux',nom:'Les deux premières fois',palier:2}],
  phrase(p,palier,v){const k=(v||{deux:2}).deux,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'Le porteur gagne <b>1 PA</b> '+(deux?'les <b>deux premières fois</b>':'la <b>première fois</b>')+' qu’il tue un adversaire, <b>à chaque tour</b>.'}},
 impulsionallie:{cle:'impulsionallie',nom:'Impulsion — alliés',court:'alliés',type:'ame',
  aide:'Amélioration d’Impulsion : un allié au contact gagne aussi 1 PA ; tous les alliés au contact au palier 2.',
  params:[],volets:[{cle:'tous',nom:'Tous les alliés au contact',palier:2}],
  phrase(p,palier,v){const k=(v||{tous:2}).tous,tous=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return (tous?'<b>Tous les alliés</b> au contact du porteur gagnent':'<b>Un allié</b> au contact du porteur gagne')+' aussi <b>1 PA</b>.'}},
/* Boutoir : une action. Le porteur attaque un adversaire au contact, puis le repousse hors de sa zone de contact.
    Améliorations : tous les adversaires au contact, deux fois plus loin au palier 2 ; heurtant un obstacle, ils subissent encore
    le bonus de dégâts du porteur, et l'adversaire heurté aussi au palier 2. */
 boutoir:{cle:'boutoir',nom:'Boutoir',type:'act',bouton:'🛡 Boutoir',attaque:true,
  aide:'Action : le porteur attaque un adversaire au contact, puis le repousse hors de sa zone de contact.',
  params:[],phrase(){return 'Le porteur effectue <b>une attaque</b> contre un adversaire <b>au contact</b>, puis le <b>repousse hors de sa zone de contact</b>.'}},
 boutoirtous:{cle:'boutoirtous',nom:'Boutoir — tous',court:'tous',type:'ame',
  aide:'Amélioration de Boutoir : il repousse tous les adversaires au contact ; deux fois plus loin au palier 2.',
  params:[],volets:[{cle:'loin',nom:'Deux fois la zone de contact',palier:2}],
  phrase(p,palier,v){const k=(v||{loin:2}).loin,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return '<b>Boutoir</b> repousse <b>tous les adversaires</b> '+(deux?'à <b>deux fois la zone de contact</b>':'<b>hors de la zone de contact</b>')+'.'}},
 boutoirimpact:{cle:'boutoirimpact',nom:'Boutoir — impact',court:'impact',type:'ame',
  aide:'Amélioration de Boutoir : l’adversaire repoussé qui heurte un mur ou un combattant subit encore le bonus de dégâts du porteur ; l’adversaire heurté aussi, au palier 2.',
  params:[],volets:[{cle:'contre',nom:'L’adversaire heurté aussi',palier:2}],
  phrase(p,palier,v){const k=(v||{contre:2}).contre,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'L’adversaire repoussé qui heurte <b>un obstacle</b> subit à nouveau le <b>bonus de dégâts</b> du porteur'+(deux?' ; si l’obstacle est un autre adversaire, <b>lui aussi</b>.':'.')}},
 // v1.292 : Boutoir — au sol : chaque adversaire repoussé finit Au sol.
 boutoirsol:{cle:'boutoirsol',nom:'Boutoir — au sol',court:'au sol',type:'ame',
  aide:'Amélioration de Boutoir : l’adversaire repoussé est mis Au sol.',
  params:[],phrase(){return 'Vous infligez <b>Au sol</b> après avoir repoussé.'}},
 /* Coup de Bouclier : un passif. Un bouclier équipé, les attaques du porteur lancent un dé rouge de plus ; deux avec
    l'amélioration ; noirs avec l'autre. */
 coupbouclier:{cle:'coupbouclier',nom:'Coup de Bouclier',type:'pass',
  aide:'Passif : avec un bouclier équipé, les attaques du porteur infligent +1 dé rouge de dégâts.',
  params:[],phrase(){return 'Avec un <b>bouclier</b> équipé, les attaques du porteur infligent <b>+1 dé rouge</b> de dégâts.'}},
 coupbouclierplus:{cle:'coupbouclierplus',nom:'Coup de Bouclier — deux dés',court:'deux dés',type:'ame',
  aide:'Amélioration de Coup de Bouclier : +2 dés rouges.',params:[],phrase(){return '<b>Coup de Bouclier</b> donne <b>+2 dés</b> de dégâts.'}},
 coupboucliernoir:{cle:'coupboucliernoir',nom:'Coup de Bouclier — dés noirs',court:'dés noirs',type:'ame',
  aide:'Amélioration de Coup de Bouclier : ses dés de dégâts en plus sont noirs.',params:[],phrase(){return 'Les dés de <b>Coup de Bouclier</b> sont des <b>dés noirs</b>.'}},
 /* v1.007 — Attaque Empoisonnée : une action. Le porteur attaque, avec 1 dé de Poison en plus dans ses dégâts.
    Améliorations : des dés de Poison en plus ; le Poison des dés qui passent gagne aussi un adversaire au contact. */
 attaqueempoisonnee:{cle:'attaqueempoisonnee',nom:'Lame Empoisonnée',anciens:['Attaque Empoisonnée'],type:'act',bouton:'🗡 Lame Empoisonnée',attaque:true,
  aide:'Action : le porteur effectue une attaque au contact, exclusivement, et ajoute 1 dé de Poison aux dégâts lancés. (v1.334 : Lame empoisonnée et Attaque Empoisonnée ne font plus qu’un.)',
  params:[],phrase(){return 'Le porteur effectue <b>une attaque au contact</b> et ajoute <b>1 dé de Poison</b> aux dégâts lancés.'}},
 // v1.334 : Poison Mortel — les dégâts de Lame Empoisonnée doublent contre un adversaire qui a déjà Poison 3 ou plus.
 lamepoisonmortel:{cle:'lamepoisonmortel',nom:'Lame Empoisonnée — Poison Mortel',court:'Poison Mortel',type:'ame',
  aide:'Amélioration de Lame Empoisonnée : ses dégâts sont doublés contre un adversaire qui a au moins Poison 3.',
  params:[],phrase(){return 'Le porteur <b>double les dégâts</b> de <b>Lame Empoisonnée</b> contre un adversaire avec au moins <b>Poison 3</b>.'}},
 attaquepoisonplus:{cle:'attaquepoisonplus',nom:'Attaque Empoisonnée — Venin',court:'Venin',type:'ame',
  aide:'Amélioration d’Attaque Empoisonnée : des dés de Poison en plus.',
  params:[{cle:'n',nom:'Dés de Poison en plus',type:'nombre',defaut:1,min:1,max:6}],
  phrase(p){const n=Math.max(1,Math.min(6,Math.trunc(Number(p&&p.n))||1));return '<b>Attaque Empoisonnée</b> lance <b>+'+n+' dé'+(n>1?'s':'')+' de Poison</b>.'}},
 attaquepoisoncontact:{cle:'attaquepoisoncontact',nom:'Attaque Empoisonnée — Poison au contact',court:'Poison au contact',type:'ame',
  aide:'Amélioration d’Attaque Empoisonnée : le Poison des dés qui passent est aussi infligé à un adversaire au contact.',
  params:[],phrase(){return 'Le <b>Poison</b> des dés qui passent est aussi infligé à <b>un adversaire au contact</b>.'}},
 /* v1.007 — Pas de Côté : une réaction. Avant une attaque au contact, le porteur quitte le contact de l'attaquant d'un mouvement
    gratuit ; le coup se reporte sur un autre aventurier au contact de l'attaquant, s'il y en a un, sinon il est perdu. */
 pasdecote:{cle:'pasdecote',nom:'Pas de Côté',type:'reac',bouton:'↷ Pas de Côté',gratuit:true,
  aide:'Réaction : avant une attaque au contact, le porteur quitte le contact de l’attaquant d’un mouvement gratuit ; le coup se reporte sur un autre aventurier au contact de l’attaquant, sinon il est perdu.',
  params:[],phrase(){return 'Avant <b>une attaque au contact</b>, le porteur fait un <b>mouvement gratuit</b> pour quitter le contact de l’attaquant. L’attaque se reporte sur <b>un autre aventurier au contact</b>, s’il y en a un.'}},
 /* v1.007 — Lancer de Dagues : une action bonus. Le porteur lance une Dague de Lancer de son inventaire sur un adversaire visible
    et lui inflige les dés de cette arme, sans son bonus de dégâts ; la dague est perdue. Au contact, les dégâts d'opportunité
    s'appliquent. Améliorations : deux dagues sur deux adversaires ; le bonus de dégâts du porteur s'ajoute. */
 lancerdagues:{cle:'lancerdagues',nom:'Lancer de Dagues',type:'abon',bouton:'🗡 Lancer de Dagues',
  aide:'Action bonus : le porteur lance une Dague de Lancer de son inventaire sur un adversaire visible et lui inflige les dégâts de cette arme ; la dague est perdue, sauf 1 fois sur 2 où il la récupère. Au contact, il subit les dégâts d’opportunité.',
  params:[],phrase(){return 'Le porteur lance sur <b>un adversaire visible</b> une <b>Dague de Lancer</b> de son inventaire et lui inflige <b>les dégâts de cette arme</b>. Il a <b>50 %</b> de chance de récupérer sa dague ; sinon, elle est perdue. Au contact, il subit les <b>dégâts d’opportunité</b>.'}},
 lancerdaguesdeux:{cle:'lancerdaguesdeux',nom:'Lancer de Dagues — Deux lames',court:'Deux lames',type:'ame',
  aide:'Amélioration de Lancer de Dagues : deux dagues, sur deux adversaires différents.',
  params:[],phrase(){return 'Le porteur lance <b>2 Dagues</b> sur <b>2 adversaires différents</b>.'}},
 // v1.332 : les Dagues de Lancer infligent 1 dé violet à la place de leurs dés.
 lancerdaguesviolet:{cle:'lancerdaguesviolet',nom:'Lancer de Dagues — dé violet',court:'dé violet',type:'ame',
  aide:'Amélioration de Lancer de Dagues : les Dagues de Lancer infligent 1 dé violet à la place de leurs dés.',
  params:[],phrase(){return 'Vos <b>Dagues de Lancer</b> infligent à la place <b>1 dé violet</b> de dégâts.'}},
 lancerdaguesdegats:{cle:'lancerdaguesdegats',nom:'Lancer de Dagues — Lancer appuyé',court:'Lancer appuyé',type:'ame',
  aide:'Amélioration de Lancer de Dagues : le bonus de dégâts du porteur s’ajoute au lancer.',
  params:[],phrase(){return 'Le porteur ajoute <b>ses dégâts</b> au lancer de dagues.'}},
 /* v1.007 — Acrobate : un passif. Le porteur traverse les tokens adverses et ne subit jamais Au sol. */
 /* v1.012 — Bonus de Récolte : un passif. Des réussites en plus aux tests de Récolte d'un type de ressource — ou de tous —,
    faits avec une compétence — ou n'importe laquelle. */
 bonusrecolte:{cle:'bonusrecolte',nom:'Bonus de Récolte',type:'pass',
  aide:'Passif : des réussites en plus aux tests de Récolte d’un type de ressource.',
  params:[{cle:'ressource',nom:'Type de ressource',type:'typeRessource',defaut:''},
   {cle:'comp',nom:'Compétence',type:'choix',defaut:'',options:[['','toute compétence'],...COMPETENCES.map((n,k)=>[String(k),n])]},
   {cle:'n',nom:'Réussites en plus',type:'nombre',defaut:1,min:1,max:9}],
  phrase(p){const n=Math.max(1,Math.min(9,Math.trunc(Number(p&&p.n))||1)),c=COMPETENCES[Number(p&&p.comp)],c2=p&&p.comp!==''&&p.comp!=null?c:'',t=p&&p.ressource||'';
   return 'Vous obtenez automatiquement <b>+'+n+' Réussite'+(n>1?'s':'')+'</b> aux tests de Récolte'+(c2?' (<b>'+c2+'</b>)':'')+(t?' pour récolter une ressource <b>'+t+'</b>':'')+'.'}},
 acrobate:{cle:'acrobate',nom:'Acrobate',type:'pass',
  aide:'Passif : le porteur peut traverser les tokens adverses, et ne subit jamais Au sol.',
  params:[],phrase(){return 'Le porteur peut <b>traverser les tokens adverses</b>. Il ne subit jamais <b>Au sol</b>.'}},
 /* v1.007 — Souffle Mortel : un passif. Touché par une attaque au contact, le porteur inflige Poison 1 à l'attaquant.
    Améliorations : 1 dé de Poison à la place ; à tous les adversaires au contact. */
 soufflemortel:{cle:'soufflemortel',nom:'Souffle Mortel',type:'pass',
  aide:'Passif : quand le porteur est touché par une attaque au contact, il inflige Poison 1 à l’adversaire qui le frappe.',
  params:[],phrase(){return 'Quand le porteur subit <b>une attaque au contact</b>, il inflige <b>Poison 1</b> à l’adversaire.'}},
 souffledes:{cle:'souffledes',nom:'Souffle Mortel — Venin',court:'Venin',type:'ame',
  aide:'Amélioration de Souffle Mortel : 1 dé de Poison à la place de Poison 1.',
  params:[],phrase(){return '<b>Souffle Mortel</b> inflige <b>1 dé de Poison</b> à la place.'}},
 souffletous:{cle:'souffletous',nom:'Souffle Mortel — Nuage',court:'Nuage',type:'ame',
  aide:'Amélioration de Souffle Mortel : le Poison est infligé à tous les adversaires au contact.',
  params:[],phrase(){return '<b>Souffle Mortel</b> inflige son Poison à <b>tous les adversaires au contact</b>.'}},
 /* Coupure — Empoisonnée : Poison à l'adversaire touché le plus proche ; à tous au palier 2. Profonde : le double du bonus de
    dégâts, le triple au palier 2. Fatale : un adversaire tué par Coupure donne 1 PM, 1 PA et 1 PM au palier 2, une fois par tour. */
 lameventpoison:{cle:'lameventpoison',nom:'Coupure — Empoisonnée',court:'Empoisonnée',type:'ame',
  aide:'Amélioration de Coupure : elle inflige aussi Poison à l’adversaire touché le plus proche ; à tous les adversaires touchés au palier 2.',
  params:[],volets:[{cle:'tous',nom:'Tous les adversaires touchés',palier:2}],
  phrase(p,palier,v){const k=(v||{tous:2}).tous,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return '<b>Coupure</b> inflige aussi <b>Poison</b> à '+(deux?'<b>tous les adversaires</b> touchés':'<b>l’adversaire le plus proche</b>')+'.'}},
 lameventprofonde:{cle:'lameventprofonde',nom:'Coupure — Profonde',court:'Profonde',type:'ame',
  aide:'Amélioration de Coupure : elle inflige le double du bonus de dégâts ; le triple au palier 2.',
  params:[],volets:[{cle:'triple',nom:'Le triple',palier:2}],
  phrase(p,palier,v){const k=(v||{triple:2}).triple,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return '<b>Coupure</b> inflige <b>le '+(deux?'triple':'double')+'</b> du bonus de dégâts du porteur.'}},
 lameventfatale:{cle:'lameventfatale',nom:'Coupure — Fatale',court:'Fatale',type:'ame',
  aide:'Amélioration de Coupure : un adversaire tué par Coupure rapporte 1 PM ; 1 PA et 1 PM au palier 2. Une fois par tour.',
  params:[],volets:[{cle:'pa',nom:'1 PA en plus',palier:2}],
  phrase(p,palier,v){const k=(v||{pa:2}).pa,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'Si le porteur <b>tue un adversaire</b> avec <b>Coupure</b>, il gagne <b>'+(deux?'1 PA et 1 PM':'1 PM')+'</b>, une fois par tour.'}},
 /* Coupure — dégâts doublés : une amélioration. Contre un adversaire au contact d'un de ses alliés, Coupure frappe double. */
 lameventdouble:{cle:'lameventdouble',nom:'Coupure — dégâts doublés',court:'dégâts doublés',type:'ame',
  aide:'Amélioration de Coupure : le double des dégâts contre un adversaire au contact d’un de ses alliés.',
  params:[],phrase(){return '<b>Coupure</b> inflige <b>le double de ses dégâts</b> à un adversaire <b>au contact d’un de ses alliés</b>.'}},
 /* Insaisissable — Coupure d'Adieu : quitter la zone de contact d'un adversaire lui inflige Coupure, une fois par tour ; à volonté au
    palier 2. Ombre fuyante : finir son tour au contact d'aucun adversaire donne Invisible ; Invisible et Onde au palier 2. */
 insaisisadieu:{cle:'insaisisadieu',nom:'Insaisissable — Coupure d’Adieu',court:'Coupure d’Adieu',type:'ame',
  aide:'Amélioration d’Insaisissable : le porteur inflige Coupure à l’adversaire dont il quitte le contact, s’il était à son contact au début de son mouvement (ou s’il en est repoussé) ; une fois par tour et par adversaire.',
  params:[],phrase(){return 'Le porteur inflige <b>Coupure</b> en quittant le contact d’un adversaire, s’il a <b>commencé son mouvement</b> à son contact (ou s’il en est <b>repoussé</b>).'}},
 insaisisombre:{cle:'insaisisombre',nom:'Insaisissable — Ombre fuyante',court:'Ombre fuyante',type:'ame',
  aide:'Amélioration d’Insaisissable : le porteur qui termine son tour au contact d’aucun adversaire gagne Invisible ; Invisible et Onde au palier 2.',
  params:[],volets:[{cle:'onde',nom:'Onde en plus',palier:2}],
  phrase(p,palier,v){const k=(v||{onde:2}).onde,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'Si le porteur termine son tour <b>au contact d’aucun adversaire</b>, il gagne <b>'+(deux?'Invisible et Onde':'Invisible')+'</b>.'}},
 /* Insaisissable — Poison : une amélioration. Les adversaires dont le porteur quitte le contact reçoivent Poison 1, puis 2 au palier 2. */
 insaisispoison:{cle:'insaisispoison',nom:'Insaisissable — Poison',court:'Poison',type:'ame',
  aide:'Amélioration d’Insaisissable : Poison 1 aux adversaires dont le porteur quitte le contact ; Poison 2 au palier 2.',
  params:[{cle:'n1',nom:'Poison au palier 1',type:'nombre',defaut:1,min:1,max:9},{cle:'n2',nom:'Poison au palier 2',type:'nombre',defaut:2,min:1,max:9}],
  volets:[{cle:'fort',nom:'Valeur du palier 2',palier:2}],
  phrase(p,palier,v){const n=(k,d)=>Math.max(1,Math.min(9,Math.trunc(Number(p&&p[k]))||d)),k=(v||{fort:2}).fort,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'Le porteur inflige <b>Poison '+n(deux?'n2':'n1',deux?2:1)+'</b> aux adversaires dont il <b>quitte le contact</b>.'}},
 /* Insaisissable — dégâts : une amélioration. Les adversaires dont le porteur quitte le contact subissent son bonus de dégâts. */
 insaisisdegats:{cle:'insaisisdegats',nom:'Insaisissable — dégâts',court:'dégâts',type:'ame',
  aide:'Amélioration d’Insaisissable : le porteur inflige son bonus de dégâts aux adversaires dont il quitte le contact.',
  params:[],phrase(){return 'Le porteur inflige son <b>bonus de dégâts</b> aux adversaires dont il <b>quitte le contact</b>.'}},
 /* Double attaque : un passif. Il n'ouvre aucun bouton — rien à déclencher — il élargit
    seulement ce qu'une attaque peut viser. Le ciblage accumule alors jusqu'à ce compte,
    et le bouton d'attaque les frappe toutes, chacune avec son propre jet. */
 doubleattaque:{cle:'doubleattaque',nom:'Double attaque',type:'pass',
  aide:'Passif : le porteur vise plusieurs adversaires d’une même attaque.',
  params:[{cle:'cibles',nom:'Adversaires visés',type:'nombre',defaut:2,min:2,max:6}],
  phrase(p){const n=Math.max(2,(p&&p.cibles)|0);
   return 'Le porteur peut cibler <b>'+n+'</b> adversaires quand il effectue une attaque.'}},
 /* Garde rapprochée : un passif, et d'abord un talent de monstre — un chef entouré de sa
    piétaille. Le coup est détourné avant de porter : les sbires alliés au contact
    encaissent à sa place, chacun le plein des dégâts. Sans sbire au contact, le porteur
    encaisse comme n'importe qui. */
 garderapprochee:{cle:'garderapprochee',nom:'Garde rapprochée',type:'pass',monstre:true,
  aide:'Passif : des sbires alliés au contact encaissent les dégâts à la place du porteur.',
  params:[{cle:'sbires',nom:'Sbires qui encaissent',type:'nombre',defaut:1,min:1,max:6}],
  phrase(p){const n=Math.max(1,(p&&p.sbires)|0);
   return 'Après avoir subi des dégâts, <b>'+n+'</b> sbire'+(n>1?'s':'')+' allié'+(n>1?'s':'')
    +' au contact '+(n>1?'les encaissent':'les encaisse')+' à la place du porteur, '
    +'chacun jusqu’à son dernier point de vie ; le reliquat passe au suivant, puis au porteur.'}},
 /* Orbes mystiques : une maîtrise. À chaque activation, le porteur lance quelques orbes
    qui ne lui coûtent rien — ni Action ni Mouvement, seul le compte du tour — sur un
    adversaire en vue. Les dégâts d'un orbe sont ceux d'un effet : ni DEF, ni blindage. */
 orbes:{cle:'orbes',nom:'Orbes mystiques',type:'mait',bouton:'✦ Orbe',teinte:'#9b7ad4',gratuit:true,
  aide:'Maîtrise : à chaque activation, le porteur lance gratuitement des orbes sur un adversaire en vue, sans dépenser d’Action.',
  params:[{cle:'orbes',nom:'Orbes par activation',type:'nombre',defaut:1,min:1,max:9},
   {cle:'des',nom:'Dés par orbe',type:'nombre',defaut:1,min:1,max:6},
   {cle:'couleur',nom:'Couleur des dés',type:'choix',defaut:'blue',options:DES_ORBE}],
  phrase(p){const n=Math.max(1,(p&&p.orbes)|0),d=Math.max(1,(p&&p.des)|0);
   const nom=(DES_ORBE.find(([k])=>k===(p&&p.couleur))||DES_ORBE[3])[1];
   return 'Durant son activation, le porteur peut lancer <b>'+n+'</b> orbe'+(n>1?'s':'')
    +' qui lance'+(n>1?'nt':'')+' <b>'+d+' dé'+(d>1?'s':'')+' '+nom+(d>1?'s':'')+'</b>'+(n>1?' chacun':'')+'.'}},
 /* Orbes de feu : une amélioration. Elle ne lance rien elle-même : elle change ce que les
    orbes du porteur emportent, et l'état se règle, Feu par défaut. Le moteur n'exige plus
    d'Orbes mystiques au-dessus : c'est le MJ qui nomme le prérequis, talent par talent.
    Trois volets, chacun au palier que le MJ choisit : l'état sur un 6 (palier 1), puis à
    chaque touche (2), puis en deux crans (3). */
 orbesfeutoujours:{cle:'orbesfeutoujours',nom:'Orbes — Feu toujours',court:'Feu toujours',type:'ame',
  aide:'Amélioration des Orbes : ils infligent Feu à chaque orbe, même sans dégâts.',
  params:[],phrase(){return 'Vos <b>orbes</b> infligent <b>Feu</b> à chaque orbe, <b>même sans dégâts</b>.'}},
 orbesfeu:{cle:'orbesfeu',nom:'Orbes de feu',court:'état infligé',type:'ame',
  aide:'Les orbes du porteur infligent un état en plus de leurs dégâts : sur un 6, puis à chaque touche, puis en deux crans, chacun au palier choisi.',
  params:[{cle:'etat',nom:'État infligé',type:'choix',defaut:'Feu',options:ETATS_JEU.map(e=>[e,e])},
   {cle:'quand',nom:'Quand',type:'choix',defaut:'degats',options:[['degats','S’il inflige des dégâts'],['toujours','Toujours, même sans dégâts']]}],
  volets:[{cle:'six',nom:'Inflige l’état sur 6+',palier:1},{cle:'touche',nom:'Inflige l’état à chaque touche',palier:2},
   {cle:'deux',nom:'Inflige l’état en deux crans',palier:3}],
  phrase(p,palier,v){const e=(p&&p.etat)||'Feu',n=Math.max(1,Math.trunc(Number(palier))||1),ouvert=k=>!!v&&v[k]>0&&n>=v[k];
   if(!PALIERS.actifs)return 'Les orbes du porteur infligent <b>'+e+'</b> '+(p&&p.quand==='toujours'?'à chaque orbe, <b>même sans dégâts</b>.':'quand ils infligent des <b>dégâts</b>.');
   if(!ouvert('six')&&!ouvert('touche'))return 'Les orbes du porteur n’infligent encore <b>aucun état</b> à ce palier.';
   return 'Les orbes du porteur infligent <b>'+e+(ouvert('deux')&&cumulable(e)?' 2':'')+'</b>'+(ouvert('touche')?'':' sur <b>6+</b>')+' en plus de leurs dégâts.'}},
 /* Débordement : un passif. Le coup qui achève un adversaire ne s'arrête pas à lui — ce
    qu'il n'a pas pu encaisser passe à un autre adversaire à portée de l'attaque. */
 debordement:{cle:'debordement',nom:'Débordement',type:'pass',
  aide:'Passif : après avoir achevé un adversaire, le reliquat de dégâts est infligé à un autre adversaire à portée.',
  params:[],
  phrase(){return 'Après avoir achevé un adversaire, le <b>reliquat de dégâts</b> est infligé à un autre adversaire à portée.'}},
 /* Rempart : un passif, le pendant de Garde rapprochée côté troupe. Avant qu'un
    aventurier au contact ne subisse des dégâts, le porteur en prend la moitié — arrondie
    au-dessus, c'est lui le mur — et l'aventurier visé subit le reste. */
 rempart:{cle:'rempart',nom:'Rempart',type:'pass',
  aide:'Passif : avant qu’un aventurier au contact ne subisse des dégâts, le porteur en subit la moitié à sa place.',
  params:[],
  phrase(){return 'Avant qu’un aventurier au contact ne subisse des dégâts, le porteur subit <b>la moitié</b> des dégâts à sa place ; l’aventurier visé subit le reliquat.'}},
 /* Gardien : une maîtrise. Au début du combat, un aventurier allié au contact reçoit
    l'état Gardé — l'allié ciblé, sinon le plus proche. Une fois par combat. */
 gardien:{cle:'gardien',nom:'Gardien',type:'mait',bouton:'🛡 Gardien',
  aide:'Maîtrise : au début du premier tour de combat, un allié visible reçoit l’état Gardé — l’allié ciblé, sinon le plus proche. Le porteur subit à sa place la moitié des dégâts qu’il reçoit, s’il est à son contact.',
  params:[],
  phrase(){return 'Au début du premier tour de combat, un <b>allié visible</b> reçoit l’état <b>Gardé</b> : l’allié ciblé, sinon le plus proche. Vous subissez <b>la moitié</b> des dégâts reçus par cet allié à sa place, si vous êtes à son contact.'}},
 /* v0.838 — Intervention : une Réaction ; avant qu'un allié à portée de mouvement ne subisse des dégâts, le porteur vient à son contact. */
 intervention:{cle:'intervention',nom:'Intervention',type:'reac',
  aide:'Réaction : avant que son allié Gardé, à portée de mouvement, ne subisse les dégâts d’une Attaque, le porteur se déplace à son contact.',
  params:[],phrase(){return 'Avant qu’un <b>allié Gardé</b> à portée de mouvement ne subisse les dégâts d’une Attaque, vous vous déplacez <b>à son contact</b>.'}},
 /* v0.838 — Améliorations de Gardien : la totalité des dégâts du Gardé, au contact ; deux alliés Gardés. */
 gardientotal:{cle:'gardientotal',nom:'Gardien — Totalité',court:'Totalité',type:'ame',
  aide:'Amélioration de Gardien : le porteur subit la totalité des dégâts reçus par son allié Gardé à sa place, s’il est à son contact.',
  params:[],phrase(){return 'Vous subissez <b>la totalité</b> des dégâts reçus par votre allié <b>Gardé</b> à sa place, si vous êtes à son contact.'}},
 gardiendeux:{cle:'gardiendeux',nom:'Gardien — Deux alliés',court:'Deux alliés',type:'ame',
  aide:'Amélioration de Gardien : le porteur désigne deux alliés Gardés.',
  params:[],phrase(){return 'Vous désignez <b>deux alliés</b> <b>Gardés</b>.'}},
 /* Destructeur : une maîtrise. Avec une arme au contact, tous les doubles sont des
    critiques, pas seulement les 6 ; le double 1 reste ce qu'il est, un échec. Ni les
    armes à distance, ni les orbes, ni les attaques de fiche n'en profitent. */
 /* La Rage du Destructeur : un état qui s'empile, chaque cran +1 aux dégâts, gagné au combat — Frappe Furieuse en donne un.
    La maîtrise Rage le dit ; c'est l'état qui compte. Il tombe, comme les autres, à la fin du combat. */
 /* v0.831 — Améliorations du Destructeur : Tourbillon, pour Double attaque, frappe tous les adversaires au contact ; Mortelle,
    pour Frappe Furieuse, ajoute un dé Mortel aux dégâts. */
 // v1.643 — L'amélioration générique, qui va à tout talent : des dégâts, un dé, un état en plus, un coût en moins. « cout » retire d'abord des PA, puis des PM.
 ajuste:{cle:'ajuste',nom:'Ajustement',type:'ame',aide:'Amélioration d’un talent, quel qu’il soit : son coût en PA ou en PM et, s’il frappe, ses dégâts, un dé en plus, un état infligé à chaque cible blessée.',
  params:[{cle:'degats',nom:'Dégâts en plus',type:'nombre',defaut:0,min:0,max:20},{cle:'de',nom:'Dé en plus',type:'choix',defaut:'',options:[['','— aucun —'],...DES_AJUSTE.map(([k,n])=>[k,n[0].toUpperCase()+n.slice(1)])]},
   {cle:'etat',nom:'État infligé',type:'choix',defaut:'',options:CHOIX_ETAT},{cle:'cout',nom:'PA ou PM en moins',type:'nombre',defaut:0,min:0,max:9}],
  phrase(p){const de=(DES_AJUSTE.find(([k])=>k===p.de)||[])[1],n=p.fois||1;return [p.degats&&'<b>+'+p.degats+' Dégâts</b>',de&&'<b>+'+('{'+de+'}').repeat(n)+' Dégâts</b>',p.etat&&'Inflige <b>'+p.etat+(n>1&&cumulable(p.etat)?' '+n:'')+'</b>',p.cout&&'Coûte <b>'+p.cout+' PA ou PM</b> de moins'].filter(Boolean).join('. ')}},
 doubleattaquetourbillon:{cle:'doubleattaquetourbillon',nom:'Double attaque — Tourbillon',court:'Tourbillon',type:'ame',
  aide:'Amélioration de Double attaque : l’Attaque au contact du porteur inflige ses dégâts à tous les adversaires de sa zone de contact.',
  params:[],phrase(){return 'Vous infligez les dégâts de votre <b>Attaque</b> à <b>tous les adversaires au contact</b>.'}},
 frappefurieusemortelle:{cle:'frappefurieusemortelle',nom:'Frappe Furieuse — Mortelle',court:'Mortelle',type:'ame',
  aide:'Amélioration de Frappe Furieuse : son attaque lance un dé Mortel de dégâts en plus.',
  params:[],phrase(){return 'Vous infligez <b>1 dé Mortel</b> de dégâts supplémentaire.'}},
 /* v1.322 — Les améliorations de Frappe Furieuse : 1 Rage de plus par adversaire au contact ; Saignée. Rage Infinie double tous les gains
    de Rage. Double attaque partagée : les alliés au contact du porteur ont sa Double attaque. Cri de Guerre : une Action bonus, une fois
    par combat ; un adversaire au contact repoussé subit les dégâts d'opportunité du porteur — tous, avec l'amélioration ; l'autre donne
    aux alliés au contact la moitié de sa Rage. */
 frappefurieusecontact:{cle:'frappefurieusecontact',nom:'Frappe Furieuse — Mêlée',court:'Rage par adversaire au contact',type:'ame',
  aide:'Amélioration de Frappe Furieuse : le porteur gagne aussi 1 Rage par adversaire à son contact.',params:[],
  phrase(){return 'Vous gagnez <b>+1 Rage</b> par <b>adversaire au contact</b>.'}},
 frappefurieusesaignee:{cle:'frappefurieusesaignee',nom:'Frappe Furieuse — Saignée',court:'Saignée',type:'ame',
  aide:'Amélioration de Frappe Furieuse : son attaque inflige Saignée.',params:[],
  phrase(){return 'Vous infligez <b>Saignée</b>.'}},
 ragedouble:{cle:'ragedouble',nom:'Rage Infinie',court:'gains doublés',type:'ame',
  aide:'Amélioration de Rage : tous les gains de Rage du porteur sont doublés.',params:[],
  phrase(){return 'Tous vos gains de <b>Rage</b> sont <b>doublés</b>.'}},
 doubleattaqueallies:{cle:'doubleattaqueallies',nom:'Double attaque — Alliés',court:'alliés au contact',type:'ame',
  aide:'Amélioration de Double attaque : les alliés au contact du porteur ont sa Double attaque.',params:[],
  phrase(){return 'Vos <b>alliés au contact</b> possèdent la <b>Double Attaque</b>.'}},
 crideguerre:{cle:'crideguerre',nom:'Cri de Guerre',type:'abon',bouton:'Cri de Guerre',
  aide:'Action bonus, une fois par combat : un adversaire au contact est repoussé et subit les dégâts d’opportunité du porteur.',params:[],
  phrase(){return 'Un adversaire <b>au contact</b> est <b>repoussé</b>, il subit vos <b>dégâts d’Opportunité</b>. Une fois par combat.'}},
 criguerretous:{cle:'criguerretous',nom:'Cri de Guerre — Tous',court:'tous au contact',type:'ame',
  aide:'Amélioration de Cri de Guerre : tous les adversaires au contact sont repoussés.',params:[],
  phrase(){return '<b>Tous les adversaires au contact</b> sont repoussés.'}},
 criguerrerage:{cle:'criguerrerage',nom:'Cri de Guerre — Rage',court:'Rage partagée',type:'ame',
  aide:'Amélioration de Cri de Guerre : les alliés au contact gagnent la moitié de la Rage du porteur.',params:[],
  phrase(){return 'Les <b>alliés au contact</b> gagnent la <b>moitié de votre Rage</b>.'}},
 frappefurieuse:{cle:'frappefurieuse',nom:'Frappe Furieuse',type:'act',bouton:'Frappe Furieuse',attaque:true,
  aide:'Action : le porteur effectue une attaque, et gagne 1 Rage.',
  params:[],phrase(){return 'Vous effectuez <b>une attaque</b>. Vous gagnez <b>1 Rage</b>.'}},
 rage:{cle:'rage',nom:'Rage',type:'mait',
  aide:'Maîtrise : le porteur génère de la Rage durant un combat ; chaque point de Rage augmente ses dégâts de +1.',
  params:[],phrase(){return 'Vous générez de la <b>Rage</b> durant un combat. Chaque point de Rage augmente vos <b>dégâts de +1</b>. Vous gagnez <b>1 point de Rage</b> chaque fois que vous <b>subissez des dégâts</b> en combat.'}},
 /* Les trois améliorations de Rage : 1 Rage à chaque critique, d'un allié aussi au palier 2 ; à chaque adversaire tué par le
    porteur, par n'importe qui au palier 2 ; 1d6 Rage au début de chaque combat, 1d6 + niveau au palier 2. */
 ragecritique:{cle:'ragecritique',nom:'Rage — critiques',court:'critiques',type:'ame',
  aide:'Amélioration de Rage : 1 Rage chaque fois que le porteur réalise un critique ; ou un allié, au palier 2.',
  params:[],volets:[{cle:'allies',nom:'Les critiques des alliés aussi',palier:2}],
  phrase(p,palier,v){const k=(v||{allies:2}).allies,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'Vous gagnez <b>1 point de Rage</b> chaque fois que '+(deux?'<b>vous ou un allié</b> réalisez':'vous réalisez')+' un <b>critique</b>.'}},
 ragetue:{cle:'ragetue',nom:'Rage — adversaires tués',court:'adversaires tués',type:'ame',
  aide:'Amélioration de Rage : 1 Rage chaque fois que le porteur tue un adversaire ; chaque fois qu’un adversaire est tué, par n’importe qui, au palier 2.',
  params:[],volets:[{cle:'tous',nom:'Tué par n’importe qui',palier:2}],
  phrase(p,palier,v){const k=(v||{tous:2}).tous,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'Vous gagnez <b>1 point de Rage</b> chaque fois '+(deux?'qu’un <b>adversaire est tué</b>, par n’importe qui.':'que vous <b>tuez un adversaire</b>.')}},
 ragedepart:{cle:'ragedepart',nom:'Rage — début du combat',court:'début du combat',type:'ame',
  aide:'Amélioration de Rage : le porteur commence chaque combat avec 1d6 points de Rage ; 1d6 + son niveau au palier 2.',
  params:[],volets:[{cle:'niveau',nom:'1d6 + niveau',palier:2}],
  phrase(p,palier,v){const k=(v||{niveau:2}).niveau,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'Vous commencez chaque combat avec <b>'+(deux?'1d6 + niveau':'1d6')+' points de Rage</b>.'}},
 destructeur:{cle:'destructeur',nom:'Destructeur',type:'mait',
  aide:'Maîtrise : avec une arme au contact, le porteur réussit un critique sur tous ses doubles, pas seulement les 6.',
  params:[],
  phrase(){return 'Le porteur réalise des <b>critiques sur tous ses doubles</b> avec une <b>arme au contact</b> ; un double 1 reste un échec.'}},
 /* Point supplémentaire : une maîtrise. Le porteur a un point d'Action, ou de Mouvement, de plus à chaque tour,
    au-delà du plafond ordinaire ; deux de ces maîtrises en donnent deux. */
 pointsupp:{cle:'pointsupp',nom:'Point supplémentaire',type:'mait',retire:true,
  aide:'Maîtrise : le porteur dispose d’un point d’Action, ou d’un point de Mouvement, de plus à chaque tour.',
  params:[{cle:'quoi',nom:'Point',type:'choix',defaut:'action',options:[['action','Action'],['mouvement','Mouvement']]}],
  phrase(p){return 'Le porteur dispose de <b>+1 point '+((p&&p.quoi)==='mouvement'?'de Mouvement':'d’Action')+'</b> à chaque tour.'}},
 /* Points d'Action, Points de Mouvement : le porteur dispose de x points de plus à chaque tour. Les améliorations qui en
    donnent restent à part. */
 pointsaction:{cle:'pointsaction',nom:'Points d’Action',type:'pass',aide:'Le porteur dispose de x points d’Action de plus à chaque tour.',
  params:[{cle:'x',nom:'x',type:'nombre',defaut:1,min:1,max:9}],
  phrase(p){const x=Math.max(1,Math.min(9,Math.trunc(Number(p&&p.x))||1));return 'Le porteur dispose de <b>+'+x+' point'+(x>1?'s':'')+' d’Action</b> à chaque tour.'}},
 pointsmouvement:{cle:'pointsmouvement',nom:'Points de Mouvement',type:'pass',aide:'Le porteur dispose de x points de Mouvement de plus à chaque tour.',
  params:[{cle:'x',nom:'x',type:'nombre',defaut:1,min:1,max:9}],
  phrase(p){const x=Math.max(1,Math.min(9,Math.trunc(Number(p&&p.x))||1));return 'Le porteur dispose de <b>+'+x+' point'+(x>1?'s':'')+' de Mouvement</b> à chaque tour.'}},
 /* Enragement : chaque critique du porteur ajoute à ses dégâts, jusqu'à la fin du combat ; +1, +2 avec son
    amélioration. Le compte repart de zéro quand le combat finit. */
 enragement:{cle:'enragement',nom:'Enragement',type:'pass',
  aide:'Passif : chaque critique réalisé augmente les dégâts du porteur de +1 jusqu’à la fin du combat.',params:[],
  phrase(){return 'Chaque <b>critique</b> réalisé augmente vos <b>dégâts de +1</b> jusqu’à la fin du combat.'}},
 enragementplus:{cle:'enragementplus',nom:'Enragement +2',court:'+2',type:'ame',
  aide:'Amélioration : chaque critique augmente les dégâts de +2 au lieu de +1.',params:[],
  phrase(){return 'Chaque <b>critique</b> augmente vos <b>dégâts de +2</b> au lieu de +1.'}},
 reamorcage:{cle:'reamorcage',nom:'Réamorceur',type:'pass',
  aide:'Passif : au contact d’un piège réamorçable, déclenché ou désamorcé, le porteur peut le réamorcer.',
  params:[],
  phrase(){return 'Le porteur peut <b>réamorcer un piège</b> réamorçable, déclenché ou désamorcé, à son contact.'}},
 insaisissable:{cle:'insaisissable',nom:'Insaisissable',type:'pass',
  aide:'Passif : le porteur ignore les Dégâts d’Opportunité quand il effectue un mouvement, et entrer ou sortir de la zone de contact d’un adversaire n’interrompt pas son mouvement.',
  params:[],
  phrase(){return 'Le porteur <b>ignore les Dégâts d’Opportunité</b> en effectuant un mouvement. Entrer ou sortir de la zone de contact d’un adversaire <b>n’interrompt pas</b> son mouvement.'}},
 /* Meute : un passif d'adversaire, la bête qui chasse en groupe. Un allié dans sa zone de
    contact, et le porteur double son bonus de dégâts ; la table mesure qui touche qui. */
 meute:{cle:'meute',nom:'Meute',type:'pass',monstre:true,
  aide:'Passif : si un allié est dans sa zone de contact, le porteur double son bonus de dégâts.',
  params:[],
  phrase(){return 'Si un <b>allié</b> est dans sa zone de contact, le porteur <b>double son bonus de dégâts</b>.'}},
 /* Invocation : un adversaire en appelle un autre du bestiaire, posé sur la carte là où le
    MJ clique. Le modèle se choisit à la création du talent ; son nom se lit par la page,
    qui seule connaît le bestiaire. */
 /* v0.970 — Talents d'adversaires du roncier (Ronceur, Moisi, Pot-Gueule, Brindille, Ysembrin…). */
 agrippe:{cle:'agrippe',nom:'Agripper',type:'act',bouton:'Agripper',monstre:true,attaque:true,aide:'Action : 1 Attaque au contact ; touchée, la cible est Entravée. Se libérer : 1 PM et un test de Force.',
  params:[{cle:'rouges',nom:'Dés rouges',type:'nombre',defaut:1,min:0,max:6},{cle:'bonus',nom:'Bonus de dégâts',type:'nombre',defaut:0,min:0,max:30},
   {cle:'degats',nom:'Ses Dégâts',type:'choix',defaut:'oui',options:[['oui','s’ajoutent'],['non','ne comptent pas']]},
   {cle:'reussites',nom:'Réussites de Force pour se libérer',type:'nombre',defaut:2,min:1,max:6}],
  phrase(p){const n=p&&Number.isFinite(Number(p.rouges))?Number(p.rouges):1,b=Math.max(0,Math.trunc(Number(p&&p.bonus))||0),d=!(p&&p.degats==='non');
   return 'Au contact, vous infligez <b>Entravé</b> et <b>'+n+' dé'+(n>1?'s':'')+' rouge'+(n>1?'s':'')+'</b>'+(d?' + Dégâts':'')+(b?' + '+b:'')+'. Se libérer : <b>1 PM</b>, test de <b>Force '+((p&&p.reussites)||2)+'</b>.'}},
 vulnerablefeu:{cle:'vulnerablefeu',nom:'Vulnérable au Feu',type:'pass',monstre:true,aide:'Passif : sous Feu, 1 dé rouge de dégâts en plus à chaque tour.',
  params:[],phrase(){return 'Sous <b>Feu</b>, subit <b>1 dé rouge</b> de dégâts en plus à chaque tour.'}},
 pique:{cle:'pique',nom:'Pique',type:'pass',monstre:true,aide:'Passif : ses attaques visent l’aventurier qui vient de soigner.',
  params:[],phrase(){return 'Vise en priorité l’aventurier qui vient de lancer un <b>soin</b>.'}},
 enracine:{cle:'enracine',nom:'Enraciné',type:'pass',monstre:true,aide:'Passif : Immobilisé en permanence, ne peut être ni déplacé ni mis Au sol ; le quitter ne provoque pas d’attaque d’opportunité.',
  params:[],phrase(){return 'Le porteur est <b>Immobilisé</b> en permanence et ne peut pas être mis <b>Au sol</b>.'}},
 spores:{cle:'spores',nom:'Spores',type:'pass',monstre:true,aide:'Passif : après chaque Attaque reçue, le porteur inflige Nécrose 1 à tous les adversaires à son contact.',
  params:[],phrase(){return 'Après chaque <b>Attaque</b> reçue, inflige <b>Nécrose 1</b> à tous les adversaires à son contact.'}},
 sensiblefongicide:{cle:'sensiblefongicide',nom:'Sensible au fongicide',type:'pass',monstre:true,aide:'Passif : un Fongicide amer lancé sur lui inflige 2 dés blancs contre sa DEF.',
  params:[],phrase(){return 'Le <b>Fongicide amer</b> lancé sur lui inflige <b>2 dés blancs</b>.'}},
 traque:{cle:'traque',nom:'Acharnement (adversaire)',type:'pass',monstre:true,aide:'Passif : ses attaques visent le dernier aventurier qui l’a blessé.',
  params:[],phrase(){return 'Attaque toujours le dernier aventurier qui l’a touché.'}},
 // v1.539 : Toucher Glacial — ses critiques (qui touchent) infligent x d6 crans de Gel.
 toucherglacial:{cle:'toucherglacial',nom:'Toucher Glacial',type:'pass',monstre:true,aide:'Passif : ses critiques infligent x d6 crans de Gel.',
  params:[{cle:'des',nom:'Dés de Gel (d6)',type:'nombre',defaut:1,min:1,max:6}],phrase(p){const x=Math.max(1,Math.min(6,Math.trunc(Number(p&&p.des))||1));return 'Vos <b>critiques</b> infligent <b>'+x+'d6 Gel</b>.'}},
 avaler:{cle:'avaler',nom:'Avaler',type:'pass',monstre:true,aide:'Passif : sur un critique au contact, la cible est Au sol et subit Corruption 2.',
  params:[],phrase(){return 'Sur un <b>critique</b> au contact, la cible est <b>Au sol</b> et subit <b>Corruption 2</b>.'}},
 chargesanglier:{cle:'chargesanglier',nom:'Charge (adversaire)',type:'pass',monstre:true,aide:'Passif : au début du tour, s’il n’est au contact d’aucun aventurier, il se jette au contact du plus proche et le met Au sol.',
  params:[],phrase(){return 'S’il commence son tour à distance, il passe au contact et met la cible <b>Au sol</b>.'}},
 centyeux:{cle:'centyeux',nom:'Cent yeux',type:'pass',monstre:true,aide:'Passif : ne peut jamais être Surpris.',
  params:[],phrase(){return 'Ne peut jamais être <b>Surpris</b>.'}},
/* v1.020 — Les spectres de la tour d'azur : Hors d'atteinte, Hantise du sel, et ce que font ses lieutenants, son boss, le Sablier
    et Aubin. Grégaire, Reformation et Ancré restent en texte. */
 // v1.537 : Éthéré, le talent passif d'adversaire : le porteur est Éthéré, sans rien d'autre.
 ethere:{cle:'ethere',nom:'Éthéré',type:'pass',monstre:true,aide:'Passif : le porteur est Éthéré (voir l’état).',params:[],phrase(p){return 'Vous êtes <b>Éthéré</b>.'}},
 horsatteinte:{cle:'horsatteinte',nom:'Hors d’atteinte',type:'pass',monstre:true,aide:'Passif : le porteur est Éthéré (voir l’état) ; Sels bleus, Onguent de lest, Élixir de seuil et Tangible passent outre.',
  params:[],phrase(p){return 'Le porteur est <b>Éthéré</b> : il ignore les dégâts et les états physiques. <b>Sels bleus</b>, <b>Onguent de lest</b>, <b>Élixir de seuil</b> et <b>Tangible</b> passent outre.'}},
 hantisesel:{cle:'hantisesel',nom:'Hantise du sel',type:'pass',monstre:true,aide:'Passif : un Sel bleu lui inflige 2 dés rouges et le rend Tangible jusqu’à la fin du tour suivant ; il ne franchit pas un seuil de Sel bleu.',
  params:[],phrase(p){return 'Un <b>Sel bleu</b> : <b>2 dés rouges</b> et <b>Tangible</b> ; ne franchit pas un seuil de sel.'}},
 source:{cle:'source',nom:'Source',type:'pass',monstre:true,aide:'Passif : 2 dés verts à chaque fin de tour ; un Sel bleu lancé sur lui coupe la Source 2 tours.',
  params:[],phrase(p){return 'À chaque fin de tour : <b>2 dés verts</b>. Un <b>Sel bleu</b> la coupe <b>2 tours</b>.'}},
 debordementpuits:{cle:'debordementpuits',nom:'Débordement (adversaire)',type:'pass',monstre:true,aide:'Passif : sous la moitié de ses PV, à chaque fin de tour, Gel 1 à tous les aventuriers de sa pièce.',
  params:[],phrase(p){return 'Sous la moitié de ses PV : <b>Gel 1</b> à sa pièce en fin de tour.'}},
 mesfilles:{cle:'mesfilles',nom:'Mes filles',type:'pass',monstre:true,aide:'Passif : à la moitié de ses PV, appelle 2 adversaires du modèle choisi (Pleureuses).',
  params:[{cle:'modele',nom:'Adversaire appelé',type:'modele',defaut:''}],phrase(p){return 'À la moitié de ses PV : appelle <b>2</b> alliés.'}},
 orbite:{cle:'orbite',nom:'Orbite',type:'pass',monstre:true,aide:'Passif : tant qu’un adversaire standard qui porte Orbite vit, le chef qui la porte ne peut pas être visé à distance.',
  params:[],phrase(p){return 'Tant qu’un <b>Orbe</b> vit, le chef ne se vise pas <b>à distance</b>.'}},
 liens:{cle:'liens',nom:'Liens',type:'pass',monstre:true,aide:'Passif : +1 DEF par chaîne encore intacte — les adversaires choisis, s’ils n’ont pas encore été vaincus dans la campagne.',
  params:[{cle:'modele',nom:'Première chaîne',type:'modele',defaut:''},{cle:'modele2',nom:'Seconde chaîne',type:'modele',defaut:''}],phrase(p){return '<b>+1 DEF</b> par chaîne encore intacte.'}},
 planetaire:{cle:'planetaire',nom:'Planétaire emballé',type:'pass',monstre:true,aide:'Passif : sous la moitié de ses PV, à chaque fin de tour, 1 dé bleu sur un aventurier au hasard, sans DEF.',
  params:[],phrase(p){return 'Sous la moitié de ses PV : <b>1 dé bleu</b> sur un aventurier au hasard en fin de tour.'}},
 creancier:{cle:'creancier',nom:'Créancier',type:'pass',monstre:true,aide:'Passif : en phase 1, tant que le Sablier tient, seuls les Sels bleus, l’Élixir de seuil ou une cible Tangible la blessent ; l’Onguent de lest est sans effet.',
  params:[],phrase(p){return 'Phase 1 : l’<b>Onguent de lest</b> est sans effet.'}},
 prelevement:{cle:'prelevement',nom:'Prélèvement',type:'pass',monstre:true,aide:'Passif : en phase 1, à chaque fin de tour, Nécrose 1 sur l’aventurier aux PV les plus hauts.',
  params:[],phrase(p){return 'Phase 1 : <b>Nécrose 1</b> à l’aventurier aux PV les plus hauts, en fin de tour.'}},
 exigible:{cle:'exigible',nom:'Exigible',type:'pass',monstre:true,aide:'Passif : phase 2 quand le Sablier est brisé ou à la moitié de ses PV ; elle vise Aubin, et d’abord un aventurier à son contact. Si Aubin tombe, elle regagne 40 PV et passe en phase 2.',
  params:[],phrase(p){return 'Phase 2 : elle vise <b>Aubin</b>, et d’abord qui le couvre.'}},
 mortsrendues:{cle:'mortsrendues',nom:'Morts rendues',type:'pass',monstre:true,aide:'Passif : en phase 2, à chaque fin de tour, 1 dé rouge sur un aventurier au hasard, sans DEF ; si le Sablier tient encore, 2 dés verts pour elle.',
  params:[],phrase(p){return 'Phase 2 : <b>1 dé rouge</b> au hasard en fin de tour ; <b>2 dés verts</b> si le Sablier tient.'}},
 rappel:{cle:'rappel',nom:'Rappel',type:'pass',monstre:true,aide:'Passif : aux tours pairs, appelle 2 adversaires du modèle choisi (Veilleurs pâles) aux étoiles fendues, un de moins par étoile rescellée.',
  params:[{cle:'modele',nom:'Adversaire appelé',type:'modele',defaut:''}],phrase(p){return 'Tours pairs : <b>2</b> alliés aux étoiles fendues, un de moins par étoile rescellée.'}},
 selbleu:{cle:'selbleu',nom:'Sel bleu',type:'act',monstre:true,bouton:'Sel bleu',aide:'Action, 3 fois par combat : donne 1 Sel bleu à un aventurier à son contact.',
  params:[],phrase(p){return 'Donne <b>1 Sel bleu</b> à un aventurier au contact (<b>3</b> par combat).'}},
 resceller:{cle:'resceller',nom:'Resceller',type:'act',monstre:true,bouton:'Resceller',aide:'Action : avec la Cire de sceau d’un aventurier à son contact, rebouche une étoile fendue à son contact.',
  params:[],phrase(p){return 'Avec une <b>Cire de sceau</b>, rebouche une <b>étoile fendue</b>.'}},
 dispersion:{cle:'dispersion',nom:'Dispersion',type:'pass',monstre:true,aide:'Passif : à 0 PV, Gel 1 aux aventuriers à son contact.',
  params:[],phrase(p){return 'À 0 PV : <b>Gel 1</b> à qui le touche.'}},
 horsetoile:{cle:'horsetoile',nom:'Hors de l’étoile',type:'pass',monstre:true,aide:'Passif : Invisible au début du combat, jusqu’à sa première attaque, qui gagne 1 dé blanc.',
  params:[],phrase(p){return '<b>Invisible</b> jusqu’à sa première attaque, qui gagne <b>1 dé blanc</b>.'}},
 invisibleadv:{cle:'invisibleadv',nom:'Invisible (adversaire)',type:'pass',monstre:true,aide:'Passif : ne peut être visé qu’après avoir attaqué ce tour, ou dans la lumière d’une Lanterne de veille.',
  params:[],phrase(p){return 'Ne se vise qu’après avoir attaqué ce tour, ou sous la <b>Lanterne de veille</b>.'}},
 appel:{cle:'appel',nom:'Appel',type:'pass',monstre:true,aide:'Passif : au début du combat, réveille 2 adversaires du modèle choisi (Grimoires volants).',
  params:[{cle:'modele',nom:'Adversaire appelé',type:'modele',defaut:''}],phrase(p){return 'Au début du combat : réveille <b>2</b> alliés.'}},
 serment:{cle:'serment',nom:'Serment',type:'reac',monstre:true,aide:'Réaction, une fois par tour : prend un coup à la place d’un spectre allié à son contact.',
  params:[],phrase(p){return 'Une fois par tour, prend un coup à la place d’un <b>spectre</b> allié.'}},
 replique:{cle:'replique',nom:'Réplique',type:'reac',monstre:true,aide:'Réaction : après avoir réussi une Esquive, effectue son Attaque ou Attaque spéciale (la première de la liste) contre l’adversaire qui vient de l’attaquer.',
  params:[],phrase(p){return 'Après une <b>Esquive</b> réussie, frappe celui qui l’attaquait de sa <b>première attaque</b>.'}},
 mannequin:{cle:'mannequin',nom:'Mannequin',type:'pass',monstre:true,aide:'Passif : mannequin d’entraînement — neutre ; l’attaquer ne déclenche pas de combat ; ses attaques ne coûtent pas de PA.',
  params:[],phrase(p){return 'Vous êtes un mannequin d’entraînement : <b>neutre</b>, vous attaquer ne déclenche pas de combat ; vous attaquez sans dépenser de <b>PA</b>.'}},
 seuilgardien:{cle:'seuilgardien',nom:'Seuil',type:'reac',monstre:true,aide:'Réaction, une fois par tour : un aventurier qui entre dans sa zone de contact subit ses Dégâts d’opportunité.',
  params:[],phrase(p){return 'Qui entre à son contact subit une <b>attaque d’opportunité</b>.'}},
 statue:{cle:'statue',nom:'Statue',type:'pass',monstre:true,aide:'Passif : caché, il ne s’éveille que si un aventurier passe en vue d’elle avec une lumière, ou en courant (plus de 9 m d’un seul déplacement).',
  params:[],phrase(p){return 'Ne s’éveille qu’à une <b>lumière</b> ou à une <b>course</b>.'}},
 /* v1.018 — Intangible : spectres, ectoplasmes, arcaniques. Les coups ne lui font aucun dégât, à moins qu'il ne soit Tangible ou
    que son agresseur ne le perce (Onguent de lest, Élixir de seuil). */
 intangible:{cle:'intangible',nom:'Intangible',type:'pass',monstre:true,aide:'Passif : les coups ne lui font aucun dégât, à moins qu’il ne soit Tangible ou que l’arme ou le sort ne le perce.',
  params:[],phrase(){return 'Les coups ne lui font <b>aucun dégât</b>, sauf s’il est <b>Tangible</b>.'}},
 enlacer:{cle:'enlacer',nom:'Enlacer',type:'pass',monstre:true,aide:'Passif : sur un critique, tous ses adversaires au combat subissent ses Dégâts en Nécrose et sont Entravés. Se libérer : 1 PM et un test de Force.',
  params:[{cle:'reussites',nom:'Réussites de Force pour se libérer',type:'nombre',defaut:2,min:1,max:6}],
  phrase(p){return 'Sur un <b>critique</b>, tous ses adversaires au combat subissent ses <b>Dégâts</b> en <b>Nécrose</b> et sont <b>Entravés</b>. Se libérer : <b>1 PM</b>, test de <b>Force '+((p&&p.reussites)||2)+'</b>.'}},
 rosesfanees:{cle:'rosesfanees',nom:'Roses fanées',type:'act',monstre:true,bouton:'Roses fanées',aide:'Action, une fois par tour : soigne de 2 dés verts l’allié blessé le plus bas du modèle choisi (pas le porteur).',
  params:[{cle:'modele',nom:'Allié soigné',type:'modele',defaut:''}],phrase(){return 'Soigne un allié de <b>2 dés verts</b>.'}},
 enracinee:{cle:'enracinee',nom:'Enracinée',type:'pass',monstre:true,aide:'Passif, une fois par combat : sous la moitié de ses PV, devient Immobilisée, gagne Armure 10 ; en fin de tour, 1 dé blanc à chaque aventurier au contact.',
  params:[],phrase(){return 'À la moitié de ses PV : devient <b>Immobilisée</b>, gagne <b>Armure 10</b>, et chaque aventurier au contact subit <b>1 dé blanc</b> en fin de tour.'}},
 service:{cle:'service',nom:'Service',type:'act',monstre:true,gratuit:true,bouton:'Service',aide:'Action gratuite, une fois par combat : réveille des alliés du modèle choisi, à son contact.',
  params:[{cle:'modele',nom:'Allié réveillé',type:'modele',defaut:''},{cle:'nombre',nom:'Nombre',type:'nombre',defaut:2,min:1,max:6}],
  phrase(p){return 'Une fois par combat : réveille <b>'+((p&&p.nombre)||2)+'</b> alliés à son contact.'}},
 semis:{cle:'semis',nom:'Semis',type:'abon',monstre:true,gratuit:true,bouton:'Semis',aide:'Action bonus, une fois par tour : invoque 1d6 alliés du modèle choisi (Ronceurs), autour du porteur.',
  params:[{cle:'modele',nom:'Allié invoqué',type:'modele',defaut:''}],
  phrase(p){return 'Action bonus, une fois par tour : invoque <b>1d6</b> Ronceurs.'}},
 racinedevie:{cle:'racinedevie',nom:'Racine de vie',type:'pass',monstre:true,aide:'Passif : à la fin de chaque tour, le porteur et chacun de ses alliés dans sa zone de contact reçoivent Onde et 2 dés verts de soin.',
  params:[],phrase(){return 'À la fin de chaque tour, vous et chacun de vos alliés dans votre zone de contact recevez <b>Onde</b> et <b>2 dés verts</b> de soin.'}},
 grenier:{cle:'grenier',nom:'Le grenier est son corps',type:'pass',monstre:true,aide:'Passif : phase 2, ne se déplace plus ; en fin de tour, une ronce frappe un aventurier au hasard pour 1 dé rouge, sans DEF.',
  params:[],phrase(){return 'Phase 2 : ne se déplace plus. En fin de tour, <b>1 dé rouge</b> à un aventurier au hasard.'}},
 inflammable:{cle:'inflammable',nom:'Inflammable',type:'pass',monstre:true,aide:'Passif : sous Feu, subit le double des dégâts.',
  params:[],phrase(){return 'Subit le <b>double</b> des dégâts sous <b>Feu</b>.'}},
 invocation:{cle:'invocation',nom:'Invocation',type:'act',monstre:true,bouton:'✦ Invocation',
  aide:'Action : pose sur la carte, là où tu cliques, un allié du bestiaire.',
  params:[{cle:'modele',nom:'Adversaire invoqué',type:'modele',defaut:''}],
  phrase(p){const nom=typeof nomModele==='function'?nomModele(p&&p.modele):'';
   return 'Le porteur invoque <b>'+(nom||'un combattant du bestiaire')+'</b>, allié, posé sur la carte où le MJ le veut.'}},
 /* Régénération : le porteur se soigne — d'un montant fixe, de dés, ou de son Endurance ou
    sa Vie majorées — aussitôt frappé, au début du tour ou à sa fin ; un état peut l'en
    empêcher tant qu'il le porte. */
 regeneration:{cle:'regeneration',nom:'Régénération',type:'pass',monstre:true,
  aide:'Passif : le porteur regagne des PV à chaque tour, ou dès qu’il est frappé.',
  params:[{cle:'quantite',nom:'Quantité',type:'nombre',defaut:2,min:1,max:99},
   {cle:'forme',nom:'Sous la forme de',type:'choix',defaut:'fixe',options:[['fixe','PV'],['des','dés (d6)'],['endu','PV + Endurance'],['vie','PV + Vie']]},
   {cle:'moment',nom:'Se produit',type:'choix',defaut:'debut',options:[['immediat','immédiatement, dès qu’il est frappé'],['debut','au début du tour'],['fin','à la fin du tour']]},
   {cle:'bloque',nom:'Empêchée par l’état',type:'choix',defaut:'',options:CHOIX_ETAT}],
  phrase(p){const n=Math.max(1,(p&&p.quantite)|0),f=p&&p.forme,m=p&&p.moment,b=p&&p.bloque;
   const combien=f==='des'?'<b>'+n+'d6</b>':f==='endu'?'<b>'+n+' + Endurance</b>':f==='vie'?'<b>'+n+' + Vie</b>':'<b>'+n+'</b>';
   const quand=m==='immediat'?'<b>dès qu’il est frappé</b>':m==='fin'?'<b>à la fin du tour</b>':'<b>au début du tour</b>';
   return 'Le porteur se soigne de '+combien+' PV '+quand+'.'+(b?' <b>'+b+'</b> l’en empêche tant qu’il le porte.':'')}},
 /* Nuée : le porteur peut occuper l'espace d'un autre socle, et s'y superposer. */
 nuee:{cle:'nuee',nom:'Nuée',type:'pass',monstre:true,
  aide:'Passif : le porteur peut finir son mouvement sur un token et traverser les tokens adverses.',params:[],
  phrase(){return 'Le porteur peut <b>finir son mouvement sur un token</b> et <b>traverser les tokens adverses</b>.'}},
 /* Glissant : un adversaire qui finit son mouvement sur le token du porteur — le token, pas sa zone de contact —
    tombe Au sol, et le porteur, s'il était caché, est révélé. Le porteur ne barre pas le passage à ses
    adversaires : on peut lui marcher dessus. */
 glissant:{cle:'glissant',nom:'Glissant',type:'pass',monstre:true,
  aide:'Passif : un adversaire qui finit son mouvement sur le token du porteur subit Au sol ; le porteur, s’il était caché, est ensuite révélé.',params:[],
  phrase(){return 'Un adversaire qui finit son mouvement <b>sur le token</b> du porteur subit <b>Au sol</b>. Le porteur est ensuite <b>révélé</b> s’il était caché.'}},
 /* Dévorant : en se déplaçant, le porteur blesse chaque socle adverse qu'il fait entrer dans sa zone
    de contact, même en passant — une fois par socle et par déplacement. */
 devorant:{cle:'devorant',nom:'Dévorant',type:'pass',monstre:true,
  aide:'Passif : le porteur blesse les socles adverses qu’il fait entrer dans sa zone de contact, même en passant.',
  params:PARAMS_MONTANT,
  phrase(p){return 'Le porteur inflige '+phraseMontant(p)+' aux socles adverses qu’il fait entrer dans sa zone de contact, <b>même en passant</b>.'}},
 /* Épines : un socle adverse qui entre dans la zone de contact du porteur en est blessé aussitôt. */
 epines:{cle:'epines',nom:'Épines',type:'pass',monstre:true,
  aide:'Passif : un socle adverse qui entre dans la zone de contact du porteur est blessé aussitôt.',
  params:PARAMS_MONTANT,
  phrase(p){return 'Quand un socle adverse entre dans sa zone de contact, le porteur lui inflige '+phraseMontant(p)+' <b>aussitôt</b>.'}},
 /* Tourbillon : l'attaque du porteur frappe tous les adversaires de sa zone de contact. */
 tourbillon:{cle:'tourbillon',nom:'Tourbillon',type:'pass',monstre:true,
  aide:'Passif : l’attaque du porteur frappe tous les adversaires de sa zone de contact.',params:[],
  phrase(){return 'L’attaque du porteur frappe <b>tous les adversaires</b> de sa zone de contact.'}},
 /* Trembleterre : une action d'adversaire. Les dés de l'une de ses attaques spéciales, lancés une fois, frappent tous les
    aventuriers de la carte, vus ou non, chacun derrière sa DEF ; pour chacun, les dégâts sont multipliés par le nombre de
    ses alliés dans sa zone de contact, une fois au moins. */
 trembleterre:{cle:'trembleterre',nom:'Trembleterre',type:'act',monstre:true,bouton:'Trembleterre',
  aide:'Action : les dégâts d’une attaque spéciale du porteur frappent tous les aventuriers, multipliés pour chacun par le nombre de ses alliés dans sa zone de contact.',
  params:[{cle:'attaque',nom:'Attaque spéciale n°',type:'nombre',defaut:1,min:1,max:8}],
  phrase(p){const n=Math.max(1,(p&&p.attaque)|0);
   return 'Vous infligez vos dégâts de l’<b>attaque spéciale n°'+n+'</b> à <b>tous les aventuriers</b>, visibles ou non. Pour chacun, ces dégâts sont <b>multipliés par le nombre de ses alliés</b> dans sa zone de contact.'}},
 /* Péril : sous un seuil de ses PV, le porteur double ses dégâts — ou les divise par deux. */
 peril:{cle:'peril',nom:'Péril',type:'pass',monstre:true,
  aide:'Passif : sous un seuil de ses PV, le porteur double ses dégâts, ou les divise par deux.',
  params:[{cle:'effet',nom:'Ses dégâts',type:'choix',defaut:'double',options:[['double','doublés'],['moitie','divisés par deux']]},
   {cle:'seuil',nom:'Sous',type:'nombre',defaut:50,min:5,max:95,pas:5,unite:'%'}],
  phrase(p){const s=Math.max(5,Math.min(95,Math.trunc(Number(p&&p.seuil))||50));
   return 'Sous <b>'+s+' %</b> de ses PV, le porteur '+(p&&p.effet==='moitie'?'<b>divise par deux</b>':'<b>double</b>')+' ses dégâts.'}},
 /* Éclaboussure : frappé, le porteur rend un état, son bonus de dégâts ou des dégâts fixes — à qui le
    frappe, ou à tous les adversaires au contact ; à chaque attaque, ou aux attaques au contact seules. */
 eclaboussure:{cle:'eclaboussure',nom:'Éclaboussure',type:'pass',monstre:true,
  aide:'Passif : frappé, le porteur inflige un état ou des dégâts à qui le frappe, ou à tous les adversaires au contact.',
  params:[{cle:'quoi',nom:'Inflige',type:'choix',defaut:'etat',options:[['etat','un état'],...PARAMS_MONTANT[0].options]},
   {cle:'etat',nom:'État',type:'choix',defaut:'Poison',options:CHOIX_ETAT.slice(1)},PARAMS_MONTANT[1],
   {cle:'cible',nom:'À',type:'choix',defaut:'attaquant',options:[['attaquant','l’adversaire qui le frappe'],['contact','tous les adversaires au contact']]},
   {cle:'quand',nom:'Quand il subit',type:'choix',defaut:'toute',options:[['toute','toute attaque'],['contact','une attaque au contact']]}],
  phrase(p){const quoi=(p&&p.quoi)||'etat';
   return 'Quand il subit '+(p&&p.quand==='contact'?'<b>une attaque au contact</b>':'<b>toute attaque</b>')+', le porteur inflige '
    +(quoi==='etat'?'<b>'+((p&&p.etat)||'Poison')+'</b>':phraseMontant({...p,montant:quoi}))+' à '+(p&&p.cible==='contact'?'<b>tous les adversaires au contact</b>':'<b>l’adversaire qui le frappe</b>')+'.'}},
 mauvaissort:{cle:'mauvaissort',nom:'Mauvais Sort',type:'pass',monstre:true,
  aide:'Passif : un combattant qui cible le porteur relance son meilleur dé de dégâts, avant le calcul des dégâts.',
  params:[],
  phrase(){return 'Qui cible le porteur <b>relance son meilleur dé</b> de dégâts, avant le calcul.'}},
 /* Attaque État : une action. Le porteur effectue une attaque — celle de son bouton, cibles
    et geste compris — et, selon l'issue, gagne l'état réglé : s'il tue la cible, ou si elle
    en réchappe. C'est le porteur qui reçoit l'état, jamais la cible. */
 attaqueetat:{cle:'attaqueetat',nom:'Attaque d’état',anciens:['Attaque État'],type:'act',bouton:'⚔ Attaque d’état',attaque:true,
  aide:'Action : le porteur effectue une attaque et, selon son issue, gagne un état.',
  params:[{cle:'condition',nom:'Le porteur gagne l’état si',type:'choix',defaut:'tue',
    options:[['tue','il tue la cible'],['survit','la cible n’est pas tuée']]},
   {cle:'etat',nom:'État gagné',type:'choix',defaut:'',options:CHOIX_ETAT}],
  phrase(p){const e=p&&p.etat,c=p&&p.condition;
   return 'Le porteur effectue <b>une attaque</b>. '+(c==='survit'?'Si <b>la cible n’est pas tuée</b>':'S’il <b>tue la cible</b>')
    +', il gagne <b>'+(e||'un état à régler')+'</b>.'}},
 /* Les améliorations d'une Attaque d'état, réglées sur son état — Blindage pour l'Attaque Blindée. Automatique : l'état se
    gagne quoi qu'il arrive, et Onde avec lui au palier 2. Relance : déjà porteur de l'état, 1 PA, 2 au palier 2. */
 attaqueetatauto:{cle:'attaqueetatauto',nom:'Attaque d’état — automatique',court:'automatique',type:'ame',
  aide:'Amélioration d’Attaque d’état : le porteur gagne l’état automatiquement ; au palier 2, il gagne aussi Onde.',
  params:[{cle:'etat',nom:'État de l’attaque',type:'choix',defaut:'Blindage',options:ETATS_JEU.map(e=>[e,e])}],volets:[{cle:'onde',nom:'Gagne aussi Onde',palier:2}],
  phrase(p,palier,v){const e=(p&&p.etat)||'Blindage',k=(v||{onde:2}).onde,onde=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return onde?'Vous gagnez <b>'+e+'</b> et <b>Onde</b>.':'Vous gagnez <b>'+e+'</b> automatiquement.'}},
 attaqueetatpa:{cle:'attaqueetatpa',nom:'Attaque d’état — relance',court:'relance',type:'ame',
  aide:'Amélioration d’Attaque d’état : si le porteur a déjà l’état, il gagne 1 PA ; 2 PA au palier 2.',
  params:[{cle:'etat',nom:'État de l’attaque',type:'choix',defaut:'Blindage',options:ETATS_JEU.map(e=>[e,e])}],volets:[{cle:'deux',nom:'2 PA',palier:2}],
  phrase(p,palier,v){const e=(p&&p.etat)||'Blindage',k=(v||{deux:2}).deux,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'Si vous avez déjà <b>'+e+'</b>, vous gagnez <b>'+(deux?'2 PA':'1 PA')+'</b>.'}},
 /* Meneur : un passif. Le porteur augmente les dégâts, la DEF ou — temporairement — les
    PV max d'un, deux ou tous ses alliés au contact ou dans sa ligne de vue : les plus
    proches d'abord. C'est la table qui sait qui est où ; le moteur ne fait que choisir. */
 /* Meneur : un passif. Le porteur augmente les dégâts, la DEF ou les PV max de ses alliés :
    le plus proche, les deux plus proches ou tous, au contact, en vue ou n'importe où ; d'un
    nombre fixe, ou de son propre bonus (ses dégâts, sa DEF). Chaque palier a ses réglages. */
 meneur:{cle:'meneur',nom:'Meneur',type:'pass',
  aide:'Passif : le porteur augmente les dégâts, la DEF ou les PV max, temporairement, de son allié le plus proche, de deux ou de tous ses alliés, au contact, en vue ou n’importe où ; d’un nombre fixe, ou de son propre bonus.',
  params:[{cle:'quoi',nom:'Ce qu’il augmente',type:'choix',defaut:'dmg',options:[['dmg','les dégâts'],['def','la DEF'],['pv','les PV max, temporairement']]},
   {cle:'base',nom:'De combien',type:'choix',defaut:'fixe',options:[['fixe','un nombre fixe'],['porteur','le bonus du porteur : ses dégâts, sa DEF'],['niveau','votre Niveau']]},
   {cle:'valeur',nom:'Nombre fixe',type:'nombre',defaut:1,min:1,max:20},
   {cle:'combien',nom:'Pour',type:'choix',defaut:'un',options:[['un','l’allié le plus proche'],['deux','les deux alliés les plus proches'],['tous','tous les alliés']]},
   {cle:'portee',nom:'Qui se trouve',type:'choix',defaut:'contact',options:[['contact','au contact'],['vue','dans la ligne de vue'],['partout','n’importe où']]}],
  phrase(p){const quoi=(p&&p.quoi)||'dmg',q={dmg:'les dégâts',def:'la DEF',pv:'les PV max temporaires'}[quoi]||'les dégâts';
   const qui={un:'votre allié le plus proche',deux:'vos deux alliés les plus proches',tous:'tous vos alliés'}[p&&p.combien]||'votre allié le plus proche';
   const ou={vue:' dans votre ligne de vue',partout:''}[p&&p.portee]??' au contact';
   const de=p&&p.base==='niveau'?'+ Niveau (votre niveau)':bonusDuMeneur(p)?(quoi==='def'?'votre DEF':'vos dégâts'):'+'+Math.max(1,(p&&p.valeur)|0);
   return 'Vous augmentez <b>'+q+'</b> de <b>'+qui+ou+'</b> de <b>'+de+'</b>.'}},
 /* Bonus de caractéristique : un nœud d'arbre qui n'est pas un talent. Appris, il ajoute
    à la fiche : des PV max, de l'Endurance, de la Vie, des dégâts, ou un point à une
    compétence. La fiche garde ses valeurs propres ; le bonus s'ajoute à la lecture. */
 bonus:{cle:'bonus',nom:'Bonus de caractéristique',type:'pass',
  aide:'Un nœud d’arbre qui n’est pas un talent : +x PV max, Endurance, Vie, DEF, Dégâts, Orbes mystiques, PA, PM, mètres de mouvement, Armure ou un état au début du combat, ou un point à une compétence.',
  // v1.137 : DEF, mètres de mouvement, Armure au début du combat, un état au début du combat.
  params:[{cle:'carac',nom:'Caractéristique',type:'choix',defaut:'pv',options:[['pv','PV max'],['endu','Endurance'],['vie','Vie'],['def','DEF'],['dmg','Dégâts'],['orbe','Orbe mystique'],['pa','Point d’Action'],['pm','Point de Mouvement'],['metres','Mètres de mouvement'],['armure','Armure au début du combat'],['etat','État au début du combat'],['etatadv','État infligé à un adversaire au début du combat'],['comp','Compétence']]},
   {cle:'valeur',nom:'Bonus',type:'nombre',defaut:1,min:1,max:20},
   {cle:'comp',nom:'Compétence',type:'choix',defaut:'0',options:COMPETENCES.map((n,i)=>[String(i),n])},
   {cle:'etat',nom:'État',type:'choix',defaut:'Rage',options:ETATS_JEU.map(e=>[e,e])}],
  phrase(p){return '<b>'+libelleBonus(p)+'</b>.'}},
 /* Provocation : une action. Un adversaire en ligne de vue doit faire un mouvement vers le
    porteur — l'adversaire visé s'il est en vue, sinon le premier en vue — jusqu'au contact,
    les murs l'arrêtant ; puis le porteur effectue une attaque contre lui. */
 /* Ignition : une amélioration. L'orbe ne frappe plus, il allume : lancé sur un allié, il
    charge sa prochaine attaque au contact de l'affection que portent les orbes. L'allié doit
    être désigné — on ne brûle pas un camarade par mégarde. Là encore, le prérequis est au
    MJ : le moteur n'impose rien au-dessus. */
 ignition:{cle:'ignition',nom:'Ignition',court:'Ignition',type:'ame',
  aide:'Un orbe lancé sur un allié désigné charge sa prochaine attaque au contact, au lieu de blesser.',
  params:[],
  phrase(){return 'Un orbe lancé sur un <b>allié désigné</b> ne lui fait aucun mal : sa <b>prochaine attaque au contact</b> inflige l’affection des orbes du porteur.'}},
 /* Déluge : une action. Le porteur lance d'un coup tous les orbes qu'il lui reste ce tour, sur
    un même adversaire, en un seul jet commun où tous ses bonus s'appliquent une fois. */
 deluge:{cle:'deluge',nom:'Déluge',type:'act',bouton:'✦ Déluge',
  aide:'Action : le porteur lance tous ses orbes restants ensemble, contre un même adversaire, en un seul jet.',
  params:[],
  phrase(){return 'Le porteur lance <b>tous ses orbes</b> ensemble contre <b>un même adversaire</b>, en <b>un seul jet</b> de dés commun.'}},
 /* Orbes critiques : une amélioration. Les orbes du porteur peuvent faire des critiques sur un double 6. */
 /* Les dégâts d'un état — Feu qui brûle, décharge de Foudre, Éruption, Poison : une amélioration
    d'Invulnérable les fait ignorer au porteur, puis les change en soin au palier 2. Les anciennes
    améliorations de soin restent comprises des talents qui les portent. */
 ignoredegats:{cle:'ignoredegats',nom:'Ignore les dégâts',court:'ignore les dégâts',anciens:['Ignore les dégâts d’un état'],type:'ame',
  aide:'Amélioration d’Invulnérable : le porteur ne subit pas les dégâts de l’état réglé (Feu qui brûle, décharge de Foudre, Éruption, Poison) ; au palier 2, ils le soignent.',
  params:[{cle:'etat',nom:'État',type:'choix',defaut:'Feu',options:ETATS_JEU.map(e=>[e,e])}],
  volets:[{cle:'soin',nom:'Ces dégâts soignent le porteur',palier:2}],
  phrase(p,palier,v){const n=Math.max(1,Math.trunc(Number(palier))||1),k=(v||{soin:2}).soin,e=(p&&p.etat)||'Feu';
   return k>0&&n>=k?'Les dégâts de <b>'+e+'</b> <b>soignent</b> le porteur.':'Le porteur <b>ignore les dégâts</b> de <b>'+e+'</b>.'}},
 soinetat:{cle:'soinetat',nom:'Dégâts d’état en soin',court:'soin',anciens:['Ignore les dégâts — soin'],type:'ame',retire:true,
  aide:'Amélioration : les dégâts de l’état que le porteur ignore, ou auquel il est insensible, le soignent.',params:[],
  phrase(){return 'Les dégâts de l’état que le porteur <b>ignore</b> le <b>soignent</b>.'}},
 soinetatdouble:{cle:'soinetatdouble',nom:'Dégâts d’état en soin ×2',court:'soin ×2',anciens:['Ignore les dégâts — soin ×2'],type:'ame',
  aide:'Amélioration : les dégâts de l’état que le porteur ignore, ou auquel il est insensible, le soignent deux fois.',params:[],
  phrase(){return 'Les dégâts de l’état que le porteur <b>ignore</b> le <b>soignent deux fois</b>.'}},
 /* Améliorations des Orbes, de Déluge et d'Implosion ; la Contagion et les siennes. */
 /* Des dés Mystiques en plus, réglés à chaque palier. Sa clé reste celle des orbes à deux dés qu'elle fut :
    les talents qui la portent la gardent, et un dé de plus fait les deux dés d'avant. */
 orbes2des:{cle:'orbes2des',nom:'Orbes à deux dés',court:'dés en plus',anciens:['Orbes mystiques — deux dés'],type:'ame',aide:'Amélioration : chaque orbe lance des dés Mystiques supplémentaires.',
  params:[{cle:'des',nom:'Dés Mystiques en plus',type:'nombre',defaut:1,min:1,max:6}],
  phrase(p){const x=Math.max(1,Math.trunc(p&&p.des)||1);
   return 'Vos <b>orbes</b> lancent <b>'+x+' dé'+(x>1?'s':'')+' Mystique'+(x>1?'s':'')+'</b> supplémentaire'+(x>1?'s':'')+'.'}},
 orbesrouges:{cle:'orbesrouges',nom:'Orbes lourds',court:'dés lourds',type:'ame',aide:'Amélioration : les orbes lancent des dés rouges (Lourds) au lieu de leurs dés.',params:[],
  phrase(){return 'Vos <b>orbes</b> lancent des <b>dés rouges</b>.'}},
 orbescritun:{cle:'orbescritun',nom:'Critique : un orbe rendu',court:'critique : un orbe rendu',type:'ame',aide:'Amélioration : un critique d’orbe rend un orbe pour le tour.',params:[],
  phrase(){return 'Un <b>critique</b> de vos orbes vous <b>rend un orbe</b>.'}},
 orbescrittous:{cle:'orbescrittous',nom:'Critique : tous les orbes rendus',court:'critique : tous les orbes rendus',type:'ame',aide:'Amélioration : un critique d’orbe rend tous les orbes du tour.',params:[],
  phrase(){return 'Un <b>critique</b> de vos orbes vous <b>rend tous vos orbes</b>.'}},
 delugegratuit:{cle:'delugegratuit',nom:'Déluge gratuit',court:'Action bonus',type:'ame',aide:'Amélioration de Déluge : il devient une Action bonus.',params:[],
  phrase(){return '<b>Déluge</b> devient une <b>Action bonus</b>.'}},
 /* v1.302 — Déluge : ses améliorations ajoutent le bonus de Dégâts, ou portent ses dégâts à tous les adversaires au contact de la cible. */
 delugedegats:{cle:'delugedegats',nom:'Déluge — Dégâts',court:'bonus de Dégâts',type:'ame',aide:'Amélioration de Déluge : le porteur ajoute son bonus de Dégâts au jet.',params:[],
  phrase(){return 'Vous ajoutez votre <b>bonus de Dégâts</b>.'}},
 delugezone:{cle:'delugezone',nom:'Déluge — Zone',court:'au contact de la cible',type:'ame',aide:'Amélioration de Déluge : ses dégâts frappent aussi tous les adversaires au contact de la cible.',params:[],
  phrase(){return '<b>Déluge</b> inflige ses dégâts à <b>tous les adversaires au contact</b> de la cible.'}},
 /* v1.302 — Attisement : une Action bonus ; un adversaire visible qui porte Feu en subit un cran de plus, 1d6 avec l'amélioration ;
    l'autre le fait brûler aussitôt. */
 attisement:{cle:'attisement',nom:'Attisement',type:'abon',bouton:'Attisement',
  aide:'Action bonus : un adversaire visible qui porte Feu subit Feu 1.',params:[],
  phrase(){return 'Un adversaire visible avec <b>Feu</b> subit <b>FEU 1</b>.'}},
 attisementdes:{cle:'attisementdes',nom:'Attisement — 1d6',court:'FEU 1d6',type:'ame',aide:'Amélioration d’Attisement : l’adversaire subit Feu 1d6 au lieu de Feu 1.',params:[],
  phrase(){return 'Il subit à la place <b>FEU 1d6</b>.'}},
 attisementbrule:{cle:'attisementbrule',nom:'Attisement — Brûlure',court:'brûle aussitôt',type:'ame',aide:'Amélioration d’Attisement : l’adversaire subit ensuite aussitôt les dégâts de son Feu.',params:[],
  phrase(){return 'Il subit ensuite immédiatement les <b>dégâts de son FEU</b>.'}},
 /* v1.302 — Bouclier de Feu : une réaction, avant qu'un adversaire ne frappe le porteur. Un orbe consommé — ou un de moins au
    tour suivant, s'il n'en reste plus — et ses dés bleus retranchent les dégâts du coup ; l'attaquant au contact subit Feu 1. */
 bouclierfeu:{cle:'bouclierfeu',nom:'Bouclier de Feu',type:'reac',bouton:'Bouclier de Feu',
  aide:'Réaction, une fois par tour : avant que l’Attaque ou l’orbe d’un adversaire ne blesse le porteur, il consomme 1 orbe et réduit ces dégâts des dés bleus de cet orbe ; l’adversaire au contact subit Feu 1.',params:[],
  phrase(){return 'Avant qu’un adversaire ne vous inflige les dégâts d’une <b>Attaque</b> ou d’un <b>orbe</b>, vous consommez <b>1 Orbe</b> (s’il ne vous en reste plus, vous commencerez le tour suivant avec <b>−1 Orbe</b>) et vous réduisez les dégâts subis d’autant (les <b>dés bleus</b> d’un orbe). Si l’adversaire est au contact, il subit <b>FEU 1</b>.'}},
 bouclierfeunombre:{cle:'bouclierfeunombre',nom:'Bouclier de Feu — Nombre',court:'nombre d’orbes au choix',type:'ame',aide:'Amélioration de Bouclier de Feu : le porteur choisit combien d’orbes il dépense.',params:[],
  phrase(){return 'Vous choisissez le <b>nombre d’Orbes</b> dépensés.'}},
 bouclierfeudegats:{cle:'bouclierfeudegats',nom:'Bouclier de Feu — Riposte',court:'dégâts des orbes',type:'ame',aide:'Amélioration de Bouclier de Feu : l’attaquant subit aussi les dégâts des orbes dépensés.',params:[],
  phrase(){return 'L’adversaire subit également les <b>dégâts des Orbes</b> dépensés.'}},
 bouclierfeupm:{cle:'bouclierfeupm',nom:'Bouclier de Feu — Élan',court:'1 PM Bonus',type:'ame',aide:'Amélioration de Bouclier de Feu : le porteur gagne 1 PM Bonus, qui reste jusqu’à ce qu’il le dépense.',params:[],
  phrase(){return 'Vous gagnez ensuite <b>1 PM Bonus</b>.'}},
 implosionmouvement:{cle:'implosionmouvement',nom:'Implosion de mouvement',court:'point de Mouvement',type:'ame',aide:'Amélioration d’Implosion : un critique rend aussi 1 point de Mouvement.',params:[],
  phrase(){return 'Après un <b>critique</b>, le porteur gagne aussi <b>1 point de Mouvement</b>.'}},
 implosionorbe:{cle:'implosionorbe',nom:'Implosion d’orbe',court:'orbe rendu',type:'ame',aide:'Amélioration d’Implosion : un critique rend aussi un orbe pour le tour.',params:[],
  phrase(){return 'Après un <b>critique</b>, le porteur récupère aussi <b>un orbe</b>.'}},
 /* Mitraille : un passif. Chaque orbe lancé en fait partir un autre, sans le compter, sur l'autre adversaire
    le plus proche ; ses améliorations visent un adversaire de plus, ou lancent un orbe de plus sur chacun. */
 mitraille:{cle:'mitraille',nom:'Mitraille',type:'pass',aide:'Passif : quand le porteur lance un orbe, il en lance aussi un sur l’autre adversaire le plus proche.',
  params:[{cle:'cibles',nom:'Autres adversaires',type:'nombre',defaut:1,min:1,max:6},{cle:'orbes',nom:'Orbes par adversaire',type:'nombre',defaut:1,min:1,max:3}],
  phrase(p){const c=Math.max(1,Math.trunc(p&&p.cibles)||1),o=Math.max(1,Math.trunc(p&&p.orbes)||1);
   return 'Quand le porteur lance un <b>orbe</b>, il lance automatiquement <b>'+(o>1?o+' orbes':'un orbe')+'</b> sur '+(c>1?'<b>les '+c+' autres adversaires les plus proches</b>':'<b>l’autre adversaire le plus proche</b>')+'.'}},
 mitraillecibles:{cle:'mitraillecibles',nom:'Mitraille — un adversaire de plus',court:'un adversaire de plus',type:'ame',aide:'Amélioration de Mitraille : elle vise un adversaire de plus.',params:[],
  phrase(){return 'La <b>Mitraille</b> vise <b>un adversaire de plus</b>.'}},
 mitrailleorbes:{cle:'mitrailleorbes',nom:'Mitraille — un orbe de plus',court:'un orbe de plus',type:'ame',aide:'Amélioration de Mitraille : un orbe de plus sur chaque adversaire.',params:[],
  phrase(){return 'La <b>Mitraille</b> lance <b>un orbe de plus</b> sur chaque adversaire.'}},
 /* Siphon : un passif. Un adversaire tué par un orbe rend aussitôt un orbe au porteur ; ses améliorations en
    rendent un de plus — au palier 2, un par cran de l'élément du porteur sur la cible tuée — et le soignent. */
 siphon:{cle:'siphon',nom:'Siphon',type:'pass',aide:'Passif : un adversaire tué par un orbe rend aussitôt un orbe au porteur.',params:[],
  phrase(){return 'Quand un adversaire est <b>tué par un orbe</b>, le porteur récupère aussitôt <b>1 orbe</b>.'}},
 siphonplus:{cle:'siphonplus',nom:'Siphon — orbe en plus',court:'orbe en plus',type:'ame',aide:'Amélioration de Siphon : un orbe de plus ; au palier 2, un par cran de l’élément du porteur sur la cible tuée, un au moins.',params:[],
  volets:[{cle:'parelement',nom:'Un orbe par cran de l’élément sur la cible',palier:2}],
  phrase(p,palier,v){const n=Math.max(1,Math.trunc(Number(palier))||1),k=(v||{parelement:2}).parelement;
   return k>0&&n>=k?'Le porteur récupère <b>+1 orbe</b> par cran de son <b>élément</b> présent sur la cible tuée, <b>+1 orbe</b> au moins.':'Le porteur récupère <b>+1 orbe</b>.'}},
 siphonsoin:{cle:'siphonsoin',nom:'Siphon — soin',court:'soin',type:'ame',aide:'Amélioration de Siphon : tuer un adversaire avec un orbe soigne le porteur de dés verts.',
  params:[{cle:'des',nom:'Dés verts',type:'nombre',defaut:1,min:1,max:9}],
  phrase(p){const x=Math.max(1,Math.trunc(p&&p.des)||1);return 'En tuant un adversaire avec un <b>orbe</b>, le porteur se soigne de <b>'+x+' dé'+(x>1?'s':'')+' vert'+(x>1?'s':'')+'</b>.'}},
 /* Ricochet : un passif. Un orbe qui ne passe pas la DEF de sa cible repart vers l'adversaire le plus proche
    d'elle et relance ses dés contre lui ; ses améliorations lui donnent des rebonds en plus, et font
    rebondir aussi l'orbe qui fait un critique, deux orbes au palier 2. */
 ricochet:{cle:'ricochet',nom:'Ricochet',type:'pass',aide:'Passif : un orbe qui ne passe pas la DEF d’un adversaire ricoche sur l’adversaire le plus proche.',params:[],
  phrase(){return 'Un <b>orbe</b> qui ne passe pas la <b>DEF</b> d’un adversaire ricoche sur l’<b>adversaire le plus proche</b> et tente de lui infliger ses dégâts.'}},
 ricochetplus:{cle:'ricochetplus',nom:'Ricochet — rebonds en plus',court:'rebonds en plus',type:'ame',aide:'Amélioration de Ricochet : un orbe peut rebondir des fois supplémentaires.',
  params:[{cle:'fois',nom:'Rebonds en plus',type:'nombre',defaut:1,min:1,max:6}],
  phrase(p){const x=Math.max(1,Math.trunc(p&&p.fois)||1);return 'Un <b>orbe</b> peut rebondir <b>'+x+' fois</b> supplémentaire'+(x>1?'s':'')+'.'}},
 ricochetcritique:{cle:'ricochetcritique',nom:'Ricochet — critique',court:'critique',type:'ame',aide:'Amélioration de Ricochet : un orbe qui fait un critique rebondit aussi ; deux orbes au palier 2.',params:[],
  volets:[{cle:'double',nom:'Deux orbes rebondissent',palier:2}],
  phrase(p,palier,v){const n=Math.max(1,Math.trunc(Number(palier))||1),k=(v||{double:2}).double;
   return 'Un <b>orbe</b> qui fait un <b>critique</b> rebondit aussi'+(k>0&&n>=k?' : <b>deux orbes</b> repartent de sa cible.':'.')}},
 /* Thésaurisation : un passif. Les orbes que le porteur n'a pas lancés à la fin du tour lui restent au
    tour suivant ; ses améliorations lui en font garder quelques-uns de plus, et le soignent par orbe
    non lancé. */
 thesaurisation:{cle:'thesaurisation',nom:'Thésaurisation',type:'pass',aide:'Passif : les orbes non lancés à la fin du tour sont gardés pour le tour suivant.',params:[],
  phrase(){return 'Les <b>orbes</b> que le porteur n’a pas lancés à la fin du tour lui restent au <b>tour suivant</b>.'}},
 /* Sa clé reste celle des orbes doublés qu'elle fut : les talents qui la portent la gardent. */
 thesaurisationfois:{cle:'thesaurisationfois',nom:'Thésaurisation — orbes en plus',court:'orbes en plus',anciens:['Thésaurisation — orbes multipliés'],type:'ame',aide:'Amélioration de Thésaurisation : le porteur obtient des orbes en plus s’il en conserve au moins un à la fin du tour.',
  params:[{cle:'orbes',nom:'Orbes en plus',type:'nombre',defaut:1,min:1,max:9}],
  phrase(p){const x=Math.max(1,Math.trunc(p&&p.orbes)||1);
   return 'Le porteur obtient <b>+'+x+' orbe'+(x>1?'s':'')+'</b> s’il conserve au moins <b>un orbe</b> à la fin du tour.'}},
 thesaurisationsoin:{cle:'thesaurisationsoin',nom:'Thésaurisation — soin',court:'soin',type:'ame',aide:'Amélioration de Thésaurisation : à la fin du tour, le porteur se soigne de 1d6, puis 3d6, par orbe non lancé.',params:[],
  volets:[{cle:'trois',nom:'3d6 par orbe non lancé',palier:2}],
  phrase(p,palier,v){const n=Math.max(1,Math.trunc(Number(palier))||1),k=(v||{trois:2}).trois;
   return 'À la <b>fin du tour</b>, le porteur se soigne de <b>'+(k>0&&n>=k?'3d6':'1d6')+'</b> par <b>orbe</b> non lancé.'}},
 contagion:{cle:'contagion',nom:'Contagion',type:'pass',aide:'Passif : au début de chaque tour, le porteur inflige l’état réglé à un adversaire à son contact.',
  params:[{cle:'etat',nom:'État',type:'choix',defaut:'Feu',options:ETATS_JEU.map(e=>[e,e])}],
  phrase(p){return 'Au <b>début de chaque tour</b>, le porteur inflige <b>'+((p&&p.etat)||'Feu')+'</b> à <b>un adversaire</b> à son contact.'}},
 /* Son amélioration : tous les adversaires au contact, puis tous ceux en vue au palier 2. L'ancienne
    amélioration « en vue » reste comprise des talents qui la portent. */
 contagioncontact:{cle:'contagioncontact',nom:'Contagion au contact',court:'au contact',type:'ame',aide:'Amélioration de Contagion : tous les adversaires au contact la subissent ; tous les adversaires visibles au palier 2.',params:[],
  volets:[{cle:'vue',nom:'Tous les adversaires visibles',palier:2}],
  phrase(p,palier,v){const n=Math.max(1,Math.trunc(Number(palier))||1),k=(v||{vue:2}).vue;
   return 'La <b>Contagion</b> touche <b>tous les adversaires '+(k>0&&n>=k?'visibles':'au contact')+'</b>.'}},
 contagionvue:{cle:'contagionvue',nom:'Contagion en vue',court:'en vue',type:'ame',retire:true,aide:'Amélioration de Contagion : tous les adversaires visibles la subissent.',params:[],
  phrase(){return 'La <b>Contagion</b> touche <b>tous les adversaires visibles</b>.'}},
 /* Orbes inratables : une amélioration. Les orbes du porteur ne font jamais d'échec sur un double 1. */
 orbesinratables:{cle:'orbesinratables',nom:'Orbes inratables',court:'inratables',type:'ame',
  aide:'Amélioration : les Orbes mystiques du porteur ne peuvent pas produire d’échec (double 1).',
  params:[],
  phrase(){return 'Vos <b>Orbes mystiques</b> ne peuvent pas produire d’<b>échec</b> (double 1).'}},
 orbescritiques:{cle:'orbescritiques',nom:'Orbes critiques',court:'critiques',type:'ame',
  aide:'Amélioration : les Orbes mystiques du porteur peuvent produire des critiques (double 6).',
  params:[],
  phrase(){return 'Vos <b>Orbes mystiques</b> peuvent produire des <b>critiques</b> (double 6).'}},
 /* Éruption : un passif. Un adversaire qui meurt en portant l'état réglé le fait éclater : tous
    les adversaires à son contact le reçoivent. Suit l'élément du Mystique. Son amélioration : les
    dégâts de l'état — un dé par cran — puis ces dégâts doublés au palier 2. L'ancienne amélioration
    des dégâts doublés reste comprise des talents qui la portent. */
 eruption:{cle:'eruption',nom:'Éruption',type:'pass',
  aide:'Passif : quand un adversaire portant l’état réglé est tué, tous les adversaires à son contact le subissent.',
  params:[{cle:'etat',nom:'État qui éclate',type:'choix',defaut:'Feu',options:ETATS_JEU.map(e=>[e,e])}],
  phrase(p){const e=(p&&p.etat)||'Feu';return 'Quand un adversaire portant <b>'+e+'</b> est tué, tous les adversaires <b>à son contact</b> subissent <b>'+e+'</b>.'}},
 eruptiondegats:{cle:'eruptiondegats',nom:'Éruption — dégâts',court:'dégâts',type:'ame',
  aide:'Amélioration d’Éruption : les adversaires touchés subissent aussi les dégâts de l’état du mort, un dé par cran (Feu 4 : 4d6) ; doublés au palier 2.',params:[],
  volets:[{cle:'double',nom:'Dégâts doublés',palier:2}],
  phrase(p,palier,v){const n=Math.max(1,Math.trunc(Number(palier))||1),k=(v||{double:2}).double;
   return 'L’<b>Éruption</b> inflige aussi les <b>dégâts</b> de l’état du mort : un dé par cran'+(k>0&&n>=k?', <b>doublés</b>.':'.')}},
 eruptiondouble:{cle:'eruptiondouble',nom:'Éruption — double',court:'dégâts doublés',type:'ame',retire:true,
  aide:'Amélioration d’Éruption : les dégâts de l’Éruption sont doublés.',params:[],
  phrase(){return 'Les dégâts de l’<b>Éruption</b> sont <b>doublés</b>.'}},
 /* Mur d'élément : une action. Le porteur dépense 2 orbes et pose sur la carte les deux bouts d'un mur de
    l'état réglé ; tout adversaire qui le traverse ou le touche subit cet état 2. Coché « élémentaire »,
    l'état suit l'élément du Mystique. Deux améliorations : les dégâts de l'état, doublés au palier 2 ;
    un mur à deux segments pour 3 orbes, puis une zone à quatre coins pour 4 orbes au palier 2. */
 murelem:{cle:'murelem',nom:'Mur d’élément',type:'act',
  aide:'Action : le porteur dépense 2 orbes et pose sur la carte les deux extrémités d’un mur de l’état réglé, chaque segment long au plus de sa valeur de Mysticisme en mètres ; tout adversaire qui le traverse ou le touche subit cet état 2.',
  params:[{cle:'etat',nom:'État du mur',type:'choix',defaut:'Feu',options:ETATS_JEU.map(e=>[e,e])}],
  phrase(p){const e=(p&&p.etat)||'Feu';return 'Le porteur dépense <b>2 orbes</b> pour dresser un <b>mur de '+e+'</b> entre deux points de la carte : tout adversaire qui le traverse ou le touche subit <b>'+e+' 2</b>.'}},
 murdegats:{cle:'murdegats',nom:'Mur d’élément — dégâts',court:'dégâts',type:'ame',
  aide:'Amélioration du Mur d’élément : l’adversaire qui le traverse subit aussi les dégâts de l’état, un dé par cran ; doublés au palier 2.',params:[],
  volets:[{cle:'double',nom:'Dégâts doublés',palier:2}],
  phrase(p,palier,v){const n=Math.max(1,Math.trunc(Number(palier))||1),k=(v||{double:2}).double;
   return 'L’adversaire qui traverse le <b>mur</b> subit aussi les <b>dégâts</b> de l’état, un dé par cran'+(k>0&&n>=k?', <b>doublés</b>.':'.')}},
 murzone:{cle:'murzone',nom:'Mur d’élément — segments',court:'segments',type:'ame',
  aide:'Amélioration du Mur d’élément : 3 orbes pour un mur à deux segments ; au palier 2, 4 orbes pour une zone à quatre coins, qui frappe aussi les adversaires à l’intérieur.',params:[],
  volets:[{cle:'zone',nom:'Zone à quatre coins, 4 orbes',palier:2}],
  phrase(p,palier,v){const n=Math.max(1,Math.trunc(Number(palier))||1),k=(v||{zone:2}).zone;
   return 'Le porteur peut dépenser <b>3 orbes</b> pour un mur à <b>deux segments</b>'+(k>0&&n>=k?', ou <b>4 orbes</b> pour une <b>zone à quatre coins</b> : les adversaires à l’intérieur subissent l’état comme au passage du mur.':'.')}},
 /* Vision dans le noir : un passif. Dans l'obscurité, le porteur voit jusqu'à x mètres, là où les autres ne voient que leur
    zone de contact. Ses améliorations la portent plus loin, et font de lui un Prédateur des Ombres, aux coups plus durs
    tant qu'il se tient dans le noir. */
 /* v0.902 — Talents d'Espèce du Goliath. Forme de Géant, gratuite. */
 solideroc:{cle:'solideroc',nom:'Solide comme un Roc',type:'pass',espece:true,
  aide:'Passif : la part des dés rouges dans les dégâts subis est divisée par deux, arrondie au-dessus.',
  params:[],phrase(){return 'Vous subissez la <b>moitié</b> (au supérieur) des dégâts infligés par les <b>dés rouges</b>.'}},
 carrure:{cle:'carrure',nom:'Carrure Imposante',type:'pass',espece:true,
  aide:'Passif : un combattant plus petit ne peut ni repousser le porteur ni le mettre Au sol.',
  params:[],phrase(){return 'Vous ne pouvez jamais être <b>repoussé</b> ou mis <b>Au sol</b> par un combattant plus petit que vous.'}},
 poigne:{cle:'poigne',nom:'Poigne',type:'act',bouton:'Poigne',espece:true,attaque:true,
  aide:'Action : une Attaque au contact à mains nues, 1 dé rouge + Dégâts, qui met Au sol ; contre plus petit que soi seulement.',
  params:[],phrase(){return 'Une attaque au contact à mains nues : <b>1 dé rouge</b> + Dégâts, et <b>Au sol</b>, contre une créature plus petite que vous.'}},
 formegeant:{cle:'formegeant',nom:'Forme de Géant',type:'act',bouton:'Forme de Géant',espece:true,gratuit:true,
  aide:'Gratuit, une fois entre deux repos courts : le porteur passe en taille G jusqu’à la fin du tour, +3 m de Vitesse et 1 dé rouge de plus au contact.',
  params:[],phrase(){return 'Vous passez de la taille <b>M</b> à <b>G</b> jusqu’à la fin du tour : <b>+3 m</b> de Vitesse et <b>1 dé rouge</b> de plus à vos attaques au contact.'}},
 /* v0.899 — Talents d'Espèce du Nain. */
 visionprofondeurs:{cle:'visionprofondeurs',nom:'Vision des profondeurs',type:'pass',espece:true,
  aide:'Passif : Vision dans le noir à 18 m, et +1 réussite pour découvrir un passage secret ou une chose cachée dans la pierre.',
  params:[{cle:'portee',nom:'Portée (m)',type:'nombre',defaut:18,min:1,max:99}],phrase(p){return 'Vous voyez dans le noir jusqu’à <b>'+Math.max(1,(p&&p.portee)|0||18)+' m</b>, et gagnez <b>+1 réussite</b> pour découvrir ce qui est caché dans la pierre.'}},
 ventrepierre:{cle:'ventrepierre',nom:'Ventre de Pierre',type:'pass',espece:true,
  aide:'Passif : insensible au Poison ; une potion de soin soigne aussi de 1 dé vert.',
  params:[],phrase(){return 'Vous êtes insensible au <b>Poison</b>, et les potions de soin vous soignent de <b>+1 dé vert</b>.'}},
 ancresol:{cle:'ancresol',nom:'Ancré dans le Sol',type:'reac',espece:true,
  aide:'Réaction, une fois par tour : quand un adversaire devrait repousser le porteur ou le mettre Au sol, il peut l’ignorer.',
  params:[],phrase(){return 'Quand un talent ou une attaque adverse devrait vous <b>repousser</b> ou vous mettre <b>Au sol</b>, vous pouvez l’ignorer.'}},
 rancune:{cle:'rancune',nom:'Rancune',type:'pass',espece:true,
  aide:'Passif : chaque critique qu’un adversaire inflige au porteur lui vaut, pour toujours, +1 dégât contre les adversaires de ce modèle.',
  params:[],phrase(){return 'Chaque <b>critique</b> qu’un adversaire vous inflige vous donne, pour toujours, <b>+1 dégât</b> contre les adversaires identiques.'}},
 /* v0.935 — Talents d'Espèce du Gnome. */
 chanceux:{cle:'chanceux',nom:'Chanceux',type:'reac',espece:true,
  aide:'Réaction, une fois par tour : sur un double 1 à une attaque, le porteur peut relancer un des deux dés, et garde le nouveau résultat.',
  params:[],phrase(){return 'Quand vous obtenez un <b>double 1</b>, vous pouvez relancer un des deux dés, et devez garder le nouveau résultat.'}},
 petitetvif:{cle:'petitetvif',nom:'Petit et Vif',type:'pass',espece:true,
  aide:'Passif : aucune opportunité des adversaires plus grands que le porteur, et il traverse leurs socles.',
  params:[],phrase(){return 'Vous ignorez les dégâts d’<b>opportunité</b> des adversaires plus grands que vous, et traversez leurs tokens.'}},
 bricoleur:{cle:'bricoleur',nom:'Bricoleur',type:'pass',espece:true,
  aide:'Passif : +1 réussite pour crocheter, déverrouiller, désamorcer ou fabriquer.',
  params:[],phrase(){return '<b>+1 réussite</b> à tous les tests de crochetage, de désamorçage ou de fabrication d’objet.'}},
 illusionniste:{cle:'illusionniste',nom:'Illusionniste',type:'mvt',bouton:'Illusionniste',espece:true,
  aide:'Mouvement : sans adversaire au contact, le porteur devient Invisible et perd ses PA et PM restants.',
  params:[],phrase(){return 'Si aucun adversaire n’est à votre contact, vous devenez <b>Invisible</b>. Vous perdez tous vos PA et PM restants.'}},
 /* v0.934 — Talents d'Espèce de l'Hephosien. */
 ascension:{cle:'ascension',nom:'Ascension',type:'mvt',bouton:'Ascension',espece:true,
  aide:'Mouvement : un saut jusqu’à sa distance de mouvement, par-dessus le terrain et les tokens (les murs l’arrêtent), sans opportunité ; sa prochaine Attaque au contact ce tour lance 1 dé blanc de plus.',
  params:[],phrase(){return 'Vous sautez jusqu’à votre <b>distance de mouvement</b>, par-dessus les obstacles et sans opportunité. Votre prochaine Attaque au contact ce tour lance <b>+1 dé blanc</b>.'}},
 piedsur:{cle:'piedsur',nom:'Pied Sûr',type:'pass',espece:true,
  aide:'Passif : ni dégâts de chute ni Au sol ; +1 réussite aux tests d’Agilité pour éviter ou enjamber un piège.',
  params:[],phrase(){return 'Jamais de dégâts de chute, jamais <b>Au sol</b>, et <b>+1 réussite</b> aux tests d’Agilité pour garder l’équilibre, sauter ou grimper.'}},
 souffledescimes:{cle:'souffledescimes',nom:'Souffle des Cimes',type:'pass',espece:true,
  aide:'Passif : retient son souffle une heure ; le Gel ne réduit pas son mouvement.',
  params:[],phrase(){return 'Vous retenez votre souffle <b>1 h</b>. Les crans de <b>Gel</b> ne réduisent pas votre mouvement.'}},
 toucheatout:{cle:'toucheatout',nom:'Touche-à-Tout',type:'pass',espece:true,
  aide:'Passif : à chaque palier de talents atteint, +1 à une compétence choisie ; +1 réussite aux tests de Technique.',
  params:[],phrase(){return 'À chaque <b>palier de talents</b> atteint, <b>+1</b> à une compétence de votre choix. <b>+1 réussite</b> aux tests de <b>Technique</b>.'}},
 /* v0.933 — Talents d'Espèce du Tellure. */
 passagetellurique:{cle:'passagetellurique',nom:'Passage Tellurique',type:'mvt',bouton:'Passage Tellurique',espece:true,
  aide:'Mouvement : le porteur réapparaît au contact d’un token qu’il voit, sans opportunité ; test de Mysticisme 2 réussi, il se soigne de 1d6 + Vie.',
  params:[],phrase(){return 'Vous plongez dans le flux et réapparaissez au contact d’un token que vous voyez, sans opportunité. Test de <b>Mysticisme 2</b> réussi : vous vous soignez de <b>1d6 + Vie</b>.'}},
 maitrisetellurique:{cle:'maitrisetellurique',nom:'Maîtrise Tellurique',type:'act',bouton:'Maîtrise Tellurique',espece:true,gratuit:true,
  aide:'Gratuit, une fois par combat : 1 dé Mystique de plus à la prochaine Attaque ou au prochain orbe. Les tests de Mysticisme lancent toujours 1 dé de plus.',
  params:[],phrase(){return 'Une fois par combat, <b>+1 dé Mystique</b> à une Attaque ou à un sort. Vos tests de <b>Mysticisme</b> lancent toujours <b>1 dé</b> de plus.'}},
 peaucristal:{cle:'peaucristal',nom:'Peau de Cristal',type:'reac',espece:true,
  aide:'Réaction : après un coup qui le blesse, le porteur gagne son Endurance en Armure, et l’attaquant au contact subit Aveugle.',
  params:[],phrase(){return 'Après avoir subi des dégâts, vous gagnez votre <b>Endurance</b> en Armure ; l’attaquant au contact subit <b>Aveugle</b>.'}},
 eclatvivant:{cle:'eclatvivant',nom:'Éclat Vivant',type:'act',bouton:'Éclat Vivant',espece:true,gratuit:true,
  aide:'Gratuit : le porteur émet une lumière vive, comme une torche, ou l’éteint.',
  params:[],phrase(){return 'Vous émettez une <b>lumière vive</b> qui éclaire comme une torche, ou vous l’éteignez.'}},
 /* v0.930 — Talents d'Espèce de l'Allsteiner. */
 bouffeevapeur:{cle:'bouffeevapeur',nom:'Bouffée de Vapeur',type:'act',bouton:'Bouffée de Vapeur',espece:true,
  aide:'Action : Brûlant, chaque adversaire au contact fait un test de Robustesse (2 réussites), sinon Aveugle et 1 dé rouge de dégâts ; Fumée, un nuage de la taille de la zone de contact, jusqu’à la fin du combat : tout aventurier dont la moitié du socle au moins y est subit Caché.',
  params:[],phrase(){return '<b>Brûlant</b> : les adversaires à votre contact réussissent un test de <b>Robustesse 2</b>, ou subissent <b>Aveugle</b> et <b>1 dé rouge</b>. <b>Fumée</b> : un nuage jusqu’à la fin du combat ; tout aventurier à moitié dedans est <b>Caché</b>.'}},
 tireurallstein:{cle:'tireurallstein',nom:'Tireur d’Allstein',type:'pass',espece:true,
  aide:'Passif : les Attaques à distance avec une arme à feu lancent 1 dé noir de plus.',
  params:[],phrase(){return 'Vos Attaques à distance avec une <b>arme à feu</b> lancent <b>1 dé noir</b> de plus.'}},
 masquerespiratoire:{cle:'masquerespiratoire',nom:'Masque Respiratoire',type:'pass',espece:true,
  aide:'Passif : insensible au Poison ; gaz et fumées sans effet ; respire sous l’eau.',
  params:[],phrase(){return 'Vous ne subissez pas <b>Poison</b>. Les gaz et les fumées n’ont aucun effet sur vous. Vous respirez sous l’eau.'}},
 experiencesinterdites:{cle:'experiencesinterdites',nom:'Expériences Interdites',type:'pass',espece:true,
  aide:'Passif : à chaque repos court, le porteur prépare 1 Sérum instable (un seul à la fois) : 2 dés verts de PV et 2 crans de Corruption.',
  params:[],phrase(){return 'À chaque <b>repos court</b>, vous préparez <b>1 sérum instable</b> : <b>2 dés verts</b> de PV et <b>2</b> crans de <b>Corruption</b>.'}},
 /* v0.929 — Talents d'Espèce du Charognard. */
 remodelage:{cle:'remodelage',nom:'Remodelage',type:'act',bouton:'Remodelage',espece:true,
  aide:'Action : le porteur prend une forme, jusqu’au prochain Remodelage. Charognard (M) : +2 Dégâts par allié ou charognard au contact. Chasseur (M) : +1 PM par tour, ses mouvements ignorent l’opportunité. Glouton (G) : ses Attaques au contact ignorent la DEF, −1 DEF.',
  params:[],phrase(){return 'Votre chair se recompose. <b>Charognard</b> (M) : <b>+2</b> Dégâts par allié ou charognard au contact. <b>Chasseur</b> (M) : <b>+1 PM</b> par tour, vos mouvements ignorent l’opportunité. <b>Glouton</b> (G) : vos Attaques au contact ignorent la <b>DEF</b>, <b>−1</b> DEF.'}},
 devoreur:{cle:'devoreur',nom:'Dévoreur',type:'act',bouton:'Dévoreur',espece:true,
  aide:'Action : le porteur dévore un adversaire vivant tombé à son contact ; il regagne 2 dés verts de PV et sa prochaine Attaque lance 1 dé rouge de plus.',
  params:[],phrase(){return 'Vous dévorez un <b>cadavre</b> organique à votre contact : <b>2 dés verts</b> de PV, et <b>+1 dé rouge</b> à votre prochaine Attaque.'}},
 chairrecomposee:{cle:'chairrecomposee',nom:'Chair Recomposée',type:'pass',espece:true,
  aide:'Passif : insensible à la Saignée et au Poison.',
  params:[],phrase(){return 'Vous ne subissez ni <b>Saignée</b> ni <b>Poison</b>.'}},
 memoirecharogne:{cle:'memoirecharogne',nom:'Mémoire de la Charogne',type:'pass',espece:true,
  aide:'Passif : 1 dé de plus au test de Savoir pour Analyser une créature vivante.',
  params:[],phrase(){return '<b>1 dé</b> de plus aux tests de <b>Savoir</b> pour analyser les créatures organiques.'}},
 /* v0.922 — Talents d'Espèce du Tieffelin. L'Héritage : Infernal, Feu ; Abyssal, Poison ; Chtonien, Nécrose ; Charognard, Corruption. */
 heritagefielon:{cle:'heritagefielon',nom:'Héritage Fiélon',type:'pass',espece:true,
  aide:'Passif : l’héritage choisi à la création, Infernal (Feu), Abyssal (Poison), Chtonien (Nécrose) ou Charognard (Corruption) ; les attaques qui posent cet état soignent le porteur de leurs dégâts, sans le poser, et les dégâts de cet état le soignent.',
  params:[],phrase(){return 'Les attaques de votre héritage, Infernal (<b>Feu</b>), Abyssal (<b>Poison</b>), Chtonien (<b>Nécrose</b>) ou Charognard (<b>Corruption</b>), vous <b>soignent</b> au lieu de vous blesser.'}},
 traitfielon:{cle:'traitfielon',nom:'Trait Fiélon',type:'act',bouton:'Trait Fiélon',espece:true,
  aide:'Action : une attaque à distance en trait ; la cible et chaque combattant entre elle et le porteur subissent 1 dé bleu, contre leur DEF, et l’état de l’Héritage.',
  params:[],phrase(){return 'Un trait de puissance brute : <b>1 dé bleu</b> et l’état de votre <b>Héritage</b> à la cible et à tous les combattants entre elle et vous.'}},
 visionautremonde:{cle:'visionautremonde',nom:'Vision d’un autre monde',type:'pass',espece:true,
  aide:'Passif : Vision dans le noir à 18 m, et les adversaires vivants Invisibles restent visibles et ciblables quand le porteur est actif.',
  params:[],phrase(){return 'Vous voyez dans le noir jusqu’à <b>18 m</b>, et voyez les adversaires vivants <b>Invisibles</b>.'}},
 reprimande:{cle:'reprimande',nom:'Réprimande Infernale',type:'reac',espece:true,
  aide:'Réaction : quand un adversaire réussit un critique contre le porteur, il subit 2 dés bleus, contre sa DEF, et l’état de l’Héritage.',
  params:[],phrase(){return 'Quand un adversaire vous inflige un <b>critique</b>, vous lui infligez <b>2 dés bleus</b> et l’état de votre <b>Héritage</b>.'}},
 /* v0.922 — Talents d'Espèce de l'Orc. */
 adrenaline:{cle:'adrenaline',nom:'Poussée d’Adrénaline',type:'act',bouton:'Poussée d’Adrénaline',espece:true,gratuit:true,
  aide:'Gratuit, une fois par combat : le porteur gagne 1 PM Bonus, et son Endurance en Armure.',
  params:[],phrase(){return 'Vous gagnez <b>1 PM</b> et votre <b>Endurance</b> en Armure. Une fois par combat.'}},
 assautsauvage:{cle:'assautsauvage',nom:'Assaut Sauvage',type:'pass',espece:true,
  aide:'Passif : les critiques au contact du porteur infligent 1 dé rouge de dégâts de plus.',
  params:[],phrase(){return 'Vos <b>critiques au contact</b> infligent <b>+1 dé rouge</b> de dégâts.'}},
 acharnement:{cle:'acharnement',nom:'Acharnement',type:'reac',espece:true,
  aide:'Réaction, une fois par combat : quand le porteur tombe à 0 PV, il reste debout à 1 PV.',
  params:[],phrase(){return 'Quand vous tombez à <b>0 PV</b>, vous restez à <b>1 PV</b>. Une fois par combat.'}},
 /* v0.921 — Talents d'Espèce du Drakéide. L'Ascendance : Rouge, Feu ; Bleu, Gel ; Jaune, Foudre ; Violet, Poison. */
 ascendance:{cle:'ascendance',nom:'Ascendance Drakéide',type:'pass',espece:true,
  aide:'Passif : le porteur descend d’un dragon, choisi à la création, et devient insensible à son élément : Rouge, Feu ; Bleu, Gel ; Jaune, Foudre ; Violet, Poison.',
  params:[],phrase(){return 'Vous descendez d’un dragon et êtes <b>insensible</b> à son élément : Rouge, <b>Feu</b> ; Bleu, <b>Gel</b> ; Jaune, <b>Foudre</b> ; Violet, <b>Poison</b>.'}},
 souffledrakeide:{cle:'souffledrakeide',nom:'Souffle Drakéide',type:'act',bouton:'Souffle Drakéide',espece:true,
  aide:'Action : un cône de 4 m ouvert à 45°, depuis le socle du porteur ; chaque combattant dedans subit 1 dé bleu, contre sa DEF, et l’état de son Ascendance.',
  params:[],phrase(){return 'Un souffle en cône de <b>4 m</b> : tous les combattants touchés subissent <b>1 dé bleu</b> et l’état de votre <b>Ascendance</b>.'}},
 voldraconique:{cle:'voldraconique',nom:'Vol Draconique',type:'mvt',bouton:'Vol Draconique',espece:true,
  aide:'Mouvement, une fois entre deux repos courts : un vol de 10 m + son mouvement, au-dessus du terrain impraticable ou difficile et des adversaires ; à l’atterrissage, chaque combattant au contact subit l’état de l’Ascendance.',
  params:[],phrase(){return 'Vous volez jusqu’à <b>10 m + votre mouvement</b>, par-dessus le terrain et les adversaires. À l’atterrissage, tous les combattants à votre contact subissent l’état de votre <b>Ascendance</b>.'}},
 /* v0.916 — Talents d'Espèce de l'Humain. */
 secondsouffle:{cle:'secondsouffle',nom:'Second Souffle',type:'act',bouton:'Second Souffle',espece:true,gratuit:true,
  aide:'Gratuit, une fois entre deux repos courts : le porteur récupère 1 dé vert de PV.',
  params:[],phrase(){return 'Vous récupérez <b>1 dé vert</b> de PV. Une fois entre deux repos courts.'}},
 debrouillard:{cle:'debrouillard',nom:'Débrouillard',type:'reac',espece:true,
  aide:'Réaction, une fois par tour : sur un échec (double 1) à une attaque, le porteur peut relancer un des 1 et garder le nouveau résultat.',
  params:[],phrase(){return 'Quand vous réalisez un <b>échec</b> sur une attaque, vous pouvez relancer un des dés ayant produit un <b>1</b> et garder le nouveau résultat.'}},
 ingenieux:{cle:'ingenieux',nom:'Ingénieux',type:'abon',bouton:'Ingénieux',espece:true,gratuit:true,
  aide:'Action bonus, une fois entre deux repos courts : 1 dé noir de plus à la prochaine Attaque ou au prochain test de compétence.',
  params:[],phrase(){return 'Avant d’effectuer une Attaque ou un test de compétence, vous ajoutez <b>1 dé noir</b> au jet. Une fois entre deux repos courts.'}},
 competent:{cle:'competent',nom:'Compétent',type:'pass',espece:true,
  aide:'Passif : la compétence choisie à la création gagne toujours 1 réussite à ses tests.',
  params:[],phrase(){return 'Vous obtenez toujours <b>une réussite</b> de plus aux tests de la compétence choisie.'}},
 cosmopolite:{cle:'cosmopolite',nom:'Cosmopolite',type:'pass',espece:true,
  aide:'Passif : +5 % d’XP des adversaires vaincus par allié d’une autre espèce sur la carte, arrondi au supérieur.',
  params:[],phrase(){return 'Vous gagnez <b>5 % d’XP</b> supplémentaire par allié d’une autre espèce sur la carte.'}},
 /* v0.915 — Talents d'Espèce de l'Elfe. */
 oeilelfique:{cle:'oeilelfique',nom:'Œil Elfique',type:'pass',espece:true,
  aide:'Passif : les Attaques à distance du porteur infligent +1 dégât par allié plus proche que lui de l’adversaire.',
  params:[],phrase(){return 'Vos <b>Attaques à distance</b> infligent <b>+1 dégât</b> par allié plus proche de l’adversaire que vous.'}},
 pasdefeuille:{cle:'pasdefeuille',nom:'Pas de Feuille',type:'pass',espece:true,
  aide:'Passif : sur une carte dont le lieu est une forêt, le terrain difficile ne gêne pas le porteur ; il n’est jamais Surpris.',
  params:[],phrase(){return 'En forêt, le <b>terrain difficile</b> ne vous gêne pas. De plus, vous ne pouvez pas être <b>Surpris</b>.'}},
 sangfeerique:{cle:'sangfeerique',nom:'Sang Féerique',type:'reac',espece:true,
  aide:'Réaction, une fois par combat : quand le porteur devrait subir Aveugle, Sommeil ou Charme, il peut l’ignorer.',
  params:[],phrase(){return 'Quand vous devriez subir <b>Aveugle</b>, <b>Sommeil</b> ou <b>Charme</b>, vous l’ignorez, une fois par combat.'}},
 transe:{cle:'transe',nom:'Transe',type:'pass',espece:true,
  aide:'Passif : chaque repos court rend au porteur 1 dé vert de PV de plus.',
  params:[],phrase(){return 'Vos <b>repos courts</b> vous rendent <b>1 dé vert</b> de PV en plus.'}},
 /* v0.897 — Talents d'Espèce du Fielsang. Mimétisme et Maléfice, gratuits, une fois par tour. */
 gageur:{cle:'gageur',nom:'Gageur',type:'act',bouton:'Gageur',espece:true,
  aide:'Action : au contact, le porteur prélève un Gage d’un adversaire et lui inflige 1 dé noir de dégâts. Contre ce modèle d’adversaire, ses dégâts augmentent de son Savoir, et il le voit toujours à 10 m. Jusqu’au prochain repos long.',
  params:[],phrase(){return 'Au contact, vous prélevez un <b>Gage</b> d’un adversaire et lui infligez <b>1 dé noir</b> de dégâts. Contre ce type d’adversaire, vos dégâts augmentent de votre <b>Savoir</b>, et il reste visible et en ligne de vue à <b>10 m</b>. Vous prélevez aussi son <b>apparence</b>, pour vos déguisements.'}},
 deguisement:{cle:'deguisement',nom:'Déguisement',type:'act',bouton:'Déguisement',espece:true,
  aide:'Action : le porteur prend une apparence de sa collection, et la taille de la créature imitée, jusqu’à son prochain repos court. Il peut l’abandonner à tout moment.',
  params:[],phrase(){return 'Vous prenez l’<b>apparence</b> d’une créature de votre collection, et sa <b>taille</b>, jusqu’à votre prochain repos court. Vous pouvez y renoncer à tout moment.'}},
 mimetisme:{cle:'mimetisme',nom:'Mimétisme',type:'act',bouton:'Mimétisme',espece:true,gratuit:true,
  aide:'Gratuit, une fois par tour : le porteur copie l’apparence d’un token visible, qui rejoint sa collection de déguisements.',
  params:[],phrase(){return 'Vous copiez l’<b>apparence</b> d’un token visible : elle rejoint votre collection de <b>déguisements</b>.'}},
 malefice:{cle:'malefice',nom:'Maléfice',type:'act',bouton:'Maléfice',espece:true,gratuit:true,
  aide:'Gratuit, une fois par tour : le porteur désigne un adversaire visible et subit 1 dé noir de dégâts. Jusqu’à la fin du round, chaque allié qui le touche ajoute 1d6 aux dégâts, hors du jet.',
  params:[],phrase(){return 'Vous désignez un adversaire visible et subissez <b>1 dé noir</b> de dégâts. Jusqu’à la fin du round, tous les alliés lui infligent <b>+1d6</b> dégâts.'}},
 /* v0.896 — Talents d'Espèce du Dhampire. */
 morsure:{cle:'morsure',nom:'Morsure Vampirique',type:'act',bouton:'Morsure Vampirique',espece:true,attaque:true,
  aide:'Action : 1 Attaque au contact de 1 dé rouge + Dégâts ; la cible subit Saignée et le porteur se soigne des PV qu’elle perd. Pas contre un mort-vivant ni une créature mécanique.',
  params:[],phrase(){return 'Au contact, vous infligez <b>1 dé rouge</b> + Dégâts à un adversaire. Il subit <b>Saignée</b> et vous vous soignez des dégâts infligés. Inutilisable sur les morts-vivants et les adversaires mécaniques.'}},
 pattesaraignee:{cle:'pattesaraignee',nom:'Pattes d’Araignée',type:'pass',espece:true,
  aide:'Passif : le porteur se déplace normalement sur le terrain difficile, et peut escalader les murs.',
  params:[],phrase(){return 'Vous vous déplacez normalement sur le <b>terrain difficile</b>, et pouvez escalader les murs.'}},
 maitresnonvie:{cle:'maitresnonvie',nom:'Maîtres de la Non-Vie',type:'pass',espece:true,
  aide:'Passif : le porteur ne subit que la moitié des dégâts infligés par les morts-vivants.',
  params:[],phrase(){return 'Vous ne subissez que la <b>moitié</b> des dégâts infligés par les adversaires morts-vivants.'}},
 /* v0.889 — Talents d'Espèce du Ressuscité. */
 enduranceinattendue:{cle:'enduranceinattendue',nom:'Endurance Inattendue',type:'reac',espece:true,
  aide:'Réaction, une fois par tour : quand le porteur subit des dégâts supérieurs à 33 % de ses PV max, il peut les diviser par 2.',
  params:[],phrase(){return 'Quand vous subissez des dégâts supérieurs à <b>33 %</b> de vos PV max, vous pouvez diviser les dégâts subis par <b>2</b>.'}},
 etreintemort:{cle:'etreintemort',nom:'Étreinte de la mort',type:'pass',espece:true,
  aide:'Passif : le porteur ne meurt pas quand sa VIE tombe à 0 ; s’il tombe ensuite dans le coma à VIE 0, il tombe en poussière, pour toujours.',
  params:[],phrase(){return 'Vous ne mourez pas quand votre <b>VIE</b> tombe à 0. Si vous tombez dans le coma à <b>VIE 0</b>, vous tombez en poussière.'}},
 immarcescible:{cle:'immarcescible',nom:'Immarcescible',type:'pass',espece:true,
  aide:'Passif : le porteur est insensible au Poison et au Sommeil.',
  params:[],phrase(){return 'Vous êtes insensible au <b>Poison</b> et au <b>Sommeil</b>.'}},
 savoiranterieur:{cle:'savoiranterieur',nom:'Savoir Antérieur',type:'pass',espece:true,
  aide:'Passif : la compétence choisie à la création gagne 1 réussite automatique à chaque test.',
  params:[],phrase(){return 'Lorsque vous effectuez un test de la compétence choisie, vous bénéficiez de <b>1 réussite</b> en plus.'}},
 /* v0.883 — Talents d'Espèce du Lupin (« espece » : ils se rangent dans le groupe Espèces). */
 bondferoce:{cle:'bondferoce',nom:'Bond Féroce',type:'mvt',bouton:'Bond Féroce',espece:true,
  aide:'Mouvement : le porteur bondit jusqu’à un point de la carte à portée de sa Vitesse, par-dessus les socles et le terrain impraticable mais pas à travers les murs, portes et blocages, puis effectue 1 Attaque contre un adversaire au contact.',
  params:[],phrase(){return 'Vous bondissez jusqu’à un endroit du champ de bataille, puis effectuez <b>1 Attaque</b> contre un adversaire au contact.'}},
 griffes:{cle:'griffes',nom:'Griffes',type:'act',bouton:'Griffes',espece:true,attaque:true,
  aide:'Action : 1 Attaque au contact de 1 dé rouge + Dégâts ; la cible subit Saignée.',
  params:[],phrase(){return 'Au contact, vous infligez <b>1 dé rouge</b> + Dégâts et <b>Saignée</b> à un adversaire.'}},
 hurlement:{cle:'hurlement',nom:'Hurlement',type:'act',bouton:'Hurlement',espece:true,
  aide:'Action, une fois entre deux repos courts : chaque adversaire à 5 m ou moins, sans mur ni blocage entre eux, fait un test de Savoir 1 ; sur un échec, il recule hors du rayon et subit Affaibli.',
  params:[],phrase(){return 'Tout adversaire dans un rayon de <b>5 m</b> doit réussir un test de <b>Savoir 1</b>, sinon il recule hors du rayon et subit <b>Affaibli</b>. Une fois entre deux repos courts.'}},
 visionnoir:{cle:'visionnoir',nom:'Vision dans le noir',type:'pass',
  aide:'Passif : dans l’obscurité, le porteur voit jusqu’à x mètres autour de lui.',
  params:[{cle:'portee',nom:'Portée (m)',type:'nombre',defaut:6,min:1,max:40}],
  phrase(p){const m=Math.max(1,Math.min(40,Math.trunc(Number(p&&p.portee))||6));return 'Dans l’obscurité, le porteur <b>voit dans le noir</b> jusqu’à <b>'+m+' m</b>.'}},
 visionaugmentee:{cle:'visionaugmentee',nom:'Vision dans le noir — augmentée',court:'augmentée',type:'ame',
  aide:'Amélioration de Vision dans le noir : la vision dans le noir porte plus loin ; plus loin encore au palier 2.',
  params:[{cle:'m1',nom:'Portée au palier 1 (m)',type:'nombre',defaut:10,min:1,max:60},{cle:'m2',nom:'Portée au palier 2 (m)',type:'nombre',defaut:16,min:1,max:60}],
  volets:[{cle:'loin',nom:'Portée du palier 2',palier:2}],
  phrase(p,palier,v){const n=(k,d)=>Math.max(1,Math.min(60,Math.trunc(Number(p&&p[k]))||d)),k=(v||{loin:2}).loin,deux=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'La <b>vision dans le noir</b> du porteur s’étend jusqu’à <b>'+n(deux?'m2':'m1',deux?16:10)+' m</b>.'}},
 predateurombres:{cle:'predateurombres',nom:'Vision dans le noir — Prédateur des Ombres',court:'Prédateur des Ombres',type:'ame',
  aide:'Amélioration de Vision dans le noir : tant que le porteur se tient dans l’obscurité, il augmente ses dégâts — d’un nombre, de dés, ou d’une de ses caractéristiques.',
  params:[{cle:'forme',nom:'Dégâts en plus',type:'choix',defaut:'fixe',options:[['fixe','x'],['des','n dés'],['niveau','son Niveau'],['vie','sa VIE'],['endu','son ENDU'],['pv','ses PV maximum'],['def','sa DEF'],['degats','son bonus de dégâts']]},
   {cle:'x',nom:'x',type:'nombre',defaut:1,min:1,max:20},{cle:'nb',nom:'n dés',type:'nombre',defaut:1,min:1,max:9},
   {cle:'faces',nom:'Faces des dés',type:'choix',defaut:'6',options:[['4','d4'],['6','d6'],['8','d8'],['10','d10'],['12','d12'],['20','d20']]}],
  phrase(p){return 'Tant qu’il se tient <b>dans l’obscurité</b>, le porteur augmente ses dégâts de '+phrasePredateur(p)+'.'}},
 /* Orbe statique : une Action. Le porteur pose un de ses orbes sur un point de la carte qu'il voit ; posé, l'orbe a 1 PV et
    DEF 0. Au début de chaque tour, il inflige l'état réglé à tous les adversaires de sa zone de contact. Un seul à la fois :
    en poser un autre dissipe le premier. Ses deux améliorations le font lancer des orbes, et ramper. */
 orbestatique:{cle:'orbestatique',nom:'Orbe statique',type:'act',
  aide:'Action : le porteur pose un de ses orbes sur un point de la carte qu’il voit ; 1 PV, DEF 0. Au début de chaque tour, il inflige l’état réglé à tous les adversaires de sa zone de contact. Un seul à la fois.',
  params:[{cle:'etat',nom:'État de l’orbe',type:'choix',defaut:'Feu',options:ETATS_JEU.map(e=>[e,e])}],
  phrase(p){const e=(p&&p.etat)||'Feu';return 'Le porteur pose un de ses <b>orbes</b> sur un point de la carte qu’il voit : <b>1 PV, DEF 0</b>. Au <b>début de chaque tour</b>, il inflige <b>'+e+'</b> à tous les adversaires de sa zone de contact. <b>Un seul à la fois</b>.'}},
 orbestatiquelance:{cle:'orbestatiquelance',nom:'Orbe statique — lance des orbes',court:'lance des orbes',type:'ame',
  aide:'Amélioration de l’Orbe statique : au début du tour, il lance gratuitement des orbes du porteur sur l’adversaire le plus proche qu’il voit ; au palier 2, autant que le porteur en possède.',
  params:[{cle:'n',nom:'Orbes lancés',type:'nombre',defaut:1,min:1,max:6}],
  volets:[{cle:'tous',nom:'Autant d’orbes que le porteur en possède',palier:2}],
  phrase(p,palier,v){const n=Math.max(1,Math.trunc(Number(p&&p.n))||1),k=(v||{tous:2}).tous,tous=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'Au <b>début du tour</b>, l’<b>Orbe statique</b> lance gratuitement '+(tous?'<b>autant d’orbes que le porteur en possède</b>':'<b>'+(n>1?n+' orbes':'un orbe')+'</b>')+' sur l’adversaire le plus proche qu’il voit.'}},
 orbestatiquerampant:{cle:'orbestatiquerampant',nom:'Orbe statique — rampant',court:'rampant',type:'ame',
  aide:'Amélioration de l’Orbe statique : au début du tour, avant ses effets, il avance du niveau du porteur en mètres vers l’adversaire le plus proche ; au palier 2, il laisse un doublon de lui-même à sa place d’avant.',
  params:[],volets:[{cle:'doublon',nom:'Laisse un doublon à sa place d’avant',palier:2}],
  phrase(p,palier,v){const k=(v||{doublon:2}).doublon,double=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return 'Au <b>début du tour</b>, avant ses effets, l’<b>Orbe statique</b> avance du <b>niveau du porteur en mètres</b> vers l’adversaire le plus proche'+(double?', et laisse un <b>doublon</b> de lui-même à sa place d’avant.':'.')}},
 /* Implosion : un passif. Un critique rend au porteur le point d'Action qu'il vient de dépenser. */
 implosion:{cle:'implosion',nom:'Implosion',type:'pass',
  aide:'Passif : après un critique, le porteur gagne 1 point d’Action.',
  params:[],
  phrase(){return 'Après avoir réalisé un <b>critique</b>, le porteur gagne <b>1 point d’Action</b>.'}},
 /* Dégâts élémentaires : un passif. Les orbes du porteur ajoutent son bonus de dégâts. */
 degatselem:{cle:'degatselem',nom:'Dégâts élémentaires',type:'pass',
  aide:'Passif : le porteur ajoute son bonus de dégâts à ses orbes.',
  params:[],
  phrase(){return 'Le porteur ajoute son <b>bonus de dégâts</b> à ses <b>orbes</b>.'}},
 /* Invulnérable : une amélioration. L'affection réglée ne prend jamais sur le porteur, d'où
    qu'elle vienne — arme, orbe, objet ou main du MJ par un effet. */
 invulnerable:{cle:'invulnerable',nom:'Invulnérable',type:'ame',
  aide:'Amélioration : le porteur ne subit jamais l’état réglé, ou n’est plus entamé par une couleur de dés.',
  params:[{cle:'contre',nom:'Insensible à',type:'choix',defaut:'etat',commun:true,options:[['etat','un état'],['des','une couleur de dés']]},
   {cle:'etat',nom:'État jamais subi',type:'choix',defaut:'Feu',options:ETATS_JEU.map(e=>[e,e])},
   {cle:'des',nom:'Couleur de dés',type:'choix',defaut:'red',commun:true,options:DES_ORBE}],
  phrase(p){if((p&&p.contre)==='des')return 'Le porteur est <b>insensible aux dés '+((DES_ORBE.find(([k])=>k===(p&&p.des))||DES_ORBE[2])[1])+'s</b> : ils ne l’entament plus.';
   return 'Le porteur ne subit <b>jamais '+((p&&p.etat)||'Feu')+'</b>.'}},
 /* Brise : une amélioration contre une cible qui porte l'affection réglée, en trois volets —
    ignorer sa DEF, lui en retirer pour de bon après l'attaque, doubler les dégâts. Chacun
    s'ouvre au palier que le MJ choisit (1, 2 et 3 d'ordinaire) et le reste aux suivants. */
 brise:{cle:'brise',nom:'Brise',type:'ame',
  aide:'Amélioration contre les cibles portant l’état réglé : ignorer leur DEF, leur en retirer pour de bon, doubler les dégâts, chacun au palier choisi.',
  params:[{cle:'etat',nom:'État qui ouvre la garde',type:'choix',defaut:'Gel',options:ETATS_JEU.map(e=>[e,e])},
   {cle:'perte',nom:'DEF retirée',type:'nombre',defaut:1,min:1,max:6,volet:'perte'}],
  volets:[{cle:'ignore',nom:'Ignore la DEF de la cible',palier:1},{cle:'perte',nom:'Lui retire de la DEF pour de bon après l’attaque',palier:2},
   {cle:'double',nom:'Double les dégâts',palier:3}],
  phrase(p,palier,v){const e=(p&&p.etat)||'Gel',n=Math.max(1,Math.trunc(Number(palier))||1),perte=Math.max(1,(p&&p.perte)|0);
   const ouvert=k=>!!v&&v[k]>0&&n>=v[k];
   const faits=[ouvert('ignore')?'<b>ignorent sa DEF</b>':'',ouvert('perte')?'lui <b>retirent '+perte+' DEF</b> pour de bon après l’attaque':'',
    ouvert('double')?'font <b>le double de dégâts</b>':''].filter(Boolean);
   if(!faits.length)return 'Contre une cible qui porte <b>'+e+'</b> : rien encore à ce palier.';
   return 'Contre une cible qui porte <b>'+e+'</b>, les attaques du porteur '+(faits.length>1?faits.slice(0,-1).join(', ')+' et '+faits[faits.length-1]:faits[0])+'.'}},
 /* Solidité : une amélioration. La DEF du porteur écarte aussi les dés Lourds — le rouge,
    qui l'ignore chez tout autre. Le Mortel, noir, passe toujours en entier. */
 solidite:{cle:'solidite',nom:'Solidité',type:'ame',
  // v2.010 : Solidité devient un bonus d'Armure : ENDU au début de chaque combat (index.html, armureSolidite).
  aide:'Passif : le porteur commence chaque combat avec un bonus d’Armure égal à son ENDU.',
  params:[],
  phrase(){return 'Vous commencez chaque combat avec un bonus d’<b>Armure</b> égal à votre <b>ENDU</b>.'}},
 // v1.127 : Inspiration (Mystique) — une Action : test de Mysticisme ; autant d'orbes en plus ce tour que de réussites.
 inspiration:{cle:'inspiration',nom:'Inspiration',type:'act',bouton:'Inspiration',
  aide:'Action, en combat : le porteur fait un test de Mysticisme et gagne, pour ce tour, autant d’Orbes que de réussites.',params:[],
  phrase(){return 'Vous effectuez un test de <b>Mysticisme</b>. Vous obtenez autant d’<b>Orbes de Feu</b> que de <b>réussites</b> au test.'}},
 inspirationbonus:{cle:'inspirationbonus',nom:'Inspiration — Action bonus',court:'Action bonus',type:'ame',
  aide:'Amélioration d’Inspiration : elle devient une Action bonus.',params:[],
  phrase(){return 'Inspiration devient une <b>Action bonus</b>.'}},
 inspirationreussite:{cle:'inspirationreussite',nom:'Inspiration — Réussite',court:'+1 réussite',type:'ame',
  aide:'Amélioration d’Inspiration : +1 réussite automatique au test.',params:[],
  phrase(){return '<b>+1 réussite</b> automatique au test d’Inspiration.'}},
 inspirationrage:{cle:'inspirationrage',nom:'Inspiration — Rage',court:'Rage',type:'ame',
  aide:'Amélioration d’Inspiration : Rage 1 par réussite au test.',params:[],
  phrase(){return 'Vous obtenez <b>Rage 1</b> par réussite au test d’Inspiration.'}},
 // v1.106 : Main Secourable — une Action bonus ; l'allié au contact, menacé, passe derrière le porteur sans dégâts d'opportunité.
 mainsecourable:{cle:'mainsecourable',nom:'Main Secourable',type:'abon',bouton:'Main Secourable',
  aide:'Action bonus : un allié au contact du porteur, au contact d’un adversaire, fait un mouvement gratuit pour passer derrière le porteur, sans subir de dégâts d’opportunité.',params:[],
  phrase(){return 'Un <b>allié</b> au contact fait un mouvement gratuit pour se retrouver <b>derrière vous</b> et quitter la zone de contact d’un adversaire, sans subir de <b>dégâts d’opportunité</b>.'}},
 mainsecourablesoin:{cle:'mainsecourablesoin',nom:'Main Secourable — Soin',court:'Soin',type:'ame',
  aide:'Amélioration de Main Secourable : l’allié secouru regagne 1 dé vert de PV.',params:[],
  phrase(){return 'Vous soignez l’allié secouru de <b>1 dé vert</b>.'}},
 mainsecourablerepousse:{cle:'mainsecourablerepousse',nom:'Main Secourable — Repousser',court:'Repousser',type:'ame',
  aide:'Amélioration de Main Secourable : l’adversaire le plus proche de l’allié secouru est repoussé hors de sa zone de contact.',params:[],
  phrase(){return 'L’<b>adversaire</b> le plus proche de l’allié secouru est <b>repoussé</b> hors de sa zone de contact.'}},
 // v1.105 : Carapace — un passif : chaque combat commence avec Endurance × Armure ; doublée ; donnée aussi à l'allié Gardé.
 carapace:{cle:'carapace',nom:'Carapace',type:'pass',
  aide:'Passif : le porteur commence chaque combat avec autant d’Armure que son Endurance.',params:[],
  phrase(){return 'Vous commencez chaque combat avec <b>ENDU × Armure</b>.'}},
 carapacedouble:{cle:'carapacedouble',nom:'Carapace — Double',court:'Double',type:'ame',
  aide:'Amélioration de Carapace : deux fois l’Endurance en Armure.',params:[],
  phrase(){return 'Vous commencez chaque combat avec <b>(ENDU × 2) × Armure</b>.'}},
 carapacegarde:{cle:'carapacegarde',nom:'Carapace — Allié Gardé',court:'Allié Gardé',type:'ame',
  aide:'Amélioration de Carapace : l’allié qui reçoit Gardé reçoit aussi l’Armure de la Carapace du porteur, une fois par combat.',params:[],
  phrase(){return 'Votre allié <b>Gardé</b> gagne votre <b>Carapace</b>.'}},
 // v1.105 : les améliorations de Solidité — l'allié Gardé écarte aussi les rouges ; la DEF du porteur, aussi les noirs.
 soliditegarde:{cle:'soliditegarde',nom:'Solidité — Allié Gardé',court:'Allié Gardé',type:'ame',
  aide:'Amélioration de Solidité : l’allié qui reçoit Gardé reçoit aussi le bonus d’Armure de Solidité du porteur, une fois par combat.',params:[],
  phrase(){return 'Votre allié <b>Gardé</b> reçoit également votre bonus d’<b>Armure</b> de Solidité.'}},
 soliditenoir:{cle:'soliditenoir',nom:'Solidité — Double',court:'Double',type:'ame',
  aide:'Amélioration de Solidité : l’Armure reçue au début du combat est doublée (ENDU × 2).',params:[],
  phrase(){return 'Vous doublez l’<b>Armure</b> reçue par Solidité au début du combat.'}},
 /* Provocation : un adversaire en vue s'avance au contact du porteur, rien de plus. Ses
    améliorations y ajoutent le coup (Provocation — attaque) et la chute (Provocation — au sol). */
 provocation:{cle:'provocation',nom:'Provocation',type:'act',bouton:'📣 Provocation',attaque:true,
  aide:'Action : un adversaire en vue s’avance jusqu’au contact du porteur.',
  params:[],
  phrase(){return 'Un adversaire <b>en ligne de vue</b> doit faire un mouvement vers le porteur — l’adversaire visé, sinon le premier en vue — jusqu’à son <b>contact</b>.'}},
 provocattaque:{cle:'provocattaque',nom:'Provocation — attaque',court:'attaque',type:'ame',
  aide:'Amélioration de Provocation : le porteur attaque aussitôt l’adversaire provoqué.',params:[],
  phrase(){return 'Après une <b>Provocation</b>, le porteur effectue <b>une attaque</b> contre l’adversaire provoqué.'}},
 provocsol:{cle:'provocsol',nom:'Provocation — au sol',court:'au sol',type:'ame',
  aide:'Amélioration de Provocation : l’adversaire provoqué tombe Au sol.',params:[],
  phrase(){return 'L’adversaire provoqué par une <b>Provocation</b> tombe <b>Au sol</b>.'}},
 // v1.105 : l'allié Gardé au contact du provoqué l'attaque aussi.
 provocgarde:{cle:'provocgarde',nom:'Provocation — Allié Gardé',court:'Allié Gardé',type:'ame',
  aide:'Amélioration de Provocation : si l’allié Gardé du porteur est au contact de l’adversaire provoqué, il l’attaque aussi, sans dépenser son Action.',params:[],
  phrase(){return 'Si votre allié <b>Gardé</b> est au contact, il effectue aussi une <b>Attaque</b> contre l’adversaire ciblé.'}},
 /* Charge : une action du Destructeur. Le porteur fait un mouvement jusqu'au contact de sa cible, puis l'attaque au
    contact ; le tout ne coûte qu'un point de Mouvement, pas l'Action. Trois améliorations : la distance parcourue,
    en mètres, s'ajoute au bonus de dégâts ; la cible est repoussée hors de la zone de contact ; puis, amélioration
    de celle-ci, de la distance parcourue. */
 charge:{cle:'charge',nom:'Charge',type:'act',bouton:'🐂 Charge',attaque:true,gratuit:true,
  aide:'Action : le porteur fait un mouvement jusqu’au contact de sa cible, puis l’attaque au contact ; le tout ne coûte qu’un point de Mouvement. Une cible hors de vue se charge aussi, si son mouvement l’y mène en contournant murs et socles.',params:[],
  phrase(){return 'Vous effectuez <b>un mouvement</b> jusqu’au contact de votre cible, puis <b>une attaque au contact</b> ; le tout ne coûte qu’<b>un point de Mouvement</b>.'}},
 chargeelan:{cle:'chargeelan',nom:'Charge — élan',court:'élan',type:'ame',
  aide:'Amélioration de Charge : le bonus de dégâts de l’attaque augmente de la moitié de la distance parcourue, ou de toute la distance, en mètres.',
  params:[{cle:'part',nom:'Distance ajoutée',type:'choix',defaut:'moitie',options:[['moitie','la moitié de la distance parcourue'],['tout','toute la distance parcourue']]}],
  phrase(p){return 'Le <b>bonus de dégâts</b> de l’attaque de <b>Charge</b> augmente de <b>'+((p&&p.part)==='tout'?'la distance parcourue':'la moitié de la distance parcourue')+'</b> pendant le mouvement, en mètres.'}},
 chargerepousse:{cle:'chargerepousse',nom:'Charge — repousse',court:'repousse',type:'ame',
  aide:'Amélioration de Charge : la cible est repoussée hors de la zone de contact du porteur.',params:[],
  phrase(){return 'La cible de la <b>Charge</b> est <b>repoussée hors de votre zone de contact</b>.'}},
 chargeimpact:{cle:'chargeimpact',nom:'Charge — impact',court:'impact',type:'ame',
  aide:'Amélioration de Charge : la cible repoussée contre une zone de blocage ou un autre adversaire subit le double des dégâts d’opportunité du porteur.',params:[],
  phrase(){return 'Si la cible de la <b>Charge</b> est repoussée contre une <b>zone de blocage</b> ou un <b>autre adversaire</b>, elle subit <b>le double de vos dégâts d’opportunité</b>.'}},
 chargerepoussedist:{cle:'chargerepoussedist',nom:'Charge — repousse de la distance',court:'repousse loin',type:'ame',
  aide:'Amélioration de « Charge — repousse » : la cible est repoussée de la distance parcourue pendant le mouvement.',params:[],
  phrase(){return 'La cible de la <b>Charge</b> est repoussée de la <b>distance parcourue</b> pendant le mouvement, au moins hors de votre zone de contact.'}},
 /* Charge — regain : la cible tuée par l'attaque de Charge rend 1 PM au porteur ; au palier 2, la Charge le rend toujours. */
 chargeregain:{cle:'chargeregain',nom:'Charge — regain',court:'regain',type:'ame',
  aide:'Amélioration de Charge : si l’attaque de Charge tue la cible, le porteur gagne 1 PM ; au palier 2, il gagne 1 PM après chaque Charge.',
  params:[],volets:[{cle:'toujours',nom:'1 PM après chaque Charge',palier:2}],
  phrase(p,palier,v){const k=(v||{toujours:2}).toujours,toujours=k>0&&Math.max(1,Math.trunc(Number(palier))||1)>=k;
   return toujours?'Vous gagnez automatiquement <b>1 PM</b> après une <b>Charge</b>.':'Si vous tuez l’adversaire ciblé avec l’attaque de <b>Charge</b>, vous gagnez <b>1 PM</b>.'}},
 /* Poussée : une action. Le porteur effectue une attaque, puis repousse la cible hors de sa
    zone de contact. Deux volets, chacun au palier que le MJ choisit : deux fois plus loin que
    la zone (palier 2 d'ordinaire), et tous les adversaires au contact (palier 3). */
 poussee:{cle:'poussee',nom:'Poussée',type:'act',bouton:'💥 Poussée',attaque:true,monstre:true,
  aide:'Action : le porteur attaque, puis repousse la cible hors de sa zone de contact ; deux fois plus loin, puis tous les adversaires au contact, aux paliers suivants.',
  params:[],
  volets:[{cle:'loin',nom:'Repousse à deux fois la zone de contact',palier:2},{cle:'tous',nom:'Repousse tous les adversaires au contact',palier:3}],
  phrase(p,palier,v){const n=Math.max(1,Math.trunc(Number(palier))||1),ouvert=k=>!!v&&v[k]>0&&n>=v[k];
   return 'Le porteur effectue <b>une attaque</b>, puis repousse '+(ouvert('tous')?'<b>tous les adversaires à son contact</b>':'<b>la cible</b>')
    +(ouvert('loin')?' à <b>deux fois sa zone de contact</b>.':' <b>hors de sa zone de contact</b>.')}}};
/* v1.090 — Le Gardien : Meneur au Niveau et ses améliorations ; Détresse ; Muraille ; les améliorations d'Attaque d'état
   (Attaque Blindée), d'Intervention et de Gardien. */
const ETAT_ATTAQUE_PARAM={cle:'etat',nom:'État de l’attaque',type:'choix',defaut:'Blindage',options:ETATS_JEU.map(e=>[e,e])};
Object.assign(TALENTS_CODES,{
 meneurtous:{cle:'meneurtous',nom:'Meneur — Tous',court:'Tous',type:'ame',
  aide:'Amélioration de Meneur : le bonus va à tous les alliés à sa portée, plus seulement au plus proche.',
  params:[],phrase(){return 'Vous augmentez les dégâts de <b>tous vos alliés</b> au contact.'}},
 meneurdouble:{cle:'meneurdouble',nom:'Meneur — Double',court:'Double',type:'ame',
  aide:'Amélioration de Meneur : le bonus est doublé — le double du Niveau du porteur.',
  params:[],phrase(){return 'Vous augmentez les dégâts du <b>double de votre Niveau</b>.'}},
 detresse:{cle:'detresse',nom:'Détresse',type:'pass',
  aide:'Passif : chaque fois que l’allié Gardé du porteur subit des dégâts d’une attaque ou d’un talent adverse, le porteur gagne Rage 1.',
  params:[],phrase(){return 'Chaque fois que votre allié <b>Gardé</b> subit des dégâts d’attaque ou de talent adverses, vous gagnez <b>Rage 1</b>.'}},
 detresserage:{cle:'detresserage',nom:'Détresse — Rage 2',court:'Rage 2',type:'ame',
  aide:'Amélioration de Détresse : le porteur gagne Rage 2.',
  params:[],phrase(){return 'Vous gagnez <b>Rage 2</b>.'}},
 detressetous:{cle:'detressetous',nom:'Détresse — Tout allié au contact',court:'Tout allié au contact',type:'ame',
  aide:'Amélioration de Détresse : n’importe quel allié au contact du porteur la déclenche, Gardé ou non.',
  params:[],phrase(){return '<b>N’importe quel allié</b> à votre contact.'}},
 muraille:{cle:'muraille',nom:'Muraille',type:'mvt',bouton:'Muraille',
  aide:'Mouvement : le porteur subit Immobilisé et gagne DEF +1 jusqu’à la fin du tour ; il perd ses PM restants.',
  params:[],phrase(){return 'Vous subissez <b>Immobilisé</b> jusqu’à la fin du tour et gagnez <b>DEF +1</b> ; vous perdez tous vos PM restants.'}},
 muraillearmure:{cle:'muraillearmure',nom:'Muraille — Armure',court:'Armure',type:'ame',
  aide:'Amélioration de Muraille : le porteur gagne aussi Armure × Endurance.',
  params:[],phrase(){return 'Vous gagnez aussi <b>Armure × Endu</b>.'}},
 muraillegarde:{cle:'muraillegarde',nom:'Muraille — Allié Gardé',court:'Allié Gardé',type:'ame',
  aide:'Amélioration de Muraille : l’allié Gardé du porteur, à son contact, a lui aussi DEF +1.',
  params:[],phrase(){return 'Si votre allié <b>Gardé</b> est à votre contact, il bénéficie aussi de <b>DEF +1</b>.'}},
 attaqueetatarmure:{cle:'attaqueetatarmure',nom:'Attaque d’état — Armure',court:'Armure',type:'ame',
  aide:'Amélioration d’Attaque d’état : quand le porteur gagne l’état, il gagne aussi Armure × Endurance.',
  params:[ETAT_ATTAQUE_PARAM],phrase(){return 'Vous gagnez aussi <b>Armure × Endu</b>.'}},
 attaqueetatgarde:{cle:'attaqueetatgarde',nom:'Attaque d’état — Allié Gardé',court:'Allié Gardé',type:'ame',
  aide:'Amélioration d’Attaque d’état : l’allié Gardé du porteur, à son contact, gagne aussi l’état.',
  params:[ETAT_ATTAQUE_PARAM],phrase(p){return 'Votre allié <b>Gardé</b> gagne aussi <b>'+((p&&p.etat)||'Blindage')+'</b> s’il est à votre contact.'}},
 // v1.104 : Intervention sans dégâts d'opportunité ; et le coup gratuit sur l'attaquant.
 interventionsansopp:{cle:'interventionsansopp',nom:'Intervention — Sans opportunité',court:'Sans opportunité',type:'ame',
  aide:'Amélioration d’Intervention : quitter le contact d’un adversaire pour intervenir ne provoque aucune attaque d’opportunité.',
  params:[],phrase(){return 'Vous ignorez les <b>attaques d’opportunité</b> si vous quittez le contact d’un adversaire pour intervenir.'}},
 interventionattaque:{cle:'interventionattaque',nom:'Intervention — Riposte',court:'Riposte',type:'ame',
  aide:'Amélioration d’Intervention : arrivé, le porteur fait une attaque gratuite au contact contre l’adversaire qui attaque son allié.',
  params:[],phrase(){return 'Vous effectuez une <b>attaque gratuite</b> au contact contre l’adversaire qui attaque votre allié.'}},
 interventionsol:{cle:'interventionsol',nom:'Intervention — Au sol',court:'Au sol',type:'ame',
  aide:'Amélioration d’Intervention : une fois son attaque faite, l’adversaire subit Au sol.',
  params:[],phrase(){return 'Après que l’adversaire a effectué son attaque, vous lui infligez <b>Au sol</b>.'}},
 gardienonde:{cle:'gardienonde',nom:'Gardien — Onde',court:'Onde',type:'ame',
  aide:'Amélioration de Gardien : l’allié qui reçoit Gardé reçoit aussi Onde.',
  params:[],phrase(){return 'Quand il reçoit <b>Gardé</b>, votre allié reçoit aussi <b>Onde</b>.'}},
 gardienrelance:{cle:'gardienrelance',nom:'Gardien — Chaque tour',court:'Chaque tour',type:'ame',
  aide:'Amélioration de Gardien : Gardé se relance à chaque tour, et peut passer à un autre allié.',
  params:[],phrase(){return 'Vous pouvez relancer <b>Gardé</b> à chaque tour : il peut passer à un autre allié.'}}});
/* Chaque amélioration dit le talent qu'elle améliore : la bibliothèque la range dessous, et son nom
   s'écrit « Talent — court », d'un seul modèle pour toutes ; l'ancien nom reste connu, pour retrouver
   l'effet d'un talent nommé d'après lui. Celles qui ne sont liées à aucun talent en particulier restent
   seules, sous leur propre nom. */
/* v1.562 — L'Arcaniste (d'abord « Magicien »). Grimoire Arcanique : 3 emplacements, un sort s'y inscrit hors combat (3 s) et rejoint la barre ; Arcaniste : chaque
   dé Bleu qui double avec un autre dé vaut 1 Arcane, à ajouter en dés Bleus au prochain sort ; Trait Arcanique, Faille Permanente, et le
   premier sort, Forcer la Trame. Les sorts sont des talents au sous-type « Sort » (editor.js), joués par index.html. */
Object.assign(TALENTS_CODES,{
 grimoirearcanique:{cle:'grimoirearcanique',nom:'Grimoire Arcanique',type:'mait',bouton:'Grimoire',gratuit:true,
  aide:'Maîtrise : le porteur possède un grimoire de 3 emplacements de sorts. Hors combat, il y inscrit un sort (3 secondes), qui rejoint sa barre de talents. Un sort utilisé en combat est en général consommé : il ne peut plus servir durant ce combat.',
  params:[],phrase(){return 'Vous possédez un <b>grimoire</b>, dans lequel vous inscrivez vos sorts hors combat. Le Grimoire contient <b>3 emplacements</b> de sorts. Hors combat, vous pouvez inscrire un sort dans votre grimoire (<b>3 secondes</b> de charge), ce qui ajoute un talent dans votre barre de talents. Lorsqu’un sort est utilisé en combat, il est en général <b>consommé</b> et ne peut plus être utilisé durant ce combat.'}},
 arcaniste:{cle:'arcaniste',nom:'Arcaniste',type:'pass',
  aide:'Passif : chaque dé Bleu qui fait un double avec un autre dé donne 1 Arcane. Un clic sur un Arcane l’ajoute, en dé Bleu, au prochain sort lancé.',
  params:[],phrase(){return 'À chaque fois qu’un <b>dé Bleu</b> fait un double avec un autre dé, vous gagnez <b>1 Arcane</b> par dé Bleu qui double. Les Arcanes s’accumulent ; d’un clic, vous en ajoutez autant de <b>dés Bleus</b> au prochain sort lancé.'}},
 traitarcanique:{cle:'traitarcanique',nom:'Trait Arcanique',type:'act',bouton:'Trait Arcanique',attaque:true,
  aide:'Action : le porteur inflige 1 dé Bleu + 1 dé Blanc à un adversaire, à distance.',
  params:[],phrase(){return 'Vous infligez <b>1 dé Bleu + 1 dé Blanc</b> à un adversaire <b>à distance</b>.'}},
 traitarcaniquerouge:{cle:'traitarcaniquerouge',nom:'Trait Arcanique — Dé rouge',court:'Dé rouge',type:'ame',
  aide:'Amélioration de Trait Arcanique : 1 dé Rouge à la place du dé Blanc.',params:[],phrase(){return 'Vous infligez <b>1 dé Rouge</b> à la place du dé Blanc.'}},
 faillepermanente:{cle:'faillepermanente',nom:'Faille Permanente',type:'pass',
  aide:'Passif : un coup dont un dé Bleu inflige des dégâts inflige aussi Faille.',
  params:[],phrase(){return 'Tous vos <b>dés Bleus</b> de dégâts qui infligent des dégâts infligent également <b>Faille</b>.'}},
 forcertrame:{cle:'forcertrame',nom:'Forcer la Trame',type:'act',bouton:'Forcer la Trame',attaque:true,
  aide:'Sort : le porteur inflige 1 dé Bleu, plus 1 dé Bleu par allié au contact de la cible. Si le sort tue la cible, il se recharge.',
  params:[],phrase(){return 'Vous infligez <b>1 dé Bleu</b> + <b>1 dé Bleu</b> par allié au contact de la cible. Si le sort <b>tue</b> la cible, il se <b>recharge</b>.'}}});
{const POUR={traitarcaniquerouge:'traitarcanique',orbes2des:'orbes',orbesrouges:'orbes',orbescritun:'orbes',orbescrittous:'orbes',delugegratuit:'deluge',celluleregen:'cellule',clemolettebonus:'clemolette',pistoletfoudre:'pistoletrivet',pistoletrecharge:'pistoletrivet',diagnosticdeux:'diagnostic',diagnosticfoudre:'diagnostic',armureprotodegats:'armureprototype',armureprotosoin:'armureprototype',repliadistance:'repli',repliallie:'repli',repliviolet:'repli',lancerdaguesviolet:'lancerdagues',frappefurieusecontact:'frappefurieuse',frappefurieusesaignee:'frappefurieuse',ragedouble:'rage',doubleattaqueallies:'doubleattaque',criguerretous:'crideguerre',criguerrerage:'crideguerre',corpsfeuattaque:'corpsfeu',corpsfeudef:'corpsfeu',delugedegats:'deluge',delugezone:'deluge',attisementdes:'attisement',attisementbrule:'attisement',bouclierfeunombre:'bouclierfeu',bouclierfeudegats:'bouclierfeu',bouclierfeupm:'bouclierfeu',implosionmouvement:'implosion',implosionorbe:'implosion',
 contagioncontact:'contagion',contagionvue:'contagion',mitraillecibles:'mitraille',mitrailleorbes:'mitraille',thesaurisationfois:'thesaurisation',thesaurisationsoin:'thesaurisation',ricochetplus:'ricochet',ricochetcritique:'ricochet',siphonplus:'siphon',siphonsoin:'siphon',orbesfeu:'orbes',orbescritiques:'orbes',orbesfeutoujours:'orbes',doubleattaquetourbillon:'doubleattaque',grandecellule:'cellule',condensateur:'cellule',valvesecours:'cellule',clemolettetout:'clemolette',clemolettereparer:'clemolette',ganteletsbleu:'gantelets',ganteletssur:'gantelets',ganteletsdeux:'gantelets',stimulantsoi:'stimulant',stimulantonde:'stimulant',stimulantplasma:'stimulant',gardientotal:'gardien',gardiendeux:'gardien',frappefurieusemortelle:'frappefurieuse',orbesinratables:'orbes',ignition:'orbes',lameventelem:'lamevent',lameventcibles:'lamevent',lameventdouble:'lamevent',boutoirtous:'boutoir',boutoirimpact:'boutoir',boutoirsol:'boutoir',coupbouclierplus:'coupbouclier',coupboucliernoir:'coupbouclier',lameventpoison:'lamevent',lameventprofonde:'lamevent',lameventfatale:'lamevent',impulsiontour:'impulsion',impulsionallie:'impulsion',insaisispoison:'insaisissable',insaisisadieu:'insaisissable',insaisisombre:'insaisissable',insaisisdegats:'insaisissable',coursechoix:'coursemortelle',courseombrelame:'coursemortelle',bondissementlibre:'bondissement',bondissementfrappe:'bondissement',decoupedegats:'decoupe',decoupeplus:'decoupe',lamepoisonplus:'attaqueempoisonnee',lamepoisoncontact:'attaqueempoisonnee',lamepoisonmortel:'attaqueempoisonnee',attaquepoisonplus:'attaqueempoisonnee',attaquepoisoncontact:'attaqueempoisonnee',
 provocattaque:'provocation',provocsol:'provocation',provocgarde:'provocation',soliditegarde:'solidite',mainsecourablesoin:'mainsecourable',inspirationbonus:'inspiration',inspirationreussite:'inspiration',inspirationrage:'inspiration',mainsecourablerepousse:'mainsecourable',carapacedouble:'carapace',carapacegarde:'carapace',soliditenoir:'solidite',eruptiondegats:'eruption',eruptiondouble:'eruption',murdegats:'murelem',murzone:'murelem',orbestatiquelance:'orbestatique',orbestatiquerampant:'orbestatique',visionaugmentee:'visionnoir',predateurombres:'visionnoir',
 soinetat:'invulnerable',soinetatdouble:'invulnerable',corpselem:'invulnerable',ignoredegats:'invulnerable',attaqueetatauto:'attaqueetat',attaqueetatpa:'attaqueetat',ragecritique:'rage',ragetue:'rage',ragedepart:'rage',
 meneurtous:'meneur',meneurdouble:'meneur',detresserage:'detresse',detressetous:'detresse',muraillearmure:'muraille',muraillegarde:'muraille',
 attaqueetatarmure:'attaqueetat',attaqueetatgarde:'attaqueetat',interventionsol:'intervention',interventionsansopp:'intervention',interventionattaque:'intervention',gardienonde:'gardien',gardienrelance:'gardien'};
 Object.entries(POUR).forEach(([k,p])=>{const c=TALENTS_CODES[k];if(!c||!TALENTS_CODES[p])return;c.pour=p;
  if(c.court){const nom=TALENTS_CODES[p].nom+' — '+c.court;if(nom!==c.nom){c.anciens=[...(c.anciens||[]),c.nom];c.nom=nom}}})}
/* ---------- Les effets d'équipement ----------
   Ce qu'un objet sait faire quand on s'en sert : même grammaire que les talents — une clé,
   des réglages, une phrase que le moteur écrit lui-même — et trois manières d'en user.
   Ce qu'il en advient à l'écran vit dans la table de jeu. */
const USAGES_OBJET=[['libre','À volonté'],['conso','Consommable — l’objet est défaussé'],
 ['court','Une fois entre deux repos courts'],['jour','Une fois par jour'],['horscombat','Hors combat seulement — à volonté'],['horsconso','Hors combat seulement — consommable'],
 // v1.353 : une fois par combat — la charge revient au combat suivant.
 ['combat','Une fois par combat']];
// Ce qui part de l'inventaire à l'emploi ; ce qui ne s'emploie qu'hors combat.
const usageConsomme=u=>u==='conso'||u==='horsconso';
const usageHorsCombat=u=>u==='horscombat'||u==='horsconso';
// Les usages qui se comptent : une charge prise, et il faut un repos pour la rendre.
const USAGES_LIMITES=['court','jour','combat'];
const usageLimite=u=>USAGES_LIMITES.includes(u);
const NOM_USAGE=u=>(USAGES_OBJET.find(([k])=>k===u)||USAGES_OBJET[0])[1];
// v1.537 : la durée de « Blesse les Intangibles » — « auto » : le repos court pour tous ses coups et sorts, le combat pour ses coups d'arme.
function dureePerce(p){const d=p&&p.duree;return d==='combat'||d==='repos'?d:(p&&p.portee)==='tout'?'repos':'combat'}
const OBJETS_CODES={
 /* Soin : le porteur se remet d'aplomb — d'un montant fixe, de dés, ou de son Endurance ou
    sa Vie majorées, comme la Régénération d'un adversaire. */
 soin:{cle:'soin',nom:'Soin',aide:'Le porteur regagne des points de vie.',
  params:[{cle:'quantite',nom:'Quantité',type:'nombre',defaut:5,min:1,max:99},
   {cle:'forme',nom:'Sous la forme de',type:'choix',defaut:'fixe',
    options:[['fixe','PV'],['des','dés (d6)'],['endu','PV + Endurance'],['vie','PV + Vie']]},
   // v0.900 : un soin radiant pousse les PV max au-delà de leur plafond, du surplus soigné.
   {cle:'radiant',nom:'Radiant',type:'choix',defaut:'non',options:[['non','Non'],['oui','Oui']]}],
  phrase(p){const n=Math.max(1,(p&&p.quantite)|0),f=p&&p.forme;
   const combien=f==='des'?'<b>'+n+'d6</b>':f==='endu'?'<b>'+n+' + Endurance</b>':f==='vie'?'<b>'+n+' + Vie</b>':'<b>'+n+'</b>';
   return 'Le porteur se soigne de '+combien+' PV'+(p&&p.radiant==='oui'?' <b>radiants</b>':'')+'.'}},
 /* v0.900 — Armure : le porteur reçoit tant de points d'Armure, pris avant ses PV ; elle tombe à la fin du combat. */
 armure:{cle:'armure',nom:'Armure',aide:'Le porteur reçoit de l’Armure, qui encaisse avant ses PV.',
  params:[{cle:'quantite',nom:'Quantité',type:'nombre',defaut:5,min:1,max:99}],
  phrase(p){return 'Le porteur reçoit <b>'+Math.max(1,(p&&p.quantite)|0)+'</b> d’Armure.'}},
 /* État : le porteur gagne l'affection réglée — un Blindage, une Onde, ce que le MJ veut. */
 etat:{cle:'etat',nom:'État',aide:'Le porteur reçoit l’état réglé.',
  params:[{cle:'etat',nom:'État obtenu',type:'choix',defaut:'Blindage',options:ETATS_JEU.map(e=>[e,e])}],
  phrase(p){return 'Le porteur obtient <b>'+((p&&p.etat)||'Blindage')+'</b>.'},
  // Passif : l'état est donné quand la pièce se porte, et repris quand elle s'ôte.
  passif(p){return 'Tant qu’il porte la pièce, le porteur a <b>'+((p&&p.etat)||'Blindage')+'</b>.'}},
 /* Invulnérabilité : le porteur ne craint plus, jusqu'à la fin de la rencontre, soit une
    affection, soit une couleur de dés — ceux-là ne l'entament plus. */
 invulnerabilite:{cle:'invulnerabilite',nom:'Invulnérabilité',
  aide:'Le porteur devient insensible à un état, ou à une couleur de dés de dégâts.',
  params:[{cle:'contre',nom:'Insensible à',type:'choix',defaut:'etat',
    options:[['etat','un état'],['des','une couleur de dés']]},
   {cle:'etat',nom:'État',type:'choix',defaut:'Feu',options:ETATS_JEU.map(e=>[e,e])},
   {cle:'des',nom:'Couleur de dés',type:'choix',defaut:'red',options:DES_ORBE}],
  phrase(p){const quoi=(p&&p.contre)==='des'
    ?'aux dés <b>'+((DES_ORBE.find(([k])=>k===(p&&p.des))||DES_ORBE[2])[1])+'s</b>'
    :'à <b>'+((p&&p.etat)||'Feu')+'</b>';
   return 'Jusqu’à la fin de la rencontre, le porteur est <b>insensible</b> '+quoi+'.'},
  passif(p){const quoi=(p&&p.contre)==='des'
    ?'aux dés <b>'+((DES_ORBE.find(([k])=>k===(p&&p.des))||DES_ORBE[2])[1])+'s</b>'
    :'à <b>'+((p&&p.etat)||'Feu')+'</b>';
   return 'Tant qu’il porte la pièce, le porteur est <b>insensible</b> '+quoi+'.'}},
 /* v1.013 — Les effets des potions d'herboristerie. */
 vision:{cle:'vision',nom:'Vision dans le noir',aide:'Jusqu’au prochain repos long, le porteur voit dans l’obscurité.',
  params:[{cle:'portee',nom:'Portée (m)',type:'nombre',defaut:6,min:1,max:40}],
  phrase(p){return 'Jusqu’au prochain <b>repos long</b>, le porteur <b>voit dans le noir</b> à <b>'+Math.max(1,(p&&p.portee)|0)+' m</b>.'}},
 mouvement:{cle:'mouvement',nom:'Points de Mouvement',aide:'Le porteur gagne des PM jusqu’à la fin du combat.',
  params:[{cle:'n',nom:'PM en plus',type:'nombre',defaut:1,min:1,max:3}],
  phrase(p){return 'Jusqu’à la fin du combat, le porteur a <b>+'+Math.max(1,(p&&p.n)|0)+' PM</b>.'}},
 resurrection:{cle:'resurrection',nom:'Résurrection',aide:'Relève un aventurier tombé, hors combat.',params:[],
  phrase(){return 'Relève un <b>aventurier tombé</b> : il revient, ses PV au complet.'}},
 fluxdes:{cle:'fluxdes',nom:'Insensibilité à une couleur au choix',aide:'Le porteur choisit une couleur de dés : jusqu’à la fin de la rencontre, elle ne l’entame plus.',params:[],
  phrase(){return 'Jusqu’à la fin de la rencontre, le porteur est <b>insensible</b> à une <b>couleur de dés</b> de son choix.'}},
 purge:{cle:'purge',nom:'Purge',aide:'Retire au porteur un ou deux états.',
  params:[{cle:'etat',nom:'État retiré',type:'choix',defaut:'Nécrose',options:ETATS_JEU.map(e=>[e,e])},
   {cle:'etat2',nom:'Et',type:'choix',defaut:'',options:[['','—'],...ETATS_JEU.map(e=>[e,e])]}],
  phrase(p){const e=(p&&p.etat)||'Nécrose',f=p&&p.etat2&&p.etat2!==e?p.etat2:'';return 'Retire <b>'+e+'</b>'+(f?' et <b>'+f+'</b>':'')+' au porteur.'}},
 repulsif:{cle:'repulsif',nom:'Répulsif',aide:'Jusqu’à la fin de la carte, la troupe ne peut pas être Surprise par des bêtes.',params:[],
  phrase(){return 'Jusqu’à la fin de la carte, la troupe ne peut pas être <b>Surprise</b> par des <b>bêtes</b>.'}},
 enduit:{cle:'enduit',nom:'Enduit d’arme',aide:'Les prochaines attaques du porteur posent un ou deux états.',
  params:[{cle:'etat',nom:'État posé',type:'choix',defaut:'Poison',options:ETATS_JEU.map(e=>[e,e])},
   {cle:'etat2',nom:'Et',type:'choix',defaut:'',options:[['','—'],...ETATS_JEU.map(e=>[e,e])]},
   {cle:'n',nom:'Attaques',type:'nombre',defaut:3,min:1,max:9}],
  phrase(p){const n=Math.max(1,(p&&p.n)|0),e=(p&&p.etat)||'Poison',f=p&&p.etat2&&p.etat2!==e?p.etat2:'';
   return (n>1?'Les <b>'+n+'</b> prochaines attaques':'La prochaine attaque')+' du porteur pose'+(n>1?'nt':'')+' <b>'+e+'</b>'+(f?' et <b>'+f+'</b>':'')+'.'}},
 lancer:{cle:'lancer',nom:'Objet lancé',aide:'Se lance sur un adversaire : des dés, un état, sur la cible, ses voisins ou tous les adversaires.',
  params:[{cle:'de',nom:'Dés',type:'choix',defaut:'',options:[['','— aucun —'],...DES_ORBE]},{cle:'nb',nom:'Nombre de dés',type:'nombre',defaut:2,min:1,max:9},
   {cle:'etat',nom:'État',type:'choix',defaut:'',options:[['','—'],...ETATS_JEU.map(e=>[e,e])]},{cle:'crans',nom:'Crans de l’état',type:'nombre',defaut:1,min:1,max:9},
   {cle:'zone',nom:'L’état touche',type:'choix',defaut:'cible',options:[['cible','la cible'],['voisins','la cible et ses voisins'],['tous','tous les adversaires']]},
   // v1.044 : lancé sur un point, il touche toute une zone — de la taille d'une zone de contact, du socle Petit au Très grand.
   {cle:'aire',nom:'Zone touchée',type:'choix',defaut:'',options:[['','aucune : une cible'],['small','Petite'],['medium','Moyenne'],['large','Grande'],['huge','Très grande']]},
   // v1.014 : la portée, les créatures qu'il touche — par famille, par rang —, la durée de l'état, et le terrain qu'il détruit.
   {cle:'portee',nom:'Portée',type:'choix',defaut:'distance',options:[['distance','à distance'],['contact','au contact'],['deux','au contact ou à distance']]},
   {cle:'cibles',nom:'Créatures touchées',type:'choix',defaut:'',options:[['','toutes'],['vegetal','végétales'],['fongique','fongiques'],['vegetalfongique','végétales ou fongiques']]},
   {cle:'rangs',nom:'Rangs',type:'choix',defaut:'',options:[['','tous'],['sanslieutenants','ni lieutenant ni boss'],['lieutenants','lieutenants seulement']]},
   {cle:'duree',nom:'Durée de l’état',type:'choix',defaut:'',options:[['','ordinaire'],['1','1 tour'],['2','2 tours']]},
   {cle:'detruit',nom:'Détruit le terrain dangereux',type:'choix',defaut:'non',options:[['non','Non'],['oui','Oui, celui coché « Sel »']]},
   // v1.018 : ou tracé sur un seuil — deux clics, une ligne que les Intangibles ne franchissent pas du combat.
   {cle:'seuil',nom:'Se trace sur un seuil',type:'choix',defaut:'non',options:[['non','Non'],['oui','Oui : les Intangibles ne le franchissent pas']]}],
  phrase(p){const de=p&&p.de?(DES_ORBE.find(([k])=>k===p.de)||[])[1]:'',nb=Math.max(1,(p&&p.nb)|0),e=p&&p.etat||'',c=Math.max(1,(p&&p.crans)|0),z=p&&p.zone||'cible';
   const ou=z==='tous'?'tous les adversaires':z==='voisins'?'la cible et ses voisins':'la cible';
   const aire={small:'Petite',medium:'Moyenne',large:'Grande',huge:'Très grande'}[p&&p.aire];
   if(aire)return 'Lancé sur une zone <b>'+aire+'</b>'+(de?' : <b>'+nb+' dé'+(nb>1?'s':'')+' '+de+(nb>1?'s':'')+'</b>':'')+(e?(de?', ':' : ')+'<b>'+e+(c>1?' '+c:'')+'</b>':'')+' sur chaque combattant qu’elle touche'+(p.detruit==='oui'?' ; elle gomme le terrain coché « Sel »':'')+'.';
   return 'Lancé'+(de?' : <b>'+nb+' dé'+(nb>1?'s':'')+' '+de+(nb>1?'s':'')+'</b>':'')+(e?(de?', ':' : ')+'<b>'+e+(c>1?' '+c:'')+'</b> sur '+ou:'')+'.'}},
 /* v1.014 — Bu ou lancé : bu, il retire un état ; lancé, des dés contre les créatures d'une famille. */
 boirelancer:{cle:'boirelancer',nom:'Bu ou lancé',aide:'Bu, il retire un état au buveur ; lancé, des dés contre une créature d’une famille.',
  params:[{cle:'etat',nom:'Bu : état retiré',type:'choix',defaut:'Corruption',options:ETATS_JEU.map(e=>[e,e])},
   {cle:'de',nom:'Lancé : dés',type:'choix',defaut:'white',options:DES_ORBE},{cle:'nb',nom:'Nombre de dés',type:'nombre',defaut:2,min:1,max:9},
   {cle:'cibles',nom:'Contre',type:'choix',defaut:'fongique',options:[['','toute créature'],['vegetal','une créature végétale'],['fongique','une créature fongique'],['vegetalfongique','une créature végétale ou fongique']]}],
  phrase(p){const de=(DES_ORBE.find(([k])=>k===(p&&p.de))||DES_ORBE[0])[1],nb=Math.max(1,(p&&p.nb)|0),c={vegetal:'une créature végétale',fongique:'une créature fongique',vegetalfongique:'une créature végétale ou fongique'}[p&&p.cibles]||'une créature';
   return 'Bu : retire toute la <b>'+((p&&p.etat)||'Corruption')+'</b>. Lancé : <b>'+nb+' dé'+(nb>1?'s':'')+' '+de+(nb>1?'s':'')+'</b> contre '+c+'.'}},
 lumiere:{cle:'lumiere',nom:'Lumière portée',aide:'Jusqu’à la fin de la carte, le porteur éclaire autour de lui.',
  params:[{cle:'m',nom:'Portée (m)',type:'nombre',defaut:3,min:1,max:40}],
  phrase(p){return 'Jusqu’à la fin de la carte, le porteur <b>éclaire</b> à <b>'+Math.max(1,(p&&p.m)|0)+' m</b>.'}},
 grimoire:{cle:'grimoire',nom:'Grimoire',aide:'Apprend une recette d’herboristerie à qui le lit.',
  params:[{cle:'recette',nom:'Recette apprise',type:'recette',defaut:''}],
  phrase(){return 'Apprend une <b>recette d’herboristerie</b> à qui le lit.'}},
 revelesecrets:{cle:'revelesecrets',nom:'Révéler les passages secrets',aide:'Révèle les passages secrets de la pièce où se tient le porteur.',params:[],
  phrase(){return 'Révèle les <b>passages secrets</b> de la pièce où se tient le porteur.'}},
 /* v1.018 — Blesser les Intangibles, jusqu'à la fin du prochain combat : les coups d'arme du porteur, ou tous ses coups et
    sorts ; « malus » : ce que chaque coup d'un Intangible lui fait de plus. */
 perceintangible:{cle:'perceintangible',nom:'Blesse les Intangibles',aide:'Les coups du porteur blessent les créatures Intangibles et Éthérées : pour le combat, ou jusqu’au prochain repos court.',
  params:[{cle:'portee',nom:'Ce qui blesse',type:'choix',defaut:'arme',options:[['arme','ses coups d’arme'],['tout','tous ses coups et sorts']]},
   // v1.537 : la durée ; « selon ce qui blesse » : jusqu'au repos court pour tous ses coups et sorts (l'Élixir de seuil), pour le combat pour ses coups d'arme (l'Onguent de lest).
   {cle:'duree',nom:'Durée',type:'choix',defaut:'auto',options:[['auto','selon ce qui blesse'],['combat','jusqu’à la fin du combat'],['repos','jusqu’au prochain repos court']]},
   {cle:'malus',nom:'Dégâts subis en plus des Intangibles',type:'nombre',defaut:0,min:0,max:9}],
  phrase(p){const n=Math.max(0,(p&&p.malus)|0),repos=dureePerce(p)==='repos';return (repos?'Jusqu’au prochain repos court, ':'Pour le combat, ')+((p&&p.portee)==='tout'?'tous les coups et sorts':'les coups d’arme')+' du porteur blessent les <b>Intangibles</b> et les <b>Éthérés</b>'+(n?' ; il subit <b>+'+n+'</b> dégât'+(n>1?'s':'')+' à chaque coup reçu d’eux':'')+'.'}},
 // v1.018 — La Lanterne de veille : portée, elle éclaire ; dans sa lumière, les Invisibles sont révélés et les Intangibles n'esquivent plus.
 veille:{cle:'veille',nom:'Lanterne de veille',aide:'Portée, elle éclaire ; dans sa lumière, les adversaires Invisibles sont révélés et les Intangibles perdent leur Esquive.',
  params:[{cle:'m',nom:'Portée (m)',type:'nombre',defaut:6,min:1,max:40}],
  phrase(p){return 'Portée, elle <b>éclaire</b> à <b>'+Math.max(1,(p&&p.m)|0)+' m</b> : dans sa lumière, les <b>Invisibles</b> sont révélés et les <b>Intangibles</b> perdent leur <b>Esquive</b>.'}},
 // v1.018 — Soin et purge, d'un même geste.
 soinpurge:{cle:'soinpurge',nom:'Soin et purge',aide:'Le porteur regagne des PV et perd un état.',
  params:[{cle:'quantite',nom:'Quantité',type:'nombre',defaut:2,min:1,max:99},{cle:'forme',nom:'Sous la forme de',type:'choix',defaut:'fixe',options:[['fixe','PV'],['des','dés (d6)']]},
   {cle:'etat',nom:'État retiré',type:'choix',defaut:'Nécrose',options:ETATS_JEU.map(e=>[e,e])}],
  phrase(p){const n=Math.max(1,(p&&p.quantite)|0);return 'Soigne <b>'+(p&&p.forme==='des'?n+'d6':n)+'</b> PV et retire <b>'+((p&&p.etat)||'Nécrose')+'</b>.'}},
 // v1.028 — Protège des ronces : portée, la pièce garde des terrains dangereux cochés « Ronces » et des ronces d'une Enracinée. Toujours permanente.
 protegeronces:{cle:'protegeronces',nom:'Protège des ronces',aide:'Portée, la pièce protège des terrains dangereux cochés « Ronces » et des ronces d’une créature Enracinée.',permanent:true,params:[],
  phrase(){return 'Portée, protège des <b>ronces</b> : ni les terrains de ronces ni les ronces d’une créature Enracinée ne blessent.'},
  passif(){return 'Portée, protège des <b>ronces</b> : ni les terrains de ronces ni les ronces d’une créature Enracinée ne blessent.'}}};
/* Actif ou passif : une pièce d'équipement — arme, armure, munition — dont l'effet le permet
   peut agir d'elle-même, en permanence tant qu'elle est portée, sans bouton en combat. Un
   objet consommable reste actif : il s'emploie. */
const EQUIPEMENTS=['weapon','armor','ammo'];
function modeObjet(o){const code=objetCode(o);if(code&&code.permanent)return 'passif';
 return o&&o.mode==='passif'&&code&&typeof code.passif==='function'&&EQUIPEMENTS.includes(o.category)?'passif':'actif'}
function phraseDeObjet(o){const code=objetCode(o);if(!code)return '';const p=paramsObjet(o);
 return modeObjet(o)==='passif'?code.passif(p):code.phrase(p)}
// Ce que confèrent les pièces portées à effet passif : des états refusés, des dés écartés, des états donnés.
function passifsPortes(a,items){const out={etats:[],des:[],donnes:[]};if(!a)return out;
 const ids=[...(a.weapons||[]),...armuresDe(a),a.shieldId,a.munitionId].filter(Boolean);
 gearOf([...new Set(ids)],items).forEach(o=>{if(modeObjet(o)!=='passif')return;const code=objetCode(o),p=paramsObjet(o);
  if(code.cle==='invulnerabilite'){if(p.contre==='des'){if(!out.des.includes(p.des))out.des.push(p.des)}else if(!out.etats.includes(p.etat))out.etats.push(p.etat)}
  else if(code.cle==='etat'&&p.etat&&!out.donnes.includes(p.etat))out.donnes.push(p.etat)});
 return out}
function objetCode(o){return o&&OBJETS_CODES[o.effet]||null}
// Les réglages d'un objet, relus au travers de la déclaration de son effet : rien d'illisible n'entre.
function paramsObjet(o){const code=objetCode(o);if(!code)return null;
 const out={};(code.params||[]).forEach(p=>{out[p.cle]=reglageTalent(code,o&&o.params,p.cle)});return out}
function phraseObjet(cle,params){const code=OBJETS_CODES[cle];
 return code?code.phrase(paramsObjet({effet:cle,params})):''}
// L'usage d'un objet : à volonté, consommable, ou une fois par jour.
function usageObjet(o){const u=o&&o.usage;
 return USAGES_OBJET.some(([k])=>k===u)?u:(o&&o.consumable?'conso':'libre')}
/* Ce dont un combattant est devenu insensible : les états qu'il ne subit plus, les couleurs
   de dés qui ne l'entament plus. */
function immunites(a){const i=a&&a.immunites;
 return {etats:Array.isArray(i&&i.etats)?i.etats:[],des:Array.isArray(i&&i.des)?i.des:[]}}
function immuniseEtat(a,etat){return !!etat&&immunites(a).etats.includes(etat)}
function immuniseDe(a,couleur){return !!couleur&&immunites(a).des.includes(couleur)}
function poseImmunite(a,quoi,valeur){if(!a||!valeur)return false;
 const i=immunites(a);if(i[quoi].includes(valeur))return false;
 a.immunites={etats:[...i.etats],des:[...i.des]};a.immunites[quoi].push(valeur);return true}
/* Mauvais Sort : le meilleur dé de l'attaquant — la plus haute face, le premier en cas
   d'égalité — est relancé sur place, avant tout calcul. La relance peut être meilleure. */
function mauvaisSort(dice,roll){if(!Array.isArray(dice)||!dice.length)return null;
 let i=0;dice.forEach((d,k)=>{if(d[0]>dice[i][0])i=k});
 const avant=dice[i][0],apres=roll();dice[i]=[apres,dice[i][1]];return {index:i,avant,apres}}
/* Rempart : la part du mur. La moitié, arrondie au-dessus, et jamais plus que les dégâts. */
function partDuRempart(degats){const d=Math.max(0,Math.trunc(degats)||0);return Math.ceil(d/2)}
function porteEffet(portes,cle){return (portes||[]).some(t=>t&&t.code&&t.code.cle===cle)}
/* Ce que les orbes d'un porteur valent, d'après ce qu'il tient : combien par activation,
   quels dégâts, et l'état que l'amélioration y ajoute. Plusieurs talents d'orbes ne se
   cumulent pas : le plus généreux fait foi. */
/* Les nœuds « +1 Orbe mystique » de l'arbre s'y ajoutent, autant qu'on en a appris ; sans
   talent d'orbes, ils ne donnent rien : il n'y a pas d'orbe à lancer. */
function orbesPermis(portes){const base=(portes||[]).filter(t=>t&&t.code&&t.code.cle==='orbes')
 .reduce((n,t)=>Math.max(n,Math.trunc(t.params&&t.params.orbes)||0),0);if(!base)return 0;
 return base+(portes||[]).filter(t=>t&&t.code&&t.code.cle==='bonus'&&t.params&&t.params.carac==='orbe').reduce((n,t)=>n+Math.max(1,Math.trunc(t.params.valeur)||1),0)}
/* Les dés d'un orbe : le talent le plus généreux en dés fait foi, avec sa couleur. */
function desOrbe(portes){const t=(portes||[]).filter(t=>t&&t.code&&t.code.cle==='orbes')
 .sort((u,v)=>(Math.trunc(v.params&&v.params.des)||0)-(Math.trunc(u.params&&u.params.des)||0))[0];
 if(!t)return null;const a=cle=>(portes||[]).some(x=>x&&x.code&&x.code.cle===cle);
 // Orbes lourds : des dés rouges ; « plus » : les dés Mystiques que chaque orbe lance en plus des siens.
 const couleur=a('orbesrouges')?'red':DES_ORBE.some(([k])=>k===(t.params&&t.params.couleur))?t.params.couleur:'blue';
 const plus=(portes||[]).filter(x=>x&&x.code&&x.code.cle==='orbes2des').reduce((s,x)=>s+Math.max(1,Math.trunc(x.params&&x.params.des)||1),0);
 return {n:Math.max(1,Math.trunc(t.params&&t.params.des)||1),couleur,nom:DES_ORBE.find(([k])=>k===couleur)[1],plus}}
// Les dés de k orbes, par couleur : ceux de l'orbe et ses dés Mystiques en plus.
function poolOrbe(d,k=1){if(!d)return null;const o={[d.couleur]:d.n*k};if(d.plus)o.blue=(o.blue||0)+d.plus*k;return o}
// Les dés d'un orbe, en toutes lettres : « 2 dés Mystiques », « 1 dé Lourd et 1 dé Mystique ».
function texteDesOrbe(d){if(!d)return '';const dit=(n,nom)=>n+' dé'+(n>1?'s':'')+' '+nom+(n>1?'s':'');
 return d.plus&&d.couleur!=='blue'?dit(d.n,d.nom)+' et '+dit(d.plus,'Mystique'):dit(d.n+(d.plus||0),d.nom)}
/* v0.827 : le Mystique n'a plus que le Feu ; ses Orbes l'emportent d'office — Feu quand ils infligent des dégâts, toujours avec
   l'amélioration « Orbes de feu — toujours ». Un talent Orbes de feu tenu garde ses réglages. */
function feuDesOrbes(portes){return porteEffet(portes,'orbes')||porteEffet(portes,'orbesfeutoujours')}
function etatDesOrbes(portes){const t=(portes||[]).find(t=>t&&t.code&&t.code.cle==='orbesfeu');
 return t?String(t.params&&t.params.etat||'Feu'):feuDesOrbes(portes)?'Feu':''}
/* L'état des orbes au palier tenu : ce qu'il faut pour qu'il prenne — un 6 parmi les dés, ou
   la seule touche — et combien de crans il pose. Null tant qu'aucun volet ne l'ouvre. Deux
   crans ne valent que pour un état qui s'empile. */
function etatOrbeAuPalier(portes){const t=(portes||[]).find(t=>t&&t.code&&t.code.cle==='orbesfeu'),toujours=porteEffet(portes,'orbesfeutoujours');
 if(!t)return feuDesOrbes(portes)?{etat:'Feu',six:false,crans:1,blesse:!toujours}:null;
 // Paliers en sommeil : l'orbe emporte l'état, un cran ; s'il blesse, ou toujours, selon le réglage « Quand ».
 if(!PALIERS.actifs)return {etat:String(t.params&&t.params.etat||'Feu'),six:false,crans:1,blesse:!(t.params&&t.params.quand==='toujours')&&!toujours};
 const n=Math.max(1,Math.min(PALIERS_MAX,Math.trunc(Number(t.talent&&t.talent.palier))||1));
 const v=voletsDe({...(t.talent||{}),effet:'orbesfeu'}),ouvert=k=>v[k]>0&&n>=v[k];
 if(!ouvert('six')&&!ouvert('touche'))return null;
 const etat=String(t.params&&t.params.etat||'Feu');
 return {etat,six:!ouvert('touche'),crans:ouvert('deux')&&cumulable(etat)?2:1}}
// Ce que l'état des orbes demande, en une ligne : « Feu sur 6+ », « Feu à la touche », « Feu 2 à la touche ».
const ditEtatOrbe=o=>o?o.etat+(o.crans>1?' '+o.crans:'')+(o.blesse?' s’il blesse':o.six?' sur 6+':' à la touche'):'';
/* Une affection que le porteur ne subit jamais : Invulnérable la refuse avant qu'elle ne
   se pose, d'où qu'elle vienne. */
function etatRefuse(portes,etat){if(!etat)return false;
 // v1.308 : Corps de Feu — jamais Feu.
 if(etat==='Feu'&&(portes||[]).some(t=>t&&t.code&&t.code.cle==='corpsfeu'))return true;
 return (portes||[]).some(t=>t&&t.code&&t.code.cle==='invulnerable'&&(t.params&&t.params.contre)!=='des'&&String(t.params&&t.params.etat||'Feu')===etat)}
// Les couleurs de dés dont un talent Invulnérable rend le porteur insensible.
function desRefuses(portes){return (portes||[]).filter(t=>t&&t.code&&t.code.cle==='invulnerable'&&t.params&&t.params.contre==='des').map(t=>String(t.params.des||'red'))}
/* Brise contre une cible : pour chaque Brise dont l'état est sur elle, les volets que son
   palier a ouverts — la DEF ignorée, la DEF retirée après l'attaque, les dégâts doublés. */
function briseContre(portes,cible){let palier=0,perte=0,etat='',ignore=false,double=false;
 (portes||[]).forEach(t=>{if(!t||!t.code||t.code.cle!=='brise')return;const e=String(t.params&&t.params.etat||'Gel');if(!hasState(cible,e))return;
  const n=Math.max(1,Math.min(PALIERS_MAX,Math.trunc(Number(t.talent&&t.talent.palier))||1));
  const v=voletsDe({...(t.talent||{}),effet:'brise'}),ouvert=k=>v[k]>0&&n>=v[k];
  if(n>palier){palier=n;etat=e}
  if(ouvert('ignore'))ignore=true;if(ouvert('double'))double=true;
  if(ouvert('perte'))perte=Math.max(perte,Math.max(1,Math.trunc(Number(t.params&&t.params.perte))||1))});
 // v1.308 : Corps de Feu — Brèche ; la DEF d'une cible qui porte Feu ne compte pas.
 let nom='';if(!ignore&&hasState(cible,'Feu')){const cf=(portes||[]).find(t=>t&&t.code&&t.code.cle==='corpsfeudef');if(cf){ignore=true;nom=cf.talent&&cf.talent.name||'Corps de Feu';if(!etat)etat='Feu'}}
 return nom?{palier,etat,ignore,perte,double,nom}:{palier,etat,ignore,perte,double}}
function briseLaGarde(portes,cible){return briseContre(portes,cible).ignore}
/* ---------- Les points d'activation ----------
   Ce qu'un combattant peut dépenser dans son tour : une Action, un Mouvement et un Objet
   d'ordinaire. Des talents en donneront davantage ; le jeu est prêt à les compter, jusqu'à
   ces plafonds. Les comptes vivent dans « checks », qui portait des oui-non : un ancien
   « true » vaut un point dépensé, et tout ce qui lisait « a-t-il joué ? » lit toujours vrai. */
const POINTS_MAX={action:4,mouvement:3,objet:1};
const POINTS_CLES=['action','mouvement','objet'];
/* Combien il en a : ce que sa fiche déclare, borné au plafond, un au moins. Le Mouvement peut
   en compter davantage le temps d'un tour (« mvtBonus » : Rapide, Rebond), au-delà du plafond. */
/* « base » : ce que la fiche déclare, sans rien de ce que donnent le tour ou les talents — c'est ce que la fiche
   garde. Le point d'une maîtrise Point supplémentaire s'ajoute, comme Rapide, au-delà du plafond. */
function pointsMax(a,quoi,base){const plafond=POINTS_MAX[quoi]||1;
 const v=Math.trunc(Number(a&&a.points&&a.points[quoi])),talents=!base&&typeof pointsDeTalents==='function'?Math.max(0,Math.min(9,pointsDeTalents(a,quoi)|0)):0;
 // Et ceux des pièces forgées portées : PM et PA d'affixe.
 const equip=!base&&(quoi==='mouvement'||quoi==='action')&&typeof effetsForge==='function'?Math.max(0,Math.min(9,effetsForge(a)[quoi==='action'?'pa':'pm']|0)):0;
 const bonus=talents+equip+(!base&&quoi==='mouvement'?Math.max(0,Math.min(9,Math.trunc(Number(a&&a.mvtBonus))||0)):0)
  // Les PA gagnés le temps d'un tour (« paBonus » : Impulsion).
  +(!base&&quoi==='action'?Math.max(0,Math.min(9,Math.trunc(Number(a&&a.paBonus))||0)):0);
 return Math.max(1,Math.min(plafond+bonus,(Number.isFinite(v)&&v>0?v:1)+bonus))}
// Combien il en a dépensés, jamais plus qu'il n'en a.
function pointsUses(a,quoi){const i=POINTS_CLES.indexOf(quoi);if(i<0)return 0;
 const c=a&&a.checks&&a.checks[i];
 const n=c===true?1:Math.max(0,Math.trunc(Number(c))||0);
 return Math.min(pointsMax(a,quoi),n)}
function pointsRestants(a,quoi){return pointsMax(a,quoi)-pointsUses(a,quoi)}
// Dépenser, rendre : le compte bouge d'un cran, et reste entre zéro et le plafond.
function poseUses(a,quoi,n){const i=POINTS_CLES.indexOf(quoi);if(i<0||!a)return 0;
 if(!Array.isArray(a.checks))a.checks=[0,0,0];
 a.checks[i]=Math.max(0,Math.min(pointsMax(a,quoi),Math.trunc(n)||0));return a.checks[i]}
/* Le coût d'un talent à la table. Une Action coûte des points d'Action — PA —, un par défaut, aucun pour une
   mécanique qui se dit gratuite (Orbes, Charge) ; un talent de Mouvement, des points de Mouvement — PM —, un
   par défaut. Le MJ le règle à la main, de 0 à 9 (« coutPA », « coutPM »). Les autres natures gardent leur règle. */
function coutParDefaut(t){const type=t&&t.type,code=t&&TALENTS_CODES[t.effet];
 if(type==='mvt')return {pa:0,pm:1};if(type==='act')return {pa:code&&code.gratuit?0:1,pm:0};
 // v0.942 : une Action bonus ne coûte rien, une fois par tour comme toute action.
 if(type==='abon')return {pa:0,pm:0};return null}
function coutTalent(t){const d=coutParDefaut(t);if(!d)return null;const n=v=>Number.isInteger(v)&&v>=0&&v<=9;
 return t.type==='mvt'?{pa:0,pm:n(t.coutPM)?t.coutPM:d.pm}:{pa:n(t.coutPA)?t.coutPA:d.pa,pm:0}}
function depensePoint(a,quoi,n=1){return poseUses(a,quoi,pointsUses(a,quoi)+n)}
function rendPoint(a,quoi,n=1){return poseUses(a,quoi,pointsUses(a,quoi)-n)}
// Tout dépenser d'un coup, ou tout rendre : ce que coche la case d'activation.
function epuisePoints(a,quoi){return poseUses(a,quoi,pointsMax(a,quoi))}
/* ---------- Les prérequis ----------
   Une amélioration ne s'apprend qu'au-dessus d'un autre talent. Deux façons de le dire :
   la fiche du talent nomme un talent du catalogue (« prerequis »), ou son effet en réclame
   un autre par sa clé (« requiert ») — Orbes de feu ne va pas sans Orbes mystiques, quel
   que soit le nom que le MJ a donné à ce dernier. Le catalogue est passé en argument : le
   moteur n'en tient pas. */
function talentDuCatalogue(talents,id){return (talents||[]).find(t=>t&&t.id===id)||null}
/* Ce qui manque au porteur pour apprendre ce talent : le nom du prérequis absent, ou rien. */
function manqueTalent(portes,t,talents){const ids=portes||[];
 if(t&&t.prerequis){const p=talentDuCatalogue(talents,t.prerequis);
  if(p&&p.id!==t.id&&!ids.includes(p.id))return p.name}
 const code=talentCode(t);
 if(code&&code.requiert&&!ids.some(id=>{const x=talentDuCatalogue(talents,id);return !!x&&x.effet===code.requiert}))
  return (TALENTS_CODES[code.requiert]||{}).nom||code.requiert;
 return ''}
/* Le nom du prérequis d'un talent, tel que la bibliothèque et le sélecteur l'écrivent. */
function nomPrerequis(t,talents){if(t&&t.prerequis){const p=talentDuCatalogue(talents,t.prerequis);
  if(p&&p.id!==t.id)return p.name}
 const code=talentCode(t);return code&&code.requiert?(TALENTS_CODES[code.requiert]||{}).nom||'':''}
/* Les talents du catalogue qui reposent sur celui-ci, directement. */
function talentsDependants(t,talents){if(!t)return [];
 return (talents||[]).filter(x=>x&&x.id!==t.id&&(x.prerequis===t.id
  ||(talentCode(x)&&talentCode(x).requiert&&t.effet===talentCode(x).requiert)))}
/* Retirer un talent entraîne ce qui reposait sur lui : on relit la liste jusqu'à ce que
   plus rien n'y manque. Renvoie la liste épurée et les noms de ce qui est tombé. */
function talentsSans(portes,id,talents){let liste=(portes||[]).filter(x=>x!==id);const tombes=[];
 for(let encore=true;encore;){encore=false;
  for(const x of liste){const t=talentDuCatalogue(talents,x);
   if(t&&manqueTalent(liste,t,talents)){liste=liste.filter(y=>y!==x);tombes.push(t.name);encore=true;break}}}
 return {liste,tombes}}
/* Les talents que le porteur tient vraiment : ceux dont le prérequis est là. Une
   amélioration orpheline — son socle oublié, ou retiré du catalogue — ne fait rien. */
function talentsTenus(portes,talents){return (portes||[]).map(id=>talentDuCatalogue(talents,id))
 .filter(t=>t&&!manqueTalent(portes,t,talents))}
/* ---------- Les paliers ---------- */
/* Un talent se prend en trois paliers : le premier l'apprend, les suivants le font évoluer.
   Chaque palier a son texte, ses réglages et son coût en points de talent (PT). Le palier 1
   est le talent lui-même — effects, params — ; les paliers 2 et 3 vivent dans t.paliers[n], et
   ce qu'un palier ne redit pas, il le garde de celui d'en dessous. Un bonus de caractéristique
   n'a qu'un palier. Un aventurier retient le sien dans paliersTalents — absent, c'est 1. */
const PALIERS_MAX=3;
/* Les paliers sont en sommeil, le modèle va changer : un talent se joue, se lit et se paie à son
   palier 1. Ce qu'on a écrit pour les paliers 2 et 3 reste dans le catalogue, intact, sans agir ;
   « actifs » les rallume. */
const PALIERS={actifs:false};
/* Une amélioration ou un bonus peut, lui, rallumer les siens — jamais un talent : « Paliers » coché, il en a deux,
   jamais plus. Ce qu'un troisième palier aurait gardé reste au catalogue, sans agir. */
const paliersDe=t=>{if(!t)return 1;const bonus=t.effet==='bonus';if(PALIERS.actifs&&!bonus)return PALIERS_MAX;if(!(bonus||t.type==='ame')||t.paliersActifs!==true)return 1;
 return 2};
const coutEcrit=(t,n)=>Math.max(0,Math.trunc(Number((t&&Array.isArray(t.couts)?t.couts:[])[n-1]))||0);
/* v1.479 — On gagne 1 Marque par niveau. v1.643 : les talents d'une classe et les Génériques ne se paient plus, ils se tirent (tireCartes). Ailleurs — espèce,
   métier —, le prix écrit sur le talent reste. Le catalogue se lit s'il est là (la page). */
function talentDeClasse(t){if(!t||typeof catalog==='undefined'||!catalog||!Array.isArray(catalog.classes))return false;
 const f=cleClasse(t.famille||'');return !!f&&catalog.classes.some(c=>c&&cleClasse(c.name)===f)}
/* v1.672 — L'Attaque est un talent Générique que chaque combattant tient d'office : jamais écrit sur sa fiche, jamais tiré, hors de la rosace. Ses
   améliorations se tirent comme les autres et ne valent que pour elle (ajusteAttaque, index.html). */
const TALENT_ATTAQUE='talent-attaque';
const estAmelioration=t=>!!t&&(t.type==='ame'||!!(t.chemin&&typeof t.chemin==='object'&&t.chemin.de));
/* v1.485 : le talent de départ, gratuit au niveau 1, est celui que le MJ coche « Talent de départ » dans l'éditeur. premierActeDeClasse
   (le premier talent d'Action du premier palier) ne sert plus qu'à poser cette case, une fois, sur les catalogues d'avant. */
const estTalentDepart=t=>!!t&&t.depart===true&&t.type!=='ame'&&!estAmelioration(t);
function premierActeDeClasse(t){if(!t||t.type!=='act'||t.flottant===true||t.horsArbre||t.vide===true||estAmelioration(t)||Number(t.groupe)>=10||!talentDeClasse(t))return false;
 const f=cleClasse(t.famille),rang=x=>Number.isInteger(x.ordreArbre)?x.ordreArbre:1e6,l=catalog.talents||[],i=l.indexOf(t);
 return !l.some((x,k)=>x&&x!==t&&x.type==='act'&&x.flottant!==true&&!x.horsArbre&&x.vide!==true&&!estAmelioration(x)&&!(Number(x.groupe)>=10)&&cleClasse(x.famille||'')===f&&(rang(x)<rang(t)||(rang(x)===rang(t)&&k<i)))}
const talentTire=t=>!!t&&t.effet!=='bonus'&&(talentDeClasse(t)||familleTalent(t)==='generiques');
function coutPalier(t,n){return talentTire(t)?0:coutEcrit(t,n)}
// v0.949 : la limite d'une Action bonus, réglée dans l'éditeur ; le moteur la tient et la bulle l'écrit sous le nom.
/* v1.323 — La limite d'un talent joué : les Actions bonus et les Réactions, une fois par tour à défaut ; les Actions et les Mouvements,
   aucune à défaut. « aucune » se règle aussi ; les autres types n'en ont pas. */
const LIMITES_TALENT=[['aucune','Aucune limite.'],['tour','Une fois par tour.'],['combat','Une fois par combat.'],['court','Une fois entre chaque repos court.'],['long','Une fois entre chaque repos long.']];
const TYPES_LIMITES=['act','mvt','reac','abon'];
const limiteParDefaut=type=>type==='abon'||type==='reac'?'tour':'aucune';
const limiteTalent=t=>{if(!t||!TYPES_LIMITES.includes(t.type))return '';const k=LIMITES_TALENT.some(([c])=>c===t.limite)?t.limite:limiteParDefaut(t.type);return k==='aucune'?'':k};
const texteLimite=t=>{const k=limiteTalent(t);return k?LIMITES_TALENT.find(([c])=>c===k)[1]:''};
function talentAuPalier(t,n){if(!t)return t;n=Math.max(1,Math.min(paliersDe(t),Math.trunc(Number(n))||1));
 let params=t.params,effects=t.effects;
 for(let i=2;i<=n;i++){const p=t.paliers&&t.paliers[i];if(!p||typeof p!=='object')continue;
  if(p.params&&typeof p.params==='object'&&Object.keys(p.params).length)params=p.params;
  if(typeof p.effects==='string'&&p.effects.trim())effects=p.effects}
 // Les réglages communs restent ceux du palier 1, quoi qu'un palier plus haut ait gardé.
 const code=talentCode(t);if(params!==t.params&&code&&t.params&&typeof t.params==='object'){const c={};
  (code.params||[]).forEach(p=>{if(reglageCommun(p)&&p.cle in t.params)c[p.cle]=t.params[p.cle]});params={...params,...c}}
 return n===1?t:{...t,params,effects,palier:n}}
function palierDe(a,t){if(!a||!t||!(a.talents||[]).includes(t.id))return 0;
 const n=Math.trunc(Number((a.paliersTalents||{})[t.id]))||1;return Math.max(1,Math.min(paliersDe(t),n))}
/* ---------- Les éléments du Mystique ---------- */
/* Un Mystique choisit un élément — Feu, Gel ou Foudre — et ses talents élémentaires le suivent.
   Un talent s'écrit une fois, avec des accolades que l'élément remplit : {élément} Feu, Gel,
   Foudre ; {mot} feu, glace, foudre — Brise{mot} fait Brisefeu, Briseglace, Brisefoudre ;
   {Mot} la même chose, capitale en tête ; {logo} feu, gel, foudre, pour spell_orbes_{logo}.
   Un talent coché « élémentaire » voit en plus son état réglé suivre celui de l'élément. */
const ELEMENTS=[{cle:'feu',nom:'Feu',etat:'Feu',mot:'feu',logo:'feu',teinte:'#e8842c'},{cle:'gel',nom:'Gel',etat:'Gel',mot:'glace',logo:'gel',teinte:'#8fd0ef'},{cle:'foudre',nom:'Foudre',etat:'Foudre',mot:'foudre',logo:'foudre',teinte:'#e8c230'}];
const CLASSES_ELEMENTAIRES=['mystique'];
const classeElementaire=c=>CLASSES_ELEMENTAIRES.includes(cleTalent(c));
/* v0.772 : le Mystique n'est plus que de Feu. Un Gel ou une Foudre choisis avant jouent le Feu, et un Mystique sans élément
   est de Feu : les talents élémentaires ne prennent plus jamais leurs formes de Gel ni de Foudre. */
const elementDe=a=>{if(!a)return null;if(ELEMENTS.some(e=>e.cle===a.element))return ELEMENTS[0];
 return a.hero===true&&classeElementaire(String(a.role||'').split('·')[0].trim())?ELEMENTS[0]:null};
/* Mur d'élément : ses segments, de point en point, refermés pour une zone. Les mesures sont en pixels de la
   carte ; un jeton de rayon r touche un segment à moins de r de lui, et se tient dans une zone dès qu'il y entre. */
function segmentsMur(pts,zone){const s=[];for(let i=0;i+1<pts.length;i++)s.push([pts[i],pts[i+1]]);if(zone&&pts.length>2)s.push([pts[pts.length-1],pts[0]]);return s}
function distPointSegment(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)):0;
 return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)}
function distSegments(a,b,c,d){const o=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));
 if(o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0)return 0;
 return Math.min(distPointSegment(a,c,d),distPointSegment(b,c,d),distPointSegment(c,a,b),distPointSegment(d,a,b))}
function dansPolygone(p,pts){let dedans=false;
 for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [xi,yi]=pts[i],[xj,yj]=pts[j];if((yi>p[1])!==(yj>p[1])&&p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi)dedans=!dedans}
 return dedans}
function toucheMur(m,p,r){if(m.zone&&dansPolygone(p,m.pts))return true;return segmentsMur(m.pts,m.zone).some(([a,b])=>distPointSegment(p,a,b)<=r)}
/* Le chemin d'un jeton franchit le mur s'il vient à le toucher — ou à entrer dans la zone — en venant d'ailleurs :
   qui s'y tient déjà ne le franchit qu'en le quittant, puis en y revenant. */
function franchitMur(m,chemin,r){if(!chemin||chemin.length<2)return false;let dans=toucheMur(m,chemin[0],r);
 for(let i=1;i<chemin.length;i++){const a=chemin[i-1],b=chemin[i];
  if(!dans&&(segmentsMur(m.pts,m.zone).some(([c,d])=>distSegments(a,b,c,d)<=r)||(m.zone&&dansPolygone(b,m.pts))))return true;
  dans=toucheMur(m,b,r)}
 return false}
/* {élément}, {Élément}, {ELEMENT}, {etat}… : la casse et les accents ne comptent pas. Une
   accolade en capitale donne sa capitale, tout en capitales donne des capitales ; {logo},
   un nom de fichier, reste en minuscules. */
const ACCOLADES=/\{(\p{L}{3,12})\}/gu;
// La sorte d'une accolade, accents et casse ôtés : {élémént} vaut {élément} ; une inconnue, rien.
const sorteAccolade=k=>{const b=String(k).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return ['element','etat','mot','logo'].includes(b)?b:''};
const aDesAccolades=s=>typeof s==='string'&&[...s.normalize('NFC').matchAll(new RegExp(ACCOLADES.source,'gu'))].some(m=>sorteAccolade(m[1]));
function casseAccolade(k,mot){if(k.length>1&&k===k.toUpperCase())return mot.toUpperCase();
 return k[0]!==k[0].toLowerCase()?mot[0].toUpperCase()+mot.slice(1):mot}
function remplaceElement(texte,e){if(!e||!aDesAccolades(texte))return texte;
 return texte.normalize('NFC').replace(ACCOLADES,(m,k)=>{const s=sorteAccolade(k);if(!s)return m;
  return s==='logo'?e.logo:s==='mot'?casseAccolade(k,e.mot):k.length>1&&k===k.toUpperCase()?e.nom.toUpperCase():e.nom})}
// Un talent qui suit l'élément : coché élémentaire, ou écrit avec des accolades.
const estElementaire=t=>!!t&&(t.elementaire===true||[t.name,t.effects,t.logo,...Object.values(t.paliers||{}).map(p=>p&&p.effects)].some(aDesAccolades));
// Le talent tel que le voit et le joue un porteur de cet élément : ses mots remplis, son état réglé sur l'élément.
function talentPourElement(t,e){if(!t||!e||!estElementaire(t))return t;
 const etat=p=>t.elementaire===true&&p&&typeof p==='object'&&'etat' in p?{...p,etat:e.etat}:p;
 const pal={};Object.entries(t.paliers||{}).forEach(([n,p])=>{if(p&&typeof p==='object')pal[n]={...p,effects:remplaceElement(p.effects,e),...(p.params?{params:etat(p.params)}:{})}});
 /* Le logo suit aussi : celui que le MJ a choisi pour cet élément, s'il y en a un ; sinon {logo}
    se remplit, et un logo choisi à un élément fixe (…_feu, …_gel, …_foudre) passe à celui du porteur. */
 const propre=t.logos&&typeof t.logos==='object'&&typeof t.logos[e.cle]==='string'?t.logos[e.cle]:'';
 const logo=remplaceElement(t.logo,e),suffixe=new RegExp('_('+ELEMENTS.map(x=>x.logo).join('|')+')(\\.[a-z0-9]+)?$','i');
 return {...t,name:remplaceElement(t.name,e),effects:remplaceElement(t.effects,e),logo:propre||(typeof logo==='string'?logo.replace(suffixe,(m,x,ext)=>'_'+e.logo+(ext||'')):logo),params:etat(t.params),paliers:pal,elementVu:e.cle}}
// Les talents d'un combattant, chacun tel qu'il joue : à son élément, puis à son palier.
/* Deux améliorations à la suite sur un même chemin : cochée « Remplace le texte de l'amélioration
   précédente », la seconde est un renforcement — son texte et son effet prennent la place de ceux
   d'avant. Sinon les deux s'additionnent. Les bonus, eux, s'additionnent toujours. */
function sansAmeliorationsRemplacees(liste){const L=(liste||[]).filter(Boolean);
 const am=t=>t.effet!=='bonus'&&t.chemin&&typeof t.chemin==='object'&&t.chemin.de;
 return L.filter(t=>!am(t)||!L.some(u=>u!==t&&am(u)&&u.remplacePrecedente===true&&u.chemin.de===t.chemin.de&&u.chemin.dir===t.chemin.dir&&(Number(u.chemin.rang)||0)>(Number(t.chemin.rang)||0)))}
// v1.643 : un talent actif hors de la rosace ne joue pas, ni ses améliorations.
function talentsAuPalier(a,talents){const e=elementDe(a),l=talentsTenus(a&&a.talents,talents),dehors=new Set(l.filter(t=>horsRosace(a,t,l)).map(t=>t.id));
 return l.filter(t=>!dehors.has(t.id)&&!(t.chemin&&dehors.has(t.chemin.de))).map(t=>talentAuPalier(talentPourElement(t,e),palierDe(a,t)))}
/* ---------- v1.643 — Les talents par tirages ----------
   À chaque niveau gagné au-dessus du premier, quatre cartes, dont on prend deux. Une carte est, une fois sur deux, un talent que le
   personnage n'a pas (60 % de sa classe, 40 % Générique) ; sinon une amélioration d'un talent qu'il a, à sa rareté. Quand une sorte ou une
   rareté n'a plus rien à donner, les autres prennent sa part. Chaque carte porte aussi un bonus de caractéristique. */
const RARETES_TALENT=[['normal','Normal',40,'Amélioration normale'],['peu','Peu commun',30,'Amélioration peu commune'],['rare','Rare',20,'Amélioration rare'],['epique','Épique',10,'Amélioration épique']];
const CARTES_TIRAGE=4,CHOIX_TIRAGE=2,CHANCE_NOUVEAU=.5,CHANCE_CLASSE=.6,FAMILLES_COMMUNES=['generiques','especes'];
// Une amélioration d'avant la v1.643 : majeure, Épique ; mineure, Rare. Un talent est toujours Normal.
const rareteTalent=t=>!estAmelioration(t)?'normal':RARETES_TALENT.some(([k])=>k===t.rarete)?t.rarete:t.majeure===true?'epique':'rare';
// À partir de quel niveau il sort : le sien, sinon celui de son talent, sinon le groupe qu'il avait dans l'arbre.
function niveauTirage(t,talents){const n=Math.trunc(Number(t&&t.niveauTirage))||0;if(n>0)return n;
 const p=t&&t.chemin&&talentDuCatalogue(talents,t.chemin.de);return p&&p!==t&&!(p.chemin&&p.chemin.de)?niveauTirage(p,talents):Math.max(1,Math.trunc(Number(t&&t.groupe))||1)}
const familleTalent=t=>cleClasse(t&&t.famille||'')||'generiques';
/* v1.658 — Une amélioration générique (« ajuste ») qui ajoute des dégâts, un dé ou un état qui s'empile se tire et se prend autant de fois qu'on veut ;
   pas un coût réduit, ni un état qui ne s'empile pas (Aveugle, Au sol, Nécrose). Le compte se lit dans les tirages validés. */
const estGenerique=t=>!!t&&t.effet==='ajuste';
function seCumule(t){if(!estGenerique(t))return false;const p=paramsTalent(t);return !p.cout&&(!p.etat||cumulable(p.etat))}
const foisPris=(a,t)=>seCumule(t)?Math.max(1,faitsTirages(a).reduce((s,f)=>s+cartesPrises(f).filter(c=>c.id===t.id).length,0)):1;
const rangRarete=t=>RARETES_TALENT.findIndex(([k])=>k===rareteTalent(t));
const comptePris=(a,l)=>l.reduce((s,t)=>s+foisPris(a,t),0);
// Combien de chaque rareté, de la plus commune à la plus rare : { normal: 1, peu: 2 }.
const raretesPrises=(a,l)=>Object.fromEntries(RARETES_TALENT.map(([k])=>[k,comptePris(a,l.filter(t=>rareteTalent(t)===k))]).filter(([,n])=>n));
/* v1.668 — Celles d'un aventurier, de la plus commune à la plus rare. Les génériques qui donnent le même bonus tiennent en une seule, additionnée,
   quelle que soit leur rareté : « effects » dit le total, « fois » leur nombre, « billes » celui de chaque rareté. Un texte écrit par le MJ ne se regroupe qu'avec le même. */
function ameliorationsCumulees(a,l){const m=new Map(),dit=t=>String(t.effects||'').trim();
 [...l].sort((x,y)=>rangRarete(x)-rangRarete(y)).forEach(t=>{const p=estGenerique(t)&&paramsTalent(t),libre=dit(t)&&p&&dit(t).replace(/\*/g,'')!==texteAjuste([[t.params]]);
  const cle=!p?t.id:libre?dit(t):JSON.stringify([p.de,p.etat,p.degats>0,p.cout>0]),g=m.get(cle)||m.set(cle,{l:[],libre:!p||libre}).get(cle);g.l.push(t)});
 return [...m.values()].map(({l,libre})=>{const fois=comptePris(a,l);
  return {...l[0],fois,billes:raretesPrises(a,l),effects:libre?dit(l[0])+(fois>1?' (×'+fois+')':''):texteAjuste(l.map(t=>[t.params,foisPris(a,t)]))}})}
// « Gardienne » est de la classe « Gardien ».
const deLaClasse=(t,moi)=>{const f=familleTalent(t);return f===moi||moi.startsWith(f)};
function talentsTirables(a,niveau,talents){const L=(talents||[]).filter(Boolean),tenus=new Set([TALENT_ATTAQUE,...(a&&a.talents||[])]),moi=cleClasse(a&&a.role||'');
 const ouvert=t=>(!tenus.has(t.id)||seCumule(t))&&!t.horsArbre&&t.vide!==true&&t.effet!=='bonus'&&t.flottant!==true&&t.banque!==true&&niveauTirage(t,L)<=niveau&&!manqueTalent([...tenus],t,L);
 const neufs=L.filter(t=>!estAmelioration(t)&&ouvert(t)),ames=L.filter(t=>estAmelioration(t)&&t.chemin&&tenus.has(t.chemin.de)&&ouvert(t)
  // L'Attaque coûte toujours 1 PA : à 0, elle partirait sans fin.
  &&!(t.chemin.de===TALENT_ATTAQUE&&estGenerique(t)&&paramsTalent(t).cout)
  &&(p=>FAMILLES_COMMUNES.includes(familleTalent(p))||deLaClasse(p,moi))(talentDuCatalogue(L,t.chemin.de))
  // Celle qui remplace la précédente attend que la précédente soit prise.
  &&!(t.remplacePrecedente===true&&L.some(x=>x!==t&&x.chemin&&x.chemin.de===t.chemin.de&&x.chemin.dir===t.chemin.dir&&(Number(x.chemin.rang)||0)<(Number(t.chemin.rang)||0)&&!x.horsArbre&&!tenus.has(x.id))));
 return {classe:neufs.filter(t=>deLaClasse(t,moi)),generique:neufs.filter(t=>familleTalent(t)==='generiques'),ames}}
// Le bonus d'une carte : ceux que le MJ a cochés sur le talent, tous ; sinon un au hasard. La compétence se tire toujours.
const BONUS_TIRAGE=[['endu','Endurance',2],['vie','Vie',1],['comp','Compétence',1],['dmg','Dégâts',1],['pv','PV',0]];
function bonusTirage(t,niveau,alea=Math.random){const coches=BONUS_TIRAGE.filter(([k])=>Array.isArray(t&&t.bonusTirage)&&t.bonusTirage.includes(k)),l=coches.length?coches:[BONUS_TIRAGE[Math.floor(alea()*BONUS_TIRAGE.length)]];
 return l.map(([carac,,n])=>({carac,valeur:n||niveau*2,...(carac==='comp'?{comp:Math.floor(alea()*COMPETENCES.length)}:{})}))}
function tireCartes(a,niveau,talents,{alea=Math.random,pris=[],n=CARTES_TIRAGE}={}){const T=talentsTirables(a,niveau,talents),vus=new Set(pris),cartes=[];
 const reste=l=>l.filter(t=>!vus.has(t.id)),un=l=>l[Math.floor(alea()*l.length)];
 while(cartes.length<n){const cl=reste(T.classe),ge=reste(T.generique),am=RARETES_TALENT.map(([k,,p])=>[p,reste(T.ames).filter(t=>rareteTalent(t)===k)]).filter(([,l])=>l.length),neufs=cl.length+ge.length;
  if(!neufs&&!am.length)break;let t;
  if(neufs&&(!am.length||alea()<CHANCE_NOUVEAU))t=un(!ge.length||(cl.length&&alea()<CHANCE_CLASSE)?cl:ge);
  else{let r=alea()*am.reduce((s,[p])=>s+p,0);t=un((am.find(([p])=>(r-=p)<0)||am[am.length-1])[1])}
  vus.add(t.id);cartes.push({id:t.id,bonus:bonusTirage(t,niveau,alea)})}
 return cartes}
/* Ce que l'aventurier en garde : « faits », un tirage validé par niveau, du niveau 2 au dernier (ses cartes, et celles qu'il a prises) ;
   « cours », les cartes révélées qui attendent son choix — elles ne se retirent pas en rechargeant la page ; « depart », son 3e talent. */
const faitsTirages=a=>a&&a.tirages&&Array.isArray(a.tirages.faits)?a.tirages.faits:[];
const cartesPrises=f=>(f&&f.pris||[]).map(i=>f.cartes[i]).filter(Boolean);
// Ce que les autres tirages que le k-ième lui ont donné : le défaire ne l'emporte pas.
const donnesAilleurs=(a,k)=>new Set(faitsTirages(a).flatMap((f,i)=>i===k?[]:cartesPrises(f).map(c=>c.id)));
const tiragesDus=a=>a&&a.hero&&a.tirages?Math.max(0,niveauDeXp(a.xp)-1-faitsTirages(a).length):0;
function normaliseTirages(a){const T=a&&a.tirages;if(!T||typeof T!=='object'||Array.isArray(T)){if(a)delete a.tirages;return}
 const texte=v=>typeof v==='string'&&v?v.slice(0,100):'',cartes=l=>(Array.isArray(l)?l:[]).filter(c=>c&&texte(c.id)).slice(0,CARTES_TIRAGE).map(c=>({id:texte(c.id),
  bonus:(Array.isArray(c.bonus)?c.bonus:[]).filter(b=>b&&BONUS_TIRAGE.some(([k])=>k===b.carac)).slice(0,BONUS_TIRAGE.length).map(b=>({carac:b.carac,valeur:Math.max(0,Math.min(99,Math.trunc(Number(b.valeur))||0)),...(b.carac==='comp'?{comp:Math.max(0,Math.min(COMPETENCES.length-1,Math.trunc(Number(b.comp))||0))}:{})}))}));
 const faits=(Array.isArray(T.faits)?T.faits:[]).slice(0,NIVEAU_MAX).map(f=>{const c=cartes(f&&f.cartes);return {cartes:c,pris:[...new Set((Array.isArray(f&&f.pris)?f.pris:[]).map(Number))].filter(i=>Number.isInteger(i)&&i>=0&&i<c.length).slice(0,CHOIX_TIRAGE)}}),cours=cartes(T.cours);
 a.tirages={faits,...(texte(T.depart)?{depart:texte(T.depart)}:{}),...(T.departDu===true?{departDu:true}:{}),...(cours.length?{cours}:{})}}
// Valider un tirage — ou le refaire : ce qu'il avait donné s'en va, ce qu'on prend arrive, dans la rosace si une place est libre.
function poseTirage(a,k,cartes,pris,talents){const ailleurs=donnesAilleurs(a,k),sortants=new Set(cartesPrises(a.tirages.faits[k]).map(c=>c.id).filter(id=>!ailleurs.has(id))),f={cartes,pris},ids=cartesPrises(f).map(c=>c.id);
 a.tirages.faits[k]=f;a.talents=[...new Set([...(a.talents||[]).filter(id=>!sortants.has(id)),...ids])];
 if(Array.isArray(a.rosace))a.rosace=a.rosace.map(id=>a.talents.includes(id)?id:null);
 ids.forEach(id=>equipeTire(a,talentDuCatalogue(talents,id),talents))}
// Un talent tiré prend la première place libre ; pas un sort que le grimoire range.
const equipeTire=(a,t,talents)=>vaEnRosace(t,talentsTenus(a.talents,talents))&&equipeRosace(a,t);
/* ---------- La rosace ----------
   Neuf places autour de l'Attaque. Un talent actif — Maîtrise, Action, Mouvement, Action bonus, Réaction — n'y est jouable que posé ; les
   passifs agissent toujours. Hors du compte : les talents de métier, et les sorts d'un Arcaniste, que son grimoire range. */
const ROSACE_PLACES=10,TYPES_ROSACE=['mait','act','mvt','abon','reac'];
const vaEnRosace=(t,tenus)=>!!t&&t.id!==TALENT_ATTAQUE&&TYPES_ROSACE.includes(t.type)&&!estAmelioration(t)&&!String(t.famille||'').startsWith('Métier · ')
 &&!(t.sousType==='sort'&&(tenus||[]).some(x=>x&&x.effet==='grimoirearcanique'));
const horsRosace=(a,t,tenus)=>!!a&&a.hero===true&&Array.isArray(a.rosace)&&vaEnRosace(t,tenus)&&!a.rosace.includes(t.id);
function normaliseRosace(a){if(!a||!Array.isArray(a.rosace)){if(a)delete a.rosace;return}const vus=new Set();
 a.rosace=Array.from({length:ROSACE_PLACES},(_,i)=>{const id=a.rosace[i];if(typeof id!=='string'||!id||vus.has(id))return null;vus.add(id);return id.slice(0,100)})}
// Le poser à une place — il quitte la sienne, dont celui qu'il chasse hérite — ; sans place dite, à la première libre.
function equipeRosace(a,t,place){if(!Array.isArray(a.rosace)||!vaEnRosace(t))return false;const de=a.rosace.indexOf(t.id);
 if(place===undefined){if(de>=0)return true;place=a.rosace.indexOf(null);if(place<0)return false}
 if(!(place>=0&&place<ROSACE_PLACES))return false;if(de>=0)a.rosace[de]=a.rosace[place];a.rosace[place]=t.id;return true}
/* Un aventurier d'avant les tirages : il garde ce que sa classe donne d'office, son espèce et son métier ; le reste se
   regagne, un tirage par niveau. Ses anciens talents sont gardés de côté (talentsAvantTirages). */
function passeAuxTirages(a,talents){if(!a||!a.hero||a.tirages)return false;const moi=cleClasse(a.role||''),L=talents||[];
 const offerts=L.filter(t=>t&&!t.horsArbre&&deLaClasse(t,moi)&&(t.flottant===true||estTalentDepart(t))).map(t=>t.id);
 const avant=(a.talents||[]).slice();if(avant.some(id=>talentTire(talentDuCatalogue(L,id))&&!offerts.includes(id)))a.talentsAvantTirages=avant;
 a.talents=[...new Set([...offerts,...avant.filter(id=>!talentTire(talentDuCatalogue(L,id)))])];
 a.tirages={faits:[]};if(talentsDeDepart(a,L).length)a.tirages.departDu=true;poseRosace(a,L);return true}
// Le 3e talent, choisi à la création : parmi ceux de sa classe ouverts au niveau 1.
const talentsDeDepart=(a,talents)=>talentsTirables(a,1,talents).classe;
function prendDepart(a,t,talents){if(!a.tirages||!t)return;a.tirages.depart=t.id;delete a.tirages.departDu;a.talents=[...new Set([...(a.talents||[]),t.id])];equipeTire(a,t,talents)}
function poseRosace(a,talents){a.rosace=Array(ROSACE_PLACES).fill(null);const l=talentsTenus(a.talents,talents);
 TYPES_ROSACE.forEach(k=>l.filter(t=>t.type===k&&vaEnRosace(t,l)).forEach(t=>equipeRosace(a,t)))}
// Ce que les améliorations « Ajustement » d'un talent lui ajoutent ou lui retirent, additionnées, chacune autant de fois que « a » l'a prise ;
// un état y est une fois par cran.
function ajustements(portes,talent,a){const r={degats:0,cout:0,des:{},etats:[]};
 if(talent)(portes||[]).forEach(x=>{if(!(x&&x.code&&x.code.cle==='ajuste'&&x.talent&&x.talent.chemin&&x.talent.chemin.de===talent.id))return;const p=x.params,n=a?foisPris(a,x.talent):1;
  r.degats+=(Number(p.degats)||0)*n;r.cout+=Number(p.cout)||0;if(p.de)r.des[p.de]=(r.des[p.de]||0)+n;
  if(p.etat)if(cumulable(p.etat))r.etats.push(...Array(n).fill(p.etat));else if(!r.etats.includes(p.etat))r.etats.push(p.etat)});return r}
/* Les améliorations génériques de départ, dans la banque de l'onglet Talents : [rareté, réglages]. Le MJ les change, en ajoute, en supprime. */
const AMELIORATIONS_GENERIQUES=[['normal',{degats:1}],['peu',{degats:2}],['peu',{de:'white'}],...['Feu','Gel','Foudre','Poison','Saignée'].map(etat=>['peu',{etat}]),
 ['rare',{degats:5}],['rare',{de:'red'}],['rare',{de:'blue'}],...['Aveugle','Au sol','Nécrose','Corruption'].map(etat=>['rare',{etat}]),['epique',{degats:10}],['epique',{cout:1}],['epique',{de:'black'}]];
// Le nom qu'une amélioration tire de ses réglages : sa phrase, sans balise et en plus court ; un dé s'y écrit par sa couleur.
const nomAjuste=params=>texteBrut(phraseTalent('ajuste',params)).replace(/\{(.)(.*?)\}/g,(m,a,b)=>a.toUpperCase()+b)||'Amélioration';
/* v1.600 — Reprendre d'Amertume Active Online ses améliorations, sa banque de génériques, et de chaque talent commun aux deux le niveau, les bonus et la
   présence aux tirages ; les talents d'Amertume Online gardent leurs textes et leurs coûts. Une recharge écourtée n'a pas de sens au tour par tour : pour
   chaque talent qui coûte des PA ou des PM (« coute »), une seule épique « 1 PA ou 1 PM de moins » les remplace ; le bonus de Rapidité devient Dégâts. Une amélioration qu'AAO n'a pas sort des
   tirages, sans quitter le catalogue. Rend les comptes, et les améliorations dont le texte parle encore de secondes. */
const PARLE_SECONDES=/\d\s*(?:s|secs?|secondes?)(?![\p{L}\d])|recharge|rapidité|triple 1/iu;
function reprendAAO(mien,sien,coute=()=>true){const S=(sien||[]).filter(t=>t&&t.id&&t.effet!=='bonus'),parId=new Map(mien.map(t=>[t.id,t])),reduits=new Set(),venus=[],r={talents:0,ameliorations:0,generiques:0,ecartees:0,sansTalent:0,relire:[]};
 const bonus=t=>Array.isArray(t.bonusTirage)?[...new Set(t.bonusTirage.map(k=>k==='rapidite'?'dmg':k))]:null;
 S.forEach(t=>{const t0=parId.get(t.id);if(estAmelioration(t)||!t0||estAmelioration(t0))return;r.talents++;
  if(talentTire(t0))t0.niveauTirage=niveauTirage(t,S);const b=bonus(t);if(b)t0.bonusTirage=b;else delete t0.bonusTirage;
  if(t.horsArbre===true&&t0.flottant!==true)t0.horsArbre=true;else delete t0.horsArbre});
 S.filter(estAmelioration).forEach(t=>{const de=t.banque===true?'banque':t.chemin&&t.chemin.de;if(!de)return;
  if(t.banque!==true&&!parId.has(de)){r.sansTalent++;return}
  const k=structuredClone(t),b=bonus(t),p=t.params||{};delete k.recharge;if(b)k.bonusTirage=b;k.rarete=rareteTalent(t);delete k.majeure;
  // Le moteur d'Amertume Online laisse son Gardien se renouveler à chaque tour : AAO l'avait écarté.
  if(t.effet==='gardienrelance')delete k.horsArbre;
  if(estGenerique(t)&&(p.recharge||p.pourcent)){k.params=paramsTalent(t);
   if(!k.params.degats&&!k.params.de&&!k.params.etat){if(reduits.has(de)||de===TALENT_ATTAQUE||de!=='banque'&&!coute(parId.get(de)))return;reduits.add(de);Object.assign(k,{params:paramsTalent({effet:'ajuste',params:{cout:1}}),rarete:'epique',effects:''});k.name=nomAjuste(k.params)}
   else{if(PARLE_SECONDES.test(k.name))k.name=nomAjuste(k.params);if(PARLE_SECONDES.test(k.effects||''))k.effects=''}}
  venus.push(k);r[t.banque===true?'generiques':'ameliorations']++;if(PARLE_SECONDES.test((k.name||'')+' '+(k.effects||'')))r.relire.push(k.id)});
 if(!venus.length)return r;
 const pris=new Set(venus.map(t=>t.id)),banque=r.generiques>0;
 const reste=mien.filter(t=>!pris.has(t.id)&&!(banque&&t.banque===true));
 reste.forEach(t=>{if(estAmelioration(t)&&t.banque!==true&&t.chemin&&talentTire(parId.get(t.chemin.de))&&!t.horsArbre){t.horsArbre=true;r.ecartees++}});
 mien.splice(0,mien.length,...reste,...venus);return r}
// Ce que disent des génériques du même genre, [réglages, fois], additionnées comme le moteur les compte (ajustements).
const texteAjuste=l=>{const q=l.map(([params,n=1])=>[paramsTalent({effet:'ajuste',params}),n]),somme=k=>q.reduce((s,[p,n])=>s+p[k]*n,0);
 return texteBrut(TALENTS_CODES.ajuste.phrase({...q[0][0],degats:somme('degats'),cout:somme('cout'),fois:q.reduce((s,[,n])=>s+n,0)}))};
// Ce qu'a coûté l'arbre d'un aventurier : chaque palier acquis, au prix que le talent en demande.
// Le talent du gros rond flottant se tient d'office : il ne coûte rien.
function ptDepenses(a,talents){return talentsTenus(a&&a.talents,talents).filter(t=>t.flottant!==true).reduce((s,t)=>{let n=0;for(let i=1;i<=palierDe(a,t);i++)n+=coutPalier(t,i);return s+n},0)}
/* v1.184 : les Marques paient les talents et les améliorations — une Marque par tranche de 100 XP gagnés. Il reste à dépenser
   les Marques gagnées moins ce que coûte ce qu'il tient (ses coûts sont en Marques). Le niveau, lui, suit toute l'XP gagnée :
   dépenser ne le fait pas redescendre, et rendre un talent rend son prix. */
const XP_PAR_MARQUE=100;
// v1.479 : 1 Marque par niveau (niveau 1 : 1 Marque).
function marquesGagnees(a){return a?niveauDeXp(a.xp):0}
function xpDisponible(a,talents){return Math.max(0,marquesGagnees(a)-ptDepenses(a,talents))}
const marquesDisponibles=xpDisponible;
// Les paliers retenus : un entier de 2 au plafond, pour un talent appris ; le reste s'efface.
function normalisePaliersActeur(a){const src=a&&a.paliersTalents&&typeof a.paliersTalents==='object'&&!Array.isArray(a.paliersTalents)?a.paliersTalents:{},out={};
 Object.keys(src).slice(0,300).forEach(id=>{const n=Math.trunc(Number(src[id]));if(n>=2&&n<=PALIERS_MAX&&(a.talents||[]).includes(id))out[id]=n});return out}
/* Une liste de talents rangée en arbre : chaque amélioration suit son prérequis, avec sa
   profondeur, si celui-ci est dans la liste ; sinon elle reste à sa place, à la racine. */
function ordonneTalents(liste,talents){const out=[],vus=new Set();
 const dans=new Set((liste||[]).map(t=>t&&t.id));
 const socleDe=t=>{if(t.prerequis&&dans.has(t.prerequis)&&t.prerequis!==t.id)return t.prerequis;
  const code=talentCode(t);if(!code||!code.requiert)return null;
  const s=(liste||[]).find(x=>x&&x.id!==t.id&&x.effet===code.requiert);return s?s.id:null};
 const pose=(t,prof)=>{if(vus.has(t.id))return;vus.add(t.id);out.push([t,prof]);
  (liste||[]).filter(x=>x&&socleDe(x)===t.id).forEach(x=>pose(x,prof+1))};
 (liste||[]).forEach(t=>{if(t&&socleDe(t)===null)pose(t,0)});
 (liste||[]).forEach(t=>{if(t)pose(t,0)});   // un cycle, faute de racine, sort quand même
 return out}
/* Combien d'adversaires un combattant peut viser d'une même attaque : un, sauf si un
   talent passif l'augmente. Qui en porte plusieurs garde le plus généreux. */
function ciblesPermises(portes){let n=1;
 for(const t of portes||[]){if(!t||!t.code||t.code.cle!=='doubleattaque')continue;
  n=Math.max(n,Math.max(1,Math.trunc(t.params&&t.params.cibles)||1))}
 return n}
/* L'ordre canonique des cibles. Quand plusieurs sont éligibles à une attaque, une
   analyse ou un effet, on les prend toujours dans le même ordre, écrit une fois pour
   toutes : les plus proches du socle d'abord ; à distance égale — au pixel près — par
   type croissant, sbires, puis Élites, Solitaires et Boss ; à type égal, par numéro de
   socle, c'est-à-dire par place dans la liste des combattants. Les aventuriers comptent
   comme des sbires : la règle parle des types d'ennemis, et il faut bien que leur ordre
   soit défini aussi. Sans point de départ — ni combattant ni cadre — la distance ne
   compte pas et le type tranche d'abord. */
const RANG_TYPE={standard:0,alpha:1,solitaire:2,boss:3};
function rangType(a){return a&&!a.hero&&RANG_TYPE[a.type]!==undefined?RANG_TYPE[a.type]:0}
/* Les camps. Un PNJ du Bestiaire a un alignement : allié, il combat avec la troupe ; adverse, avec les
   adversaires ; neutre, il se tient entre les deux et peut s'en prendre à la troupe, comme un adversaire.
   Un adversaire ordinaire est adverse, un aventurier est de la troupe. Deux combattants s'affrontent quand
   l'un est de la troupe et l'autre non. */
const ALIGNEMENTS=[['allie','Allié'],['neutre','Neutre'],['adverse','Adverse']];
/* Sur la table, le MJ peut changer l'alignement d'un PNJ le temps d'une rencontre (« alignementJeu ») : il
   l'emporte sur celui du modèle, que le Bestiaire garde intact. */
// v1.358 : un Mannequin (talent d'adversaire) est neutre, sauf si le MJ l'a changé sur la table.
function alignementDe(a){if(!a||a.hero)return '';if(!a.pnj){if(typeof root.estMannequin==='function'&&root.estMannequin(a)){const j=a.alignementJeu;return ['allie','neutre','adverse'].includes(j)?j:'neutre'}return 'adverse'}const al=a.alignementJeu||a.alignement;return ['allie','neutre','adverse'].includes(al)?al:'neutre'}
// Un Orbe statique est du camp de qui l'a posé.
function campDe(a){if(!a)return '';if(a.hero)return 'troupe';if(a.orbeStatique)return a.orbeStatique.camp==='troupe'?'troupe':'adverse';const al=alignementDe(a);return al==='allie'?'troupe':al}
function duCoteTroupe(a){return campDe(a)==='troupe'}
/* v1.108 — Carte PvP (cochée par le MJ) : chaque aventurier est son propre camp — ses Orbes statiques avec lui ; il est l'ennemi de
   tous les autres, aventuriers, adversaires et PNJ. Entre adversaires, rien ne change. */
const enJcJ=()=>typeof carteJcJ==='function'&&carteJcJ();
const proprioJcJ=x=>x&&x.hero?x.id:x&&x.orbeStatique&&x.orbeStatique.camp==='troupe'?x.orbeStatique.de:null;
function memeCamp(a,b){if(!a||!b)return false;if(enJcJ()){const p=proprioJcJ(a),q=proprioJcJ(b);if(p||q)return p===q}return campDe(a)===campDe(b)}
function hostiles(a,b){const x=campDe(a),y=campDe(b);if(!x||!y)return false;
 if(enJcJ()){const p=proprioJcJ(a),q=proprioJcJ(b);if(p||q)return a!==b&&p!==q}
 // v1.524 : un PNJ neutre ne se frappe pas, et ne frappe pas : le MJ le passe Allié ou Adverse d'abord (le mannequin, neutre aussi, reste une cible).
 if((x==='neutre'&&a.pnj)||(y==='neutre'&&b.pnj))return false;
 return x!==y&&(x==='troupe'||y==='troupe')}
/* Trie des paires [combattant, place dans la liste], depuis un combattant et dans un
   cadre en pixels. On garde la place plutôt que le numéro affiché : c'est elle qui le
   produit, et elle est toujours à portée de main. */
function ordreCibles(paires,depuis,size){
 const mesure=depuis&&size&&size.width>0?o=>Math.round(tokenDistance(depuis,o,size)):()=>0;
 return [...(paires||[])].sort((u,v)=>
  mesure(u[0])-mesure(v[0])
  ||rangType(u[0])-rangType(v[0])
  ||u[1]-v[1])}
/* Le bonus de points de vie d'un aventurier : ce que lui donnent sa classe et son espèce,
   et rien d'autre — il ne se saisit pas. Les classes sont au catalogue ; les espèces
   n'ont pas encore de table, leur part vaut donc zéro, et le calcul l'attend déjà.
   De là découlent les points de vie maximum : Vie × Endurance + ce bonus. */
const ESPECES_PV={};
function pvEspece(nom){const cle=cleClasse(nom);return (cle&&ESPECES_PV[cle])||0}
function bonusPV(classes,role,espece){const c=classeDe(classes,role);
 return ((c&&Number(c.pv))||0)+pvEspece(espece)}
// Avec le catalogue, les nœuds de bonus appris comptent : Vie et Endurance majorées, PV max en plus.
function pvMaximum(classes,a,talents,items){const b=talents||items?bonusDe(a,talents,items):null;
 const vie=Math.max(1,Math.trunc(Number(a&&a.vie))||1)+(b?b.vie:0);
 const endu=Math.max(1,Math.trunc(Number(a&&a.endu))||1)+(b?b.endu:0);
 // v0.900 : la Nécrose retire des PV max, la Radiance en ajoute.
 return Math.max(1,vie*endu+bonusPV(classes,a&&a.role,a&&a.race)+(b?b.pv:0)-Math.max(0,Math.trunc(Number(a&&a.necrose))||0)+Math.max(0,Math.trunc(Number(a&&a.radiance))||0))}
/* Les classes d'aventurier : un nom, une encre, et les points de vie qu'elles apportent.
   On les retrouve par leur nom réduit, et sur la seule tête du rôle : « Mystique »,
   « mystique » ou « Mystique · Voie du gel » désignent la même classe. Un rôle écrit
   librement reste possible — il n'a simplement pas de classe, donc pas de couleur propre. */
function cleClasse(nom){return cleTalent(String(nom||'').split('·')[0])}
function classeDe(classes,role){const k=cleClasse(role);
 return k?(classes||[]).find(c=>c&&cleClasse(c.name)===k)||null:null}
/* Un talent dit quel effet il porte, et non plus son seul nom : le nom est au joueur, la
   mécanique au moteur, et deux talents peuvent porter le même effet réglé autrement. */
function talentCode(t){return t&&TALENTS_CODES[t.effet]||null}
/* Les volets d'un effet à plusieurs facettes (Brise) et le palier qui ouvre chacun : celui
   que le MJ a choisi, sinon celui de la déclaration ; 0, jamais. */
function voletsDe(t){const code=talentCode(t),out={};if(!code||!Array.isArray(code.volets))return out;
 const src=t&&t.volets&&typeof t.volets==='object'?t.volets:{};
 code.volets.forEach(v=>{const n=Math.trunc(Number(src[v.cle]));out[v.cle]=v.cle in src&&n>=0&&n<=PALIERS_MAX?n:v.palier});return out}
/* Un réglage commun vaut pour les trois paliers : l'état d'un talent, ou le chiffre d'un volet.
   Il s'écrit une fois, au palier 1. */
const reglageCommun=p=>!!p&&(p.cle==='etat'||!!p.commun||!!p.volet);
/* La valeur d'un réglage, bornée par sa déclaration. Un talent enregistré avant qu'un
   réglage n'existe, ou avec une valeur hors bornes, reçoit celle par défaut : le moteur
   ne se fie jamais à ce qui est écrit dans le catalogue. */
function reglageTalent(code,params,cle){const d=(code&&code.params||[]).find(p=>p.cle===cle);
 if(!d)return undefined;
 const v=params&&params[cle];
 if(d.type==='nombre'){const n=Math.trunc(Number(v));
  return Number.isFinite(n)?Math.max(d.min,Math.min(d.max,n)):d.defaut}
 // Un modèle du bestiaire : un identifiant, que seule la page peut vérifier.
 if(d.type==='modele')return typeof v==='string'?v.slice(0,100):(d.defaut||'');
 // v1.012 : un type de ressource, choisi parmi ceux du catalogue.
 // v1.013 : la recette qu'un grimoire apprend, un identifiant de l'armurerie.
 if(d.type==='recette')return typeof v==='string'?v.slice(0,100):(d.defaut||'');
 if(d.type==='typeRessource')return typeof v==='string'?v.trim().slice(0,40):(d.defaut||'');
 return (d.options||[]).some(([k])=>k===v)?v:d.defaut}
/* La Régénération que porte un combattant, réglages relus ; null s'il n'en a pas. */
function regenerationDe(portes){const t=(portes||[]).find(t=>t&&t.code&&t.code.cle==='regeneration');
 return t?paramsTalent({effet:'regeneration',params:t.params}):null}
/* Ce qu'une Régénération rend : le montant, et les dés lancés s'il y en a. */
function montantRegeneration(a,p,roll){const n=Math.max(1,(p&&p.quantite)|0),f=p&&p.forme,jets=[];
 if(f==='des'){for(let i=0;i<n;i++)jets.push(roll());return {total:jets.reduce((s,v)=>s+v,0),jets}}
 if(f==='endu')return {total:n+Math.max(0,Math.trunc(Number(a&&a.endu))||0),jets};
 if(f==='vie')return {total:n+Math.max(0,Math.trunc(Number(a&&a.vie))||0),jets};
 return {total:n,jets}}
function paramsTalent(t){const code=talentCode(t);if(!code)return null;
 const out={};(code.params||[]).forEach(p=>out[p.cle]=reglageTalent(code,t&&t.params,p.cle));return out}
/* La phrase d'un effet, réglages relus au travers de leur déclaration. Sans réglages
   donnés, ce sont les valeurs par défaut : c'est ce que montre la bibliothèque. */
// « palier » : pour un effet qui change avec lui — Brise —, la phrase de ce palier-là.
// « volets » : ceux que le talent a ouverts, et à quel palier ; sans eux, ceux de la déclaration.
function phraseTalent(cle,params,palier,volets){const code=TALENTS_CODES[cle];
 if(!code||typeof code.phrase!=='function')return code&&code.aide||'';
 return code.phrase(paramsTalent({effet:cle,params}),palier,volets||voletsDe({effet:cle}))}
/* Les parties variables d'une phrase d'effet, pour la bibliothèque. La phrase est relue avec chaque
   autre valeur d'un réglage, mot à mot : ce qui change est la partie de ce réglage. Un nombre ne garde
   que son chiffre ; un choix, les mots qui changent ensemble. Deux réglages ne se partagent pas une
   partie : le second reste hors du texte. « texte » rend le texte d'une phrase HTML, tel qu'à l'écran. */
const MOTS_PHRASE=/[\p{L}\p{N}’'\-]+|\s+|[^\p{L}\p{N}\s]/gu;
function texteBrut(html){return String(html||'').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,'\u00a0').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#0?39;/g,"'").replace(/&amp;/g,'&')}
function valeursReglage(p,courante){if(!p)return [];if(p.type==='choix')return (p.options||[]).map(([v])=>v);
 if(p.type!=='nombre')return [];const haut=Math.min(p.max,p.min+19),l=[];for(let n=p.min;n<=haut;n++)l.push(n);
 [25,30,40,50,75,100,150,200,250,500,999].forEach(n=>{if(n>haut&&n>=p.min&&n<=p.max)l.push(n)});
 if(Number.isFinite(courante)&&!l.includes(courante))l.push(courante);return l.sort((x,y)=>x-y)}
function morceauxDiffs(a,b){const n=a.length,m=b.length,L=Array.from({length:n+1},()=>new Uint16Array(m+1));
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)L[i][j]=a[i]===b[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
 const out=[];let i=0,j=0,h=null;
 while(i<n||j<m){if(i<n&&j<m&&a[i]===b[j]){if(h){h.be=i;h.ae=j;out.push(h);h=null}i++;j++;continue}
  if(!h)h={bs:i,as:j};if(j<m&&(i>=n||L[i][j+1]>=L[i+1][j]))j++;else i++}
 if(h){h.be=i;h.ae=j;out.push(h)}return out}
// « fin » : un mot ajouté juste à cette limite en fait partie.
function versAutre(hs,i,fin){let off=0;for(const h of hs){if(h.bs===i&&h.be===i)return fin?h.ae:h.as;if(h.bs>i)break;if(i<h.be)return h.as;off=h.ae-h.be}return i+off}
function variablesPhrase(cle,params,texte=texteBrut){const code=TALENTS_CODES[cle];if(!code)return {texte:'',variables:[],hors:[]};
 const reg=paramsTalent({effet:cle,params})||{},base=texte(phraseTalent(cle,reg)),bt=base.match(MOTS_PHRASE)||[];
 const blanc=t=>/^\s+$/.test(t),pos=[0];bt.forEach(t=>pos.push(pos[pos.length-1]+t.length));
 const variables=[],hors=[];
 // Les nombres d'abord : leur chiffre est sûr, un choix qui le recouvre reste hors du texte.
 [...(code.params||[])].sort((x,y)=>(x.type==='nombre'?0:1)-(y.type==='nombre'?0:1)).forEach(p=>{const cur=reg[p.cle],autres=[];let S=Infinity,E=-1;
  valeursReglage(p,cur).forEach(v=>{if(v===cur)return;const at=(texte(phraseTalent(cle,{...reg,[p.cle]:v}))).match(MOTS_PHRASE)||[];
   const hs=morceauxDiffs(bt,at);autres.push([v,at,hs]);
   const vrais=hs.filter(h=>[...bt.slice(h.bs,h.be),...at.slice(h.as,h.ae)].some(t=>!blanc(t))),plein=h=>h.be>h.bs&&bt.slice(h.bs,h.be).some(t=>!blanc(t));
   let d,e;
   // Un nombre ne garde que son chiffre.
   if(p.type!=='choix'){const h=vrais.find(plein);if(!h)return;d=h.bs;e=h.be}
   // Un choix garde les mots qui changent ensemble, à deux mots d'écart au plus.
   else{const tas=[];vrais.forEach(h=>{const t=tas[tas.length-1];if(t&&bt.slice(t.e,h.bs).filter(x=>!blanc(x)).length<=2){t.e=h.be;t.l.push(h)}else tas.push({d:h.bs,e:h.be,l:[h]})});
    const t=tas.find(x=>x.l.some(plein));if(!t)return;d=t.d;e=t.e}
   S=Math.min(S,d);E=Math.max(E,e)});
  while(S<E&&blanc(bt[S]))S++;while(E>S&&blanc(bt[E-1]))E--;
  if(!(E>S)||variables.some(x=>S<x.fin&&E>x.debut)){hors.push(p.cle);return}
  const libelle=(at,hs)=>at.slice(versAutre(hs,S),versAutre(hs,E,p.type==='choix')).join('').trim();
  const options=[[cur,bt.slice(S,E).join('').trim()]];
  autres.forEach(([v,at,hs])=>{let l=libelle(at,hs);if(!l){const o=(p.options||[]).find(([k])=>k===v);l=String(o?o[1]:v).replace(/^—\s*|\s*—$/g,'')||String(v)}options.push([v,l])});
  const ordre=valeursReglage(p,cur);options.sort((x,y)=>ordre.indexOf(x[0])-ordre.indexOf(y[0]));
  variables.push({cle:p.cle,nom:p.nom,debut:S,fin:E,de:pos[S],a:pos[E],valeur:cur,options})});
 variables.sort((x,y)=>x.de-y.de);hors.sort((x,y)=>code.params.findIndex(p=>p.cle===x)-code.params.findIndex(p=>p.cle===y));return {texte:base,variables,hors}}
/* La même phrase, dépouillée de son gras : une option de menu déroulant ne porte que du
   texte. « Ombrelame : En terminant un mouvement, le porteur inflige… » se lit alors d'un
   trait dans la liste, sans qu'il faille la choisir pour savoir ce qu'elle fait. */
/* Le nom d'un effet : celui que le MJ lui a donné dans la bibliothèque, sinon celui du moteur. */
function nomEffet(c){const k=c&&typeof c==='object'?c.cle:c,code=TALENTS_CODES[k];if(!code)return '';
 const perso=typeof catalog!=='undefined'&&catalog&&catalog.nomsEffets&&catalog.nomsEffets[k];return typeof perso==='string'&&perso.trim()?perso.trim():code.nom}
function libelleTalent(cle,params){const code=TALENTS_CODES[cle];if(!code)return '';
 const dit=phraseTalent(cle,params).replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim(),nom=nomEffet(cle);
 return dit?nom+' : '+dit:nom}
/* L'Onde purge l'affection la plus fraîche — celle qui vient de tomber — et se consume.
   Les états bénéfiques et le coma ne s'en vont jamais ainsi. */
function ondeCures(a){const l=statesOf(a).filter(e=>!ONDE_EXCLUS.includes(e));return l.length?l[l.length-1]:null}
/* Les dégâts d'un effet ne se défendent pas : ni DEF, ni blindage, ni saignée. */
/* Le Blindage absorbe toute source de dégâts, une fois, puis disparaît : rien n'est perdu. */
function applyDamage(a,montant){if(Math.trunc(montant)>0&&hasState(a,'Blindage')){setState(a,'Blindage',false);return 0}
 // v0.900 : l'Armure prend les dégâts avant les PV, après le Blindage.
 let m=Math.max(0,Math.trunc(montant)||0);{const arm=Math.max(0,Math.trunc(Number(a.armure))||0);if(arm&&m){const pris=Math.min(arm,m);a.armure=arm-pris;if(!a.armure)delete a.armure;m-=pris}}
 const perdu=Math.min(a.hp,m);
 a.hp=Math.max(0,a.hp-perdu);if(a.hp===0)setState(a,'Coma',true);return perdu}
// Un aventurier mort ne se soigne plus, d'aucune façon : seul le MJ le ressuscite.
function applyHeal(a,montant){if(a&&a.hero===true&&a.vie!==undefined&&a.vie!==null&&Math.trunc(Number(a.vie))<=0)return 0;const gagne=Math.min(Math.max(0,a.max-a.hp),Math.max(0,Math.trunc(montant)||0));
 a.hp+=gagne;if(a.hp>0)setState(a,'Coma',false);return gagne}
/* ---------- Caractéristiques corrigées à la main ---------- */
/* Chaque caractéristique a ses bornes, les mêmes que dans le formulaire de fiche.
   Une saisie vide, illisible ou d'un autre monde ne détruit rien : elle revient à
   la valeur d'avant, ou s'arrête à la borne. La virgule vaut le point : on tape
   comme on écrit. */
const STAT_LIMITS={hp:[0,99999],max:[1,99999],def:[0,6],dmg:[0,999],xp:[0,9999999],
 level:[1,50],endu:[1,999],pvBonus:[-9999,9999],skill:[0,30],
 vie:[0,999,true],
 vieMax:[1,999,true],
 pv:[1,99999],damage:[0,999]};   // pv et damage : les noms du bestiaire.
function readStat(cle,texte,avant){const bornes=STAT_LIMITS[cle];
 if(!bornes)return avant;
 const brut=String(texte??'').replace(',','.').trim();
 if(!brut)return avant;
 const n=bornes[2]?parseFloat(brut):parseInt(brut,10);
 if(!Number.isFinite(n))return avant;
 return Math.max(bornes[0],Math.min(bornes[1],bornes[2]?Math.round(n*100)/100:Math.trunc(n)))}
/* Écrire une caractéristique en gardant la fiche cohérente : des PV ne dépassent
   jamais leur plafond, baisser le plafond y ramène les PV, et toucher le fond
   met dans le coma comme n'importe quel coup. */
/* L'XP à atteindre pour chaque niveau d'aventurier, du 1 au 20 : le niveau suit l'XP, de lui-même. */
/* ---------- La conversion des dégâts de D&D 5.5 ----------
   Des dés de D&D — « 3d8 », « d8 + 1d4 », des d4 aux d12 — se lisent en leur moyenne ; un bonus fixe
   tapé quand même n'y entre pas : il se garde à part, comme le bonus de dégâts d'Amertüme. Les dés
   d'Amertüme sont tous des d6, mais chaque couleur a sa règle : le Lourd passe la DEF, le Mystique double
   sur une paire, un double 1 fait échec, un double 6 critique. Leur moyenne n'est donc pas écrite à la
   main : le moteur lui-même lance les dés, contre la DEF donnée, et la conversion cherche, pour chaque
   couleur, le nombre de dés — sans bonus — qui s'en approche le plus. */
const FACES_DND=[4,6,8,10,12];
function lireDegatsDnd(texte){const t=String(texte||'').toLowerCase().replace(/\s+/g,'');
 if(!t)return {erreur:'Entre des dégâts, par exemple 2d6+3.'};
 const des=[];let bonus=0,lu='';const rx=/([+-]?)(\d*)d(\d+)|([+-]?)(\d+)/g;let m;
 while((m=rx.exec(t))!==null){lu+=m[0];
  if(m[3]!==undefined){const f=Number(m[3]),n=m[2]===''?1:Number(m[2]);
   if(!FACES_DND.includes(f))return {erreur:'Seuls les d4, d6, d8, d10 et d12 se convertissent.'};
   if(m[1]==='-')return {erreur:'Un dé ne se retranche pas.'};
   if(n<1||n>40)return {erreur:'Entre 1 et 40 dés de chaque sorte.'};des.push({n,f})}
  else bonus+=(m[4]==='-'?-1:1)*Number(m[5])}
 if(lu.replace(/^\+/,'')!==t.replace(/^\+/,'')||!des.length)return {erreur:'Lecture impossible : écris par exemple 2d6+3.'};
 const moyenne=des.reduce((s,d)=>s+d.n*(d.f+1)/2,0)+bonus;
 return {des,bonus,moyenne,min:Math.max(0,des.reduce((s,d)=>s+d.n,0)+bonus),max:des.reduce((s,d)=>s+d.n*d.f,0)+bonus}}
/* La moyenne d'une poignée de dés, panachée ou non — « {white:2,red:1} » —, lancée par le moteur contre
   une DEF : les dégâts des dés, et la part des jets qui touchent. Le critique relance la première couleur
   de la poignée, comme en jeu, le Léger en dernier. Le hasard est semé : les mêmes questions donnent les mêmes réponses. */
function moyennePoignee(poignee,def,essais=1600){const couleurs=[];DICE_KEYS.forEach((k,c)=>{for(let i=0;i<(Number(poignee&&poignee[k])||0);i++)couleurs.push(c)});
 if(!couleurs.length)return {moyenne:0,touche:0};
 let graine=97+(Number(def)||0)*7919;couleurs.forEach((c,i)=>{graine=(graine*31+c*977+i*131)%2147483647});
 const d6=()=>{graine=(graine*1103515245+12345)%2147483648;return 1+Math.floor(graine/2147483648*6)};
 // Un Léger qui double s'efface avant le critique : il ne relance donc que s'il est seul de sa sorte.
 const autres=couleurs.filter(c=>c!==4&&c!==1),crit=autres.length?Math.min(...autres):1;let somme=0,touche=0;
 for(let i=0;i<essais;i++){const dice=couleurs.map(c=>[d6(),c]);let r;
  try{r=resolveAttack({dice,def:Number(def)||0,dmg:0,round:1,criticalColor:crit,roll:d6})}catch(e){continue}
  if(r.hit){touche++;somme+=r.damage}}
 return {moyenne:somme/essais,touche:touche/essais}}
function moyenneDesAmertume(couleur,n,def,essais=1600){return moyennePoignee({[couleur]:n},def,essais)}
// Les dés que la conversion panache : Simple, Léger, Lourd, Mystique, Mortel — ni le Soin, ni la Phase, qui suit le tour.
const CONVERSION_COULEURS=['white','bone','red','blue','black'];
// Les propositions d'un jeu de dés, gardées : le hasard est semé, le même jeu donne toujours les mêmes.
const CONVERSIONS_VUES=new Map();
function conversionDegats(texte,combien=6){const dnd=lireDegatsDnd(texte);if(dnd.erreur)return dnd;
 const cle=JSON.stringify(dnd.des)+'|'+combien,vue=CONVERSIONS_VUES.get(cle);if(vue)return {...dnd,...vue,propositions:vue.propositions.map(p=>({...p,des:{...p.des}}))};
 /* La moyenne des seuls dés D&D ; un bonus fixe n'y entre pas. Toutes les poignées panachées jusqu'à cinq
    dés sont lancées une première fois, vite, sans DEF : leur valeur est absolue ; les plus proches le sont de
    nouveau, longuement. Le Mortel n'échoue jamais et ses 1 ne font pas d'échec : il n'entre qu'aux grosses
    valeurs, à partir de 25 de moyenne, un de plus tous les 5 points. On en garde
    les plus proches, une par mélange de couleurs d'abord, pour que les propositions varient. Jamais plus de
    cinq dés. */
 const moyenne=dnd.des.reduce((s,d)=>s+d.n*(d.f+1)/2,0),maxDes=Math.max(2,Math.min(5,Math.ceil(moyenne/3)+2)),maxNoirs=Math.max(0,Math.floor((moyenne-20)/5));
 const poignees=[],remplis=(k,reste,p)=>{if(k===CONVERSION_COULEURS.length){const n=Object.values(p).reduce((x,y)=>x+y,0);if(n)poignees.push({...p});return}
  const plafond=CONVERSION_COULEURS[k]==='black'?Math.min(reste,maxNoirs):reste;
  for(let q=0;q<=plafond;q++){const c={...p};if(q)c[CONVERSION_COULEURS[k]]=q;remplis(k+1,reste-q,c)}};
 remplis(0,maxDes,{});
 const note=(p,essais)=>{const s=moyennePoignee(p,0,essais),n=Object.values(p).reduce((x,y)=>x+y,0);return {des:p,n,moyenne:s.moyenne,touche:s.touche,score:Math.abs(s.moyenne-moyenne)+.05*n}};
 const tri=(x,y)=>x.score-y.score;
 const fins=poignees.map(p=>note(p,300)).sort(tri).slice(0,48).map(c=>note(c.des,2400)).sort(tri);
 const signe=c=>Object.keys(c.des).sort().join('+'),pris=[],vus=new Set();
 fins.forEach(c=>{if(pris.length<combien&&!vus.has(signe(c))){vus.add(signe(c));pris.push(c)}});
 fins.forEach(c=>{if(pris.length<combien&&!pris.includes(c))pris.push(c)});
 const r={moyenne,min:dnd.des.reduce((s,d)=>s+d.n,0),max:dnd.des.reduce((s,d)=>s+d.n*d.f,0),propositions:pris.sort(tri)};
 if(CONVERSIONS_VUES.size>200)CONVERSIONS_VUES.clear();CONVERSIONS_VUES.set(cle,r);
 return {...dnd,...r,propositions:r.propositions.map(p=>({...p,des:{...p.des}}))}}
// v1.124 : la table du MJ, l'XP cumulée qu'il faut pour chaque niveau ; v1.601 : 50 niveaux, 200 XP de plus à chaque marche (170 000 au niveau 50).
const NIVEAUX_XP=[0,100,300,650,1150,1750,2450,3200,4050,5000,6050,7200,8450,9800,11250,12800,14450,16200,18050,20000,
 22100,24400,26900,29600,32500,35600,38900,42400,46100,50000,54100,58400,62900,67600,72500,77600,82900,88400,94100,100000,
 106100,112400,118900,125600,132500,139600,146900,154400,162100,170000];
/* Les paliers d'XP se règlent à la main, par le MJ : la partie les porte (catalog.niveauxXp), autant de
   niveaux que d'origine, le premier à 0, chacun au-dessus du précédent. Sans réglage valable, ceux d'origine. */
const XP_PALIER_MAX=9999999;
function niveauxXpValides(l){return Array.isArray(l)&&l.length===NIVEAUX_XP.length&&l[0]===0
 &&l.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=XP_PALIER_MAX&&(i===0||v>l[i-1]))}
function seuilsXp(){const l=typeof catalog!=='undefined'&&catalog?catalog.niveauxXp:null;return niveauxXpValides(l)?l:NIVEAUX_XP}
/* v1.124 : l'XP se lit dans le niveau — elle repart de 0 à chaque passage : « dans », ce qui est gagné depuis ; « pour », ce que
   le niveau demande (0 au dernier). L'XP totale reste celle de la fiche. */
/* v1.261 : plus de niveau pour les aventuriers — l'XP se lit dans la Marque en cours : de 0 à 99, elle repart de 0 à chaque
   Marque gagnée. L'XP totale reste celle de la fiche ; « niveau » garde le niveau provisoire des talents qui le lisent encore. */
// v1.479 : la Marque en cours est le niveau en cours — l'XP repart de 0 à chaque niveau, sur ce que le suivant demande.
function xpDuNiveau(a){const xp=Math.max(0,Math.trunc(Number(a&&a.xp))||0),s=seuilsXp(),niveau=niveauDeXp(xp),bas=s[niveau-1]||0,haut=niveau<NIVEAU_MAX?s[niveau]:0;
 return {niveau,dans:xp-bas,pour:haut>bas?haut-bas:0,bas}}
// v1.601 : le niveau maximum est 50, aventuriers et adversaires ; l'XP au-delà ne fait plus monter.
const NIVEAU_MAX=50;
function niveauDeXp(xp){const n=Math.max(0,Math.trunc(Number(xp))||0);let niv=1;seuilsXp().forEach((s,i)=>{if(n>=s)niv=i+1});return Math.min(NIVEAU_MAX,niv)}
function writeStat(a,cle,texte){if(!a||!STAT_LIMITS[cle])return null;
 const v=readStat(cle,texte,a[cle]);if(cle==='level'&&!a.hero){poseNiveauAdv(a,v);return v}a[cle]=v;
 if(cle==='xp'&&a.hero)a.level=niveauDeXp(a.xp);
 // Un modèle du bestiaire n'a ni PV du moment ni états : sa cohérence s'arrête à ses bornes.
 const combattant=Number.isFinite(a.hp)&&Number.isFinite(a.max);
 if(combattant){if(cle==='max')a.hp=Math.min(a.hp,a.max);
  else if(cle==='hp')a.hp=Math.min(a.hp,a.max);
  if(cle==='hp'||cle==='max')setState(a,'Coma',!a.hp)}
 if(cle==='vieMax'&&Number.isFinite(a.vie))a.vie=Math.min(a.vie,a.vieMax);
 else if(cle==='vie'&&Number.isFinite(a.vieMax)&&a.vie>a.vieMax)a.vie=a.vieMax;
 return a[cle]}
/* ====================================================================================
   LE DOMAINE
   ------------------------------------------------------------------------------------
   Le fief de la troupe : des bâtiments qui se bâtissent en quatre étapes — friche,
   fondations, construction, construit —, un trésor qui les paie, des habitants et des
   visiteurs, et les aventuriers qui y séjournent. Le moteur tient les règles ; l'image
   du village, elle, est faite de quatre calques, un par étape, dans lesquels chaque
   bâtiment se découpe à l'étape où il en est. Rien de tout cela ne voyage encore vers
   la table ni vers les joueurs : le domaine reste sur l'appareil du MJ.
   ==================================================================================== */
/* ---------- Les compétences et les bonus de caractéristique ---------- */
const NOM_CARAC={pv:'PV max',endu:'Endurance',vie:'Vie',def:'DEF',dmg:'Dégâts',orbe:'Orbe mystique',pa:'PA',pm:'PM',metres:'m de mouvement',armure:'Armure au début du combat'},NOM_CARAC_COURT={pv:'PV',endu:'Endu',vie:'Vie',def:'DEF',dmg:'Dég.',orbe:'Orbe',pa:'PA',pm:'PM',metres:'m',armure:'Armure'};
// « +2 PV max », « +1 Force » — ou, en court pour un nœud d'arbre, « +2 PV ».
function libelleBonus(p,court){const n=Math.max(1,(p&&p.valeur)|0),c=p&&p.carac;
 if(c==='comp')return '+'+n+' '+(COMPETENCES[Number(p&&p.comp)||0]||COMPETENCES[0]);
 // « +2 Orbes mystiques », « +2 Orbes » : le pluriel dès deux.
 if(c==='orbe')return '+'+n+' '+(court?(n>1?'Orbes':'Orbe'):(n>1?'Orbes mystiques':'Orbe mystique'));
 // v1.137 : « +1 Rage au début du combat » ; un état qui ne se cumule pas, sans chiffre.
 if(c==='etat'){const e=ETATS_JEU.includes(p&&p.etat)?p.etat:'Rage';return '+'+(cumulable(e)?n+' ':'')+e+(court?'':' au début du combat')}
 // v1.306 : « Inflige Feu 2 à un adversaire au début du combat ».
 if(c==='etatadv'){const e=etatAdvBonus(p);return 'Inflige '+e+(cumulable(e)?' '+n:'')+(court?'':' à un adversaire au début du combat')}
 return '+'+n+' '+((court?NOM_CARAC_COURT:NOM_CARAC)[c]||(court?'PV':'PV max'))}
// Un compte de bonus, vide : par caractéristique, et par compétence.
function bonusVide(){return {pv:0,endu:0,vie:0,def:0,dmg:0,skills:COMPETENCES.map(()=>0)}}
function ajouteBonus(out,carac,n,comp){n=Math.max(0,Math.trunc(Number(n))||0);if(!n)return;
 if(carac==='comp'){const k=Number(comp)||0;if(out.skills[k]!==undefined)out.skills[k]+=n}
 else if(carac==='pv'||carac==='endu'||carac==='vie'||carac==='def'||carac==='dmg')out[carac]+=n}
/* v1.137 — Ce que les bonus appris donnent au début de chaque combat : de l'Armure, des états (un état qui se cumule, autant de
   crans) ; et les mètres qu'ils ajoutent à chaque mouvement. */
// v1.306 : l'état qu'un bonus inflige à un adversaire — un état qui n'est pas un bienfait ; Feu à défaut.
function etatAdvBonus(p){const e=p&&p.etat;return ETATS_JEU.includes(e)&&!ETATS_POSITIFS.includes(e)?e:'Feu'}
function bonusDebutCombat(portes){const out={armure:0,etats:{},etatsAdv:{}};
 (portes||[]).forEach(t=>{if(!t||!t.code||t.code.cle!=='bonus')return;const p=t.params||{},n=Math.max(1,Math.trunc(p.valeur)||1);
  if(p.carac==='armure')out.armure+=n;else if(p.carac==='etat'&&ETATS_JEU.includes(p.etat))out.etats[p.etat]=(out.etats[p.etat]||0)+n;
  else if(p.carac==='etatadv'){const e=etatAdvBonus(p);out.etatsAdv[e]=(out.etatsAdv[e]||0)+n}});return out}
function metresBonus(portes){return (portes||[]).filter(t=>t&&t.code&&t.code.cle==='bonus'&&t.params&&t.params.carac==='metres').reduce((s,t)=>s+Math.max(1,Math.trunc(t.params.valeur)||1),0)}
// Ce que les nœuds de bonus appris ajoutent, en tout.
function bonusTalents(portes){const out=bonusVide();
 (portes||[]).forEach(t=>{if(!t||!t.code||t.code.cle!=='bonus')return;const p=t.params||{};ajouteBonus(out,p.carac,Math.max(1,p.valeur|0),p.comp)});
 return out}
/* ---------- Les raretés et les bonus d'équipement ----------
   Une pièce a une rareté — commune, rare, mystique, épique — qui la teinte, et peut
   conférer des bonus, une ligne chacun, qui jouent tant qu'elle est portée et se cumulent. */
const RARETES=[['commun','Commun'],['inhabituel','Inhabituel'],['rare','Rare'],['mystique','Épique'],['epique','Légendaire']];
// Une ressource a sa rareté à elle, « Ressource », qu'on ne choisit pas.
function rareteDe(o){if(o&&o.category==='ressource')return 'ressource';const r=o&&o.rarete;return RARETES.some(([k])=>k===r)?r:'commun'}
const NOM_RARETE=r=>r==='ressource'?'Ressource':(RARETES.find(([k])=>k===r)||RARETES[0])[1];
/* ---------- Les affixes et les objets forgés ----------
   Un objet forgé est une pièce d'équipement de l'Armurerie, la base, plus un à quatre affixes tirés parmi ceux que le MJ a
   écrits. Chaque affixe porte un mot, préfixe ou suffixe, qui compose le nom ; les familles d'équipement qu'il touche ; son
   effet ; son poids au tirage, son niveau minimum, sa valeur en or. La rareté suit le nombre d'affixes : un Inhabituel, deux
   Rare, trois Épique, quatre Légendaire. L'objet forgé vit chez l'aventurier qui le porte (« forges ») ; sa pièce entière se
   recalcule de sa base et de ses affixes (objetForge). Un affixe peut porter une classe : les légendaires, à venir. */
const FAMILLES_AFFIXE=[['melee','Armes de mêlée'],['lame','Lames'],['hache','Haches'],['contondant','Armes contondantes'],['hast','Armes d’hast'],['ranged','Armes à distance'],['arc','Arcs'],['arbalete','Arbalètes'],['jet','Armes de jet'],['armure','Armures'],['torse','Armures de corps'],['shield','Boucliers'],['tete','Casques'],['dos','Capes'],['anneau','Anneaux'],['amulette','Amulettes'],['bottes','Bottes']];
/* Le type d'une arme, pour qu'un mot comme « tranchante » n'aille que sur une lame : celui écrit à l'Armurerie, sinon deviné
   à son nom. Une arme à distance en a toujours un ; une arme de mêlée au nom inconnu n'en a pas. */
const TYPES_ARME=[['lame','Lame','melee'],['hache','Hache','melee'],['contondant','Arme contondante','melee'],['hast','Arme d’hast','melee'],['arc','Arc','ranged'],['arbalete','Arbalète','ranged'],['jet','Arme de jet','ranged']];
const sansAccent=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function typeArmeDe(o){if(!o||o.category!=='weapon')return '';const dist=o.ranged===true?'ranged':'melee';if(o.typeArme===''&&dist==='melee')return '';
 if(TYPES_ARME.some(([k,,d])=>k===o.typeArme&&d===dist))return o.typeArme;const n=sansAccent(o.name);
 if(dist==='ranged')return /\barbalete/.test(n)?'arbalete':/\barcs?\b/.test(n)&&!o.lancer?'arc':'jet';
 if(/\b(epee|dague|sabre|lame|glaive|rapiere|couteau|cimeterre|katana|poignard|coutelas|claymore|espadon|stylet|serpe|faucille|machette|fleuret)/.test(n))return 'lame';
 if(/\b(hache|hachette|francisque|cognee)/.test(n))return 'hache';
 if(/\b(masse|marteau|fleau|gourdin|baton|massue|matraque|morgenstern|maillet|canne|sceptre)/.test(n))return 'contondant';
 if(/\b(lance|pique|hallebarde|epieu|trident|faux|guisarme|vouge|naginata)s?\b/.test(n))return 'hast';return ''}
/* Le genre et le nombre d'une pièce, pour que l'affixe s'accorde : « Épée lourde », « Bottes lourdes ». Celui écrit à
   l'Armurerie, sinon deviné à son nom. */
const ACCORDS=[['ms','Masculin'],['fs','Féminin'],['mp','Masculin pluriel'],['fp','Féminin pluriel']];
function accordDe(o){if(o&&ACCORDS.some(([k])=>k===o.accord))return o.accord;
 const mots=sansAccent(o&&o.name).split(/[\s'’-]+/).filter(Boolean),adj=/^(grand|grande|grands|grandes|petit|petite|petits|petites|vieux|vieil|vieille|vieilles|long|longue|longs|longues|court|courte|courts|courtes|bon|bonne|bons|bonnes|simple|simples|vrai|vraie|fin|fine|fins|fines|gros|grosse|grosses)$/;
 const mot=mots.find(m=>!adj.test(m))||mots[0]||'',ad=mots[0]&&adj.test(mots[0])?mots[0]:'';
 const pluriel=/[sx]$/.test(mot)&&!/^(faux|croix|bras|corps|pavois|carquois|bolas|tapis|harnois|mors)$/.test(mot)||mot==='bolas';
 const s=pluriel&&mot!=='bolas'?mot.replace(/[sx]$/,''):mot;
 let fem=/e$/.test(s)&&!/^(sabre|glaive|heaume|casque|masque|cimeterre|sceptre|grimoire|tome|pagne|diademe|espadrille|gilet|plastre|livre|cuissarde)$/.test(s)||/^(faux|bola|bolas|main|dent)$/.test(s);
 if(ad)fem=/(e|es)$/.test(ad)&&!/^(simple|simples)$/.test(ad);return (fem?'f':'m')+(pluriel?'p':'s')}
// Les familles en cascade : sous chaque groupe, ce qu'il réunit.
const CASCADE_AFFIXE={melee:['lame','hache','contondant','hast'],ranged:['arc','arbalete','jet'],armure:['torse','shield','tete','dos','anneau','amulette','bottes']};
function familleAffixe(o){if(!o)return '';if(o.category==='weapon')return o.ranged===true?'ranged':'melee';if(o.category==='armor')return emplacementDe(o);return ''}
const EFFETS_AFFIXE=[['carac','Bonus de caractéristique'],['comp','Bonus de compétence'],['de','Dé de dégâts en plus'],['etat','État infligé par l’arme'],['mouvement','Bonus de Mouvement, en mètres'],['lumiere','Lumière, en mètres'],['confere','État conféré par l’objet'],['vampire','Vampirique : soin à chaque attaque réussie'],['acceleration','Accélération : mouvement en réserve à chaque attaque réussie'],['domination','Domination : dégâts contre un état'],['reaction','Réaction : dégâts des talents de Réaction'],['epines','Épines : dégâts au contact'],['epinesEtat','Épines d’état : état au contact'],['orbesEtat','Vos orbes infligent un état'],['xpVaincu','Expérience : XP en plus par adversaire vaincu'],['fouille','Chercheur : réussites en plus aux fouilles'],['orKill','Orpailleur : d6 d’or quand vous tuez un adversaire'],
 // v0.900 : la Nécrose, la Radiance et l'Armure.
 ['necrose','Nécrose : les dégâts de l’arme nécrosent'],['necrotique','Nécrotique : dégâts de Nécrose en plus'],['radiance','Radiance : soin radiant à chaque attaque'],['armure','Armure à chaque attaque'],
 // v1.076 : Anti-famille — contre les adversaires d'une famille (ou sous-famille), +x, +xd6, des dés de couleur, ou un état.
 ['anti','Anti-famille : dégâts ou état contre une famille d’adversaires'],
 // v1.353 : Soin à activer — x dés verts, une fois par combat, d'un clic sur la pièce.
 ['soinActif','Soin à activer : dés verts, une fois par combat']];
const MODES_ANTI=[['n','+x dégâts'],['d6','+xd6 dégâts'],['de','+x dés de dégâts'],['etat','Un état (x crans s’il est cumulable)']];
/* Les valeurs d'un affixe : fixes, ou tirées selon la rareté de la pièce, d'Inhabituel à Légendaire. */
const ECHELLE_DEFAUT=[[1,3],[4,7],[8,15],[16,30]];
const RANG_RARETE={inhabituel:0,rare:1,mystique:2,epique:3};
// Les états qu'un objet peut conférer à son porteur, d'un clic : ceux qui le servent.
const ETATS_POSITIFS=['Blindage','Furie','Invisible','Onde','Vie','Rage'];
// Combien de fois un objet confère son état : à volonté, entre deux repos courts, une fois par jour.
const USAGES_AFFIXE=[['court','Une fois entre deux repos courts'],['jour','Une fois par jour'],['libre','À volonté']];
const NOMS_DES=[['white','Simple'],['bone','Léger'],['red','Lourd'],['blue','Mystique'],['black','Mortel'],['yellow','Phase'],['purple','Poison']];
const RARETES_FORGE=['commun','inhabituel','rare','mystique','epique'];
const rareteForge=n=>RARETES_FORGE[Math.max(0,Math.min(4,Math.trunc(Number(n))||0))];
function normaliseAffixe(x){x=x&&typeof x==='object'?x:{};const n=(v,a,b,d)=>{const k=Math.trunc(Number(v));return Number.isFinite(k)?Math.max(a,Math.min(b,k)):d};
 const effet=EFFETS_AFFIXE.some(([k])=>k===x.effet)?x.effet:'carac';
 return {id:typeof x.id==='string'&&x.id?x.id.slice(0,60):idDomaine(),nom:String(x.nom||'').trim().slice(0,40)||(effet==='comp'&&x.comp==='*'?'de Compétence':'Affixe'),place:x.place==='suffixe'||x.place==='avant'?x.place:'prefixe',
  familles:(Array.isArray(x.familles)?x.familles:[]).filter(f=>FAMILLES_AFFIXE.some(([k])=>k===f)).slice(0,20),effet,
  carac:CARACS_AFFIXE.some(([k])=>k===x.carac)?x.carac:'pv',comp:x.comp==='*'?'*':String(n(x.comp,0,COMPETENCES.length-1,0)),
  de:DICE_KEYS.includes(x.de)&&x.de!=='green'?x.de:'red',etat:effet==='confere'?(ETATS_POSITIFS.includes(x.etat)?x.etat:'Blindage'):ETATS_JEU.includes(x.etat)?x.etat:effet==='orbesEtat'||effet==='epinesEtat'?'Poison':effet==='domination'?'Au sol':'Feu',valeur:n(x.valeur,1,99,1),variable:x.variable===true,
  echelle:ECHELLE_DEFAUT.map((d,i)=>{const e=Array.isArray(x.echelle)&&Array.isArray(x.echelle[i])?x.echelle[i]:d,lo=n(e[0],1,99,d[0]),hi=n(e[1],1,99,d[1]);return [Math.min(lo,hi),Math.max(lo,hi)]}),usage:USAGES_AFFIXE.some(([k])=>k===x.usage)?x.usage:'court',
  ...(x.enDes===true&&['necrotique','radiance','armure'].includes(effet)?{enDes:true}:{}),
  ...(effet==='anti'?{cible:String(x.cible||'').toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,40)||'mortsvivants',antiMode:MODES_ANTI.some(([k])=>k===x.antiMode)?x.antiMode:'n'}:{}),poids:n(x.poids,1,100,10),niveau:n(x.niveau,1,20,1),prix:n(x.prix,0,99999,0),...Object.fromEntries(['nomF','nomMP','nomFP'].map(k=>[k,String(x[k]||'').trim().slice(0,40)])),groupe:String(x.groupe||'').trim().slice(0,40),classe:String(x.classe||'').trim().slice(0,60)}}
function normaliseAffixes(l){const vus=new Set();return (Array.isArray(l)?l:[]).filter(x=>x&&typeof x==='object').slice(0,400).map(normaliseAffixe).filter(x=>!vus.has(x.id)&&vus.add(x.id))}
// Les réglages du tirage : la chance qu'un équipement qui tombe soit forgé, puis la part de 1, 2, 3 et 4 affixes.
function normaliseReglageForge(f){f=f&&typeof f==='object'?f:{};const n=(v,d)=>{const k=Math.trunc(Number(v));return Number.isFinite(k)?Math.max(0,Math.min(100,k)):d};
 const r=Array.isArray(f.repartition)?f.repartition:[];return {chance:n(f.chance,30),repartition:[n(r[0],60),n(r[1],25),n(r[2],10),n(r[3],5)]}}
// Le tirage chez un adversaire ou un coffre : sa chance à lui, sinon la commune ; de tant à tant d'affixes.
function normaliseForgeAdv(f){if(!f||typeof f!=='object')return null;const n=(v,a,b)=>{const k=Math.trunc(Number(v));return Number.isFinite(k)?Math.max(a,Math.min(b,k)):null};
 const chance=f.chance===''||f.chance===null||f.chance===undefined?null:n(f.chance,0,100),min=n(f.min,0,4)??0,max=Math.max(min||1,n(f.max,1,4)??4);
 return chance===null&&min===0&&max===4?null:{chance,min,max}}
// Ce qu'un aventurier porte de forgé : la base, les affixes, l'identifiant de la pièce.
function normaliseForges(l){const vus=new Set();return (Array.isArray(l)?l:[]).filter(f=>f&&typeof f==='object'&&typeof f.id==='string'&&f.id&&typeof f.base==='string'&&f.base).slice(0,200)
 .map(f=>{const aff=(Array.isArray(f.affixes)?f.affixes:[]).filter(x=>typeof x==='string'&&x).slice(0,4),src=f.valeurs&&typeof f.valeurs==='object'&&!Array.isArray(f.valeurs)?f.valeurs:{};
  // Les valeurs choisies à la main, sur mesure : une par affixe de la pièce, de 1 à 99.
  const vals=Object.fromEntries(clesAffixes(aff).filter(k=>Number.isFinite(Math.trunc(Number(src[k])))&&src[k]!==''&&src[k]!==null).map(k=>[k,Math.max(1,Math.min(99,Math.trunc(Number(src[k]))))]));
  return {id:f.id.slice(0,60),base:f.base.slice(0,60),...(typeof f.nom==='string'&&f.nom.trim()?{nom:f.nom.trim().slice(0,60)}:{}),affixes:aff,...(Object.keys(vals).length?{valeurs:vals}:{})}}).filter(f=>!vus.has(f.id)&&vus.add(f.id))}
// Ce qu'un affixe fait, en mots : « +2 PV max », « +1 dé Lourd », « inflige Feu ».
// Une valeur d'affixe en mots : « 2 », ou « 1–30 » quand elle se tire selon la rareté.
function valeurTexte(x){return x.variable?x.echelle[0][0]+'–'+x.echelle[3][1]:String(x.valeur)}
function phraseAffixe(x){x=normaliseAffixe(x);const v=valeurTexte(x),plus=t=>x.variable?t.replace(/^\+\s?1\b/,'+'+v):t;
 if(x.effet==='carac'&&CARACS_POINTS.includes(x.carac))return '+'+v+(x.carac==='metres'?' m de mouvement':x.carac==='pm'?' PM':' PA');
 if(x.effet==='carac')return plus(libelleBonus({carac:x.carac,valeur:x.variable?1:x.valeur}));if(x.effet==='comp')return x.comp==='*'?'+'+v+' à une compétence au hasard':plus(libelleBonus({carac:'comp',valeur:x.variable?1:x.valeur,comp:x.comp}));
 if(x.effet==='de')return '+'+v+' dé'+(x.variable||x.valeur>1?'s':'')+' '+((NOMS_DES.find(([k])=>k===x.de)||[])[1]||'');
 if(x.effet==='etat')return 'inflige '+x.etat;if(x.effet==='mouvement')return '+'+v+' m de mouvement';
 if(x.effet==='confere')return 'confère '+x.etat+', '+((USAGES_AFFIXE.find(([k])=>k===x.usage)||USAGES_AFFIXE[0])[1]).toLowerCase();
 if(x.effet==='orbesEtat')return 'vos orbes infligent '+x.etat+' '+v;
 if(x.effet==='vampire')return 'vous soigne de '+v+' PV en cas d’attaque réussie';
 if(x.effet==='xpVaincu')return '+'+v+' XP par adversaire vaincu';if(x.effet==='fouille')return '+'+v+' réussite'+(x.variable||x.valeur>1?'s':'')+' à vos tests de fouille';
 // Orpailleur : sa valeur est un nombre de d6, lancés à chaque adversaire tué.
 if(x.effet==='orKill')return '+'+(x.variable?x.echelle[0][0]+'d6 à '+x.echelle[3][1]+'d6':x.valeur+'d6')+' pièces d’or quand vous tuez un adversaire';
 if(x.effet==='acceleration')return '+'+v+' m de mouvement en réserve par attaque réussie';
 const vd=x.enDes?(x.variable?x.echelle[0][0]+'d6 à '+x.echelle[3][1]+'d6':x.valeur+'d6'):v;
 if(x.effet==='necrose')return 'les dégâts de l’arme sont de la Nécrose';if(x.effet==='necrotique')return '+'+vd+' dégâts de Nécrose';
 if(x.effet==='radiance')return 'vous soigne de '+vd+' PV radiants à chaque attaque';if(x.effet==='armure')return '+'+vd+' d’Armure à chaque attaque';
 if(x.effet==='anti'){const fam='les '+(typeof nomFamilleMonstre==='function'?nomFamilleMonstre(x.cible):x.cible);
  if(x.antiMode==='d6')return '+'+(x.variable?x.echelle[0][0]+'d6 à '+x.echelle[3][1]+'d6':x.valeur+'d6')+' dégâts contre '+fam;
  if(x.antiMode==='de')return '+'+v+' dé'+(x.variable||x.valeur>1?'s':'')+' '+((NOMS_DES.find(([k])=>k===x.de)||[])[1]||'')+' contre '+fam;
  if(x.antiMode==='etat')return 'inflige '+x.etat+(cumulable(x.etat)?' '+v:'')+' aux '+fam.slice(4);
  return '+'+v+' dégâts contre '+fam}
 if(x.effet==='soinActif')return 'une fois par combat : soin '+v+' dé'+(x.variable||x.valeur>1?'s':'')+' vert'+(x.variable||x.valeur>1?'s':'')+', à activer';
 if(x.effet==='domination')return '+'+v+' dégâts contre les cibles avec '+x.etat;
 if(x.effet==='reaction')return 'vos talents de Réaction infligent +'+v+' dégâts';
 if(x.effet==='epines')return 'inflige '+v+' dégâts à l’adversaire qui arrive au contact';
 if(x.effet==='epinesEtat')return 'inflige '+x.etat+' '+v+' à l’adversaire qui arrive au contact';
 return 'lumière '+v+' m'}
// Le groupe d'un affixe : deux affixes du même groupe ne vont pas sur la même pièce. Sans groupe écrit, celui de son effet.
function groupeAffixe(x){return x.groupe||(x.effet==='anti'?'anti:'+x.cible:x.effet==='carac'?'carac:'+x.carac:x.effet==='comp'?'comp:'+x.comp:x.effet==='de'?'de:'+x.de:x.effet==='domination'||x.effet==='epinesEtat'?x.effet+':'+x.etat:x.effet)}
// Un affixe va-t-il sur cette base : sa famille, son niveau, et pas d'état sur une arme qui en inflige déjà un.
function affixeVaSur(x,base,niveau){if(!x||!base)return false;const fam=familleAffixe(base),fams=[fam,typeArmeDe(base),base.category==='armor'?'armure':''].filter(Boolean);if(!fam||(x.familles.length&&!x.familles.some(f=>fams.includes(f))))return false;
 if(x.effet==='etat'&&(base.category!=='weapon'||base.etat))return false;if((x.effet==='de'||x.effet==='necrose'||x.effet==='necrotique'||x.effet==='anti')&&base.category!=='weapon')return false;
 // Un état conféré devient l'effet de la pièce : seulement sur une base qui n'en a pas.
 if((x.effet==='confere'||x.effet==='soinActif')&&objetCode(base))return false;
 // Jamais deux fois le même bonus : ni la caractéristique, ni la compétence que la base donne déjà.
 const deBase=normaliseBonusEquip(base.bonus);if(x.effet==='carac'&&deBase.some(b=>b.carac===x.carac))return false;
 if(x.effet==='comp'&&x.comp!=='*'&&deBase.some(b=>b.carac==='comp'&&String(b.comp)===String(x.comp)))return false;
 return !(niveau>0&&x.niveau>niveau)}
/* Le tirage : n affixes parmi ceux qui vont sur la base, au poids, sans deux du même groupe. « tirage » rend un nombre de 0 à 1,
   pour que les vérifications le fixent. */
/* Les affixes de classe, qui modifient un talent, sont réservés aux Légendaires : ils sont le quatrième affixe, après trois
   affixes communs. Faute d'affixe de classe qui convienne, la pièce s'arrête à Épique. */
function tireAffixes(base,n,affixes,niveau,tirage=Math.random){const out=[],pris=new Set(),tous=normaliseAffixes(affixes).filter(x=>affixeVaSur(x,base,niveau));
 const tire=liste=>{const total=liste.reduce((s,x)=>s+x.poids,0);let r=tirage()*total,choisi=liste[liste.length-1];for(const x of liste){r-=x.poids;if(r<0){choisi=x;break}}
  // Une compétence au hasard peut sortir plusieurs fois : chaque fois, sa compétence et sa valeur à elle.
  out.push(choisi.id);if(!repetable(choisi))pris.add(groupeAffixe(choisi))};
 for(let i=0;i<Math.min(n,3);i++){const reste=tous.filter(x=>!x.classe&&!pris.has(groupeAffixe(x)));if(!reste.length)break;tire(reste)}
 if(n>=4&&out.length===3){const classe=tous.filter(x=>x.classe&&!pris.has(groupeAffixe(x)));if(classe.length)tire(classe)}
 return out}
// Combien d'affixes : la répartition commune, bornée par l'adversaire ou le coffre ; zéro si le tirage ne forge pas.
/* La chance qu'une arme ou une armure tombée d'un adversaire soit forgée, selon son type, quand il n'en a pas une à lui. */
const FORGE_TYPE_ADV={standard:15,alpha:25,solitaire:40,boss:50};
/* Le plus d'affixes qu'une pièce forgée tombée peut porter, selon le type : 2 pour un standard, 3 pour une élite, 4 pour un
   solitaire ou un boss. Le réglage d'un adversaire ne passe pas au-dessus. */
const FORGE_MAX_TYPE_ADV={standard:2,alpha:3,solitaire:4,boss:4};
const plafondForgeAdv=type=>FORGE_MAX_TYPE_ADV[type||'standard']??FORGE_MAX_TYPE_ADV.standard;
function forgeAdvEffectif(m){const f=normaliseForgeAdv(m&&m.forge)||{chance:null,min:0,max:4},type=(m&&m.type)||'standard',cap=plafondForgeAdv(type),max=Math.min(f.max,cap);
 return {...f,max,min:Math.min(f.min,max),chance:f.chance===null?(FORGE_TYPE_ADV[type]??FORGE_TYPE_ADV.standard):f.chance}}
function tireNombreAffixes(reglage,adv,tirage=Math.random){const g=normaliseReglageForge(reglage),a=normaliseForgeAdv(adv)||{chance:null,min:0,max:4};
 const chance=a.chance===null?g.chance:a.chance;if(tirage()*100>=chance)return Math.max(0,a.min);
 const parts=g.repartition.map((p,i)=>i+1>=Math.max(1,a.min)&&i+1<=a.max?p:0),total=parts.reduce((s,p)=>s+p,0);
 if(!total)return Math.max(1,a.min);let r=tirage()*total;for(let i=0;i<4;i++){r-=parts[i];if(r<0)return i+1}return a.max}
/* Le mot d'un affixe accordé : écrit au masculin, ses autres formes écrites à côté, sinon tirées du masculin.
   Un suffixe, « du Loup », ne s'accorde pas. */
/* L'accord d'un adjectif : les féminins irréguliers d'abord, puis les terminaisons régulières. */
const FEMININS_IRREG={beau:'belle',bel:'belle',nouveau:'nouvelle',nouvel:'nouvelle',fou:'folle',fol:'folle',mou:'molle',vieux:'vieille',vieil:'vieille',frais:'fraîche',
 blanc:'blanche',franc:'franche',sec:'sèche',long:'longue',oblong:'oblongue',grec:'grecque',turc:'turque',public:'publique',caduc:'caduque',faux:'fausse',roux:'rousse',doux:'douce',
 gentil:'gentille',nul:'nulle',malin:'maligne',bénin:'bénigne',favori:'favorite',coi:'coite',tiers:'tierce',bref:'brève',paysan:'paysanne',
 vengeur:'vengeresse',enchanteur:'enchanteresse',pécheur:'pécheresse',traître:'traîtresse',menteur:'menteuse',chanteur:'chanteuse',flatteur:'flatteuse',porteur:'porteuse',
 bas:'basse',gras:'grasse',gros:'grosse',las:'lasse',épais:'épaisse',exprès:'expresse',métis:'métisse',
 complet:'complète',incomplet:'incomplète',secret:'secrète',discret:'discrète',indiscret:'indiscrète',concret:'concrète',inquiet:'inquiète',replet:'replète',désuet:'désuète',
 sot:'sotte',pâlot:'pâlotte',vieillot:'vieillotte',aigu:'aiguë',ambigu:'ambiguë',contigu:'contiguë',exigu:'exiguë',andalou:'andalouse'};
function femininAffixe(m){const bas=m.toLowerCase(),irr=FEMININS_IRREG[bas];if(irr)return m[0]!==bas[0]?irr[0].toUpperCase()+irr.slice(1):irr;
 if(/e$/.test(bas))return m;if(/eux$/.test(bas))return m.slice(0,-1)+'se';if(/teur$/.test(bas))return m.slice(0,-3)+'rice';
 if(/(ieur|^majeur|^mineur|^meilleur)$/.test(bas))return m+'e';if(/eur$/.test(bas))return m.slice(0,-1)+'se';
 if(/f$/.test(bas))return m.slice(0,-1)+'ve';if(/er$/.test(bas))return m.slice(0,-2)+'ère';if(/eau$/.test(bas))return m.slice(0,-2)+'lle';
 if(/(el|eil|en|on|et)$/.test(bas))return m+m.slice(-1)+'e';if(/c$/.test(bas))return m.slice(0,-1)+'que';if(/x$/.test(bas))return m.slice(0,-1)+'se';return m+'e'}
const PLURIELS_AL=['banal','bancal','fatal','final','natal','naval','causal','tonal','idéal','glacial'];
function plurielAffixe(m){const bas=m.toLowerCase();if(/[sxz]$/.test(bas))return m;if(/eau$/.test(bas)||bas==='hébreu')return m+'x';
 if(/al$/.test(bas)&&!PLURIELS_AL.includes(bas))return m.slice(0,-1)+'ux';return m+'s'}
/* Dans un mot de plusieurs termes, seul s'accorde l'adjectif qui précède le complément : « couvert de sang » donne
   « couverte de sang ». Un complément seul, « de Feu », « en flammes », « à pointes », ne s'accorde pas. */
const MOTS_INVARIANTS=/^(de|du|des|d['’].*|à|au|aux|en|sans|sous|sur|contre|pour|par|avec|dans|entre|le|la|les|l['’].*)$/i;
function accordePhrase(t,fn){const mots=t.split(' ');let k=mots.findIndex(w=>MOTS_INVARIANTS.test(w));if(k<0)k=mots.length;if(k===0)return t;mots[k-1]=fn(mots[k-1]);return mots.join(' ')}
function formeAffixe(x,accord){if(!x)return '';if(x.place==='suffixe')return x.nom;const f=x.nomF||accordePhrase(x.nom,femininAffixe);
 return accord==='fs'?f:accord==='mp'?x.nomMP||accordePhrase(x.nom,plurielAffixe):accord==='fp'?x.nomFP||accordePhrase(f,plurielAffixe):x.nom}
/* Avant la base, un mot masculin prend sa forme d'élision devant une voyelle : « Vieil arc », « Bel arc ». */
const ELISIONS={beau:'bel',nouveau:'nouvel',vieux:'vieil',fou:'fol',mou:'mol'};
// Le nom : ses mots d'avant, la base, ses préfixes accordés, un suffixe au plus. Un mot déjà dit ne se répète pas.
function nomForge(base,affixes){const suf=affixes.find(x=>x.place==='suffixe'&&x.classe)||affixes.find(x=>x.place==='suffixe'),acc=accordDe(base),dits=[sansAccent(base.name)];
 const prend=place=>{const out=[];affixes.filter(x=>x.place===place).forEach(x=>{const m=formeAffixe(x,acc),k=' '+sansAccent(m)+' ';
  if(m&&!(' '+dits.join(' ')+' ').includes(k)){out.push(m);dits.push(sansAccent(m))}});return out};
 const avant=prend('avant'),apres=prend('prefixe');
 if(avant.length&&acc==='ms'&&/^[aeiouyhàâéèêëîïôûœ]/i.test(base.name)){const d=avant.length-1,bas=avant[d].toLowerCase();if(ELISIONS[bas])avant[d]=ELISIONS[bas]}
 if(avant.length)avant[0]=avant[0].charAt(0).toUpperCase()+avant[0].slice(1);
 return [...avant,base.name,...apres,suf&&suf.nom].filter(Boolean).join(' ')}
/* Ce que vaut un affixe, au guide des prix : ses bonus comme ceux d'une pièce, son dé, son état, ses mètres. Sans guide, rien. */
function valeurAffixe(x,g){if(!x||!g)return 0;x=normaliseAffixe(x);const b=g.bonus||{},d=g.des||{};
 if(x.effet==='carac'&&CARACS_POINTS.includes(x.carac))return x.carac==='metres'?x.valeur*(g.mouvement||0):x.valeur*3*(x.carac==='pm'?(g.mouvement||0):(b.dmg||0));
 if(x.effet==='carac')return x.valeur*(b[x.carac]||0);if(x.effet==='comp')return x.valeur*(b.comp||0);if(x.effet==='de')return x.valeur*(d[x.de]||0);
 if(x.effet==='etat')return g.etat||0;if(x.effet==='mouvement')return x.valeur*(g.mouvement||0);
 if(x.effet==='confere')return g.effets&&g.effets.etat||0;if(x.effet==='orbesEtat'||x.effet==='epinesEtat')return x.valeur*(g.etat||0);
 if(x.effet==='vampire')return x.valeur*(b.pv||0)*2;if(x.effet==='soinActif')return Math.round(x.valeur*3.5*(b.pv||0));if(x.effet==='xpVaincu'||x.effet==='fouille')return x.valeur*(b.comp||0);if(x.effet==='orKill')return x.valeur*35;if(x.effet==='acceleration')return x.valeur*(g.mouvement||0);
 if(x.effet==='domination'||x.effet==='reaction'||x.effet==='epines')return Math.round(x.valeur*(b.dmg||0)/2);
 if(x.effet==='anti')return x.antiMode==='etat'?Math.round((g.etat||0)*Math.max(1,x.valeur)/2):x.antiMode==='de'?Math.round(x.valeur*(d[x.de]||0)/2):Math.round(x.valeur*(x.antiMode==='d6'?3.5:1)*(b.dmg||0)/2);
 if(x.effet==='necrose')return g.etat||0;const k=x.enDes?3.5:1;if(x.effet==='necrotique')return Math.round(x.valeur*k*(b.dmg||0));if(x.effet==='radiance'||x.effet==='armure')return Math.round(x.valeur*k*(b.pv||0)*2);
 return x.valeur*(g.lumiere||0)}
/* La valeur tirée d'un affixe sur une pièce : fixe, ou dans l'échelle de sa rareté, au hasard mais toujours la même pour
  cette pièce — chez le MJ comme chez les joueurs. */
/* Le mot d'un affixe de compétence au hasard : la compétence qu'il nomme devient celle tirée, « de Robustesse » devient
   « d’Agilité » ; un mot qui n'en nomme aucune reste tel quel. */
function motCompetence(nom,k){const neuf=COMPETENCES[k]||'',voy=/^[aeiouyhàâéèêëîïôûœ]/i.test(sansAccent(neuf));
 // « Compétence » tout court se remplace aussi : « de Compétence » devient « de Ruse ».
 for(const c of [...COMPETENCES,'Compétence']){const re=new RegExp('(^|\\s)(?:(de|De)\\s+|([dD])[\'’])'+c+'(?=$|\\s|[,.])');const m=String(nom).match(re);
  if(m){const D=(m[2]||m[3]||'d').charAt(0);return nom.replace(re,m[1]+(voy?D+'’':D+'e ')+neuf)}
  if(String(nom).includes(c))return String(nom).replace(c,neuf)}
 return nom}
// Un affixe qui peut revenir sur une même pièce : la compétence au hasard, sans groupe écrit.
const repetable=x=>!!x&&x.effet==='comp'&&x.comp==='*'&&!x.groupe;
// La clé de chaque affixe d'une pièce : son identifiant, puis « #1 », « #2 » quand il revient.
function clesAffixes(ids){const n={};return ids.map(id=>{const k=n[id]||0;n[id]=k+1;return k?id+'#'+k:id})}
function hachageForge(t){let h=2166136261;for(const c of String(t)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)>>>0}
 // Un affixe qui revient (« #1 ») : le hachage se brasse encore, pour que sa valeur ne suive pas celle du premier.
 if(String(t).includes('#')){h^=h>>>16;h=Math.imul(h,0x85ebca6b)>>>0;h^=h>>>13;h=Math.imul(h,0xc2b2ae35)>>>0;h^=h>>>16}return h>>>0}
function valeurTiree(x,id,rarete,impose){if(!x.variable)return x.valeur;const [lo,hi]=x.echelle[RANG_RARETE[rarete]??0]||x.echelle[0];
 // Une valeur choisie à la main reste dans l'échelle de la rareté.
 if(Number.isFinite(impose))return Math.max(lo,Math.min(hi,Math.trunc(impose)));return lo+hachageForge(id+'|'+x.id)%(hi-lo+1)}
/* La pièce forgée, entière : sa base, ses bonus et dés en plus, son nom, sa rareté, son prix. Unique, hors magasin et tannerie.
   Sans sa base, rien : la pièce a quitté l'Armurerie. */
function objetForge(f,items,affixes,guide){if(!f||!Array.isArray(items))return null;const base=items.find(o=>o&&o.id===f.base&&!o.forge);if(!base||!EQUIPEMENTS.includes(base.category)||base.category==='ammo')return null;
 // Un affixe qui ne va plus sur la base, changée depuis, ne compte pas.
 const pris=f.affixes.map(id=>normaliseAffixes(affixes).find(x=>x.id===id)).filter(x=>x&&affixeVaSur(x,base,0));
 // Trois affixes communs au plus ; un affixe de classe seulement en quatrième, sur une pièce qui en a trois.
 const communs=pris.filter(x=>!x.classe).slice(0,3),choisis=[...communs,...(communs.length===3?pris.filter(x=>x.classe).slice(0,1):[])];
 // Chaque valeur variable se tire dans l'échelle de la rareté de la pièce.
 // Une compétence au hasard se tire à la génération, toujours la même pour cette pièce ; le mot de l'affixe la suit.
 /* Une compétence au hasard prend une compétence que la pièce n'a pas encore : ni celle de sa base, ni celle d'un autre
    affixe, ni celle d'un précédent tirage. */
 const prises=[...normaliseBonusEquip(base.bonus).filter(b=>b.carac==='comp').map(b=>+b.comp),...choisis.filter(x=>x.effet==='comp'&&x.comp!=='*').map(x=>+x.comp)];
 const rarete=rareteForge(choisis.length),cles=clesAffixes(choisis.map(x=>x.id)),lotComp={},lot=choisis.map((x,i)=>{const cle=cles[i],graine=f.id+(cle===x.id?'':cle.slice(x.id.length));
  const y={...x,cle,valeur:valeurTiree(x,graine,rarete,f.valeurs&&f.valeurs[cle])};
  // Une compétence au hasard qui revient en prend une autre : jamais deux fois la même sur la pièce.
  if(x.effet==='comp'&&x.comp==='*'){const deja=lotComp[x.id]||(lotComp[x.id]=[]),libres=COMPETENCES.map((c,k)=>k).filter(k=>!deja.includes(k)&&!prises.includes(k)),l=libres.length?libres:COMPETENCES.map((c,k)=>k);
   const k=l[hachageForge(graine+'|comp|'+x.id)%l.length];deja.push(k);y.comp=String(k);y.nom=motCompetence(x.nom,k)}return y});
 const o={...structuredClone(base),id:f.id,forge:{base:f.base,affixes:lot.map(x=>x.id),valeurs:Object.fromEntries(lot.map(x=>[x.cle,x.valeur]))},name:typeof f.nom==='string'&&f.nom.trim()?f.nom.trim().slice(0,60):nomForge(base,lot),rarete,unique:true,magasin:false,tanneur:false,recette:[]};
 o.bonus=[...normaliseBonusEquip(base.bonus)];o.price=Math.max(0,Math.trunc(Number(base.price))||0);
 lot.forEach(x=>{o.price+=valeurAffixe(x,guide);
  // Les mètres vont à la distance du mouvement ; les PM et PA, au maximum du porteur.
  if(x.effet==='carac'&&x.carac==='metres')o.bonusMouvement=Math.min(40,(Number(o.bonusMouvement)||0)+x.valeur);
  else if(x.effet==='carac'&&(x.carac==='pm'||x.carac==='pa')){o.forgeEffets={...(o.forgeEffets||{})};o.forgeEffets[x.carac]=(o.forgeEffets[x.carac]||0)+x.valeur}
  else if(x.effet==='carac')o.bonus.push({carac:x.carac,valeur:x.valeur,comp:'0'});else if(x.effet==='comp')o.bonus.push({carac:'comp',valeur:x.valeur,comp:x.comp});
  else if(x.effet==='de'){o.dice={...(o.dice||{})};o.dice[x.de]=Math.min(12,(Number(o.dice[x.de])||0)+x.valeur)}
  else if(x.effet==='etat'){if(!o.etat)o.etat=x.etat}else if(x.effet==='mouvement')o.bonusMouvement=Math.min(40,(Number(o.bonusMouvement)||0)+x.valeur);
  else if(x.effet==='lumiere')o.lumiere=Math.min(40,Math.max(Number(o.lumiere)||0,x.valeur));
  // Un état conféré : la pièce devient active, et un clic sur elle, portée, donne l'état à son porteur.
  else if(x.effet==='confere'){o.effet='etat';o.params={etat:x.etat};o.mode='actif';o.usage=x.usage;o.consumable=false}
  // v1.353 : un Soin à activer — la pièce devient active : un clic, portée, soigne son porteur de x dés verts, une fois par combat.
  else if(x.effet==='soinActif'&&!o.effet){o.effet='soin';o.params={quantite:x.valeur,forme:'des',radiant:'non'};o.mode='actif';o.usage='combat';o.consumable=false}
  // Un affixe de classe : ce que les orbes du porteur infligent en plus. Sans orbes, rien.
  else if(x.effet==='orbesEtat')o.orbesEtats=[...(o.orbesEtats||[]),[x.etat,x.valeur]];
  // Ce que le moteur lit à chaque coup, chaque contact : soin, mouvement, dégâts des Réactions ; dégâts contre un état, épines.
  else if(['vampire','acceleration','reaction','xpVaincu','fouille','orKill'].includes(x.effet)){o.forgeEffets={...(o.forgeEffets||{})};o.forgeEffets[x.effet]=(o.forgeEffets[x.effet]||0)+x.valeur}
  // v0.900 : Nécrose, Nécrotique, Radiance, Armure — une valeur fixe, ou un nombre de d6 (« …Des »).
  else if(x.effet==='necrose'){o.forgeEffets={...(o.forgeEffets||{}),necrose:1}}
  else if(['necrotique','radiance','armure'].includes(x.effet)){const k=x.effet+(x.enDes?'Des':'');o.forgeEffets={...(o.forgeEffets||{})};o.forgeEffets[k]=(o.forgeEffets[k]||0)+x.valeur}
  // v1.076 : Anti-famille, lu à chaque coup contre un adversaire de la famille.
  else if(x.effet==='anti'){o.forgeEffets={...(o.forgeEffets||{})};o.forgeEffets.anti=[...(o.forgeEffets.anti||[]),{cible:x.cible,mode:x.antiMode,n:x.valeur,de:x.de,etat:x.etat}]}
  else if(['domination','epines','epinesEtat'].includes(x.effet)){const k=x.effet==='domination'?'domination':'epines',e=x.effet==='epines'?'':x.etat;
   o.forgeEffets={...(o.forgeEffets||{})};o.forgeEffets[k]={...(o.forgeEffets[k]||{})};o.forgeEffets[k][e]=(o.forgeEffets[k][e]||0)+x.valeur}});
 // Sa valeur : la base et ses affixes, au taux de sa rareté plutôt qu'à celui de la base.
 const taux=r=>guide&&guide.rarete&&Number.isFinite(guide.rarete[r])?guide.rarete[r]:100;
 o.bonus=normaliseBonusEquip(o.bonus);o.price=Math.min(999999,Math.round(o.price*taux(o.rarete)/(taux(rareteDe(base))||100)));return o}
// Les affixes d'une pièce forgée, lus au catalogue.
function affixesDe(o,affixes){const v=o&&o.forge&&o.forge.valeurs||{};if(!o||!o.forge)return [];const cles=clesAffixes(o.forge.affixes);
 return o.forge.affixes.map((id,i)=>{const x=normaliseAffixes(affixes).find(a=>a.id===id);return x&&Number.isFinite(v[cles[i]])?{...x,valeur:v[cles[i]],variable:false}:x}).filter(Boolean)}
const CARACS_EQUIP=[['pv','PV max'],['endu','Endurance'],['vie','Vie'],['def','DEF'],['dmg','Dégâts'],['comp','Compétence']];
/* Les caractéristiques qu'un affixe peut augmenter : celles de l'équipement, plus la distance d'un mouvement, en mètres, et les
   points de Mouvement et d'Action, au-delà du plafond. */
const CARACS_AFFIXE=[...CARACS_EQUIP.filter(([k])=>k!=='comp'),['metres','Mouvement, en mètres'],['pm','Points de Mouvement'],['pa','Points d’Action']];
const CARACS_POINTS=['metres','pm','pa'];
function normaliseBonusEquip(l){return (Array.isArray(l)?l:[]).filter(b=>b&&typeof b==='object').slice(0,12).map(b=>({
 carac:CARACS_EQUIP.some(([k])=>k===b.carac)?b.carac:'pv',valeur:Math.max(1,Math.min(99,Math.trunc(Number(b.valeur))||1)),
 comp:String(Math.max(0,Math.min(COMPETENCES.length-1,Math.trunc(Number(b.comp))||0)))}))}
// Ce que l'équipement porté confère : chaque pièce aux mains, sur le corps, au bras — deux anneaux, deux fois.
function bonusEquipement(a,items){const out=bonusVide();
 gearOf(a&&[...(a.weapons||[]),...armuresDe(a),a.shieldId],items).forEach(o=>normaliseBonusEquip(o.bonus).forEach(b=>ajouteBonus(out,b.carac,b.valeur,b.comp)));
 return out}
// Tout ce qui s'ajoute à la fiche : les nœuds appris, et l'équipement porté.
/* Ce qu'une classe donne à ses aventuriers en compétences, dès le niveau 1 : un point dans chacune de
   ces trois, en plus de la fiche, comme son bonus de PV. */
const COMPETENCES_CLASSE={Gardien:['Robustesse','Savoir','Force'],Mystique:['Mysticisme','Savoir','Ruse'],Ombrelame:['Agilité','Ruse','Perception'],Destructeur:['Force','Robustesse','Technique'],'Mécaniste':['Savoir','Perception','Technique'],Arcaniste:['Mysticisme','Savoir','Perception']};
function competencesDeClasse(role){const k=cleClasse(role),e=k?Object.entries(COMPETENCES_CLASSE).find(([n])=>cleClasse(n)===k):null;
 return COMPETENCES.map(n=>e&&e[1].includes(n)?1:0)}
/* Les espèces d'aventurier et ce que chacune donne pour toujours : Vie, Endurance, Dégâts, PV, compétences, et une capacité
   à part. Seul un aventurier né d'une espèce de cette table la porte ; l'espèce écrite à la main d'un ancien reste un mot. */
// v0.884 : chaque espèce a sa Vitesse, en mètres.
const ESPECES=[{id:'humain',nom:'Humain',teinte:'#9a7b4f',vie:1,vitesse:9,comps:{Perception:1,Savoir:1},
  description:'Venus en dernier au monde, les Humains compensent une vie brève par une ambition sans bornes. Présents partout et dans tous les métiers, leur adaptabilité en fait de grands bâtisseurs d’empires, et des alliés imprévisibles.'},
 {id:'nain',nom:'Nain',teinte:'#8c5a3c',pv:8,vitesse:8,comps:{Robustesse:1,Technique:1},extension:'dnd',
  description:'Façonnés dans la terre par un dieu de la forge, les Nains sont robustes comme la pierre qu’ils travaillent. Bâtisseurs, mineurs et forgerons sans égal, ils vivent quatre siècles et n’oublient ni une dette, ni une offense.'},
 {id:'goliath',nom:'Goliath',teinte:'#5f7183',dmg:2,vitesse:10,comps:{Force:1,Robustesse:1},
  description:'Lointains descendants des géants, les Goliaths portent l’héritage des seigneurs des collines, du givre, du feu ou des tempêtes. Plus grands et plus forts que la plupart des peuples, ils mesurent leur valeur à leurs exploits.'},
 /* v0.935 — Le Gnome, de l'Extension D&D : Vitesse 7 m, taille Petit. */
 {id:'gnome',nom:'Gnome',teinte:'#6b8f3a',vie:1,endu:1,vitesse:7,taille:'small',comps:{Ruse:1,Technique:1},extension:'dnd',
  description:'Petits, curieux et inventifs, les gnomes ont l’esprit vif et la magie au bout des doigts : illusions, bricoles mécaniques et une ruse qui déjoue bien des sorts.'},
 /* v0.934 — L'Hephosien, espèce d'Amertüme : Vitesse 10 m, +1 VIE, +1 Dégâts. */
 {id:'hephosien',nom:'Hephosien',teinte:'#5b8fc7',vie:1,dmg:1,vitesse:10,comps:{Agilité:1,Technique:1},
  description:'Semblable à un humain, il est originaire d’Hephos, la cité légendaire bâtie au-dessus des nuages. Y grandir lui a donné un souffle, une aisance et une agilité hors du commun. Son savoir technique et industriel est tout aussi exceptionnel : quoi qu’il entreprenne, il peut en devenir maître.'},
 /* v0.933 — Le Tellure, espèce d'Amertüme : Vitesse 8 m, +2 VIE. */
 {id:'tellure',nom:'Tellure',teinte:'#3f8fa8',vie:2,vitesse:8,comps:{Mysticisme:1,Perception:1},
  description:'Créature légendaire, né du flux tellurique, cette puissance immuable qui circule au cœur d’Amertüme et relie les lieux entre eux. Sa peau est d’un cristal presque indestructible, il émet à volonté une lumière vive, et nul ne maîtrise mieux que lui les forces mystiques et telluriques.'},
 /* v0.930 — L'Allsteiner, espèce d'Amertüme : Vitesse 9 m, +1 Endurance, +1 Dégâts. */
 {id:'allsteiner',nom:'Allsteiner',teinte:'#a8743a',endu:1,dmg:1,vitesse:9,comps:{Perception:1,Technique:1},
  description:'Créature de chair et de vapeur, il ne quitte jamais le masque respiratoire planté dans sa gorge : sans lui, les nuées infectes d’Allstein, sa cité-usine, le tueraient. Adepte des armes à feu et des expériences interdites, il est, par sa seule existence, un défi aux forces de la nature.'},
 /* v0.929 — Le Charognard, espèce d'Amertüme (sans extension) : Vitesse 9 m, +6 PV, +1 Dégâts. */
 {id:'charognard',nom:'Charognard',teinte:'#4a3550',pv:6,dmg:1,vitesse:9,comps:{Robustesse:1,Savoir:1},
  description:'Un agrégat de charogne : des morceaux de corps et de chair décomposés puis recomposés, reliés à la grande intelligence collective qu’est la Charogne. Il peut changer de forme à volonté, mais s’efforce de garder celle d’un humanoïde à la peau noircie, toujours en mouvement.'},
 /* v0.922 — Le Tieffelin et l'Orc, de l'Extension D&D. L'Héritage du Tieffelin se choisit à la création. */
 {id:'tieffelin',nom:'Tieffelin',teinte:'#7a3a6e',vie:1,dmg:2,vitesse:9,comps:{Agilité:1,Mysticisme:1},extension:'dnd',
  description:'Liés par le sang aux plans inférieurs, Enfers, Abysses ou Carcéri, les Tieffelins portent cornes, queue et regard de braise. Leur héritage fiélon leur donne une magie innée ; à chacun de choisir s’il l’embrasse ou la combat.'},
 {id:'orc',nom:'Orc',teinte:'#5d7a3a',endu:2,dmg:2,vitesse:8,comps:{Force:1,Technique:1},extension:'dnd',
  description:'Façonnés pour endurer, les Orcs tiennent de leur dieu une force farouche et une ténacité hors du commun. Grands voyageurs, ils voient loin dans les ténèbres et se relèvent quand d’autres tomberaient.'},
 /* v0.921 — Le Drakéide, de l'Extension D&D : Vitesse 10 m ; son Ascendance se choisit à la création. */
 {id:'drakeide',nom:'Drakéide',teinte:'#a8452f',pv:4,endu:1,dmg:1,vitesse:10,comps:{Robustesse:1,Savoir:1},extension:'dnd',
  description:'Nés des dragons ou d’œufs que leur souffle a bénis, les Drakéides portent écailles et griffes, et l’étincelle de leurs ancêtres. Fiers et fidèles à leur clan, ils crachent l’élément de leur lignée et voient dans le noir comme eux.'},
 {id:'elfe',nom:'Elfe',teinte:'#4f8a5b',endu:1,dmg:1,vitesse:9,comps:{Agilité:1,Mysticisme:1},
  description:'Héritiers des premiers Elfes, qui changeaient de forme à volonté, ils gardent une grâce surnaturelle et une parenté avec la Féerie. Ils vivent sept siècles, méditent en transe au lieu de dormir, et contemplent le monde avec patience.'},
 /* v0.883 — Le Lupin, de l'Extension Ravenloft : Vitesse 10 m, ses Talents d'Espèce dans le groupe Espèces de l'onglet Talents. */
 /* v0.897 — Le Fielsang, de l'Extension Ravenloft : Vitesse 9 m, 6 m de taille Petit (choisie à la création). */
 {id:'fielsang',nom:'Fielsang',teinte:'#3f7d6e',dmg:2,vitesse:9,vitessePetit:6,comps:{Mysticisme:1,Perception:1},extension:'ravenloft',
  description:'Imprégné de magie féerique par une énergie occulte ou une sorcellerie mystérieuse, souvent né d’un marché passé avec une puissante guenaude. Son pouvoir féerique se manifeste par une clairvoyance troublante et une magie envoûtante.'},
 /* v0.896 — Le Dhampire, de l'Extension Ravenloft : Vitesse 10 m, ses Talents d'Espèce dans le groupe Espèces. */
 {id:'dhampire',nom:'Dhampire',teinte:'#8a2f3c',vie:1,dmg:1,vitesse:10,comps:{Agilité:1,Robustesse:1},extension:'ravenloft',
  description:'Vivant, mais doté de la puissance des vampires et maudit d’une faim macabre : la plupart ont soif de sang, d’autres se nourrissent de rêves ou d’énergie vitale. Descendant d’un vampire, à demi changé par une morsure ou né d’un pacte nécromantique, le Dhampire doit choisir : maîtriser sa faim, ou céder à ses instincts de prédateur.'},
 /* v0.889 — Le Ressuscité, de l'Extension Ravenloft : Vitesse 7 m, ses Talents d'Espèce dans le groupe Espèces. */
 {id:'ressuscite',nom:'Ressuscité',teinte:'#6d7a72',endu:2,vitesse:7,comps:{Robustesse:1,Savoir:1},extension:'ravenloft',
  description:'Mort, et pourtant vivant : certains portent les cicatrices de leur fin, chair cendreuse et veines sans sang ; d’autres sont des prodiges de magie ou de science, cousus de corps disparates ou esprit mystérieux dans un corps façonné. Quelle que soit leur origine, ils vivent une vie nouvelle et cherchent leurs propres réponses.'},
 {id:'lupin',nom:'Lupin',teinte:'#6f5f86',endu:1,dmg:1,vitesse:10,comps:{Agilité:1,Ruse:1},extension:'ravenloft',
  description:'Poil hérissé et crocs retroussés, vous êtes né d’un loup-garou dont la malédiction n’a pris qu’à moitié : figé entre la bête et l’humain, vous en gardez une force sauvage, des instincts aiguisés et un hurlement qui sème l’effroi.'}];
const especeDe=id=>ESPECES.find(e=>e.id===id)||null;
function bonusEspece(a){const e=a&&a.hero?especeDe(a.espece):null,n=k=>e&&Number(e[k])||0;
 return {vie:n('vie'),endu:n('endu'),dmg:n('dmg'),pv:n('pv'),skills:COMPETENCES.map(c=>e&&e.comps[c]||0)}}
// Les trois points de la création : +2 Endurance, +1 Vie ou +1 Dégâts chacun.
function bonusCreation(a){const p=a&&a.hero&&a.pointsCreation,n=k=>p?Math.trunc(Number(p[k]))||0:0;return {vie:n('vie'),endu:2*n('endu'),dmg:n('dmg'),pv:0}}
function bonusDe(a,talents,items){const out=bonusTalents(talentsAuPalier(a,talents)
 .map(t=>{const code=talentCode(t);return code?{code,params:paramsTalent(t)}:null}).filter(Boolean));
 if(a&&a.hero)competencesDeClasse(a.role).forEach((n,k)=>out.skills[k]+=n);
 // v1.643 : les bonus des cartes prises à ses tirages.
 if(a&&a.hero)faitsTirages(a).forEach(f=>cartesPrises(f).forEach(c=>c.bonus.forEach(b=>ajouteBonus(out,b.carac,b.valeur,b.comp))));
 // Les points de la création, puis l'espèce.
 if(a&&a.hero){const p=bonusCreation(a),e=bonusEspece(a);['vie','endu','dmg','pv'].forEach(k=>out[k]+=p[k]+e[k]);e.skills.forEach((n,k)=>out.skills[k]+=n)}
 if(items){const e=bonusEquipement(a,items);['pv','endu','vie','def','dmg'].forEach(k=>out[k]+=e[k]);e.skills.forEach((n,k)=>out.skills[k]+=n)}
 // Ce que les pièges lui ont ôté, permanent ou jusqu'au repos, se retranche (v0.615).
 malusDe(a).forEach(b=>{if(b.carac==='comp'){const k=Number(b.comp)||0;if(out.skills[k]!==undefined)out.skills[k]-=b.valeur}else if(out[b.carac]!==undefined)out[b.carac]-=b.valeur});
 return out}
// La Vie et l'Endurance telles qu'elles jouent : la fiche, plus les bonus appris et portés.
function vieDe(a,talents,items){return (Math.trunc(Number(a&&a.vie))||0)+(talents||items?bonusDe(a,talents,items).vie:0)}
function enduDe(a,talents,items){return (Math.trunc(Number(a&&a.endu))||0)+(talents||items?bonusDe(a,talents,items).endu:0)}
/* Les élus d'un Meneur : parmi les alliés à sa portée, les plus proches — un, deux, ou
   tous. « candidats » : des {a,dist}, la table les a déjà triés par portée. */
// Le Meneur donne-t-il son propre bonus plutôt qu'un nombre fixe ? Les PV max n'en ont pas : le nombre fixe vaut.
const bonusDuMeneur=p=>!!p&&p.base==='porteur'&&(p.quoi||'dmg')!=='pv';
function elusMeneur(p,candidats){const c=p&&p.combien,n=c==='tous'?Infinity:c==='deux'?2:1;
 const tries=[...(candidats||[])].sort((u,v)=>u.dist-v.dist);
 return (n===Infinity?tries:tries.slice(0,n)).map(x=>x.a)}
/* ---------- Les zones d'une carte ----------
   Toute étendue close par la matière et par les portes — ouvertes ou fermées — est une
   zone. Le calcul se fait sur une grille fine : chaque case est bouchée si elle tombe dans
   la matière ou dans une porte, et ce qui reste se partage en régions d'un seul tenant.
   Les miettes — quelques cases coincées dans l'épaisseur d'un mur — ne comptent pas. */
// Remplir, à la règle pair-impair sur l'ensemble des anneaux d'un polygone : les trous restent vides.
function rempliAnneaux(grid,cols,rows,anneaux,valeur){
 for(let j=0;j<rows;j++){const y=(j+.5)/rows*100,xs=[];
  for(const r of anneaux){if(!r||r.length<3)continue;
   for(let i=0,k=r.length-1;i<r.length;k=i++){const a=r[k],b=r[i];
    if((a[1]>y)!==(b[1]>y))xs.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]))}}
  xs.sort((u,v)=>u-v);
  for(let t=0;t+1<xs.length;t+=2){const i0=Math.max(0,Math.ceil(xs[t]/100*cols-.5)),i1=Math.min(cols-1,Math.floor(xs[t+1]/100*cols-.5));
   for(let i=i0;i<=i1;i++)grid[j*cols+i]=valeur}}}
/* Les coupures et les liens du MJ. Une coupure est un trait fin qui sépare — une porte
   ouverte, un seuil, une arche — sans rien bloquer d'autre ; un lien est une paire de
   points dont les zones n'en font qu'une. Les deux se disent en pour cent de carte. */
// Les noms que le MJ donne aux zones : un point qui désigne la zone, et son nom — douze signes.
function cleanEtiquettes(l){return (Array.isArray(l)?l:[]).filter(e=>e&&typeof e==='object').slice(0,200)
 .map(e=>({x:borne(e.x,0,100),y:borne(e.y,0,100),nom:String(e.nom||'').trim().slice(0,12)})).filter(e=>e.nom)}
function cleanSegments(l){return (Array.isArray(l)?l:[]).filter(s=>s&&typeof s==='object').slice(0,200)
 .map(s=>({x1:borne(s.x1,0,100),y1:borne(s.y1,0,100),x2:borne(s.x2,0,100),y2:borne(s.y2,0,100)}))}
/* Une coupure se trace cellule par cellule le long de son trait : une ligne d'une case,
   continue en diagonale, que l'inondation — qui ne va que de case en case voisine — ne
   franchit pas. Plus fine qu'une porte, elle ne bouche jamais rien qu'elle-même. */
function traceCoupure(bouche,cols,rows,s){const x1=s.x1/100*cols,y1=s.y1/100*rows,x2=s.x2/100*cols,y2=s.y2/100*rows;
 const n=Math.max(1,Math.ceil(Math.max(Math.abs(x2-x1),Math.abs(y2-y1))*2.5));
 for(let k=0;k<=n;k++){const t=k/n,x=x1+(x2-x1)*t,y=y1+(y2-y1)*t;
  const i=Math.max(0,Math.min(cols-1,Math.floor(x))),j=Math.max(0,Math.min(rows-1,Math.floor(y)));bouche[j*cols+i]=1}}
function calculeZones(polys,portes,cols,rows,miette=10,coupures,liens){const n=cols*rows,bouche=new Uint8Array(n);
 (polys||[]).forEach(p=>{if(p&&p.anneaux)rempliAnneaux(bouche,cols,rows,p.anneaux,1)});
 (portes||[]).forEach(q=>{if(q&&q.length>=3)rempliAnneaux(bouche,cols,rows,[q],1)});
 cleanSegments(coupures).forEach(c=>traceCoupure(bouche,cols,rows,c));
 const zone=new Int16Array(n),tailles=[0],pile=new Int32Array(n);let compte=0;
 for(let s=0;s<n;s++){if(bouche[s]||zone[s])continue;
  compte++;let haut=0,taille=0;pile[haut++]=s;zone[s]=compte;
  while(haut){const k=pile[--haut];taille++;const i=k%cols,j=(k-i)/cols;
   const voisins=[i>0?k-1:-1,i<cols-1?k+1:-1,j>0?k-cols:-1,j<rows-1?k+cols:-1];
   for(const v of voisins)if(v>=0&&!bouche[v]&&!zone[v]){zone[v]=compte;pile[haut++]=v}}
  tailles.push(taille)}
 // Les liens : deux zones liées n'en font qu'une — la racine de chaque famille garde le numéro.
 const racine=new Int32Array(compte+1);for(let z=0;z<=compte;z++)racine[z]=z;
 const trouve=z=>{while(racine[z]!==z){racine[z]=racine[racine[z]];z=racine[z]}return z};
 const brut={cols,rows,zone};
 cleanSegments(liens).forEach(l=>{const a=zoneAu(brut,l.x1,l.y1),b=zoneAu(brut,l.x2,l.y2);if(a>0&&b>0){const ra=trouve(a),rb=trouve(b);if(ra!==rb)racine[Math.max(ra,rb)]=Math.min(ra,rb)}});
 const fusion=new Array(compte+1).fill(0);for(let z=1;z<=compte;z++)fusion[trouve(z)]+=tailles[z];
 // Les miettes s'effacent, et les numéros se resserrent, dans l'ordre de lecture.
 const renum=new Int16Array(compte+1),finales=[0];let m=0;
 for(let z=1;z<=compte;z++){const r=trouve(z);if(r!==z){renum[z]=renum[r];continue}renum[z]=fusion[z]>=miette?++m:0;if(renum[z])finales.push(fusion[z])}
 for(let s=0;s<n;s++)zone[s]=renum[zone[s]];
 return {cols,rows,zone,compte:m,tailles:finales}}
// La zone sous un point de la carte, en pour cent : 0 dans un mur, une porte, ou une miette.
function zoneAu(z,x,y){if(!z)return 0;
 const i=Math.max(0,Math.min(z.cols-1,Math.floor(x/100*z.cols))),j=Math.max(0,Math.min(z.rows-1,Math.floor(y/100*z.rows)));
 return z.zone[j*z.cols+i]}
const ETAPES_DOMAINE=[['friche','Friche'],['fondation','Fondations'],['construction','Construction'],['construit','Construit']];
const NOM_ETAPE=i=>(ETAPES_DOMAINE[i]||ETAPES_DOMAINE[0])[1];
/* Les calques de la carte : les quatre étapes, puis deux états qui ne se construisent pas —
   le village en feu, le village en ruines. Un bâtiment en feu ou en ruines se découpe dans
   le calque de son état, s'il est chargé ; sinon dans celui de son étape. */
/* Après les quatre étapes, un calque par état du bâtiment : ce qui lui arrive, et ne se
   construit pas — le feu, la ruine, les spectres, l'abandon, l'ennemi qui s'y installe. */
const CALQUES_DOMAINE=[...ETAPES_DOMAINE,['feu','En feu'],['ruine','Ruines'],['hante','Hanté'],['abandonne','Abandonné'],['envahi','Envahi']];
const ETATS_BATIMENT=[['','Intact'],['feu','En feu'],['ruine','En ruines'],['hante','Hanté'],['abandonne','Abandonné'],['envahi','Envahi']];
const NOM_ETAT_BATIMENT=e=>(ETATS_BATIMENT.find(([k])=>k===e)||ETATS_BATIMENT[0])[1];
const BATIMENTS_DEFAUT=['Étables','Auberge','Magasin','Tour de Mystique','Temple','Bibliothèque','Forge','Tannerie','Taverne','Baraquements','Entrepôts','Laboratoire','Cartographe'];
const STATUTS_PNJ=[['habitant','Habitant'],['visiteur','Visiteur']];
function idDomaine(){return typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():'d'+Math.random().toString(36).slice(2)}
// Une zone de bâtiment : au moins trois sommets, en pourcentage de la carte, sans trou.
function zoneValide(z){if(!Array.isArray(z)||z.length<3)return null;
 const pts=z.filter(p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(Number(p[0]))&&Number.isFinite(Number(p[1])))
  .map(p=>[borne(p[0],0,100),borne(p[1],0,100)]);
 return pts.length>=3?pts.slice(0,400):null}
/* Ce qu'un bâtiment fait pour la troupe. Il ne le fait que construit et intact : toute autre
   étape, tout autre état, et sa fonction s'arrête. Un bâtiment d'avant les fonctions qui
   s'appelle Magasin devient le magasin, une fois ; ensuite c'est le MJ qui choisit. */
const FONCTIONS_BATIMENT=[['','Aucune fonction'],['magasin','Magasin'],['tannerie','Tannerie'],['herboristerie','Herboristerie'],['forge','Forge'],['bibliotheque','Bibliothèque']];
const NOM_FONCTION=f=>(FONCTIONS_BATIMENT.find(([k])=>k===f)||FONCTIONS_BATIMENT[0])[1];
const fonctionActive=b=>!!b&&!!b.fonction&&b.etape>=ETAPES_DOMAINE.length-1&&!b.etat;
function nouveauBatiment(nom,id){nom=String(nom||'Bâtiment').slice(0,60);
 return {id:id||idDomaine(),nom,etape:0,etat:'',fonction:fonctionParNom(nom),zone:null,etiquette:null,couts:[0,0,0],effets:['','','',''],notes:''}}
function fonctionParNom(nom){const n=String(nom||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 // v1.016 : le Laboratoire est l'herboristerie du domaine.
 if(n==='laboratoire')return 'herboristerie';
 return FONCTIONS_BATIMENT.some(([k])=>k&&k===n)?n:''}
function normaliseBatiment(b){const n=nouveauBatiment(b&&b.nom,b&&b.id);
 n.etape=Math.max(0,Math.min(3,Math.trunc(Number(b&&b.etape))||0));
 n.etat=b&&typeof b.etat==='string'&&b.etat&&ETATS_BATIMENT.some(([k])=>k===b.etat)?b.etat:'';
 n.fonction=b&&typeof b.fonction==='string'?(FONCTIONS_BATIMENT.some(([k])=>k===b.fonction)?b.fonction:''):fonctionParNom(n.nom);
 n.zone=zoneValide(b&&b.zone);
 // Où s'écrit son nom : là où le MJ l'a posé, sinon au centre de sa zone.
 const et=b&&b.etiquette;n.etiquette=Array.isArray(et)&&et.length>=2&&Number.isFinite(Number(et[0]))&&Number.isFinite(Number(et[1]))?[borne(et[0],0,100),borne(et[1],0,100)]:null;
 n.couts=[0,1,2].map(i=>Math.max(0,Math.trunc(Number(b&&b.couts&&b.couts[i]))||0));
 n.effets=[0,1,2,3].map(i=>String(b&&b.effets&&b.effets[i]||'').slice(0,600));
 n.notes=String(b&&b.notes||'').slice(0,2000);
 // v1.013 : le niveau du laboratoire d'une Herboristerie, de 1 à 3.
 if(n.fonction==='herboristerie')n.labo=Math.max(1,Math.min(3,Math.trunc(Number(b&&b.labo))||1));return n}
/* v1.013 — Les recettes d'herboristerie, sur la pièce qu'elles donnent : les objets qu'il faut (« ingredients »), les ressources
   de la réserve (« recette ») ; puis le rang d'herboriste et le niveau de laboratoire
   qu'elles demandent, et leur prix d'apprentissage — un grimoire, s'il ne s'achète pas. */
const RANGS_HERBORISTE=[['1','Novice'],['2','Compagnon'],['3','Maître']];
const SOUS_TYPES_POTION=['Potion','Élixir','Onguent','Enduit d’arme','Poison','Gaz','Explosif','Lancer','Utilitaire','Équipement','Plante préparée'];
function normaliseIngredients(l){const vus=new Map();(Array.isArray(l)?l:[]).forEach(x=>{if(!x||typeof x.id!=='string'||!x.id)return;
 const n=Math.max(1,Math.min(99,Math.trunc(Number(x.n))||1));vus.set(x.id.slice(0,100),(vus.get(x.id.slice(0,100))||0)+n)});
 return [...vus].slice(0,12).map(([id,n])=>({id,n}))}
function normaliseHerbo(h){if(!h||typeof h!=='object')return null;
 return {rang:Math.max(1,Math.min(3,Math.trunc(Number(h.rang))||1)),labo:Math.max(1,Math.min(3,Math.trunc(Number(h.labo))||1)),
  apprentissage:Math.max(0,Math.min(999999,Math.trunc(Number(h.apprentissage))||0)),...(h.grimoire===true?{grimoire:true}:{}),
  // v1.014 : combien la recette en donne, et si elle se fabrique à la Tannerie plutôt qu'à l'herboristerie.
  ...(Math.trunc(Number(h.quantite))>1?{quantite:Math.min(20,Math.trunc(Number(h.quantite)))}:{}),...(h.tannerie===true?{tannerie:true}:{}),
  // v1.018 : ou à la Forge.
  ...(h.forge===true?{forge:true}:{})}}
/* ---------- Les quêtes ----------
   Données au domaine, dans un bâtiment (« lieu », son identifiant) ou pour tout le domaine (lieu vide). Le MJ les écrit et dit
   leur issue ; les joueurs les prennent, par leurs aventuriers (« quetesPrises »), et les lisent au journal. Cachée, une quête
   n'est qu'au MJ. */
const STATUTS_QUETE=[['proposee','Proposée'],['cachee','Cachée'],['reussie','Réussie'],['echouee','Échouée']];
/* Où : au domaine — tout le domaine, ou un bâtiment (« lieu ») — ou dans une région, une carte de l'éditeur (« carte »). La
   récompense est faite de ce que le jeu connaît : or aux dés, comme un coffre, et pièces de l'armurerie (« gains ») ;
   donnée une fois (« donnee »). */
function normaliseQuete(q){const g=q&&q.gains&&typeof q.gains==='object'?q.gains:{},region=q&&q.ou==='region';
 return {id:q&&typeof q.id==='string'&&q.id?q.id.slice(0,60):idDomaine(),titre:String(q&&q.titre||'Quête').slice(0,80),
 texte:String(q&&q.texte||'').slice(0,3000),recompense:String(q&&q.recompense||'').slice(0,300),ou:region?'region':'domaine',
 lieu:region?'':String(q&&q.lieu||'').slice(0,60),carte:region?String(q&&q.carte||'').slice(0,80):'',
 gains:{bourse:normaliseBourse(g.bourse,false),items:(Array.isArray(g.items)?g.items:[]).filter(x=>typeof x==='string'&&x).slice(0,99)},
 statut:STATUTS_QUETE.some(([k])=>k===(q&&q.statut))?q.statut:'proposee',t:Number(q&&q.t)||0,...(q&&q.donnee===true?{donnee:true}:{})}}
function normalisePnj(p){return {id:p&&p.id||idDomaine(),nom:String(p&&p.nom||'Inconnu').slice(0,60),role:String(p&&p.role||'').slice(0,80),
 statut:p&&p.statut==='visiteur'?'visiteur':'habitant',batiment:String(p&&p.batiment||'').slice(0,60),notes:String(p&&p.notes||'').slice(0,2000)}}
/* ---------- Les ressources ---------- */
/* L'or et les matériaux. Les matériaux sont aussi ceux dont une pièce d'équipement est faite ; l'or du domaine est son trésor.
   Un compte ne garde que ce qui n'est pas nul. */
// Les matériaux de départ ; le MJ en crée d'autres et les renomme dans l'Armurerie (catalog.ressources).
const MATERIAUX=['Acier','Argent','Bois','Bronze','Corde','Cuir','Diamant','Fer','Or','Pierre','Verre'];
const cleRessource=n=>String(n).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-');
// Ce que porte un aventurier : son or. v1.645 : plus de gemmes ni d'Éclats, nulle part — celles d'avant tombent au chargement.
const CLES_RICHESSES=['or'],CLE_GEMME=/^(brisure|eclat|brome)-/;
const lisCompte=v=>Math.max(0,Math.min(999999,Math.trunc(Number(String(v??'').replace(/[\s\u202f\u00a0]/g,'')))||0));
function normaliseCompte(c,cles){const o={};if(c&&typeof c==='object'&&!Array.isArray(c))cles.forEach(k=>{const n=lisCompte(c[k]);if(n)o[k]=n});return o}
/* La bourse d'un adversaire ou d'un coffre : de l'or tiré aux dés. Chaque ligne dit combien de dés et de combien de faces — 2d6, 1d4, 30d1 pour trente tout rond —
   et, pour un adversaire, la chance en pour cent qu'elle tombe. On tire quand l'adversaire quitte la carte,
   ou quand le coffre s'ouvre. Sans chance écrite, la ligne tombe toujours. */
function normaliseBourse(b,avecChance=true){const ent=(v,min,max)=>Math.max(min,Math.min(max,Math.trunc(Number(v))||0));
 return (Array.isArray(b)?b:[]).slice(0,20).map(l=>{if(!l||l.k!=='or')return null;const n=ent(l.n,0,9999);if(!n)return null;const o={k:'or',n,f:ent(l.f,1,1000)};
  if(avecChance&&l.p!==undefined&&l.p!==null&&l.p!=='')o.p=ent(l.p,0,100);return o}).filter(Boolean)}
function tireBourse(b,tirage=Math.random){const out={};
 normaliseBourse(b).forEach(l=>{if(l.p!==undefined&&tirage()*100>=l.p)return;
  let s=0;for(let i=0;i<l.n;i++)s+=1+Math.min(l.f-1,Math.floor(tirage()*l.f));out[l.k]=(out[l.k]||0)+s});return out}
// Des richesses en mots, pour le journal : « 12 or ».
function phraseRichesses(r){const or=Math.trunc(Number(r&&r.or))||0;return or>0?[or+' or']:[]}
/* ---------- Le magasin ---------- */
/* On y achète au prix de l'armurerie ce qu'elle met en vente ; on y revend à la moitié de ce
   prix, arrondie en dessous — d'autres taux viendront. L'or est celui de l'aventurier. */
const TAUX_VENTE=50;
const prixAchat=o=>Math.max(0,Math.trunc(Number(o&&o.price))||0);
const prixVente=(o,taux=TAUX_VENTE)=>Math.floor(prixAchat(o)*Math.max(0,Number(taux)||0)/100);
const orDe=a=>(a&&a.richesses&&Math.max(0,Math.trunc(Number(a.richesses.or))||0))||0;
// L'or d'un aventurier bouge ; il ne descend jamais sous zéro, et un compte nul disparaît.
function ajouteOr(a,delta){if(!a)return 0;const n=Math.max(0,orDe(a)+(Math.trunc(Number(delta))||0));
 a.richesses={...(a.richesses||{})};if(n)a.richesses.or=n;else delete a.richesses.or;return n}
function peutAcheter(a,o){const prix=prixAchat(o),or=orDe(a),enVente=!!o&&o.magasin===true;
 return {ok:!!a&&enVente&&or>=prix,prix,manque:Math.max(0,prix-or),enVente}}
/* Les inscriptions de la carte, sur ses parchemins : quatre textes, chacun à sa place — le nom
   du domaine et sa qualité en haut à gauche, les habitants et les visiteurs en bas à droite.
   Le MJ les pose où il veut, en pourcentage de la carte. Les deux blocs d'avant (titre, gens)
   se défont en deux lignes chacun, là où elles s'écrivaient. */
const CARTOUCHES_DOMAINE={nom:[13,6.9],sous:[13,11.2],habitants:[79,90.9],visiteurs:[79,94.1]};
const pointCarte=p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(Number(p[0]))&&Number.isFinite(Number(p[1]))?[borne(p[0],0,100),borne(p[1],0,100)]:null;
function cartouchesValides(c){c=c&&typeof c==='object'?c:{};const titre=pointCarte(c.titre),gens=pointCarte(c.gens);
 const avant={nom:titre&&[titre[0],titre[1]-1.6],sous:titre&&[titre[0],titre[1]+2.7],habitants:gens&&[gens[0],gens[1]-1.6],visiteurs:gens&&[gens[0],gens[1]+1.6]};
 const o={};Object.keys(CARTOUCHES_DOMAINE).forEach(k=>{o[k]=pointCarte(c[k])||pointCarte(avant[k])||[...CARTOUCHES_DOMAINE[k]]});return o}
/* Le domaine relu au travers de sa déclaration, comme tout ce que le moteur enregistre :
   un domaine absent naît avec ses treize bâtiments en friche et un trésor vide. */
function normaliseDomaine(d){d=d&&typeof d==='object'&&!Array.isArray(d)?d:{};
 const calques=CALQUES_DOMAINE.map((_,i)=>{const c=d.carte&&Array.isArray(d.carte.calques)?d.carte.calques[i]:null;return typeof c==='string'&&c?c:null});
 const ratio=Number(d.carte&&d.carte.ratio);
 const batiments=Array.isArray(d.batiments)?d.batiments.filter(Boolean).slice(0,80).map(normaliseBatiment):BATIMENTS_DEFAUT.map(n=>nouveauBatiment(n));
 const ids=new Set();batiments.forEach(b=>{if(ids.has(b.id))b.id=idDomaine();ids.add(b.id)});
 /* Une ligne dit qui l'a faite : « joueurs » pour une étape qu'ils ont bâtie, « mj » pour
    une étape que le MJ a posée de sa main. Une ligne d'avant cette distinction se reconnaît :
    une construction qui n'a rien coûté au trésor n'était pas l'œuvre des joueurs. */
 const journal=(d.finances&&Array.isArray(d.finances.journal)?d.finances.journal:[]).filter(e=>e&&typeof e==='object').slice(-200)
  .map(e=>{const libelle=String(e.libelle||'').slice(0,120),montant=Math.trunc(Number(e.montant))||0;
   const par=e.par==='joueurs'||e.par==='mj'?e.par:/^Construction — /.test(libelle)&&montant===0?'mj':'';
   return Object.assign({t:Number(e.t)||0,libelle,montant},par?{par}:{})});
 const aventuriers={};if(d.aventuriers&&typeof d.aventuriers==='object')Object.keys(d.aventuriers).slice(0,100).forEach(k=>{const v=d.aventuriers[k]||{};
  aventuriers[k]={lieu:String(v.lieu||'').slice(0,60),notes:String(v.notes||'').slice(0,1000)}});
 return {nom:String(d.nom||'Le Domaine').slice(0,80),monnaie:String(d.monnaie||'or').slice(0,20),
  carte:{calques,ratio:ratio>0?ratio:16/9,cartouches:cartouchesValides(d.carte&&d.carte.cartouches)},batiments,
  finances:{tresor:Math.trunc(Number(d.finances&&d.finances.tresor))||0,journal},
  pnj:(Array.isArray(d.pnj)?d.pnj:[]).filter(Boolean).slice(0,300).map(normalisePnj),aventuriers,
  quetes:(Array.isArray(d.quetes)?d.quetes:[]).filter(x=>x&&typeof x==='object').slice(0,200).map(normaliseQuete),
  ressources:normaliseReserve(d.ressources),fonctionsVues:fonctionsPosees(d,batiments),
  // Les dépôts des joueurs déjà versés à la réserve : chacun ne compte qu'une fois.
  depotsVus:(Array.isArray(d.depotsVus)?d.depotsVus:[]).filter(x=>typeof x==='string'&&ID_DEPOT.test(x)).slice(-500),
  // v1.009 : le Coffre de Groupe, et les opérations des joueurs déjà versées.
  coffre:normaliseCoffreGroupe(d.coffre),coffreVus:(Array.isArray(d.coffreVus)?d.coffreVus:[]).filter(x=>typeof x==='string'&&ID_DEPOT.test(x)).slice(-800)}}
/* ---------- v1.009 — Le Coffre de Groupe ----------
   Commun à toute la troupe : de l'or, et des pièces rangées en onglets — 2 d'office, jusqu'à 10, les suivants achetés. Un
   onglet tient 50 emplacements : une pièce par emplacement, ses exemplaires empilés. Les pièces forgées y gardent leur fiche.
   Comme la réserve, le coffre est au domaine, donc au MJ : un joueur y dépose ou y prend par une opération posée sur son
   aventurier (« coffreOps »), que l'appareil du MJ verse une seule fois ; chacun voit le coffre avec les opérations en route. */
const COFFRE_ONGLETS_MAX=10,COFFRE_ONGLETS_BASE=2,COFFRE_PLACES=50,PRIX_ONGLETS=[0,0,200,400,700,1100,1700,2500,3500,5000];
function normaliseCoffreGroupe(c){c=c&&typeof c==='object'&&!Array.isArray(c)?c:{};
 const onglets=Math.max(COFFRE_ONGLETS_BASE,Math.min(COFFRE_ONGLETS_MAX,Math.trunc(Number(c.onglets))||COFFRE_ONGLETS_BASE));
 const tabs=Array.from({length:COFFRE_ONGLETS_MAX},(_,i)=>{const l=Array.isArray(c.tabs)&&Array.isArray(c.tabs[i])?c.tabs[i]:[];return l.filter(x=>typeof x==='string'&&x).slice(0,9999).map(x=>x.slice(0,60))});
 return {or:Math.max(0,Math.min(99999999,Math.trunc(Number(c.or))||0)),onglets,tabs,forges:normaliseForges(c.forges)}}
// Les opérations d'un aventurier sur le coffre : identifiées, datées ; les trois cents dernières (v1.010, quatre-vingts avant).
function normaliseOpsCoffre(l){return (Array.isArray(l)?l:[]).filter(e=>e&&typeof e==='object'&&typeof e.id==='string'&&ID_DEPOT.test(e.id)).slice(-300).map(e=>{
 const o={id:e.id,t:Number(e.t)||0},n=v=>Math.max(-99999999,Math.min(99999999,Math.trunc(Number(v))||0));
 if(n(e.or))o.or=n(e.or);if(e.onglet===1){o.onglet=1;o.pour=Math.max(0,Math.min(COFFRE_ONGLETS_MAX,Math.trunc(Number(e.pour))||0));o.prix=Math.max(0,n(e.prix))}
 // v1.010 : ce que l'or du coffre a payé (« achat ») et ce que ses ressources ont fabriqué (« fab ») : l'arbitre du MJ s'en sert.
 if(typeof e.achat==='string'&&e.achat)o.achat=e.achat.slice(0,60);if(typeof e.fab==='string'&&e.fab)o.fab=e.fab.slice(0,60);
 if(typeof e.item==='string'&&e.item&&n(e.n)){o.item=e.item.slice(0,60);o.n=Math.max(-99,Math.min(99,n(e.n)));o.tab=Math.max(0,Math.min(COFFRE_ONGLETS_MAX-1,Math.trunc(Number(e.tab))||0));
  const f=normaliseForges(e.forge?[e.forge]:[])[0];if(f)o.forge=f}
 return o}).filter(o=>o.or||o.onglet||o.item)}
// Les places prises d'un onglet : une par pièce différente.
const placesOnglet=l=>new Set(l||[]).size;
// Une opération sur le coffre : l'or jamais sous zéro ; une pièce ne se range qu'à la place libre, ne se prend que si elle y est.
function appliqueOpCoffre(c,op){if(!c||!op)return c;
 if(op.or)c.or=Math.max(0,Math.min(99999999,c.or+op.or));
 if(op.onglet)c.onglets=Math.min(COFFRE_ONGLETS_MAX,c.onglets+1);
 if(op.item&&op.n){const t=c.tabs[op.tab]||(c.tabs[op.tab]=[]);
  if(op.n>0){if(!t.includes(op.item)&&placesOnglet(t)>=COFFRE_PLACES)return c;for(let i=0;i<op.n;i++)t.push(op.item);
   if(op.forge&&!c.forges.some(f=>f.id===op.forge.id))c.forges.push(op.forge)}
  else{for(let i=0;i<-op.n;i++){const k=t.lastIndexOf(op.item);if(k<0)break;t.splice(k,1)}
   if(!c.tabs.some(l=>l.includes(op.item)))c.forges=c.forges.filter(f=>f.id!==op.item)}}
 return c}
/* v1.010 — L'arbitre, chez le MJ : l'opération appliquée telle que le coffre la permet, et ce qui n'a pas pu se faire — l'or
   ou les pièces qui manquaient, un dépôt dans un onglet plein, un onglet déjà acheté. L'appareil du MJ le rattrape ensuite
   sur l'aventurier (domaine.js : resoudreOpCoffre). */
function jugeOpCoffre(c,op){const r={};if(!c||!op)return r;
 if(op.onglet){if(c.onglets>=COFFRE_ONGLETS_MAX||(op.pour&&op.pour!==c.onglets)){r.ongletRefuse=true;return r}c.onglets++}
 if(op.or>0)c.or=Math.min(99999999,c.or+op.or);
 else if(op.or<0){const pris=Math.min(c.or,-op.or);c.or-=pris;if(pris<-op.or)r.orManque=-op.or-pris}
 if(op.item&&op.n){const t=c.tabs[op.tab]||(c.tabs[op.tab]=[]);
  if(op.n>0){if(!t.includes(op.item)&&placesOnglet(t)>=COFFRE_PLACES)r.depotRefuse=op.n;
   else{for(let i=0;i<op.n;i++)t.push(op.item);if(op.forge&&!c.forges.some(f=>f.id===op.forge.id))c.forges.push(op.forge)}}
  else{let k=0;for(let i=0;i<-op.n;i++){const j=t.lastIndexOf(op.item);if(j<0)break;t.splice(j,1);k++}
   if(k<-op.n)r.itemManque=-op.n-k;
   if(!c.tabs.some(l=>l.includes(op.item)))c.forges=c.forges.filter(f=>f.id!==op.item)}}
 return r}
/* Une fonction nouvelle se pose d'elle-même, une seule fois, sur le bâtiment sans fonction qui
   porte son nom — la Tannerie devient la tannerie ; ensuite, c'est le MJ qui choisit. */
function fonctionsPosees(d,batiments){const vues=Array.isArray(d.fonctionsVues)?d.fonctionsVues.filter(f=>typeof f==='string'):['magasin'];
 FONCTIONS_BATIMENT.forEach(([f])=>{if(!f||vues.includes(f))return;batiments.forEach(b=>{if(!b.fonction&&fonctionParNom(b.nom)===f)b.fonction=f});vues.push(f)});
 // v1.016 : un Laboratoire sans fonction devient l'Herboristerie, une fois — l'Herboristerie était déjà passée sans lui.
 if(!vues.includes('herboristerie-laboratoire')){batiments.forEach(b=>{if(!b.fonction&&fonctionParNom(b.nom)==='herboristerie'){b.fonction='herboristerie';b.labo=Math.max(1,Math.min(3,Math.trunc(Number(b.labo))||1))}});vues.push('herboristerie-laboratoire')}
 return vues.slice(0,40)}
/* ---------- La tannerie ----------
   Les restes pris aux adversaires s'y vendent à leur valeur, ou s'y changent en ressources pour
   la réserve du domaine ; le tanneur y vend ses produits, et les fabrique avec la réserve,
   d'après leur recette. Ce qui va à la réserve ou en sort passe par un dépôt, quand c'est un
   joueur qui agit : le domaine est au MJ, dont l'appareil verse chaque dépôt une seule fois. */
const ID_DEPOT=/^[A-Za-z0-9_-]{1,60}$/;
const lisQte=(v,max=99)=>Math.max(1,Math.min(max,Math.trunc(Number(v))||1));
// Une recette : des ressources connues et leur quantité, une ligne par ressource, six au plus.
function normaliseRecette(l,cles){const out=[];(Array.isArray(l)?l:[]).forEach(x=>{if(!x||typeof x!=='object')return;const k=String(x.cle||'');
 if(!CLE_MATERIAU.test(k)||(cles&&!cles.has(k)))return;const q=lisQte(x.qte),deja=out.find(y=>y.cle===k);if(deja)deja.qte=Math.min(99,deja.qte+q);else if(out.length<6)out.push({cle:k,qte:q})});return out}
// Ce qu'un reste donne, converti : ses deux ressources, chacune à son rendement.
function rendementReste(o){const d={};if(!o||o.category!=='restes')return d;
 [[o.ressource1,o.rendement1],[o.ressource2,o.rendement2]].forEach(([k,q])=>{if(k&&CLE_MATERIAU.test(k))d[k]=(d[k]||0)+lisQte(q)});return d}
const recetteDelta=o=>Object.fromEntries(normaliseRecette(o&&o.recette).map(r=>[r.cle,-r.qte]));
// Une réserve qui bouge : jamais sous zéro, un compte nul disparaît.
function appliqueDelta(reserve,delta){Object.entries(delta||{}).forEach(([k,v])=>{if(!CLE_MATERIAU.test(k)||k==='or')return;
 const n=Math.max(0,Math.min(999999,(Number(reserve[k])||0)+(Math.trunc(Number(v))||0)));if(n)reserve[k]=n;else delete reserve[k]});return reserve}
// Ce qui manque à une réserve pour une recette : [clé, quantité manquante].
const manqueRecette=(reserve,o)=>normaliseRecette(o&&o.recette).map(r=>[r.cle,Math.max(0,r.qte-(Number(reserve&&reserve[r.cle])||0))]).filter(([,n])=>n>0);
// Les dépôts d'un aventurier : identifiés, datés, bornés ; les soixante derniers.
function normaliseDepots(l){return (Array.isArray(l)?l:[]).filter(e=>e&&typeof e==='object'&&typeof e.id==='string'&&ID_DEPOT.test(e.id)).slice(-60).map(e=>{const delta={};
 if(e.delta&&typeof e.delta==='object')Object.keys(e.delta).slice(0,12).forEach(k=>{const v=Math.max(-999999,Math.min(999999,Math.trunc(Number(e.delta[k]))||0));if(v&&CLE_MATERIAU.test(k)&&k!=='or')delta[k]=v});
 return {id:e.id,t:Number(e.t)||0,delta}}).filter(e=>Object.keys(e.delta).length)}
/* La réserve du domaine : ses matériaux — ceux du catalogue, que le MJ crée et renomme ; leur clé,
   elle, ne change jamais. Une clé bien formée passe, sauf l'or (le trésor) et les gemmes d'avant. */
const CLE_MATERIAU=/^[a-z0-9][a-z0-9-]{0,39}$/;
function normaliseReserve(c){const o={};if(!c||typeof c!=='object'||Array.isArray(c))return o;
 Object.keys(c).slice(0,300).forEach(k=>{if(k==='or'||CLE_GEMME.test(k)||!CLE_MATERIAU.test(k))return;const n=lisCompte(c[k]);if(n)o[k]=n});return o}
// Le coût pour atteindre une étape : les fondations, la construction, le bâti.
function coutEtape(b,etape){return etape>=1&&etape<=3?Math.max(0,Math.trunc(Number((b&&b.couts||[])[etape-1]))||0):0}
function prochaineEtape(b){return b&&b.etape<3?b.etape+1:null}
function peutConstruire(d,b){const e=prochaineEtape(b);if(e===null)return {ok:false,cout:0,manque:0,fini:true};
 const cout=coutEtape(b,e),manque=Math.max(0,cout-d.finances.tresor);return {ok:manque===0,cout,manque,fini:false}}
function mouvementFinance(d,montant,libelle){const m=Math.trunc(Number(montant));if(!Number.isFinite(m))return null;
 d.finances.tresor+=m;const e={t:Date.now(),libelle:String(libelle||'').slice(0,120),montant:m};
 d.finances.journal.push(e);if(d.finances.journal.length>200)d.finances.journal.splice(0,d.finances.journal.length-200);return e}
/* Construire : le trésor paie l'étape, le journal la note, l'étape avance. Sans le sou,
   rien ne se fait — sauf si le MJ force, et le trésor passe alors en dessous de zéro.
   C'est l'œuvre des joueurs : la ligne le dit, et ils la lisent. */
function construire(d,b,force){const e=prochaineEtape(b);if(e===null)return false;
 const cout=coutEtape(b,e);if(cout>d.finances.tresor&&!force)return false;
 const l=mouvementFinance(d,-cout,'Construction — '+b.nom+' : '+NOM_ETAPE(e));if(l)l.par='joueurs';b.etape=e;return true}
/* Défaire ou imposer une étape ne coûte ni ne rembourse rien : c'est la main du MJ, qui
   corrige ou raconte — le trésor se règle à part, et le journal n'en dit rien. */
function reculerEtape(b){if(!b||b.etape<=0)return false;b.etape-=1;return true}
function avancerEtape(b){if(!b||b.etape>=ETAPES_DOMAINE.length-1)return false;b.etape+=1;return true}
// Ce que les joueurs lisent du journal : tout, sauf les étapes que le MJ a posées lui-même.
const ligneDesJoueurs=e=>!!e&&e.par!=='mj';
/* Le calque qui montre une étape : le sien s'il est chargé, sinon le plus proche en
   dessous — un bâtiment en construction sur un village sans calque de construction se
   montre en fondations —, sinon le plus proche au-dessus. Aucun calque : -1. */
function calqueDisponible(calques,etape){const c=calques||[],e=Math.max(0,Math.min(3,Math.trunc(Number(etape))||0));
 for(let i=e;i>=0;i--)if(c[i])return i;
 for(let i=e+1;i<4;i++)if(c[i])return i;
 return -1}
// Le calque où se découpe un bâtiment : celui de son état s'il est chargé, sinon celui de son étape.
function calqueDuBatiment(calques,b){const c=calques||[];
 // Un état a son calque, s'il est chargé ; sinon le bâtiment se montre à son étape.
 const k=b&&b.etat?CALQUES_DOMAINE.findIndex(([cle],i)=>i>=4&&cle===b.etat):-1;
 if(k>=0&&c[k])return k;
 return calqueDisponible(c,b&&b.etape)}
// Le centre d'une zone, là où son nom s'écrit : le barycentre de sa surface.
function centroide(zone){const z=zoneValide(zone);if(!z)return null;
 let a=0,cx=0,cy=0;
 for(let i=0,j=z.length-1;i<z.length;j=i++){const f=z[j][0]*z[i][1]-z[i][0]*z[j][1];a+=f;cx+=(z[j][0]+z[i][0])*f;cy+=(z[j][1]+z[i][1])*f}
 if(Math.abs(a)<1e-9)return [z.reduce((s,p)=>s+p[0],0)/z.length,z.reduce((s,p)=>s+p[1],0)/z.length];
 return [cx/(3*a),cy/(3*a)]}
// Le bâtiment sous un point : le dernier tracé l'emporte, comme le dernier posé.
function batimentSous(d,pt){const l=d&&d.batiments||[];
 for(let i=l.length-1;i>=0;i--){const z=l[i].zone;if(z&&pointInPolygon(pt,z))return i}
 return -1}
function pnjDuBatiment(d,id){return (d&&d.pnj||[]).filter(p=>p.batiment===id)}
// Une zone glissée reste dans la carte : le déplacement se borne à ce que ses bords permettent.
function deplaceZone(zone,dx,dy){const z=zoneValide(zone);if(!z)return null;
 const xs=z.map(p=>p[0]),ys=z.map(p=>p[1]);
 dx=Math.max(-Math.min(...xs),Math.min(100-Math.max(...xs),Number(dx)||0));
 dy=Math.max(-Math.min(...ys),Math.min(100-Math.max(...ys),Number(dy)||0));
 return z.map(([x,y])=>[x+dx,y+dy])}
const api={dixiemesNiveau,poseNiveauAdv,migreNiveau,avecDesNiveau,couleurDefNiveau,hachageForge,defLancee,dureePerce,metres,normaliseBourse,tireBourse,phraseRichesses,ALIGNEMENTS,alignementDe,campDe,duCoteTroupe,memeCamp,hostiles,dominateurDe,coffrePolygon,montantDegats,degatsPeril,phraseMontant,PARAMS_MONTANT,texteBrut,valeursReglage,variablesPhrase,DEF_MAX,defPlafonnee,passeDef,FACES_DND,lireDegatsDnd,moyennePoignee,moyenneDesAmertume,CONVERSION_COULEURS,conversionDegats,normaliseRecette,rendementReste,recetteDelta,appliqueDelta,manqueRecette,normaliseDepots,fonctionsPosees,lisQte,normaliseReserve,CLE_MATERIAU,visionPolygon,pointLibre,cleanMonster,pointsDuModele,Clipper,matiereDe,migreMatiere,ajouteMatiere,ajoutePolygones,masqueMagenta,polygonesDuMasque,contoursRetraites,poseMasque,portesDuMasque,posePorte,jugePorte,murPeint,etireRecalage,RECALAGE_NEUTRE,matiereTropLourde,retireMatiere,refondMatiere,polygoneContient,matiereSous,boitePolygone,transformePolygone,contoursMatiere,capsulePolygon,trouPorte,doorFrame,doorPolygon,anglePoignee,redimPorteTournee,polyInReach,uncontainPoints,cleanMatiere,ENCRE_TOL,packMaps,readMapsFile,cleanMap,BRUIT_PAS,BRUIT_PAS_PORTE,BRUIT_ATTAQUE,BRUIT_CRI,metresDiscretion,formuleDegats,lisFormuleDegats,tireDegats,cleanPiege,cleanPertes,malusDe,DETECTION_PIEGE,DESAMORCAGE_PIEGE,cleanObjet,TYPES_RESSOURCE_BASE,normaliseTypesRessources,normaliseQuantite,tireQuantite,normaliseRecolte,TAILLES_OBJET,MAP_FORMAT,polyTouchesDisc,rayHitsSegment,contourBox,simplifyClosed,encreDroite,ENCRE_TOL,wallShape,contoursOf,shapeContains,rectInReach,polygonArea,fillPolygonGrid,packMask,unpackMask,maskChars,regridMask,rayHitsRect,reachPolygon,resolveAttack,contactRadius,tokenDistance,inContact,socleFacteur,SOCLE_TAILLES,sightBlockers,hasLineOfSight,crosses,wallsBetween,segmentHitsPolys,
 rectPolygon,traitPolygon,TRAIT_EPAISSEUR,obstaclesFrom,indexMurs,rayonContre,formesAutour,uncontain,spreadInZone,
 CALQUES_DOMAINE,ETATS_BATIMENT,NOM_ETAT_BATIMENT,calqueDuBatiment,cleanSegments,cleanEtiquettes,traceCoupure,
 etatAdvBonus,segmentsMur,distSegments,dansPolygone,toucheMur,franchitMur,coutParDefaut,coutTalent,XP_PAR_MARQUE,marquesGagnees,marquesDisponibles,NIVEAUX_XP,niveauDeXp,xpDuNiveau,niveauxXpValides,seuilsXp,XP_PALIER_MAX,COMPETENCES,NOM_CARAC,libelleBonus,CARACS_AFFIXE,CARACS_POINTS,bonusTalents,bonusDebutCombat,metresBonus,bonusDe,vieDe,enduDe,elusMeneur,bonusDuMeneur,RARETES,rareteDe,NOM_RARETE,CARACS_EQUIP,ETATS_POSITIFS,FORGE_TYPE_ADV,FORGE_MAX_TYPE_ADV,plafondForgeAdv,forgeAdvEffectif,clesAffixes,repetable,ECHELLE_DEFAUT,RANG_RARETE,valeurTexte,valeurTiree,USAGES_AFFIXE,TYPES_ARME,typeArmeDe,ACCORDS,accordDe,formeAffixe,valeurAffixe,normaliseBonusEquip,bonusEquipement,bonusVide,rempliAnneaux,calculeZones,zoneAu,
 ETAPES_DOMAINE,NOM_ETAPE,BATIMENTS_DEFAUT,STATUTS_PNJ,STATUTS_QUETE,normaliseQuete,FAMILLES_AFFIXE,CASCADE_AFFIXE,MODES_ANTI,familleAffixe,EFFETS_AFFIXE,NOMS_DES,rareteForge,normaliseAffixe,normaliseAffixes,normaliseReglageForge,normaliseForgeAdv,normaliseForges,phraseAffixe,groupeAffixe,affixeVaSur,tireAffixes,tireNombreAffixes,nomForge,objetForge,affixesDe,idDomaine,zoneValide,nouveauBatiment,normaliseDomaine,coutEtape,prochaineEtape,peutConstruire,mouvementFinance,construire,reculerEtape,avancerEtape,ligneDesJoueurs,CARTOUCHES_DOMAINE,cartouchesValides,FONCTIONS_BATIMENT,NOM_FONCTION,SENSIBLES_DANGER,cleanDanger,dangersDe,ajouteDanger,retireDanger,cleFormeDanger,formesActives,RANGS_HERBORISTE,SOUS_TYPES_POTION,normaliseIngredients,normaliseHerbo,fonctionActive,fonctionParNom,TAUX_VENTE,prixAchat,prixVente,orDe,ajouteOr,peutAcheter,MATERIAUX,cleRessource,CLES_RICHESSES,lisCompte,normaliseCompte,calqueDisponible,centroide,batimentSous,pnjDuBatiment,deplaceZone,
 talentDeClasse,estAmelioration,premierActeDeClasse,estTalentDepart,NIVEAU_MAX,
 talentTire,TALENT_ATTAQUE,DICE_KEYS,COFFRE_ONGLETS_MAX,COFFRE_ONGLETS_BASE,COFFRE_PLACES,PRIX_ONGLETS,normaliseCoffreGroupe,normaliseOpsCoffre,placesOnglet,appliqueOpCoffre,jugeOpCoffre,doorBlocksVue,RARETES_TALENT,AMELIORATIONS_GENERIQUES,nomAjuste,reprendAAO,CARTES_TIRAGE,CHOIX_TIRAGE,rareteTalent,niveauTirage,familleTalent,talentsTirables,BONUS_TIRAGE,bonusTirage,tireCartes,faitsTirages,cartesPrises,tiragesDus,normaliseTirages,poseTirage,donnesAilleurs,estGenerique,seCumule,foisPris,rangRarete,ameliorationsCumulees,raretesPrises,texteAjuste,ROSACE_PLACES,TYPES_ROSACE,vaEnRosace,horsRosace,normaliseRosace,equipeRosace,poseRosace,passeAuxTirages,talentsDeDepart,prendDepart,ajustements,LIMITES_TALENT,limiteTalent,texteLimite,TYPES_LIMITES,limiteParDefaut,modeObjet,phraseDeObjet,passifsPortes,EQUIPEMENTS,equippedPool,equippedRanged,equippedDef,MAINS_MAX,EMPLACEMENTS,NOM_EMPLACEMENT,placesEmplacement,emplacementDe,armuresDe,portesA,placesLibres,defenseOf,doorHiddenFrom,doorLockedFor,doorPierces,doorBlocks,rectsOverlap,fillPolygonGridSi,noirDeLaPierre,attaqueMainsNues,objetsQuiComptent,DISTANCE_MOUVEMENT,bonusMouvementDe,mouvementPropre,distanceMouvement,cleanLumiere,lumiereDe,lumierePortee,objetsLumineux,obscuriteDe,ajouteObscurite,retireObscurite,dansObscurite,impraticableDe,ajouteImpraticable,retireImpraticable,difficileDe,ajouteDifficile,retireDifficile,remplitObscurite,predateurDe,phrasePredateur,CARACS_PREDATEUR,weaponHands,gearAttacks,attackChoices,chosenAttack,closestOnSegment,pointInPolygon,slideOutOfWalls,ecarteDesSocles,dansUnSocle,segmentCoupeSocles,poserHorsDesSocles,placeLibreDeCeCote,skillRoll,statesOf,hasState,setState,ONDE_EXCLUS,frozenSolid,blinded,bleedOf,addBleed,RANG_TYPE,rangType,ordreCibles,cleTalent,effetParNom,cleClasse,OBJETS_CODES,USAGES_OBJET,usageConsomme,usageHorsCombat,USAGES_LIMITES,usageLimite,NOM_USAGE,objetCode,paramsObjet,phraseObjet,usageObjet,immunites,immuniseEtat,immuniseDe,poseImmunite,classeDe,bonusPV,pvMaximum,pvEspece,ESPECES_PV,talentCode,voletsDe,reglageCommun,reglageTalent,paramsTalent,phraseTalent,libelleTalent,nomEffet,ciblesPermises,orbesPermis,desOrbe,poolOrbe,texteDesOrbe,DES_ORBE,etatDesOrbes,partDuRempart,porteEffet,mauvaisSort,regenerationDe,montantRegeneration,etatRefuse,desRefuses,briseLaGarde,briseContre,etatOrbeAuPalier,ditEtatOrbe,POINTS_MAX,POINTS_CLES,pointsMax,pointsUses,pointsRestants,depensePoint,rendPoint,epuisePoints,talentDuCatalogue,manqueTalent,nomPrerequis,talentsDependants,talentsSans,talentsTenus,PALIERS_MAX,PALIERS,paliersDe,coutPalier,talentAuPalier,ELEMENTS,CLASSES_ELEMENTAIRES,classeElementaire,elementDe,remplaceElement,aDesAccolades,ACCOLADES,sorteAccolade,estElementaire,talentPourElement,palierDe,talentsAuPalier,sansAmeliorationsRemplacees,COMPETENCES_CLASSE,competencesDeClasse,ESPECES,especeDe,bonusEspece,bonusCreation,ptDepenses,xpDisponible,normalisePaliersActeur,ordonneTalents,esquiveDe,ETATS_JEU,CHOIX_ETAT,TALENTS_CODES,ETATS_CUMULES,cumulable,compteEtat,ajouteEtat,infligeEtat,ondeCures,etatsDArmes,applyDamage,applyHeal,STAT_LIMITS,readStat,writeStat};
if(typeof module!=='undefined')module.exports=api;else Object.assign(root,api);
})(globalThis);
