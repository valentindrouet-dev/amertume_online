/* v1.643 — Les talents par tirages (la règle est dans combat.js, tireCartes) : l'onglet Talents d'un aventurier, la page où il choisit ses cartes,
   sa rosace de combat ; puis, au MJ, les améliorations d'un talent et la banque des améliorations génériques. */
const talEl=(tag,cls,...x)=>{const e=document.createElement(tag);if(cls)e.className=cls;e.append(...x.filter(v=>v||v===0));return e};
const talBouton=(texte,fn,or)=>{const b=lienFiche(texte,fn,'ao-btn');if(or)b.dataset.aoTon='or';return b};
// Un talent tel que cet aventurier le voit : son élément, son logo à défaut celui du talent qu'il améliore.
const talVu=(t,a)=>talentPourAventurier(talentPourElement(logoHerite(t),a?elementDe(a):null),a);
const parentDe=t=>{const c=lisChemin(t);return c?talent(c.de):null};
const infoRarete=k=>RARETES_TALENT.find(([c])=>c===k)||RARETES_TALENT[0];
function talRond(t,a){const v=talVu(t,a),base=estAmelioration(t)?parentDe(t)||t:t,r=talEl('span','tal-rond t-'+talentType(base)[0],a&&!t.logo&&base.id===TALENT_ATTAQUE&&logoArmeEquipee(a)||logoTalent(v)||GLYPHES_TALENT[t.type]||'✦');r.setAttribute('aria-hidden','true');return r}
// Son texte, écrit par le MJ ; un Ajustement sans texte dit ses chiffres.
// v1.674 : l'état qu'un Ajustement inflige porte son icône : « Inflige [Feu] Feu 2 ».
const texteDuTalent=t=>{const dit=String(t.effects||'').trim();return t.effet!=='ajuste'?dit:(dit||texteAjuste([[t.params]])).replace(new RegExp('Inflige \\**('+ETATS_JEU.join('|')+')( \\d+)?\\**','g'),(m,e,n)=>'Inflige ['+e+'] '+e+(n||''))};
function talTexte(t,a,cls='tal-texte'){const p=talEl('p',cls),dit=texteDuTalent(talentAuPalier(talVu(t,a),a?palierDe(a,t)||1:1));texteEnrichi(p,dit||'Effet à préciser.',nomsDeLArbre(parentDe(t)||t,t.fois>1?dit:''),a);return p}
const ameliorationsAcquises=(a,t)=>(a.talents||[]).map(talent).filter(x=>x&&estAmelioration(x)&&!estBonus(x)&&(lisChemin(x)||{}).de===t.id);

let tirageVu=null,tirageCle='',tiragePris=new Set(),tirageRemis='',talentVu='',talentTri='nature',talentsEquipes=false,talentCherche='',rosaceTenu='';
const peutTirer=a=>!arbresEnLecture()&&!figeEnCombat(a);
function apresTirage(){renderArbres();renderHeroes();render();scheduleSave();if(typeof pousserBientot==='function')pousserBientot()}
// Sans ce qu'un tirage passé lui avait donné : le refaire part de là.
const sansTirage=(a,k)=>{const l=cartesPrises(faitsTirages(a)[k]).map(c=>c.id),ailleurs=donnesAilleurs(a,k);return {...a,talents:(a.talents||[]).filter(id=>!l.includes(id)||ailleurs.has(id))}};
const tiragesAFaire=a=>tiragesDus(a)+(a&&a.tirages&&a.tirages.departDu?1:0);

/* ---------- L'onglet ---------- */
const pageDeTirage=a=>!!a&&!!a.hero&&!!a.tirages&&(!!(tirageVu&&tirageVu.id===a.id)||(tiragesAFaire(a)>0&&tirageRemis!==a.id&&peutTirer(a)));
function ongletTalentsEl(a){if(!pageDeTirage(a)){tirageVu=null;return pageTalents(a)}
 return !tirageVu&&a.tirages.departDu?pageDepart(a):pageTirage(a,tirageVu?tirageVu.k:faitsTirages(a).length)}
// À droite du grand titre : qui il est.
const enteteHeros=a=>talEl('span','tal-heros',talEl('b','',a.name),talEl('i'),classeHeros(a),talEl('em','','Niv. '+niveauAccueil(a)));

/* ---------- La page de tirage ---------- */
// Le bonus de stats d'une carte, dans un cartouche à la couleur de sa caractéristique.
function bonusCarte(p){const e=talEl('span','',logoBonus(p),libelleBonusEl(p)),pose=t=>e.style.setProperty('--tint',t);if(p.carac==='comp')teinteCompetence(p.comp|0,pose);else pose(STAT_TINTS[p.carac]);return e}
function carteTirage(c,k,niveau,a,choix,choisit){const t=talent(c.id);if(!t)return null;
 const ame=estAmelioration(t),r=rareteTalent(t),p=ame&&parentDe(t),nom=nomEnClair(talVu(t,a).name),[cls,,genre]=talentType(t),on=choix.has(k),b=talEl('button','tirage-carte'+(on?' choisie':'')),rond=talRond(t,a),base=p||t;
 // v1.658 : au survol du rond, la bulle du talent, avec ce que l'aventurier y a déjà ajouté.
 surveille(rond,()=>bulleTalentSur(rond,base,{a,vu:x=>talVu(x,a)}));
 b.type='button';b.dataset.rarete=r;b.setAttribute('role','checkbox');b.setAttribute('aria-checked',String(on));
 b.append(talEl('span','tirage-rarete',ame?infoRarete(r)[3]:'Nouveau talent'),rond,talEl('strong','',p?nomEnClair(talVu(p,a).name):nom),p?talEl('span','tirage-quoi',nom):talEl('span','tirage-quoi t-'+cls,...natureDeFiche(t,bulleTalent(t,{a}))),talEl('i','tirage-filet'),talTexte(t,a));
 if(c.bonus&&c.bonus.length)b.append(talEl('span','tirage-bonus',...c.bonus.map(bonusCarte)));
 b.append(talEl('span','tirage-coche',on?'✓':''));b.onclick=()=>choisit(k);return b}
function pageCartes(a,{titre,sous,cartes,niveau,n,valide,outils=[],pied=true}){const cle=a.id+':'+niveau;if(tirageCle!==cle){tirageCle=cle;tiragePris=new Set(tirageVu?(faitsTirages(a)[tirageVu.k]||{}).pris:[])}
 // De gauche à droite : les nouveaux talents, puis les améliorations.
 const ordre=c=>estAmelioration(talent(c.id))?1:0;
 tiragePris=new Set([...tiragePris].filter(i=>cartes[i]));const combien=Math.min(n,cartes.length),plein=tiragePris.size===combien;
 // Une carte de trop chasse la première choisie.
 const choisit=k=>{if(!peutTirer(a))return;if(!tiragePris.delete(k)){if(tiragePris.size>=combien)tiragePris.delete([...tiragePris][0]);tiragePris.add(k)}renderArbres()};
 const ok=talBouton('Valider mes choix',()=>{if(!peutTirer(a)||tiragePris.size!==combien)return;const l=[...tiragePris].sort((x,y)=>x-y);tiragePris=new Set();tirageCle='';valide(l);apresTirage()},true);ok.disabled=!plein||!peutTirer(a);
 const g=talEl('div','tirage-cartes',...cartes.map((c,k)=>[c,k]).sort(([x],[y])=>ordre(x)-ordre(y)).map(([c,k])=>carteTirage(c,k,niveau,a,tiragePris,choisit)));if(cartes.length>CARTES_TIRAGE)g.classList.add('beaucoup');
 return talEl('div','tirage-page',talEl('h4','',titre),sous&&talEl('p','tirage-sous',sous),talEl('i','tirage-filet'),g,
  talEl('div','tirage-valide',talEl('span','',tiragePris.size+' / '+combien+(combien>1?' sélectionnées':' sélectionnée')),ok),
  talEl('div','tirage-outils',...outils),
  pied&&talEl('p','tirage-chances','Améliorations',...RARETES_TALENT.map(([k,nom,c])=>{const s=talEl('span','',nom+' '+c+' %');s.dataset.rarete=k;return s})))}
const sousTirage='Les talents et les améliorations choisis seront ajoutés à votre fiche.';
const retourTalents=a=>talBouton('Mes talents',()=>{tirageVu=null;tirageRemis=a.id;renderArbres()});
function pageDepart(a){const l=talentsDeDepart(a,catalog.talents);if(!l.length){delete a.tirages.departDu;scheduleSave();return ongletTalentsEl(a)}
 return pageCartes(a,{titre:'Choisissez votre troisième talent',sous:sousTirage,cartes:l.map(t=>({id:t.id})),niveau:1,n:1,pied:false,outils:[retourTalents(a)],valide:([i])=>prendDepart(a,l[i],catalog.talents)})}
function pageTirage(a,k){const T=a.tirages,passe=k<T.faits.length,niveau=k+2;let cartes=tirageVu&&tirageVu.cartes||(passe?T.faits[k].cartes:T.cours);
 if(!cartes){T.cours=cartes=tireCartes(a,niveau,catalog.talents);scheduleSave();if(typeof pousserBientot==='function')pousserBientot()}
 const pose=l=>{if(passe)tirageVu.cartes=l;else T.cours=l;tirageCle='';tiragePris=new Set();renderArbres();scheduleSave();if(typeof pousserBientot==='function')pousserBientot()};
 const va=n=>()=>{tirageVu=n<T.faits.length||tiragesDus(a)?{id:a.id,k:n}:null;tirageCle='';renderArbres()},outils=[];
 if(view==='mj'){outils.push(talBouton('Relancer Tirage',()=>pose(tireCartes(sansTirage(a,k),niveau,catalog.talents))),talBouton('Choisir Tirage',()=>choisitTirage(a,k,cartes,pose)));
  if(tirageVu){const av=talBouton('‹',va(k-1)),ap=talBouton('›',va(k+1));av.title='Niveau '+(niveau-1);ap.title='Niveau '+(niveau+1);av.disabled=k<1;ap.disabled=k+1>=T.faits.length+(tiragesDus(a)?1:0);outils.unshift(av,talEl('span','tirage-niveau','Niveau '+niveau),ap)}}
 outils.push(retourTalents(a));const n=Math.min(CHOIX_TIRAGE,cartes.length);
 return pageCartes(a,{titre:cartes.length?'Choisissez '+n+(n>1?' Améliorations':' Amélioration')+' sur '+cartes.length:'Plus aucun talent à tirer',sous:cartes.length?sousTirage:'',cartes,niveau,n:CHOIX_TIRAGE,outils,
  valide:pris=>{poseTirage(a,k,cartes,pris,catalog.talents);if(!passe)delete T.cours;tirageVu=null}})}
/* Le MJ compose le tirage : à chaque place une carte, parmi tout ce qu'il pourrait tirer, le niveau mis à part ; et son bonus. */
let choixTirageDlg=null;
function choisitTirage(a,k,cartes,pose){const niveau=k+2,L=catalog.talents,T=talentsTirables(sansTirage(a,k),NIVEAU_MAX,L);
 choixTirageDlg??=dialog('choix-tirage','Choisir Tirage','<form id="choix-tirage-form"></form>');const f=$('choix-tirage-form');f.replaceChildren();
 const nom=t=>nomEnClair(talVu(t,a).name),groupes=[[classeHeros(a),T.classe],['Génériques',T.generique],...RARETES_TALENT.map(([c,n])=>['Améliorations · '+n,T.ames.filter(t=>rareteTalent(t)===c)])];
 const lignes=Array.from({length:CARTES_TIRAGE},(_,i)=>{const c=cartes[i],s=document.createElement('select'),b=document.createElement('select');s.setAttribute('aria-label','Carte '+(i+1));b.setAttribute('aria-label','Bonus de la carte '+(i+1));
  s.add(new Option('—',''));groupes.forEach(([g,l])=>{if(!l.length)return;const o=document.createElement('optgroup');o.label=g;l.forEach(t=>o.append(new Option((estAmelioration(t)?nom(parentDe(t))+' — ':'')+nom(t),t.id)));s.append(o)});s.value=c?c.id:'';
  if(c)b.add(new Option(c.bonus.map(x=>libelleBonus(x)).join(', ')||'Sans bonus','='));b.add(new Option('Au hasard',''));
  BONUS_TIRAGE.forEach(([q,n,v])=>(q==='comp'?COMPETENCES.map((x,j)=>[q+':'+j,x]):[[q,n]]).forEach(([val,x])=>b.add(new Option('+'+(v||niveau*2)+' '+x,val))));
  f.append(talEl('div','choix-tirage-ligne',s,b));return [s,b,c]});
 const ok=talEl('button','primary','Choisir');f.append(talEl('div','form-actions',ok));
 f.onsubmit=e=>{e.preventDefault();const vus=new Set(),l=[];for(const [s,b,c] of lignes){const t=talent(s.value);if(!t||vus.has(t.id))continue;vus.add(t.id);const [q,j]=b.value.split(':'),d=BONUS_TIRAGE.find(([x])=>x===q);
   l.push({id:t.id,bonus:b.value==='='&&c?c.bonus:d?[{carac:q,valeur:d[2]||niveau*2,...(q==='comp'?{comp:Number(j)}:{})}]:bonusTirage(t,niveau)})}
  choixTirageDlg.close();pose(l)};
 choixTirageDlg.showModal()}

/* ---------- La page des talents acquis ---------- */
function pageTalents(a){const libre=peutTirer(a)&&Array.isArray(a.rosace),attaque=talent(TALENT_ATTAQUE),tenus=talentsTenus([TALENT_ATTAQUE,...a.talents||[]],catalog.talents).filter(t=>!estBonus(t)&&!estVide(t)&&!estAmelioration(t)&&!estFamilleMetier(talentFamily(t)));
 const place=t=>vaEnRosace(t,tenus),pose=t=>!Array.isArray(a.rosace)||a.rosace.includes(t.id),rang=t=>ORDRE_TYPES_TALENTS.indexOf(talentType(t)[0]),nom=t=>nomEnClair(talVu(t,a).name);
 // L'Attaque d'abord.
 const tri=(x,y)=>(y===attaque)-(x===attaque)||(talentTri==='nom'?0:rang(x)-rang(y))||nom(x).localeCompare(nom(y),'fr'),actifs=tenus.filter(t=>TYPES_ROSACE.includes(t.type)).sort(tri),passifs=tenus.filter(t=>!TYPES_ROSACE.includes(t.type)).sort(tri);
 const choisi=tenus.find(t=>t.id===talentVu)||actifs[0]||passifs[0]||null,choisit=t=>{talentVu=t.id;renderArbres()};
 const equipe=(t,k)=>{if(!libre)return;if(k===undefined&&pose(t))a.rosace=a.rosace.map(id=>id===t.id?null:id);else if(!equipeRosace(a,t,k))return;talentVu=t.id;apresTirage()};
 const tirable=(e,t)=>{if(!libre||!place(t))return;e.draggable=true;e.addEventListener('dragstart',ev=>{rosaceTenu=t.id;if(typeof fermerBulle==='function')fermerBulle();try{ev.dataTransfer.setData('text/plain',t.id);ev.dataTransfer.effectAllowed='move'}catch(_){}});e.addEventListener('dragend',()=>{rosaceTenu=''})};
 const ligne=t=>{const ams=ameliorationsAcquises(a,t),l=talEl('div','tal-ligne'+(t===choisi?' choisie':''),talRond(t,a),talEl('span','tal-nom',talEl('b','',nom(t)),talEl('small','t-'+talentType(t)[0],talentType(t)[2],...(ams.length?[' - ',billesAmelioration(raretesPrises(a,ams))]:[]))));l.tabIndex=0;l.setAttribute('role','button');l.setAttribute('aria-pressed',String(t===choisi));
  l.dataset.nom=nom(t).toLowerCase();l.dataset.equipe=t===attaque||pose(t)&&place(t)?'1':'';l.onclick=()=>choisit(t);l.onkeydown=e=>{if(e.target===l&&(e.key==='Enter'||e.key===' ')){e.preventDefault();choisit(t)}};
  if(place(t)&&!pose(t)){const b=talEl('button','tal-pose','+');b.type='button';b.title='Équiper';b.setAttribute('aria-label',b.title+' '+nom(t));b.disabled=!libre||!a.rosace.includes(null);b.onclick=e=>{e.stopPropagation();equipe(t)};l.append(b)}
  tirable(l,t);return l};
 const colonne=(titre,l,groupe)=>talEl('section','ao-panneau tal-colonne',talEl('div','tal-tete',talEl('h4','',titre),talEl('b','',l.length||'0')),talEl('i','tirage-filet'),talEl('div','tal-liste',groupe&&l.length&&titreFilet(groupe),...l.map(ligne)));
 // Les filtres, sans tout redessiner : la frappe garde son champ.
 const cherche=document.createElement('input'),filtre=()=>page.querySelectorAll('.tal-ligne').forEach(l=>l.hidden=!l.dataset.nom.includes(talentCherche.trim().toLowerCase())||talentsEquipes&&!l.dataset.equipe);
 cherche.type='search';cherche.className='tal-cherche';cherche.placeholder='Chercher un talent…';cherche.setAttribute('aria-label','Chercher un talent');cherche.value=talentCherche;cherche.oninput=()=>{talentCherche=cherche.value;filtre()};
 if(document.activeElement&&document.activeElement.classList.contains('tal-cherche'))queueMicrotask(()=>{cherche.focus();cherche.setSelectionRange(cherche.value.length,cherche.value.length)});
 const ordre=document.createElement('select');ordre.setAttribute('aria-label','Tri');ordre.append(new Option('Tri par nature','nature'),new Option('Tri par nom','nom'));ordre.value=talentTri;ordre.onchange=()=>{talentTri=ordre.value;renderArbres()};
 const cb=document.createElement('input');cb.type='checkbox';cb.checked=talentsEquipes;cb.onchange=()=>{talentsEquipes=cb.checked;filtre()};
 const dus=tiragesAFaire(a),outils=talEl('div','tal-outils',cherche,ordre,talEl('label','tal-equipes',cb,'Équipés'),
  // Les deux boutons ne se séparent pas quand la ligne manque de place.
  talEl('span','tal-boutons',dus>0&&peutTirer(a)&&talBouton('Améliorations'+(dus>1?' ('+dus+')':''),()=>{tirageRemis='';renderArbres()},true),view==='mj'&&faitsTirages(a).length>0&&talBouton('Revoir Tirages',()=>{tirageVu={id:a.id,k:faitsTirages(a).length-1};tirageCle='';renderArbres()})));
 const listes=talEl('div','tal-listes',colonne('Talents actifs',actifs),colonne('Passifs',passifs));
 // Lâché hors de la rosace, il la quitte.
 listes.addEventListener('dragover',e=>{if(a.rosace&&a.rosace.includes(rosaceTenu))e.preventDefault()});listes.addEventListener('drop',e=>{const t=talent(rosaceTenu);rosaceTenu='';if(!t||!a.rosace.includes(t.id))return;e.preventDefault();equipe(t)});
 const page=talEl('div','tal-page',talEl('div','tal-gauche',outils,listes),talEl('div','tal-droite',ficheTalentAcquis(a,choisi,choisi&&place(choisi)&&libre&&{on:pose(choisi),fait:()=>equipe(choisi),plein:!a.rosace.includes(null)}),rosaceEl(a,{libre,choisi,tenus,equipe,choisit,tirable})));
 filtre();return page}
// Le talent choisi : ce qu'il fait, et ce que ses tirages lui ont ajouté.
function ficheTalentAcquis(a,t,bouton){const s=talEl('section','ao-panneau tal-fiche');if(!t)return s;const ams=ameliorationsCumulees(a,ameliorationsAcquises(a,t));let b=null;
 if(bouton){b=talBouton(bouton.on?'Déséquiper':'Équiper',bouton.fait);b.disabled=!bouton.on&&bouton.plein}
 s.append(talEl('div','tal-fiche-tete',talRond(t,a),talEl('div','',talEl('h4','',nomEnClair(talVu(t,a).name)),talEl('small','t-'+talentType(t)[0],...natureDeFiche(t,bulleTalent(t,{a})))),b),talTexte(t,a));
 if(ams.length)s.append(ongletsAmeliorations(ams,a,'Améliorations acquises'));
 return s}
/* v1.658 — Sous la description d'un talent, ses améliorations en deux onglets, Génériques et Spécifiques, chacun son compte. L'onglet ouvert
   reste celui qu'on a choisi ; d'ici là, le premier qui n'est pas vide. */
let amsOnglet='';
function ongletsAmeliorations(l,a,titre){const lots=[['generiques','Génériques',l.filter(estGenerique)],['specifiques','Spécifiques',l.filter(x=>!estGenerique(x))]],
  boite=talEl('div','ams-onglets'),barre=talEl('div','vit-onglets'),liste=talEl('div','ams-liste'),fois=x=>x.reduce((s,t)=>s+(t.fois||1),0);barre.setAttribute('role','tablist');
 const montre=k=>{[...barre.children].forEach((b,i)=>{const on=lots[i][0]===k;b.classList.toggle('actif',on);b.setAttribute('aria-selected',String(on))});const lot=lots.find(([c])=>c===k)[2];
  liste.replaceChildren(...(lot.length?lot.map(x=>marqueAmelioration(talTexte(x,a,'tal-texte tal-amelioration'),x)):[talEl('p','tal-aide','Aucune.')]))};
 lots.forEach(([k,nom,lot])=>{const b=talEl('button','vit-onglet lien-fiche',nom,talEl('b','',lot.length?fois(lot):'0'));b.type='button';b.setAttribute('role','tab');b.onclick=()=>{amsOnglet=k;montre(k)};barre.append(b)});
 boite.append(titreFilet(titre),barre,liste);montre(amsOnglet||(lots[0][2].length?'generiques':'specifiques'));return boite}
/* La rosace : les dix places à la disposition de la Table (refonte.css, data-rang), l'Attaque au milieu, fixe. */
function rosaceEl(a,{libre,choisi,equipe,choisit,tirable}){const R=Array.isArray(a.rosace)?a.rosace:Array(ROSACE_PLACES).fill(null),z=talEl('div','tal-rosace');
 R.forEach((id,k)=>{const t=id&&talent(id),b=t?talRond(t,a):talEl('span','tal-rond libre',libre?'+':'');b.dataset.rang=k+1;b.setAttribute('role','button');b.removeAttribute('aria-hidden');b.tabIndex=0;b.setAttribute('aria-label',t?nomEnClair(talVu(t,a).name):'Place libre');if(t&&t===choisi)b.classList.add('choisie');
  // Une place libre prend le talent choisi, s'il attend dehors.
  const clic=()=>t?choisit(t):choisi&&!R.includes(choisi.id)&&equipe(choisi,k);b.onclick=clic;b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();clic()}};if(t){tirable(b,t);surveille(b,()=>bulleTalentSur(b,t,{a,vu:x=>talVu(x,a)}))}
  b.addEventListener('dragover',e=>{if(!libre||!rosaceTenu)return;e.preventDefault();e.stopPropagation();b.classList.add('cible-place')});b.addEventListener('dragleave',()=>b.classList.remove('cible-place'));
  b.addEventListener('drop',e=>{const x=talent(rosaceTenu);rosaceTenu='';b.classList.remove('cible-place');if(!x)return;e.preventDefault();e.stopPropagation();equipe(x,k)});z.append(b)});
 const at=talEl('span','tal-rond t-act tal-attaque',logoArmeEquipee(a)||'⚔');at.dataset.rang=0;at.dataset.genre='action';at.tabIndex=0;at.setAttribute('aria-label','Attaque');surveille(at,()=>bulleAttaqueSur(at,a,activeAttack(a)));
 {const t=talent(TALENT_ATTAQUE);at.setAttribute('role','button');at.onclick=()=>choisit(t);at.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choisit(t)}};at.classList.toggle('choisie',!!t&&t===choisi)}
 z.append(at,talEl('span','tal-fixe','🔒 Attaque fixe'));
 return talEl('section','ao-panneau tal-combat',talEl('div','tal-tete',talEl('h4','','Rosace de combat'),talEl('b','',R.filter(Boolean).length+' / '+ROSACE_PLACES)),z,libre&&talEl('p','tal-aide','Glissez un talent actif sur un emplacement.'))}

/* ================= Au MJ : les talents et leurs améliorations ================= */
// Ce qui se tire : les talents d'une classe, les Génériques, et toute amélioration.
const familleTiree=f=>f===GENERIQUES||aUnArbre(f);
// Ce qui prend des améliorations : un talent d'aventurier, bonus, métiers et adversaires à part.
const prendAmeliorations=t=>!!t&&!estBonus(t)&&!estVide(t)&&t.type!=='ame'&&(familleTiree(talentFamily(t))||talentFamily(t)===FAMILLE_ESPECES);
const choixRarete=(r,nom='rarete')=>'<select name="'+nom+'" aria-label="Rareté">'+RARETES_TALENT.map(([k,n])=>'<option value="'+k+'"'+(k===r?' selected':'')+'>'+n+'</option>').join('')+'</select>';
function champsTirage(t){return '<section class="talent-boite b-tirage t-seul" id="talent-tirage"><h2 class="sous-titre">Tirages</h2><div class="edit-grid quatre">'
 +'<label id="champ-rarete"><span>Rareté</span>'+choixRarete(t.type==='ame'?rareteTalent(t):'rare')+'</label>'
 +'<label><span>À partir du niveau</span><input name="niveauTirage" type="number" min="1" max="'+NIVEAU_MAX+'" step="1" value="'+(Number(t.niveauTirage)||'')+'" placeholder="'+niveauTirage({...t,niveauTirage:0},catalog.talents)+'"></label></div>'
 +'<label class="field-check"><input type="checkbox" name="tirable"'+(t.horsArbre?'':' checked')+'>Dans les tirages</label>'
 +'<label class="field-check" id="champ-maitrise"><input type="checkbox" name="maitriseInitiale"'+(t.flottant===true?' checked':'')+'>Maîtrise offerte au niveau 1</label>'
 +'<div class="tirage-bonus-choix" role="group" aria-label="Bonus de stats"><span>Bonus de stats</span>'+BONUS_TIRAGE.map(([k,n,v])=>'<label class="field-check"><input type="checkbox" name="bt_'+k+'"'+((t.bonusTirage||[]).includes(k)?' checked':'')+'>+'+(v||'(niveau × 2)')+' '+n+'</label>').join('')
 +'<small>au hasard si rien n’est coché</small></div></section>'}
// Ce que le type et la classe choisis laissent voir ; et l'onglet des améliorations d'un talent qui existe.
let amsRetour='';
function poseTirageEditeur(t,existe){amsRetour='';const f=$('talent-form').elements,maj=()=>{const ame=f.type.value==='ame',tire=ame||familleTiree(f.famille.value);
  $('talent-tirage').hidden=!tire;$('champ-rarete').hidden=!ame;$('champ-maitrise').hidden=f.type.value!=='mait'||f.famille.value===GENERIQUES;const d=$('talent-depart');if(d)d.hidden=ame||t.flottant===true||!aUnArbre(f.famille.value)};
 f.type.addEventListener('change',maj);f.famille.addEventListener('change',maj);maj();
 talentDialog.querySelector('h2').textContent=t.type==='ame'?'Amélioration':'Talent';
 // Une générique : ses réglages juste sous sa rareté.
 if(t.banque===true){$('talent-tirage').after(talentDialog.querySelector('.b-paliers'));if(f.effects)f.effects.placeholder='Vide, il s’écrit d’après les réglages ci-dessous.'}
 // Une amélioration suit la classe de son talent.
 if(t.type==='ame')f.famille.closest('label').hidden=true;
 talentDialog.querySelectorAll('.onglets-talent').forEach(x=>x.remove());
 if(existe&&prendAmeliorations(t))$('talent-fields').before(ongletsTalent(t,'talent'))}
function litTirage(t,f){if(t.effet==='bonus'||!f.tirable)return;const ame=t.type==='ame',av=talentIndex===null?null:catalog.talents[talentIndex];
 // Le nom d'un ajustement suit ses réglages, tant que le MJ ne l'a pas écrit.
 if(ame&&t.effet==='ajuste'&&(t.name==='Amélioration'||av&&av.effet==='ajuste'&&t.name===nomAjuste(av.params)))t.name=nomAjuste(t.params);
 delete t.majeure;if(ame&&RARETES_TALENT.some(([k])=>k===f.rarete.value))t.rarete=f.rarete.value;else delete t.rarete;
 if(!ame){delete t.banque;if(!familleTiree(t.famille))return}
 const n=Math.trunc(Number(f.niveauTirage.value))||0;if(n>=1)t.niveauTirage=Math.min(NIVEAU_MAX,n);else delete t.niveauTirage;
 const l=BONUS_TIRAGE.map(([k])=>k).filter(k=>f['bt_'+k].checked);if(l.length)t.bonusTirage=l;else delete t.bonusTirage;
 const seule=t.type==='mait'&&t.famille!==GENERIQUES&&f.maitriseInitiale.checked;
 if(seule){catalog.talents.forEach(x=>{if(x&&x.id!==t.id&&talentFamily(x)===t.famille&&x.flottant){delete x.flottant;delete x.flottantPose}});t.flottant=t.flottantPose=true}
 else if(!ame){delete t.flottant;delete t.flottantPose}
 if(f.tirable.checked||seule)delete t.horsArbre;else t.horsArbre=true}

/* ---------- Améliorations de ce talent ---------- */
let amsDlg=null;
function ongletsTalent(t,ou){const o=(nom,actif,fn)=>{const b=talEl('button','vit-onglet'+(actif?' actif':''),nom);b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(actif));if(!actif)b.onclick=fn;return b},n=catalog.talents.filter(x=>x&&x.type==='ame'&&(lisChemin(x)||{}).de===t.id).length;
 // Passer aux améliorations enregistre le talent : rien de tapé ne se perd.
 const r=talEl('div','vit-onglets onglets-talent',t.id!==TALENT_ATTAQUE&&o('Éditeur de Talent',ou==='talent',()=>{amsDlg.close();openTalent(catalog.talents.indexOf(t))}),o('Améliorations de ce talent · '+n,ou==='ames',()=>{const f=$('talent-form');if(!f.reportValidity())return;amsRetour=t.id;f.requestSubmit()}));r.setAttribute('role','tablist');return r}
talentDialog.addEventListener('close',()=>{const t=amsRetour&&talent(amsRetour);amsRetour='';if(t)ouvreAmeliorations(t)});
const prochainChemin=t=>({de:t.id,dir:'so',rang:petitsDe(t,'so').length+1});
// Du catalogue, et de qui la tenait.
function oteAmelioration(x){catalog.talents.splice(catalog.talents.indexOf(x),1);actors.forEach(a=>{if(a.talents)a.talents=a.talents.filter(id=>id!==x.id)})}
function apresAmelioration(){renderCatalogPages();render();scheduleSave()}
function ouvreAmeliorations(t){if(view!=='mj'||!t)return;amsDlg??=dialog('talent-ameliorations','','<div class="tal-ameliorations"></div>');const boite=amsDlg.querySelector('.tal-ameliorations');
 amsDlg.querySelector('h2').textContent=nomEnClair(t.name);
 const edite=x=>{amsDlg.close();openTalent(x.id?catalog.talents.indexOf(x):null,null,x.id?null:x);amsRetour=t.id};
 boite.replaceChildren(ongletsTalent(t,'ames'),...RARETES_TALENT.map(([k,nom])=>{const l=catalog.talents.filter(x=>x&&x.type==='ame'&&(lisChemin(x)||{}).de===t.id&&rareteTalent(x)===k),plus=talEl('button','livre-plus','+');
  plus.type='button';plus.title='Ajouter : '+nom;plus.setAttribute('aria-label',plus.title);plus.onclick=()=>edite({name:'Amélioration',type:'ame',rarete:k,famille:talentFamily(t),voie:t.voie||'',chemin:prochainChemin(t)});
  const s=talEl('section','',titreFilet(nom,talEl('b','',l.length||'0'),plus));s.dataset.rarete=k;
  l.forEach(x=>{const r=talEl('div','ams-ligne'+(x.horsArbre?' ecartee':''),talRond(x),talEl('div','',texteDuTalent(x)?talTexte(x):nomEnClair(x.name)),talEl('small','',x.horsArbre?'Écartée':'Niv. '+niveauTirage(x,catalog.talents))),c=document.createElement('span');
   c.innerHTML=choixRarete(k);c.firstChild.onchange=e=>{x.rarete=e.target.value;delete x.majeure;apresAmelioration();ouvreAmeliorations(t)};
   const ico=(g,titre,fn,cls='ico')=>{const b=talEl('button',cls,g);b.type='button';b.title=titre;b.setAttribute('aria-label',titre+' '+nomEnClair(x.name));b.onclick=fn;return b};
   r.append(c.firstChild,ico('✎','Modifier',()=>edite(x)),ico('✕','Supprimer',()=>{if(!confirm('Supprimer « '+nomEnClair(x.name)+' » ?'))return;oteAmelioration(x);apresAmelioration();ouvreAmeliorations(t)},'ico danger'));s.append(r)});
  return s}));
 if(!amsDlg.open)amsDlg.showModal()}

/* ---------- La banque des améliorations génériques ----------
   Écrites une fois, par rareté, au bas de l'onglet Talents. v1.672 : un clic l'attribue au talent choisi dans la liste, qui en reçoit une copie ; un autre
   la lui retire. Une coche verte marque celles qu'il a. */
let banqueTalent=null,banqueTuiles=[];
// Ses copies sur un talent : la même rareté, les mêmes réglages.
function copiesDe(t,m){const cle=x=>JSON.stringify([rareteTalent(x),x.effet,paramsTalent(x),estGenerique(x)?'':x.name]);return t?catalog.talents.filter(x=>x&&(lisChemin(x)||{}).de===t.id&&cle(x)===cle(m)):[]}
function cocheBanque(t){banqueTalent=prendAmeliorations(t)?t:null;const b=talentsPage.querySelector('.banque');if(!b||b.hidden)return;
 b.classList.toggle('sans-talent',!banqueTalent);b.querySelector('.tal-aide').textContent=banqueTalent?'Clic : attribuer ou retirer. Clic droit : modifier.':'Choisissez un talent qui en prend.';
 // Le coût de l'Attaque ne se réduit pas.
 banqueTuiles.forEach(([m,e])=>{e.setAttribute('aria-pressed',String(copiesDe(banqueTalent,m).length>0));e.disabled=!!banqueTalent&&t.id===TALENT_ATTAQUE&&estGenerique(m)&&paramsTalent(m).cout>0})}
function basculeGenerique(m){const t=banqueTalent;if(!t)return;const l=copiesDe(t,m),pris=actors.filter(a=>(a.talents||[]).some(id=>l.some(x=>x.id===id)));
 if(pris.length&&!confirm('Retirer « '+nomEnClair(m.name)+' » de « '+nomEnClair(t.name)+' » ? '+pris.length+' aventurier(s) l’ont, et la perdront.'))return;
 if(l.length)l.forEach(oteAmelioration);else ajouteDeLaBanque(t,m);
 $('talent-fiche').replaceChildren(...ficheTalent(t));if(pris.length)render();scheduleSave()}
function ajouteDeLaBanque(t,m){const k=structuredClone(m);k.id=crypto.randomUUID();delete k.banque;k.famille=talentFamily(t);k.voie=t.voie||'';k.chemin=prochainChemin(t);catalog.talents.push(k);return k}
/* v1.650 : une générique se lit d'un coup d'œil — son logo, sinon l'image de ce qu'elle règle (état, dé, coût, dégâts), et son chiffre au coin. */
function tuileGenerique(x){const p=x.params||{},b=talEl('button','banque-tuile'),dit=p.degats?'+'+p.degats:p.cout?'−'+p.cout:p.de?'+':'';
 let i=x.logo&&logoTalent(x)||p.etat&&imageEtat(p.etat)||p.de&&deDansTexte(DICE_KEYS.indexOf(p.de))||p.cout&&pointsDeCout({pa:1,pm:0});
 b.type='button';b.append(i||p.degats&&iconeDegats()||talEl('span','',GLYPHES_TALENT.ame||'✦'));if(dit)b.append(talEl('b','',dit));b.setAttribute('aria-label',nomEnClair(x.name));return b}
function poseBanque(cachee){let b=talentsPage.querySelector('.banque');if(!b){b=talEl('div','banque');talentsPage.querySelector('.livre-corps').after(b)}
 b.hidden=cachee||view!=='mj';if(b.hidden)return;
 const neuve=rarete=>openTalent(null,null,{name:'Amélioration',type:'ame',rarete,famille:GENERIQUES,banque:true,effet:'ajuste'});
 banqueTuiles=[];b.replaceChildren(titreFilet('Améliorations génériques',talEl('span','tal-aide')),talEl('div','banque-raretes',...RARETES_TALENT.map(([k,nom])=>{const plus=talEl('button','livre-plus','+');plus.type='button';plus.title='Ajouter : '+nom;plus.setAttribute('aria-label',plus.title);
  plus.onclick=()=>neuve(k);
  const c=talEl('section','',talEl('p','',nom,talEl('i',''),plus),talEl('div','',...catalog.talents.filter(x=>x&&x.banque===true&&rareteTalent(x)===k).map(x=>{const e=tuileGenerique(x);banqueTuiles.push([x,e]);
   surveille(e,()=>bulleTalentSur(e,x,{}));e.onclick=()=>basculeGenerique(x);e.oncontextmenu=v=>{v.preventDefault();fermerBulle();openTalent(catalog.talents.indexOf(x))};return e})));
  c.dataset.rarete=k;return c})));cocheBanque(null)}

/* ---------- v1.600 — Importer d'Amertume Active Online ----------
   Les deux sites partagent le stockage du navigateur : la partie d'AAO se lit dans sa base, jamais écrite (ouvrir une base absente la créerait : la
   création est annulée), avec les seules images que ses talents citent. reprendAAO (combat.js) fait le mélange. */
function litTalentsAAO(){return new Promise((ok,ko)=>{const q=indexedDB.open('aao_v1');let absente=false;q.onupgradeneeded=()=>{absente=true;q.transaction.abort()};q.onerror=()=>absente?ok(null):ko(q.error);
 q.onsuccess=async()=>{const base=q.result;try{if(!base.objectStoreNames.contains('state'))return ok(null);
   const lis=k=>new Promise((r,x)=>{const g=base.transaction('state').objectStore('state').get(k);g.onsuccess=()=>r(g.result);g.onerror=()=>x(g.error)}),s=await lis('session'),c=s&&s.catalog;if(!c||!Array.isArray(c.talents))return ok(null);
   const pris={talents:c.talents,planches:Array.isArray(c.planches)?c.planches:[]},refs=new Set(),table=new Map();refsLocales(pris,refs);
   for(const k of refs){const v=await lis(CLE_IMAGE+k);if(typeof v==='string')table.set(k,v)}
   reposeImages(pris,table);ok(pris)}catch(e){ko(e)}finally{base.close()}}})}
let aaoDlg=null;
async function importeAAO(){if(view!=='mj')return;let d;try{d=await litTalentsAAO()}catch(e){alert('La partie d’Amertume Active Online ne se lit pas : '+(e&&e.message||e));return}
 if(!d){alert('Aucune partie d’Amertume Active Online sur cet appareil : ouvrez-la d’abord dans ce navigateur.');return}
 if(!confirm('Reprendre d’Amertume Active Online les améliorations, les raretés, les niveaux et les bonus ? Vos talents gardent leurs textes et leurs coûts ; vos améliorations actuelles sont remplacées.'))return;
 try{await gardeAvantRetrait('copie:avant-aao')}catch(e){alert('Import annulé : '+(e&&e.message||e));return}
 const r=reprendAAO(catalog.talents,d.talents,t=>{const c=coutTalent(t);return !!c&&c.pa+c.pm>0});
 // Les planches d'icônes qu'AAO a de plus, si une amélioration reprise s'en sert.
 const logos=JSON.stringify(catalog.talents.map(t=>t.logo||''));d.planches.forEach(p=>{if(p&&p.fichier&&logos.includes(p.fichier+'#')&&!catalog.planches.some(x=>x&&x.fichier===p.fichier))catalog.planches.push(p)});
 normalizeCatalog(catalog);accordeArbres();accordeTalentsHeros();renderCatalogPages();render();scheduleSave();document.dispatchEvent(new Event('amertume-content-changed'));
 aaoDlg??=dialog('import-aao','Importé d’AAO','<div class="tal-ameliorations"></div>');const n=(x,un,des)=>x+' '+(x>1?des:un),relire=r.relire.map(talent).filter(Boolean);
 aaoDlg.querySelector('.tal-ameliorations').replaceChildren(talEl('p','',[n(r.ameliorations,'amélioration','améliorations'),n(r.generiques,'générique','génériques'),n(r.talents,'talent réglé','talents réglés')].join(' · ')+'.'),
  ...(r.ecartees?[talEl('p','tal-aide',n(r.ecartees,'amélioration absente d’AAO est sortie','améliorations absentes d’AAO sont sorties')+' des tirages.')]:[]),
  ...(r.sansTalent?[talEl('p','tal-aide',n(r.sansTalent,'amélioration laissée : son talent n’existe','améliorations laissées : leur talent n’existe')+' pas ici.')]:[]),
  talEl('section','',titreFilet('Textes à relire',talEl('b','',String(relire.length))),talEl('p','tal-aide',relire.length?'Ils parlent encore de secondes ou de recharge.':'Aucun ne parle de secondes.'),
   ...relire.map(x=>{const de=x.chemin&&talent(x.chemin.de),b=talEl('button','ico','✎');b.type='button';b.title='Modifier';b.setAttribute('aria-label','Modifier '+nomEnClair(x.name));b.onclick=()=>{aaoDlg.close();openTalent(catalog.talents.indexOf(x))};
    return talEl('div','ams-ligne',talRond(x),talEl('div','',talEl('b','',(de?nomEnClair(de.name)+' · ':'')+nomEnClair(x.name)),talTexte(x)),b)})));
 aaoDlg.showModal()}
$('talent-aao').onclick=importeAAO;
