/* v0.924 — L'onglet Règles. Tout ce qui vit dans le moteur s'y lit à chaque ouverture : les dés et leurs couleurs, les états et ce
   qu'ils font, les espèces et leurs bonus, les compétences, les classes, les types d'adversaires, les raretés. Le reste est écrit
   ici, à la main, et se met à jour avec chaque règle qui change. */
const reglesPage=document.createElement('main');reglesPage.id='regles-page';document.body.append(reglesPage);
// Un élément, sa classe, ses enfants : du texte, des nœuds, ou du HTML marqué par « { html } ».
function rgEl(tag,cls,...kids){const e=document.createElement(tag);if(cls)e.className=cls;
 kids.flat().forEach(k=>{if(k===null||k===undefined||k===false)return;if(typeof k==='object'&&!(k instanceof Node)&&'html' in k){const t=document.createElement('template');t.innerHTML=k.html;e.append(t.content)}else e.append(k)});return e}
const rgHtml=html=>({html});
// Un dé, à la couleur du jeu : sa face, ou son nom en bulle.
function rgDe(c,v){const s=document.createElement('span');s.className='j-de rg-de'+(typeof DARK_DIE!=='undefined'&&DARK_DIE.includes(c)?' dark':'');
 s.style.setProperty('--face',dieFace(c,v===undefined));s.textContent=v===undefined?'':v;s.title=(typeof types!=='undefined'&&types[c])||'';return s}
// Une carte teintée : un titre, un glyphe, et ce qu'elle explique.
function rgCarte(teinte,titre,...kids){const c=rgEl('div','rg-carte',titre?rgEl('h4','rg-carte-titre',titre):null,...kids);if(teinte)c.style.setProperty('--teinte',teinte);return c}
// Une ligne de calcul : des morceaux posés côte à côte, les dés en dés, les opérateurs en gros.
function rgCalcul(...morceaux){return rgEl('div','rg-calcul',...morceaux.map(m=>typeof m==='string'&&/^[+−×=÷→]$/.test(m)?rgEl('span','rg-op',m):typeof m==='string'?rgEl('span','rg-terme',m):m))}
function rgListe(items){return rgEl('ul','rg-liste',...items.map(x=>rgEl('li','',typeof x==='string'?rgHtml(x):x)))}
function rgSection(id,titre,teinte,intro,...kids){const s=rgEl('section','rg-section');s.id='rg-'+id;s.dataset.titre=titre;s.style.setProperty('--teinte',teinte);
 s.append(rgEl('div','accueil-titre',rgEl('h2','',titre),rgEl('i'),rgEl('small')));if(intro)s.append(rgEl('p','rg-intro',rgHtml(intro)));s.append(...kids);return s}
// Ce qu'un état fait, tel que la table le dit à son survol : un combattant fictif qui le porte une fois.
function rgEtatTexte(etat){if(typeof descriptionEtat!=='function')return '';try{return descriptionEtat({id:'',name:'',states:[etat],cumuls:{[etat]:1},bleed:1},etat)||''}catch(e){return ''}}
function rgEtats(){const l=(typeof STATES!=='undefined'?STATES:[]).filter(e=>e!=='Aucun');
 return rgEl('div','rg-etats',...l.map(e=>{const im=typeof imageEtat==='function'?imageEtat(e):null,teinte=(typeof COULEURS_ETATS!=='undefined'&&COULEURS_ETATS[e])||'#a2691f';
  const c=rgEl('div','rg-etat',rgEl('div','rg-etat-tete',im?rgEl('span','rg-etat-ic',im):null,rgEl('b','',e),
   typeof cumulable==='function'&&cumulable(e)?rgEl('span','rg-badge','cumulable'):null),rgEl('p','',rgHtml(REGLES_ETATS[e]||rgEtatTexte(e)||'—')));c.style.setProperty('--teinte',teinte);return c}))}
function rgEspeces(){const l=typeof ESPECES!=='undefined'?ESPECES:[];
 return rgEl('div','rg-especes',...l.map(e=>{const c=rgEl('div','rg-espece',rgEl('h4','',e.nom),
   e.description?rgEl('p','rg-espece-desc',e.description):null,typeof bonusEspeceEl==='function'?bonusEspeceEl(e):null,
   rgTalentsEspece(e));c.style.setProperty('--teinte',e.teinte||'#8a8474');return c}))}
function rgTalentsEspece(e){const l=(typeof catalog!=='undefined'&&Array.isArray(catalog.talents)?catalog.talents:[]).filter(t=>t&&t.espece===e.id&&(t.famille==='Espèces'||(typeof talentFamily==='function'&&talentFamily(t)==='Espèces')));
 if(!l.length)return null;const noms={act:'Action',abon:'Action bonus',mvt:'Mouvement',reac:'Réaction',pass:'Passif',mait:'Maîtrise'};
 return rgEl('ul','rg-talents',...l.map(t=>rgEl('li','t-'+(t.type||'pass'),rgEl('b','',t.name),rgEl('span','rg-type',noms[t.type]||'Passif'),rgEl('span','',' '+(t.effects||'')))))}
function rgCompetences(){const l=typeof COMPETENCES!=='undefined'?COMPETENCES:[];return rgEl('div','rg-puces',...l.map(n=>rgEl('span','rg-puce',n)))}
function rgClasses(){const l=(typeof catalog!=='undefined'&&Array.isArray(catalog.classes)?catalog.classes:[]).filter(k=>k&&k.name);
 if(!l.length)return rgEl('p','rg-note','Aucune classe au catalogue.');
 return rgEl('div','rg-classes',...l.map(k=>{const comps=(typeof COMPETENCES_CLASSE!=='undefined'&&COMPETENCES_CLASSE[k.name])||k.comps||[];
  const c=rgEl('div','rg-classe',rgEl('h4','',k.name),rgEl('p','',(k.pv?'PV de départ '+k.pv+'. ':'')+(comps.length?'Compétences : '+comps.join(', ')+'.':'')));c.style.setProperty('--teinte',k.tint||'#8a8474');return c}))}
function rgDes(){const l=typeof types!=='undefined'?types:[];return rgEl('div','rg-des',...l.map((n,c)=>rgEl('div','rg-de-ligne',rgDe(c),rgEl('div','',rgEl('b','',n),rgEl('p','',rgHtml(REGLES_DES[c]||''))))))}
/* Le sommaire : la section lue est sur la plaque d'or. Un clic y mène ; même trop près de la fin pour venir en haut, il garde la plaque. */
function rgSommaire(sections,contenu){const liens=sections.map(s=>{const a=rgEl('button','livre-ligne',s.dataset.titre);a.type='button';
  a.onclick=()=>{ouvre(a);s.scrollIntoView({block:'start'});pose=s;haute=s.getBoundingClientRect().top};return a});
 let pose=null,haute=0;const ouvre=a=>liens.forEach(x=>{x.classList.toggle('on',x===a);if(x===a)x.setAttribute('aria-current','true');else x.removeAttribute('aria-current')});
 contenu.onscroll=()=>{if(pose&&Math.abs(pose.getBoundingClientRect().top-haute)<2)return;pose=null;const vues=sections.filter(s=>!s.hidden),haut=contenu.getBoundingClientRect().top+80;
  const lue=vues.filter(s=>s.getBoundingClientRect().top<=haut).pop()||vues[0];ouvre(liens[sections.indexOf(lue)])};
 ouvre(liens[0]);return rgEl('nav','livre-liste',...liens)}
/* La recherche : une section dont le titre ou l'introduction porte le mot reste entière ; sinon, seules ses fiches qui le portent. */
function rgCherche(sections,liens,mot){const nu=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),q=nu(mot).trim(),a=n=>!!n&&nu(n.textContent).includes(q);
 sections.forEach((s,i)=>{const entiere=a(s.querySelector('h2'))||a(s.querySelector('.rg-intro'));
  s.querySelectorAll('.rg-carte,.rg-etat,.rg-de-ligne,.rg-espece,.rg-classe').forEach(c=>{c.hidden=!entiere&&!a(c)&&a(s)&&[...s.querySelectorAll('.rg-carte,.rg-etat,.rg-de-ligne,.rg-espece,.rg-classe')].some(a)});
  s.hidden=liens[i].hidden=!a(s)})}
// Le texte écrit à la main, section par section (regles-texte en bas de ce fichier).
const REGLES_DES={},REGLES_ETATS={};
/* v0.927 — Les noms d'états, en gras et à la couleur de leur icône, comme partout sur le site (TEINTE_ETAT_MOT). « Vie » reste la
   caractéristique. */
function rgColoreEtats(racine){if(typeof TEINTE_ETAT_MOT==='undefined')return;const noms=Object.keys(TEINTE_ETAT_MOT).filter(e=>e!=='Vie').sort((x,y)=>y.length-x.length);
 const rx=new RegExp('(^|[^\\p{L}])('+noms.map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?![\\p{L}])','gu');
 const w=document.createTreeWalker(racine,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement&&n.parentElement.closest('.livre-liste,h1,h2,h3')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
 const textes=[];while(w.nextNode())textes.push(w.currentNode);
 textes.forEach(t=>{const v=t.nodeValue;rx.lastIndex=0;if(!rx.test(v))return;rx.lastIndex=0;const f=document.createDocumentFragment();let fin=0,m;
  while((m=rx.exec(v))){const debut=m.index+m[1].length;f.append(v.slice(fin,debut));const b=document.createElement('b');b.textContent=m[2];b.style.color=TEINTE_ETAT_MOT[m[2]];f.append(b);fin=debut+m[2].length}
  f.append(v.slice(fin));t.replaceWith(f)})}
function renderRegles(){const p=reglesPage;p.className='livre';p.replaceChildren();
 const sections=REGLES_SECTIONS.map(f=>f()).filter(Boolean);sections.forEach((s,i)=>{s.querySelector('.accueil-titre small').textContent='§ '+(i+1)});
 const contenu=rgEl('div','livre-corps',...sections),liste=rgSommaire(sections,contenu),vide=rgEl('p','rg-intro','Aucune règle trouvée.');vide.hidden=true;contenu.append(vide);
 const champ=document.createElement('input');champ.type='search';champ.id='regles-recherche';champ.placeholder='Rechercher une règle…';champ.setAttribute('aria-label','Rechercher une règle');
 champ.oninput=()=>{rgCherche(sections,[...liste.children],champ.value);vide.hidden=sections.some(s=>!s.hidden);contenu.scrollTop=0;contenu.onscroll()};
 p.append(rgEl('div','livre-tete',rgEl('h1','','Règles d’Amertüme'),rgEl('div','livre-outils',champ)),rgEl('div','livre-cols deux',liste,contenu));rgColoreEtats(p)}
const REGLES_SECTIONS=[];
/* ———— Le texte des règles. À chaque règle qui change dans le moteur, la phrase qui la dit change ici, dans la même version. ———— */
Object.assign(REGLES_DES,{
 0:'Aucun effet particulier. Il passe la DEF si sa face la dépasse.',
 1:'Retiré avant tout calcul si sa face est celle d’un autre dé lancé : il ne compte alors ni pour l’échec, ni pour le critique, ni pour les dégâts.',
 2:'Passe <b>toujours</b> la DEF, sauf une DEF rouge ou noire.',
 3:'Sa valeur <b>double</b> si un autre dé gardé montre la même face (les dés de Plasma comptent).',
 4:'Ne frappe jamais : il sert aux <b>soins</b> (Vie, potions, repos…).',
 5:'Passe <b>toujours</b> la DEF, sauf une DEF noire. Ses 1 ne comptent pas pour l’échec.',
 6:'Sa valeur est multipliée par le numéro du tour, <b>×3 au plus</b>.',
 7:'Passe la DEF si sa face la dépasse, et inflige alors <b>Poison</b> de la valeur de sa face à la cible, en plus de ses dégâts. Ses 1 ne comptent pas pour l’échec.',
 8:'Lancé à chaque attaque d’un porteur de Faille : <b>tous les dés tombés sur sa face</b> sortent du compte. Il ne blesse jamais.'});
// Les états qui se cumulent se disent avec « n », le nombre de crans ; ceux que le survol ne décrit pas ont leur phrase.
Object.assign(REGLES_ETATS,{
 'Feu':'À chaque nouveau tour, subit <b>n dés noirs</b> de dégâts, sans DEF. Le Gel l’éteint.',
 'Foudre':'À chacun de ses déplacements, <b>1 dé bleu</b> de dégâts et Foudre à chaque combattant dont il traverse la zone de contact, alliés compris, sauf mur. Perd 1 cran par tour.',
 'Furie':'<b>+n</b> aux dégâts de ses coups.',
 'Rage':'<b>+n</b> aux dégâts de ses attaques au contact.',
 'Gel':'Mouvement <b>−n m</b> ; aucune attaque d’opportunité. Immobile si son mouvement tombe à 0. Le Feu l’éteint ; il tombe à la fin du combat.',
 'Poison':'Après chacune de ses Actions, subit <b>n</b> dégâts, sans dé ni DEF.',
 'Saignée':'Chaque coup qui le touche lui inflige <b>n</b> dégâts de plus.',
 'Corruption':'<b>+n</b> aux dégâts de ses coups, et <b>+n</b> aux coups qu’il reçoit. Tombe à la fin du combat.',
 'Gardé':'Sous la garde d’un Gardien : tant qu’il est debout et au contact, le Gardien prend la moitié des coups (tout, avec son amélioration).',
 'Coma':'À 0 PV : hors jeu. Un aventurier y perd 1 VIE ; il revient à lui à la fin du combat.',
 'Ciblage':'Un repère posé sur la cible : aucun effet automatique.',
 'Charme':'N’attaque pas celui qui l’a charmé. Tombe à la fin du combat.',
 'Tangible':'Les coups le blessent, même s’il est <b>Intangible</b> ou <b>Éthéré</b>. Posé par l’Eau de brume et le Sel bleu, pour 2 tours.',
 'Éthéré':'Ignore les <b>dégâts physiques</b> (dés Simples, Légers, Lourds, de Phase, de Poison ; opportunité, épines, terrains) et les <b>états physiques</b> (Au sol, Saignée, Poison, Entravé, Immobilisé). Les dés Mystiques et Mortels, le Plasma, le Feu, la Foudre et le Gel le blessent. Il <b>traverse</b> les zones et lignes de blocage, les portes et tous les socles, sans pouvoir finir son mouvement dessus. Les attaques physiques ne le <b>repoussent</b> pas (Poussée, Boutoir, Charge…) ; les cris et les orbes, si. Sels bleus, Onguent de lest, Élixir de seuil et Tangible le font ignorer. Les talents Hors d’atteinte et Éthéré le donnent.',
 'Immobilisé':'En combat, <b>ne se déplace plus</b>. <b>Se libérer</b> : 1 PM, test de <b>Force 1</b>. Une attaque, un talent, un piège ou un coffre peuvent l’infliger ; Enracinée le pose sur la créature qui s’enracine ; Enraciné le donne en permanence à son porteur, qui ne peut s’en libérer.',
 'Entravé':'Ne peut pas quitter le contact de celui qui l’enlace ou l’agrippe (Agripper : une Action, 1 Attaque au contact ; Enlacer : sur un critique, tous ses adversaires au combat, qui subissent aussi ses Dégâts en Nécrose). <b>Se libérer</b> : 1 PM, test de <b>Force</b> (réussites selon le talent). Tombe si celui qui l’enlace meurt.'});
const RG={act:'#4f7fb5',mvt:'#8a6440',reac:'#8b6bb5',pass:'#8a8474',crit:'#b5525a',ame:'#5e9a5b',mait:'#c99a3c',bonus:'#2a9d8f',accent:'#9c631c',vert:'#3d7a5b',rouge:'#a4442f'};
const rgN=(v,d)=>typeof v!=='undefined'?v:d;
REGLES_SECTIONS.push(
 // 1. L'essentiel.
 ()=>rgSection('bases','L’essentiel',RG.accent,'Amertüme se joue sur une carte, au tour par tour en combat et librement en exploration. Chaque combattant a des <b>points</b> à dépenser à chaque tour, lance des <b>dés de couleur</b> pour frapper, et encaisse ce qui passe sa <b>DEF</b>.',
  rgEl('div','rg-grille',
   rgCarte(RG.act,'Points d’Action',rgEl('p','',rgHtml('Attaquer, jouer un talent d’Action, faire un test en combat. <b>1</b> par tour par défaut, <b>'+rgN(typeof POINTS_MAX!=='undefined'&&POINTS_MAX.action,4)+'</b> au plus.'))),
   rgCarte(RG.mvt,'Points de Mouvement',rgEl('p','',rgHtml('Un point achète <b>'+rgN(typeof DISTANCE_MOUVEMENT!=='undefined'&&DISTANCE_MOUVEMENT,9)+' m</b> (ou la Vitesse de l’espèce). <b>'+rgN(typeof POINTS_MAX!=='undefined'&&POINTS_MAX.mouvement,3)+'</b> au plus. En combat, la <b>zone de contact</b> du départ du tour est gratuite : on y bouge à volonté sans dépenser de point ; en franchir la limite dépense le point, et ses mètres se comptent depuis cette limite. Le mouvement épuisé, on s’ajuste encore dans la zone de contact de là où l’on s’est arrêté. Un socle reposé à moins d’un tiers de socle de son départ n’a pas bougé : rien n’est dépensé.'))),
   rgCarte(RG.pass,'Le mètre',rgEl('p','',rgHtml('<b>1 m</b> = le diamètre d’un socle moyen, de centre à centre. Socles : Petit ×0,7, Moyen ×1, Grand ×1,5, Énorme ×2.'))),
   rgCarte(RG.rouge,'La zone de contact',rgEl('p','',rgHtml('Un disque de <b>1,5 socle</b> autour du combattant : on y frappe au contact, on y subit l’opportunité en le quittant.'))))),
 // 2. Les dés.
 ()=>rgSection('des','Les dés',RG.act,'Tous les dés sont des d6. Leur <b>couleur</b> dit ce qu’ils font. Une arme compte au plus <b>12 dés</b> de chaque couleur.',rgDes()),
 // 3. L'attaque.
 ()=>rgSection('attaque','Résoudre une attaque',RG.rouge,'On lance la réserve des armes — un aventurier frappe de <b>toutes ses armes équipées</b> à la fois, un seul bouton d’Attaque, tous leurs dés : au contact s’il tient une arme de contact, sinon à distance —, puis on lit les dés dans cet ordre.',
  rgEl('div','rg-grille',
   rgCarte(RG.pass,'1. Les dés Légers doublés',rgEl('p','','Un dé Léger qui a la face d’un autre dé s’en va.')),
   rgCarte(RG.rouge,'2. Échec',rgEl('p','',rgHtml('<b>Deux 1</b> ou plus (hors dés Mortels et violets) : <b>échec</b>, rien ne porte.')),rgCalcul(rgDe(0,1),rgDe(2,1),'→','Échec')),
   rgCarte(RG.mait,'3. Critique',rgEl('p','',rgHtml('<b>Deux 6</b> ou plus : <b>critique</b>. On ajoute un dé de la première couleur de la réserve, et encore un tant qu’il fait 6.')),rgCalcul(rgDe(2,6),rgDe(0,6),'+',rgDe(2),'→','Critique')),
   rgCarte(RG.crit,'4. Faille',rgEl('p','','Si l’attaquant porte Faille, le dé rose écarte tous les dés de sa face.')),
   // v2.001 : sous Combat v2, la DEF se lance (voir la section Combat v2).
   typeof combatV2!=='undefined'&&combatV2?rgCarte(RG.pass,'5. DEF (Combat v2)',rgEl('p','',rgHtml('La DEF n’écarte plus de dé : tous comptent. La cible lance ensuite ses <b>dés de DEF</b> et en ôte la somme, plus son <b>Blocage</b>, aux dégâts.'))):
   rgCarte(RG.pass,'5. DEF',rgEl('p','',rgHtml('Un dé ne compte que si sa face <b>dépasse la DEF</b> (0 à '+rgN(typeof DEF_MAX!=='undefined'&&DEF_MAX,6)+'). Un <b>6</b> passe <b>toujours</b> et inflige ses 6 dégâts, même contre DEF 6. Le Lourd et le Mortel passent toujours, mais une <b>DEF rouge</b> écarte aussi les Lourds, et une <b>DEF noire</b> les Lourds et les Mortels. La couleur la plus forte de ce qu’on porte l’emporte.'))),
   rgCarte(RG.vert,'6. Total',rgEl('p','',rgHtml('Somme des dés qui passent (Mystique doublé, Phase multiplié). Si <b>au moins un dé passe</b>, on ajoute le <b>bonus de Dégâts</b> et la <b>Saignée</b> de la cible.')))),
  rgEl('h3','','Exemple'),
  rgCalcul(rgDe(0,5),rgDe(2,2),rgDe(3,4),rgDe(3,4),'→','DEF 3'),
  rgCalcul('5','+','2 (Lourd)','+','8 (Mystiques doublés)','+','Dégâts +2','=','17'),
  rgEl('p','rg-note','Le Lourd passe malgré sa face de 2 ; les deux Mystiques montrent la même face et doublent.'),
  rgEl('h3','','Après les dés'),
  rgListe(['<b>Portée</b> : au contact, la cible est dans la zone de contact, sans mur. À distance, il faut une ligne de vue ; les murs et les combattants de l’autre camp la coupent ; aucune portée maximale. Un talent à rayon, comme Hurlement, ne touche que ceux qu’aucun mur, porte fermée ni blocage ne sépare du porteur.',
   '<b>Ajouts</b> si le coup porte : Corruption (crans des deux), Maléfice +1d6, Dominateur, Assaut Sauvage, Plasma.',
   '<b>Péril</b> : sous son seuil de PV, les dégâts doublent ou sont divisés par deux.',
   '<b>Ordre d’encaissement</b> : Blindage (tout le coup) → Gardien, Rempart, Garde rapprochée → Armure → PV.',
   '<b>États de l’arme</b> : ils ne se posent que si des PV sont partis et que la cible est encore debout.',
   '<b>Débordement</b> : l’excédent sur une cible tombée frappe le prochain adversaire à portée.',
   '<b>Coût</b> : 1 PA ; une munition par tir.'])),
 // 4. Les dégâts.
 ()=>rgSection('degats','Dégâts et défense',RG.crit,'Le bonus de Dégâts s’ajoute à chaque coup qui porte.',
  rgCalcul('Dégâts de la fiche','+','talents et équipement','+','Furie','+','Rage (contact)','=','bonus'),
  rgListe(['<b>Affaibli</b> : aucun bonus de Dégâts.','<b>Meute</b> : le bonus double.','<b>DEF</b> d’un aventurier : la somme des DEF de ses armures et de son bouclier. <b>Au sol</b> : DEF 0 contre les coups.',
   '<b>Opportunité</b> : quitter la zone de contact d’un adversaire fait subir ses Dégâts, sans dé ni DEF, une fois par adversaire et par tour — sauf si un autre combattant de votre camp reste à son contact : il vous couvre. Tirer ou lancer un sort au contact la fait toujours subir. Un adversaire Gelé, Au sol ou à 0 Dégâts n’en fait pas.'])),
 // 5. Tests.
 ()=>rgSection('tests','Tests de compétence',RG.vert,'On lance <b>autant de dés que la valeur</b> de la compétence. <b>Chaque 4+ est une réussite</b> ; <b>chaque 6</b> fait lancer un dé de plus.',
  rgCalcul('Valeur','=','1','+','points','+','classe','+','espèce','+','talents et objets'),
  rgCalcul(rgDe(0,6),rgDe(0,4),rgDe(0,2),'+',rgDe(0,5),'→','3 réussites'),
  rgCompetences(),
  rgListe(['<b>Perception</b> : fouiller, détecter un piège, un coffre caché, un passage secret.','<b>Ruse</b> : crocheter, déverrouiller, désamorcer, devenir discret.','<b>Technique</b> : déverrouiller un coffre, désamorcer.',
   '<b>Force</b> : désamorcer un piège. <b>Agilité</b> : éviter ou enjamber un piège.','<b>Savoir</b> : Analyser un adversaire.','<b>Mysticisme</b>, <b>Robustesse</b> : tests du MJ.',
   'En combat, un test coûte <b>1 Action</b>. Hors combat, on ne refait pas le même test au même endroit.'])),
 // 6. Le tour de combat.
 ()=>rgSection('combat','Le tour de combat',RG.act,'Le combat commence quand la troupe voit un adversaire, ou à la main du MJ, et finit quand plus aucun adversaire n’est debout.',
  (()=>{const t=rgEl('table','rg-table');t.innerHTML='<tr><th>Geste</th><th>Coût</th></tr>'+[['Attaque','1 PA'],['Talent d’Action','1 PA (0 s’il est gratuit)'],['Talent de Mouvement','1 PM'],['Test de compétence','1 PA'],['Ouvrir un coffre','1 PA'],['Ouvrir ou fermer une porte','Action bonus, 1 fois par tour'],['Analyser','1 PM'],['Se relever','1 PM'],['Se réveiller','1 PA'],['Échanger un objet, changer d’armes','1 PM'],['Poser une lumière','1 PM']].map(([g,c])=>'<tr><td>'+g+'</td><td><b>'+c+'</b></td></tr>').join('');return t})(),
  rgListe(['Le combat vaut pour <b>toute la table</b> : dès qu’un adversaire révélé est debout, il commence pour tous ; hors combat, une attaque ou un talent offensif contre lui le déclenche d’abord. Il finit pour tous quand le dernier tombe.','Au début d’un combat, les déplacements des joueurs <b>gèlent 3 secondes</b>, puis reprennent d’eux-mêmes ; les adversaires attendent aussi. Le MJ peut toujours figer les socles des joueurs avec le cadenas de la carte.',
   // v1.413 : les adversaires menés par l'IA — les lignes ne paraissent que si ia-tour.js est chargé.
   ...(typeof triaTourne==='function'?['<b>Adversaires menés par l’IA</b> (option du MJ, bouton 🤖 de la carte, pour un combat lancé à la main) : les aventuriers jouent d’abord ; quand plus aucun aventurier debout n’a de <b>PA</b> — ou quand le MJ clique « Tour suivant » —, les adversaires révélés jouent seuls, chacun selon son <b>Focus</b> et sa <b>Priorité d’action</b>, réglés sur sa fiche ; puis le <b>tour suivant</b> part de lui-même. Les règles du tour ne changent pas.','<b>Aventuriers menés par l’IA</b> (bouton 👥, l’option allumée) : l’IA joue aussi les aventuriers, <b>sauf celui que le MJ a sélectionné</b>, qui reste dans sa main.']:[]),
   'Une <b>Action bonus</b> ou une <b>Réaction</b> se joue <b>une fois par tour</b> ; une <b>Action</b> ou un <b>Mouvement</b>, sans limite. Le MJ peut régler une autre limite à chacun : aucune, une fois par tour, par combat, entre deux repos courts ou longs — elle s’écrit dans sa bulle (sauf les Orbes).','Les <b>actions bonus</b> (talents d’Action gratuits) ont leur rond turquoise.',
   '<b>Mouvement</b> : fractionnable dans le tour. <b>Terrain difficile</b> : chaque mètre en coûte deux. <b>Impraticable</b> : bloque comme un mur.',
   'Un <b>corps à terre</b> (mort ou dans le coma), allié ou adversaire, ne barre rien : on peut finir son mouvement sur son token.',
   '<b>Ajustement</b> : mouvement épuisé, on bouge encore sans sortir de la zone de contact où l’on s’est arrêté.',
   '<b>PA et PM Bonus</b> (gagnés par un talent) : ils se dépensent après les points du tour et ne disparaissent pas à la fin du tour, seulement une fois dépensés ; un nouveau combat les efface. Un halo vert les signale dans la colonne des combattants.',
   '<b>Tour suivant</b> : le Feu brûle, la Foudre perd un cran, Surpris tombe, les points et les talents joués reviennent.',
   '<b>Début</b> : les états de chacun sont levés (sauf ceux d’un piège récent). Les talents de début de combat se jouent quand on veut pendant le premier tour des aventuriers, ceux de début de tour pendant chaque tour : ils se ferment dès qu’un adversaire dépense un PA ou un PM. Un bouton au-dessus du token les rappelle.',
   '<b>Muraille</b> : Immobilisé et DEF +1 jusqu’à la fin du tour, où Immobilisé tombe tout seul. <b>Meneur</b> peut donner « + Niveau » : le niveau du porteur.',
   '<b>Intervention</b> : seulement pour l’allié Gardé du porteur.',
   '<b>PNJ neutre</b> : il ne se frappe pas et ne frappe pas — ni attaque, ni talent, ni Charge. Le MJ le passe Allié ou Adverse d’un clic sur son socle, ou par le bouton de sa fiche.',
   '<b>Carte PvP</b> : chaque aventurier y est neutre, ennemi de tous — des autres aventuriers comme des adversaires, qui peuvent attaquer n’importe lequel ; aucune XP n’y est gagnée.',
   '<b>Inspiration</b> (Mystique, Action, en combat) : test de Mysticisme ; un Orbe de plus ce tour par réussite — non lancé, il se perd à la fin du tour, sauf Thésaurisation. Améliorée : Action bonus ; +1 réussite automatique ; Rage 1 par réussite.',
   '<b>Main Secourable</b> (Action bonus) : un allié au contact du porteur et d’un adversaire passe derrière le porteur, sans dégâts d’opportunité.',
   '<b>Déluge</b> (Mystique) : tous les orbes restants en un seul jet. Améliorations : + bonus de Dégâts ; les mêmes dégâts à tous les adversaires au contact de la cible ; Déluge devient une Action bonus.',
   '<b>Frappe Furieuse</b> (Destructeur) : une Attaque, puis 1 Rage. Améliorations : +1 Rage par adversaire au contact ; Saignée.',
   '<b>Rage Infinie</b> (amélioration de Rage) : tous les gains de Rage sont doublés. <b>Double Attaque</b> (aventurier ou adversaire) : l’Attaque, au contact comme à distance, touche la cible désignée et, pour compléter, un autre adversaire au contact du porteur ; chacun a son propre jet. <b>Double Attaque — Alliés</b> : les alliés au contact du porteur ont sa Double Attaque.',
   '<b>Mur d’élément</b> (Mystique) : chaque segment mesure au plus la valeur de <b>Mysticisme</b> du porteur, en mètres.',
   '<b>Lame Empoisonnée</b> (Ombrelame, Action ; Attaque Empoisonnée et Lame empoisonnée ne font plus qu’un) : une attaque <b>au contact</b> seulement, avec 1 dé violet en plus. Améliorations : Venin, des dés violets en plus ; Poison renforcé, Poison 2 (3 au palier 2) en plus sur un coup qui porte ; Poison au contact, le Poison des dés violets gagne un adversaire au contact ; Poison Mortel, dégâts doublés contre un adversaire qui a déjà Poison 3 ou plus.',
   '<b>Coupure d’Adieu</b> (amélioration d’Insaisissable) : Coupure à l’adversaire dont le porteur quitte le contact, seulement s’il a commencé son mouvement à son contact (ou s’il en est repoussé) ; une fois par tour et par adversaire.',
   '<b>Repli</b> (Ombrelame, Réaction) : après les dégâts d’une attaque au contact, 1 PM. Améliorations : contre les attaques à distance aussi ; un allié au contact de l’adversaire l’attaque gratuitement ; 1 dé violet de dégâts à l’adversaire.',
   '<b>Lancer de Dagues</b> (Ombrelame, Action bonus) : une Dague de Lancer de l’inventaire sur un adversaire à distance, comme une attaque à distance (opportunité au contact) ; <b>50 %</b> de chance de récupérer la dague. Amélioration : 1 dé violet à la place des dés de la dague.',
   '<b>Pistolet à Rivet</b> (Mécaniste, Action bonus) : 3 dés d’Os à distance, plus le Plasma posé. Améliorations : Foudre ; 1 dé de Plasma rechargé s’il inflige des dégâts. <b>Diagnostic</b> (Action bonus) : 1 Information sur un adversaire visible, comme 1 réussite d’Analyse. Améliorations : 2 Informations ; 1 dé rouge et Foudre à la cible. <b>Armure Prototype</b> (Passif) : DEF +1 par Plasma tenu. Améliorations : +2 Dégâts par Plasma ; 1 dé vert de soin par Plasma à la fin du tour.',
   '<b>Arcaniste</b> — <b>Grimoire Arcanique</b> (Maîtrise) : 3 emplacements de sorts. Hors combat, un sort s’y inscrit en 3 secondes et prend place dans la barre de talents ; seuls les sorts inscrits s’y montrent. Un sort coûte 1 PA ; lancé en combat, il s’évapore jusqu’à la fin du combat, puis revient. <b>Arcaniste</b> (Passif) : chaque dé Bleu qui fait un double avec un autre dé donne 1 Arcane (Bleu 4 + Blanc 4 : 1 ; Bleu 4 + Bleu 4 : 2). Les Arcanes s’accumulent d’un combat à l’autre ; un clic sur un Arcane l’arme : chaque Arcane armé ajoute 1 dé Bleu au prochain sort lancé, puis se dépense. <b>Trait Arcanique</b> (Action) : 1 dé Bleu + 1 dé Blanc à un adversaire à distance ; amélioré, 1 dé Rouge à la place du dé Blanc. <b>Faille Permanente</b> (Passif) : un coup dont un dé Bleu inflige des dégâts inflige aussi Faille. <b>Forcer la Trame</b> (Sort) : 1 dé Bleu, + 1 dé Bleu par allié au contact de la cible ; si le sort tue la cible, il se recharge.',
   '<b>Cellule à Plasma — Régénération</b> (Mécaniste) : 1 dé de Plasma revient au début de chaque tour. <b>Clé à Molette — Action bonus</b> : la Clé à Molette devient une Action bonus, une fois par tour.',
   '<b>Cri de Guerre</b> (Destructeur, Action bonus, une fois par combat) : un adversaire au contact est repoussé et subit les dégâts d’opportunité du porteur. Améliorations : tous les adversaires au contact ; les alliés au contact gagnent la moitié de sa Rage (arrondie à l’inférieur).',
   '<b>Corps de Feu</b> (Mystique, Passif) : jamais Feu ; les adversaires qui arrivent au contact subissent FEU. Améliorations : ceux qui attaquent au contact subissent FEU ; la DEF des adversaires avec Feu est ignorée.',
   '<b>Attisement</b> (Mystique, Action bonus) : un adversaire visible avec Feu subit FEU 1. Améliorations : FEU 1d6 à la place ; il subit ensuite aussitôt les dégâts de son Feu.',
   '<b>Bouclier de Feu</b> (Mystique, Réaction) : contre l’Attaque ou l’orbe d’un adversaire. 1 Orbe consommé (sans orbe restant, le tour suivant commence avec −1 Orbe) ; ses dés bleus réduisent d’autant les dégâts subis. Le choix se fait avant les dégâts d’une Attaque ou d’un orbe adverse ; ni les talents ni les opportunités ne l’ouvrent. L’adversaire au contact subit FEU 1. Améliorations : nombre d’Orbes au choix ; l’attaquant subit aussi leurs dégâts ; +1 PM Bonus.',
   '<b>Carapace</b> : chaque combat commence avec Endurance × Armure (× 2, améliorée) ; l’allié Gardé peut la recevoir aussi.',
   '<b>Solidité</b> (v2.010) : chaque combat commence avec un bonus d’Armure égal à l’ENDU (ENDU 8 : Armure 8) ; améliorations : l’allié Gardé reçoit aussi ce bonus ; l’Armure de Solidité est doublée (ENDU 8 : Armure 16). Elle ne fait plus bloquer de dés à la DEF.',
   '<b>Mouvement forcé</b> (Provocation…) : jamais plus loin que le mouvement du provoqué, ses PM compris ; trop loin, il fait ce mouvement vers le porteur, puis s’arrête. Immobilisé, il ne bouge pas.',
   '<b>Fin</b> : tous les états tombent (sauf Coma et ceux d’une pièce portée), l’Armure aussi ; le repos court redevient possible.'])),
 // 7. Les états.
 ()=>rgSection('etats','Les états',RG.reac,'<b>n</b> est le nombre de crans d’un état <b>cumulable</b> : chaque nouvelle fois en ajoute un. Les autres se posent une fois. L’<b>Onde</b> absorbe le prochain état ; <b>Feu et Gel</b> s’annulent.',
  rgEtats(),
  rgEl('div','rg-grille',
   // v1.099 : l'Armure avec son icône, celle de {armure}.
   (c=>{const h=c.querySelector('.rg-carte-titre'),ic=typeof iconeArmure==='function'?iconeArmure():null;if(h&&ic){ic.classList.add('rg-armure-ic');h.prepend(ic,' ')}return c})(rgCarte(RG.pass,'Armure',rgEl('p','','Des points pris après le Blindage et avant les PV. Tombe à la fin du combat, et au Soin du MJ, avec la Nécrose.'))),
   rgCarte(RG.mait,'Radiance',rgEl('p','','Le surplus d’un soin radiant monte les PV max. Perdue à la Nécrose, au Poison, au repos et à la fin du combat.')))),
 // 8. Les aventuriers.
 ()=>rgSection('aventuriers','Les aventuriers',RG.vert,'Un aventurier a sa VIE, son Endurance, ses Dégâts, ses PV et ses compétences.',
  rgCalcul('PV max','=','VIE','×','Endurance','+','PV de classe','+','bonus','−','Nécrose','+','Radiance'),
  rgEl('div','rg-grille',
   rgCarte(RG.act,'Création',rgListe(['Identité, Espèce, Classe, Caractéristiques, Compétences, Équipement, Illustration, Récapitulatif.','En ligne, <b>un aventurier par compte</b> ; chaque <b>Fragment d’Âme</b> donné par le MJ en ouvre un de plus.','<b>3 points</b> : +2 Endurance, +1 VIE ou +1 Dégâts chacun.','<b>3 points</b> de compétence, +2 au plus dans une même.','Départ : VIE 3, Endurance 2, 100 XP, 10 Rations, 10d6 or.'])),
   rgCarte(RG.rouge,'Coma et mort',rgListe(['À 0 PV : <b>Coma</b>. En combat, l’aventurier perd <b>1 VIE</b> pour de bon.','<b>VIE à 0</b> : mort ; seul le MJ ressuscite, VIE et PV au maximum.','Fin du combat : le comateux revient avec <b>1d6 + Endurance</b> PV, au prix d’un repos court.','À 0 PV sous Nécrose : mort.'])),
   rgCarte(RG.vert,'Repos court',rgListe(['<b>1d6 + Endurance</b> PV.','Lève les états (sauf Blindage), la Nécrose ; la Radiance se perd.','Rend les charges « par repos court ».','Autant que son <b>niveau</b> entre deux repos longs — le compte ne revient qu’au repos long —, un seul entre deux combats.','À PV pleins, sans état à lever, le repos court ne sert à rien. Les talents d’un aventurier sont figés <b>pendant un combat</b> seulement : sa fin les rouvre.'])),
   rgCarte(RG.mait,'Repos long',rgListe(['Par le MJ, hors combat.','VIE et PV au maximum, repos courts et charges rendus, états et Nécrose levés.'])),
   rgCarte(RG.accent,'XP et Marques',rgListe(['Chaque aventurier présent gagne l’<b>XP entière</b> d’un adversaire vaincu.','Un adversaire que le MJ retire avec <b>Suppr</b> ne donne ni XP ni butin ; ceux que le crâne retire, si.','Un aventurier commence au niveau <b>1</b>, à 0 XP ; le niveau maximum est <b>'+NIVEAU_MAX+'</b>. Chaque niveau gagné donne un <b>tirage</b> de talents et une <b>Marque</b>. Les Marques ne paient plus que les talents de <b>métier</b>.','Une <b>Marque</b> trouvée en trésor se change aussitôt en <b>100 XP</b>.'])))),
 // 9. Les espèces.
 ()=>rgSection('especes','Les espèces',RG.mait,'Chaque espèce donne ses bonus pour toujours, sa Vitesse, et ses Talents d’Espèce.',rgEspeces()),
 // 10. Les classes.
 ()=>rgSection('classes','Les classes',RG.accent,'Chaque classe donne ses PV de départ, +1 à trois compétences, et ses talents, qui sortent aux tirages.',rgClasses()),
 // 11. Les talents.
 ()=>rgSection('talents','Les talents',RG.ame,'Un aventurier commence avec <b>trois talents</b> : la Maîtrise et l’Action offertes par sa classe, et un troisième choisi à sa création. Puis chaque niveau révèle <b>quatre cartes</b> : il en garde <b>deux</b>, les autres sont écartées. Les talents se gèrent dans l’onglet Talents de sa fiche.',
  rgEl('div','rg-puces',...[['Maîtrise','mait'],['Action','act'],['Action bonus','bonus'],['Mouvement','mvt'],['Réaction','reac'],['Passif','pass'],['Critique','crit'],['Amélioration','ame']].map(([n,k])=>{const s=rgEl('span','rg-puce',n);s.style.setProperty('--teinte',RG[k]);return s})),
  rgListe(['<b>Tirage</b> : chaque carte est, une fois sur deux, un <b>nouveau talent</b> (60 % de sa classe, 40 % Génériques), sinon une <b>amélioration</b> d’un talent qu’il tient : Normale 40 %, Peu commune 30 %, Rare 20 %, Épique 10 %. Un genre épuisé laisse sa part aux autres. Certains talents et améliorations n’apparaissent qu’à partir du niveau 10, 20 ou plus.',
   '<b>Raretés</b> : <b>Normal</b>, un nouveau talent. <b>Peu commun</b>, une amélioration mineure (dégâts, dé, état). <b>Rare</b>, un bonus important. <b>Épique</b>, le talent change de comportement.',
   '<b>Améliorations génériques</b> : elles vont à n’importe quel talent et ne valent que pour lui. Des Dégâts en plus (+1 Normal, +2 Peu commun, +5 Rare, +10 Épique) ; un dé en plus (Blanc ; Rouge ou Bleu ; Noir) ; un coût réduit de <b>1 PA</b>, sinon de <b>1 PM</b> (Épique) ; un état infligé à chaque cible blessée (Feu, Gel, Foudre, Poison, Saignée ; Rare : Aveugle, Au sol, Nécrose, Corruption). Dégâts, dé et état ne jouent que sur un talent qui frappe. Dégâts, dés et états qui s’empilent (Feu, Gel, Foudre, Poison, Saignée, Corruption) se prennent <b>autant de fois qu’ils sortent</b> et s’additionnent : +2 Dégâts deux fois, +4 Dégâts ; Feu deux fois, Feu 2. Un coût réduit, Aveugle, Au sol et Nécrose ne se prennent qu’une fois.',
   '<b>Attaque</b> : un talent Générique que chaque combattant a d’office, hors de la rosace. Ses améliorations sortent aux tirages comme les autres et ne valent que pour elle, pas pour les talents qui font une Attaque. Elle coûte toujours <b>1 PA</b> : pas de coût réduit pour elle.',
   '<b>Bonus de carte</b> : une carte prise donne aussi, pour toujours, +2 Endurance, +1 VIE, +1 à une compétence, +1 Dégâts ou des PV (le double du niveau du tirage) ; un au hasard, à moins que le MJ n’en ait choisi.',
   '<b>Rosace</b> : dix emplacements autour de l’Attaque. Une Maîtrise, une Action, un Mouvement, une Action bonus ou une Réaction ne se joue que posée dans la rosace, qui se change hors combat. Les Passifs et les améliorations agissent toujours. Les talents de métier et les sorts du Grimoire n’y prennent pas de place.',
   '<b>MJ</b> : Revoir Tirages, Relancer Tirage et Choisir Tirage. Changer de classe refait tous les tirages.',
   '<b>Action</b> : 1 PA. <b>Action bonus</b> : aucun coût, une fois par tour chacune ; on peut en jouer plusieurs. Certaines ne reviennent qu’au combat suivant ou après un repos court ou long : leur limite s’écrit sous leur nom. <b>Mouvement</b> : 1 PM. Le MJ peut régler le coût de 0 à 9.','<b>Réaction</b> : une fenêtre <b>Activer / Laisser</b> de 10 s s’ouvre quand elle se déclenche.',
   'Une fois par tour en combat ; certaines, une fois entre deux repos courts ou une fois par combat.','<b>À 50% des PV</b> : un talent qui porte ce déclencheur, écrit sous son nom, ne joue que lorsque son porteur est à la moitié de ses PV ou moins.','Les bonus ajoutent PV, Endurance, VIE, DEF, Dégâts, un orbe, des mètres à chaque mouvement, de l’Armure ou un état au début de chaque combat (un état qui se cumule, autant de crans), un état infligé au début de chaque combat à l’adversaire le plus proche en vue (Feu, Poison…), ou une compétence. Ils viennent des cartes de tirage, de la création, de l’espèce et de l’équipement.','Un <b>métier</b> choisi sur la fiche — Alchimiste, Forgeron, Tanneur, Mineur, Herboriste, Arcaniste… —, a son propre arbre : son talent initial est tenu d’office, les autres s’achètent en Marques. Avec <b>Talents libres</b> (« Groupe », à la page Aventuriers), chaque joueur les rend et les rachète quand il veut.'])),
 // 12. Les adversaires.
 ()=>rgSection('adversaires','Les adversaires',RG.rouge,'Un adversaire a ses PV, sa DEF, ses Dégâts, ses attaques, sa Vitesse et son XP.',
  rgEl('div','rg-puces',...Object.values(typeof TYPE_NOMS!=='undefined'?TYPE_NOMS:{}).map(n=>rgEl('span','rg-puce',n))),
  rgListe(['<b>Niveau</b>, de 1 à '+NIVEAU_MAX+' : sa fiche du Bestiaire vaut au <b>niveau 1</b>. Chaque niveau de plus ajoute <b>10 % au niveau précédent</b> à ses <b>PV</b>, ses <b>Dégâts</b> et son <b>XP</b>, arrondis au plus proche : × 2,4 au niveau 10, × 6 au 20, × 16 au 30, × 41 au 40, × 107 au 50. Sa <b>DEF</b> monte de 10 % de sa fiche par niveau, plafonnée à '+DEF_MAX+'.',
   '<b>La couleur de sa DEF</b> : s’il a de la DEF, elle devient rouge puis noire : un Boss ou un Solitaire aux niveaux 15 et 35, une Élite aux 20 et 40, les autres aux 25 et 45. Une couleur plus forte de sa fiche ou de ses pièces reste.',
   '<b>Ses dés</b> : <b>1 dé de plus tous les 5 niveaux</b> à chaque attaque (+ 4 au niveau 20, + 10 au 50) : blancs aux niveaux 5 et 10, bleus aux 15 et 20, rouges aux 25, 30 et 35, noirs aux 40, 45 et 50. La somme de ses dés qui passent la DEF monte aussi de 10 % par niveau : au niveau 6, 12 aux dés en font 18.',
   '<b>Son équipement</b> : chaque arme et chaque armure de sa fiche devient <b>Inhabituelle au niveau 10</b> (1 affixe), <b>Rare au 20</b> (2), <b>Épique au 40</b> (3), <b>Légendaire au 50</b> (4, dont un affixe de classe ; s’il n’en existe pas pour elle, elle reste Épique). Les affixes se tirent pour chaque exemplaire, et la pièce tombe telle quelle dans son butin. Une pièce déjà rare au catalogue ne change pas. Le MJ règle le niveau au clic droit sur l’adversaire, dans sa fiche du Bestiaire avant de le poser, ou dans l’éditeur de carte.',
   '<b>Type</b> : il règle l’ordre des cibles (Standard d’abord, Boss en dernier), la Garde rapprochée (Standards) et le butin forgé : 15, 25, 40, 50 % de chances.',
   '<b>Nature</b> : vivant, mort-vivant ou mécanique ; certains talents en dépendent.',
   '<b>Pièce de la Chambre forte</b> : chaque adversaire posé d’un même modèle la porte et s’en sert, mais seul le premier peut la lâcher en butin : elle reste unique pour la troupe.',
   '<b>Intangible</b> (talent) : spectres, ectoplasmes, arcaniques. Les coups et les sorts ne lui font <b>aucun dégât</b>, à moins qu’il ne soit <b>Tangible</b>, ou que l’Onguent de lest (coups d’arme) ou l’Élixir de seuil (coups et sorts) ne le percent, jusqu’à la fin du combat. Il ne franchit pas un seuil de Sel bleu.',
   '<b>Toucher Glacial</b> (talent d’adversaire) : ses <b>critiques</b> qui touchent infligent <b>x d6 crans de Gel</b>, au contact comme à distance, même sans PV perdus.',
   '<b>Hors d’atteinte</b> et <b>Éthéré</b> (talents) : le porteur est <b>Éthéré</b> tant qu’il porte le talent. <b>Éthéré</b> (état) : il ignore les <b>dégâts physiques</b> — dés Simples, Légers, Lourds, de Phase et de Poison, dégâts d’opportunité, épines, terrains — et les <b>états physiques</b> (Au sol, Saignée, Poison, Entravé, Immobilisé), et il traverse murs, portes et socles sans s’y arrêter ; les dés <b>Mystiques</b> et <b>Mortels</b>, le <b>Plasma</b>, le <b>Feu</b>, la <b>Foudre</b> et le <b>Gel</b> le blessent normalement. Un coup qui ne passe la DEF qu’avec des dés physiques ne blesse pas, mais pose ses états non physiques ; avec un dé non physique qui passe, le bonus de Dégâts s’ajoute. Les <b>Sels bleus</b>, l’<b>Onguent de lest</b>, l’<b>Élixir de seuil</b> et l’état <b>Tangible</b> font ignorer Éthéré : le coup frappe comme contre n’importe qui. <b>Hantise du sel</b> : un Sel bleu lui fait 2 dés rouges et le rend Tangible jusqu’à la fin du tour suivant. Tangible posé par une attaque (Ancrer) tient jusqu’à la fin du tour ; une attaque qui rend Tangible le blesse elle-même.',
   '<b>Attaques d’adversaire</b> : « (P1) » ou « (P2) » au nom, elle ne sert qu’en phase 1 ou 2 ; « 1 tour sur 2 » ou « 1 fois par combat » au texte, elle attend son tour ; « critique = Au sol », « critique = Gel 1 », un critique pose cet état.',
   '<b>Liens</b> : +1 DEF par chaîne qui n’a pas encore été vaincue dans la campagne ; le Bestiaire garde la mémoire des vaincus, que le MJ efface (↺ Vaincus).',
   '<b>Restes</b> : chaque reste a sa chance de tomber et sa quantité (un nombre, ou des dés), 1 par défaut.','<b>États d’une attaque</b> : un état cumulable (Poison, Feu…) peut se poser en plusieurs crans, un nombre fixe ou tiré aux dés à chaque coup qui porte.','<b>PA et PM</b> : 1 et 1 par tour d’ordinaire ; sa fiche en règle davantage, jusqu’à 4 PA et 3 PM, sans talent.','<b>Esquive x+</b> (aventuriers et adversaires) : à chaque attaque qui le vise, un d6 ; sur <b>x ou plus</b>, il en ignore tout, dégâts et états. Dans la lumière d’une Lanterne de veille, un Intangible n’esquive plus.','<b>Réplique</b> (talent d’adversaire) : après une Esquive réussie, le porteur effectue aussitôt, sans rien dépenser, la <b>première attaque</b> de sa liste (Attaque ou Attaque spéciale) contre celui qui l’attaquait, s’il est à portée. Une Réplique n’en déclenche pas d’autre.','<b>Mannequin</b> (talent d’adversaire) : un mannequin d’entraînement, <b>neutre</b> ; l’attaquer ne déclenche pas de combat et ne fait gagner aucune sphère ; ses attaques ne coûtent pas de PA.',
   '<b>Familles</b> : '+(typeof FAMILLES_MONSTRES!=='undefined'?FAMILLES_MONSTRES.map(([,n])=>n).join(', '):'')+' ; chacune a ses sous-familles'+(typeof famillesToutes==='function'?' ('+famillesToutes().filter(f=>f[2]).map(f=>f[1]).join(', ')+')':'')+', et un adversaire d’une sous-famille est aussi de sa famille. Vaincu, un adversaire peut laisser une plante d’Herboristerie de ses familles, chacune à sa chance — une seule au plus par adversaire.','<b>Vision</b> : un adversaire voit dans le noir.',
   '<b>Analyse</b> (1 PM, ligne de vue, une fois par combat et par modèle) : test de Savoir ; chaque réussite révèle une information parmi PV max, DEF, Dégâts, attaques, XP, talents, équipement, et rapporte XP ÷ 10 à chaque aventurier.'])),
 // 13. Les objets.
 ()=>rgSection('objets','Les objets',RG.mait,'Les objets se portent, s’emploient ou se forgent.',
  rgEl('div','rg-puces',...(typeof RARETES!=='undefined'?RARETES:[]).map(([k,n])=>rgEl('span','rg-puce r-'+k,n))),
  rgListe(['<b>Usages</b> : '+(typeof USAGES_OBJET!=='undefined'?USAGES_OBJET.map(([,n])=>n.split(' — ')[0]).join(', '):'')+'.',
   '<b>Emplacements</b> : 2 mains, '+(typeof EMPLACEMENTS!=='undefined'?EMPLACEMENTS.map(([,n,k])=>n+' '+k).join(', '):'')+'. Un bouclier tient une main ; une arme à distance, deux, sauf réglée à une main (les armes de lancer). Seules les pièces de base, grises, se forgent.',
   'Sans arme : 1 dé Léger + Dégâts, à mains nues.','Un objet forgé a 1 à 4 affixes : Inhabituel, Rare, Épique, Légendaire. Un affixe <b>Anti-famille</b>, sur une arme, ajoute contre les adversaires d’une famille (ou sous-famille) +x dégâts, +xd6, des dés de couleur, ou un état. Un affixe <b>Soin à activer</b> rend la pièce active : un clic soigne son porteur de x dés verts, <b>une fois par combat</b>.','Un soin ne se gâche pas : refusé à PV pleins.',
   '<b>Potions</b> : soins, insensibilités, états, Armure ; vision dans le noir jusqu’au prochain repos long ; lumière jusqu’à la fin de la carte ; +PM jusqu’à la fin du combat ; enduits que posent les prochaines attaques ; gaz et explosifs lancés sur la cible, ses voisins ou tous les adversaires ; un aventurier tombé relevé, hors combat ; Nécrose et Corruption purgées ; la troupe à l’abri des bêtes qui surprennent.',
   '<b>Contre les Intangibles</b> : Onguent de lest (pour le combat) et Élixir de seuil (jusqu’au prochain repos court ; il fait subir +1 dégât de chacun de leurs coups) les rendent vulnérables, Intangibles comme Éthérés ; Eau de brume et Sel bleu les rendent <b>Tangibles</b> 2 tours ; le Sel bleu, tracé sur un seuil en deux clics (à 3 m au plus), les arrête jusqu’à la fin du combat ; la Lanterne de veille, portée, éclaire à 6 m, y révèle les Invisibles et y ôte l’Esquive des Intangibles. Potion d’Eau du Puits : 2 PV et la Nécrose levée ; Menthe d’Ysaure mâchée : tout le Gel levé.',
   '<b>Objets lancés en zone</b> : au clic, la zone suit le pointeur et se lance jusqu’à 10 m, sans mur entre le lanceur et elle ; elle a la taille d’une zone de contact (socle Petit, Moyen, Grand ou Très grand) et s’arrête aux murs. Ses dés et ses états frappent chaque combattant qu’elle touche, le lanceur excepté ; le Sel de racine y gomme le terrain dangereux coché « Sel », de la taille de la zone.',
   '<b>Objets lancés</b> : certains ne touchent que les créatures végétales ou fongiques ; d’autres épargnent, ou visent seuls, les lieutenants — créatures vivantes organiques, ni plantes, ni champignons, ni mécaniques, ni morts-vivants, qui ne sont pas des boss.',
   '<b>Herboristerie</b> : construite et intacte, elle vend ses ingrédients, enseigne ses recettes contre de l’or — au rang d’herboriste voulu (Novice, Compagnon, Maître, par talent) et dans un laboratoire du niveau voulu (1 à 3) — et fabrique celles qu’on connaît : le sac, puis le coffre de groupe ; Fer, Bois, Argent, Bronze dans la réserve. Certaines recettes ne s’apprennent que dans un grimoire ; d’autres se fabriquent à la Tannerie, ou en donnent plusieurs. Les recettes cochées « Forge » s’y apprennent et se fabriquent à la Forge du domaine.',
   // v1.196 : la Bibliothèque.
   '<b>Bibliothèque</b> : construite et intacte, son Bestiaire montre chaque adversaire que la troupe a analysé, avec ce qu’elle en sait ; le reste se lit « ? ».',
   '<b>Recettes</b> : chaque pièce qui se fabrique (herboristerie, tannerie, forge) a son objet Recette, de la rareté de la pièce : il se trouve, se porte, s’échange, se range au coffre et se vend. Lu par un aventurier du rang d’herboriste voulu, il lui apprend la recette et disparaît.',
   '<b>Donner un objet</b> : dans l’Inventaire, une pièce portée ou du sac se tire sur la case d’un autre aventurier, à gauche. Les deux doivent être actifs et hors combat, pour le MJ comme pour les joueurs. En combat, « Échanger un objet » donne à un aventurier au contact.',
   '<b>Coffre de Groupe</b> : au contact, chacun y dépose et y reprend or et objets ; '+(typeof COFFRE_PLACES!=='undefined'?COFFRE_PLACES:50)+' emplacements par onglet, 2 onglets d’office, jusqu’à 10 ('+(typeof PRIX_ONGLETS!=='undefined'?PRIX_ONGLETS.slice(2).join(', '):'')+' or). Son or paie aux magasins ; ses ressources servent aux fabrications, après la réserve du domaine. Deux gestes croisés : ce que le coffre n’avait plus est rendu, un dépôt dans un onglet plein revient au sac, un onglet acheté deux fois est remboursé.'])),
 // 14. L'exploration.
 ()=>rgSection('exploration','L’exploration',RG.pass,'Hors combat, on se déplace librement, on fouille, on crochète et on évite les pièges.',
  rgListe(['<b>Obscurité</b> : on ne voit que sa zone de contact, plus loin avec la Vision dans le noir ; une zone éclairée se voit de loin.',
   '<b>Objets au sol</b> : visibles seulement dans le champ de vision de la troupe, à l’instant. Un clic au contact prend un exemplaire de chaque pièce ; s’il en reste, l’objet reste au sol.',
   '<b>Portes verrouillées</b> : elles s’ouvrent avec leur clé (une pièce de la catégorie Clé, gardée ou consommée selon la porte), en la crochetant (Ruse), ou par le MJ. Déverrouillées, elles le restent jusqu’à ce que la carte soit rouverte.',
   '<b>Fouiller</b> : un test de Perception sur la zone de contact pas encore fouillée révèle objets, coffres, passages et pièges cachés.',
   '<b>Indices</b> : cachés comme des objets, un test les repère. Au contact, un second test, ou l’objet qu’il faut, livre leur secret ; ce test ne se tente qu’une fois pour toute la troupe, et raté, le secret reste caché, sauf si le MJ le révèle ; au survol, un bouton porte l’icône de la compétence ou de la pièce. Une pièce consommable s’use à l’emploi.',
   '<b>Terrain dangereux</b> : ronces, haies vivantes… Chaque type a sa couleur, ses dégâts (fixes ou en d6, sans DEF) et ses états, et frappe les aventuriers, les adversaires ou tous : quand un déplacement le traverse ou s’y arrête, puis, en combat, à chaque fin de tour passée dedans. Une pièce portée à l’effet « Protège des ronces » — les Gants de ronceur — en protège ; le Sel de racine détruit une haie vivante au contact.',
   '<b>Ressources</b> : au contact, hors combat, un clic lance la Récolte, un test de la compétence réglée. N réussites donnent le premier palier ; N+1, le deuxième en plus ; N×2, le troisième en plus. Réussie ou non, la ressource quitte la carte : elle ne se récolte qu’une fois. Chacune a un type ('+(typeof typesRessources==='function'?typesRessources().join(', '):'Filon, Plante, Bête, Mystique')+') ; certains talents y ajoutent des réussites.',
   '<b>Pièges</b> : détecter (Perception ou Ruse), désamorcer (Ruse, Technique ou Force), éviter (Agilité). Le piège d’un coffre ou posé sur la carte peut infliger plusieurs crans d’un état cumulable (Poison, Feu…), un nombre fixe ou tiré aux dés.',
   '<b>Coffres et portes</b> : la clé, ou un test de Ruse ou de Technique. Un coffre peut aussi s’ouvrir d’un code (une case par chiffre) ou d’un mot de passe (ni casse, ni pluriel).',
   '<b>Bruit</b> : un pas s’entend à 5 m (10 m à travers une porte), une attaque au contact à 15 m, un cri à 20 m.',
   '<b>Discrétion</b> : un test de Ruse donne 50 m de pas silencieux pour 1 réussite, 100 m par réussite au-delà de la première.'])));
// v2.001 — Tout ce qui suit ne joue que sous l'interrupteur « Combat v2 » du MJ (Paramètres) : la DEF lancée (combat-v2.js).
// v2.012 — Le Combat actif (temps réel) est retiré : la section ne parle plus que de la DEF lancée.
REGLES_SECTIONS.push(()=>{if(typeof v2Detail==='undefined')return null;
 return rgSection('combat-v2','Combat v2 (bêta)',RG.rouge,'Ce que change l’interrupteur « Combat v2 » du MJ, dans les Paramètres'+(typeof combatV2!=='undefined'&&combatV2?' (allumé)':' (éteint : rien de ceci ne joue)')+'.',
  rgListe(['<b>DEF lancée</b> : la DEF n’écarte plus de dé. Au moment de subir les dégâts, la cible lance autant de dés que sa DEF (1 à '+rgN(typeof DEF_MAX!=='undefined'&&DEF_MAX,6)+'), additionne leurs faces et les ôte aux dégâts du coup. Une DEF ignorée (Au sol, Brise…) ne lance rien.',
   '<b>DEF blanche</b> : elle réduit les dés Simples, Légers, Mystiques, de Phase et de Poison, et le bonus de Dégâts ; jamais les dés Lourds (rouges) ni Mortels (noirs). <b>DEF rouge</b> : elle réduit aussi les dés Lourds. <b>DEF noire</b> : elle réduit aussi les Lourds et les Mortels. La Saignée ne se réduit pas.',
   '<b>Blocage</b> : un nombre fixe qui s’ajoute à la somme des dés de DEF. « DEF 1 +2 » : un dé de DEF, plus 2.',
   '<b>Ce qu’on porte</b> : les dés de DEF des pièces s’additionnent, la couleur la plus forte l’emporte (noire, puis rouge, puis blanche), les Blocages s’additionnent. Un adversaire sans armure garde ceux de sa fiche. Sur l’écu, le chiffre est rouge pour une DEF rouge, noir pour une DEF noire, le Blocage en petit dessous.']))});
