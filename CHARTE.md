# Charte graphique d'Amertüme Online

Ce document fixe l'apparence du site. Toute nouvelle interface s'y conforme. Avant d'écrire une bulle, un bouton, un cartouche ou un texte, on relit la section qui le concerne et on **réutilise le composant existant**, jamais un style refait à la main.

Les images ci-dessous sont des captures du site lui-même.

---

## 0. Règles d'or

1. **Aucun texte non demandé.** On n'ajoute ni titre, ni aide, ni explication que Valentin n'a pas demandés. Un mot ajouté par prudence est une faute.
2. **On réutilise, on n'invente pas.** Une infobulle est une bulle de talent, un bouton est un bouton du site, un cartouche est un cartouche du site. Un nouveau style n'est créé que sur demande.
3. **Rien de ce qui existe n'est cassé ni retiré.** Un changement ajoute ou corrige, il ne supprime pas en passant.
4. **Les couleurs viennent de la charte.** Fonds, lignes et encres passent par les variables `--…` de la section 1. Les teintes de jeu (types de talent, états, caracs, extensions) viennent de leurs tables. Aucune couleur en dur hors de ces listes.
5. **Le français du site.** Guillemets « », espace insécable avant `: ; ! ?`, majuscule aux noms propres et aux noms de jeu (Gardé, Foudre, Plasma, Incident). Pas d'anglais.
6. **En cas de doute, on demande** avant de coder.

---

## 1. Couleurs de base

Tout le décor passe par ces variables (`index.html`, `:root`). Le thème sombre a les mêmes noms avec d'autres valeurs : on n'écrit donc jamais la couleur elle-même.

| Variable | Clair | Rôle |
|---|---|---|
| `--bg` | `#e9e3d5` | fond de page |
| `--panel` | `#f8f4e9` | panneaux, fenêtres, bulles simples |
| `--panel-2` | `#eee7d6` | fond secondaire, bandeaux |
| `--field` | `#fffdf5` | champs de saisie |
| `--btn` | `#f0e9d8` | bouton ordinaire |
| `--hover` | `#dfd5bd` | survol d'un bouton |
| `--line` | `#cfc1a6` | bordures fines |
| `--line-strong` | `#b0a084` | bordures marquées, fenêtres |
| `--ink` | `#241d16` | texte |
| `--muted` | `#6c6254` | texte secondaire, titres de section |
| `--accent` | `#9c631c` | bouton principal, focus, mot clé du MJ sans couleur |
| `--green` | `#3d7a5b` | « à moi », sélection, validé |
| `--red-mat` | `#a4442f` | danger matériel |

Pour éclaircir ou foncer une teinte, on la mélange avec `color-mix(in srgb, teinte x %, #fff)` ou `#000` : ce sont les deux seules couleurs neutres permises en dur.

---

## 2. Typographie

| Usage | Police | Exemple |
|---|---|---|
| Texte courant, boutons, champs | `system-ui`, 16 px | les phrases des bulles |
| Titres de bulle, noms d'aventurier, chiffres des caracs, titres de fenêtre | **Killam** gras (`'Killam',Georgia,serif`) | « Gardien », « Éla », « 3 » |
| Titres de section et de colonne | `system-ui` 600, 12 px, MAJUSCULES, espacement 2,5 px, encre `--muted` | « ESPÈCES », « COMPÉTENCES » |
| Cartouche de classe | `system-ui` 700, 11 px, MAJUSCULES, espacement 2 px | « GARDIENNE niv. 3 » |

Les chiffres, `xdy` et `%` d'un texte de jeu sont en **gras** (section 4).

---

## 3. Infobulle

**Il n'y a qu'un modèle d'infobulle : celui des talents.** Toute bulle du site (talent, objet, extension, dé de Plasma, aide…) le reprend.

![Bulle de Maîtrise](img/charte/bulle-mait.webp)

**Anatomie**
- Un conteneur `.bulle.bulle-talent`, ouvert par `surveille(ancre, () => ouvrirBulle(ancre, contenu, 'bulle-talent'))`. Il apparaît au survol, se place au-dessus ou dessous, avec sa petite flèche.
- Un contenu `.talent-detail.large`, sur un fond pâle de sa teinte, avec un **liseré de 4 px à gauche** dans la teinte pleine.
- Un titre `p.talent-bulle-nom > b`, en **Killam gras**, à la couleur de la teinte.
- Le texte, en `p.palier-effet`, écrit avec `texteEnrichi()` pour colorer les mots clés.
- Une ligne d'Incident, si besoin, en `p.palier-effet.talent-incident` (section 4).

**Teinte par type** (classe `t-…` du contenu)

| Type | Classe | Teinte | Fond |
|---|---|---|---|
| Maîtrise | `t-mait` | `#c99a3c` | `#f0e0bd` |
| Action | `t-act` | `#4f7fb5` | `#cfdcea` |
| Action bonus | `t-abon` | `#2a9d8f` | `#cdeae6` |
| Mouvement | `t-mvt` | `#8a6440` | `#eee2d4` |
| Réaction | `t-reac` | `#8b6bb5` | `#ddd3ea` |
| Passif | `t-pass` | `#8a8474` | `#dcd8cf` |
| Critique | `t-crit` | `#b5525a` | `#eccfd0` |
| Amélioration | `t-ame` | `#5e9a5b` | `#d3e5cd` |

![Action](img/charte/bulle-act.webp) ![Mouvement](img/charte/bulle-mvt.webp)
![Réaction](img/charte/bulle-reac.webp) ![Passif](img/charte/bulle-pass.webp) ![Amélioration](img/charte/bulle-ame.webp)

**Bulle hors talent.** On garde le même contenu `.talent-detail.large` et on donne sa teinte par `--teinte` : fond à 14 % de la teinte sur `#fbf3e2`, liseré et titre dans la teinte. Exemple, l'Extension :

![Bulle d'Extension](img/charte/bulle-extension.webp)

**Toujours un fond.** Toute bulle a le fond pâle de sa teinte et son liseré : un talent par sa classe `t-…`, un objet par sa rareté, tout le reste par `.bulle-teintee` et sa `--teinte` (ou une classe dédiée comme `bulle-extension`). Un `.talent-detail` sans teinte ne s'ouvre jamais.

**Interdit** : une bulle en simple texte, un fond blanc ou gris sans liseré, un `title=` du navigateur à la place d'une bulle.

---

## 4. Mots clés colorés

**Homogénéité** : dans une même barre, bulle, cartouche ou ligne, tous les chiffres et tous les textes de même rôle ont la même police, la même taille et la même graisse. Seule la couleur les distingue. Un chiffre ajouté à un élément reprend toujours la police de ses voisins (ex. : la valeur de Radiance reprend celle des PV de sa barre).

Dans tout texte de jeu (bulles, fiches, journal), les mots clés se colorent et se graissent d'eux-mêmes par `texteEnrichi()`. On n'écrit jamais la couleur à la main dans un texte.

![Mots clés](img/charte/mots-cles.webp)

| Mot clé | Couleur | Style |
|---|---|---|
| Chiffres, `xdy`, `%` | noir `#000` | **gras** |
| Action bonus | `#2a9d8f` | gras |
| PA | `#4f7fb5` | gras |
| PM | `#8a6440` | gras |
| Compétences (Agilité, Ruse…) | teinte de l'icône de la compétence, `SKILL_TINTS` | gras |

**Token d'espèce** (`.creation-token-espece`) : à la création, rond dans le coin bas droit de la fiche de l'espèce, liseré de sa teinte, ombre `#0003`. Dans les Tokens, ★ le désigne, doré `#f2c14e` une fois choisi.

**Valeur de Radiance** (`.pv-rad-val`) : le chiffre seul, en noir, centré sur la part dorée de la barre de PV.
**Bloc d’un bonus** (`.detail-tete-sphere`, panneau de droite du sphérier) : sur le fond clair `#ecebe6` des cartes d’amélioration, plus sur le gris sombre des talents sans nature.
**Chiffre en hausse** (`.en-hausse`, compétence améliorée `.comp-val.haute` sur la fiche) : le doré `#ffc35a`, cerné de `#1d1a16` — une caractéristique ou une compétence qu’un bonus monte.
**Chiffre d’un coût** (`.cout-marque`, coût en Marques d’un talent ; coût en sphères dans l’arbre des Bonus et sur « Infuser les Sphères », chiffre en bas à gauche de l’icône) : payable, le vert `#a9eb90` ; trop cher ou manquant, le rouge `#e98575` ; payé, blanc — toujours cerné de `#1d1a16`.

**Calcul** (`.calcul-talent`) : {3×Niveau} s'affiche par son résultat, chiffre gras noir ; Maj tenue, par le calcul : « 3 × Niveau (2) ».

**Fenêtre** (`.door.fenetre`) : sur la carte et dans l'éditeur, bleu verre `#3f7bc0`, vitre `#8fd3f7` ; volets ouverts, pointillé clair sur `#dff4fd`. Contour fin (1,2), même verrouillée ; à la table, sous le brouillard, et chez un joueur seulement dans sa ligne de vue directe, comme une porte. Close, son bloc n'arrête ni la vue ni les ombres : la ligne de blocage dessous tient seule ; ouverte, elle perce le mur pour la vue et la lumière, jamais pour le passage.

**Arbre de talents** (`.arbre-roue`) : chaque groupe de niveau (1, 4, 7, 10) se range en deux blocs. À gauche, un carré : le talent initial (100 px) en haut à gauche, les gros ronds (84 px, Actions, Mouvements, Réactions, 3 au plus) dans les trois autres coins. À droite, deux colonnes de moyens ronds (62 px, Actions bonus, Passifs, 6 au plus), centrées en hauteur sur le carré ; un rond seul sur sa ligne se met au milieu. **Satellites** (`.arbre-satellites`) : les arcs à 12 px du rond du talent initial, 10 px d'un gros rond, 9 px d'un moyen, hors du cercle d'or du talent choisi. À gauche, un arc segmenté — un segment par Amélioration, dans l'ordre du panneau de haut en bas (4 au plus au centre et sur les gros ronds, 3 sur les moyens) : tenu, dégradé du vert `#5e9a5b`, liseré sombre et reflet blanc ; sinon, fond du panneau et liseré vert sombre. À droite, une bille par Bonus, dans l'ordre du panneau de haut en bas (4, 3 et 2 au plus), à la couleur de sa caractéristique ou compétence : tenue, bille modelée (dégradé radial, liseré sombre) ; sinon, fond du panneau et liseré de sa couleur. Les segments sont à l'échelle de leur rond — 11 px d'épaisseur, 29 px de long et un jour de 8,5 px sur le talent initial (100 px), ×0,84 sur un gros rond, ×0,62 sur un moyen —, mêmes proportions qu'il y en ait 1, 2, 3 ou 4, la file centrée ; leur vert est franc : dégradé `rgb(142,206,112)` → `rgb(72,152,64)`, liseré `rgb(44,96,40)`. Les billes, à 8 px du rond et à 9 px l'une de l'autre. Grisés tant que l'XP ne les paie pas. Au survol, la bulle d'un satellite (`.bulle-satellite`) reprend la carte du panneau de droite, dans le cadre ordinaire des bulles. PV : rose `rgb(214,86,118)`, partout où une caractéristique se colore. Un bonus de compétence — bille, rond du panneau — prend la couleur dominante du logo de sa compétence, comme sur la fiche (`teinteCompetence`), sa teinte `SKILL_TINTS` à défaut. Rien ne s'y lit : les paliers et prix restent dans le panneau de droite. Un seul cercle par rond ; le talent choisi seul est cerné d'un seul cercle d'or. Acquis : rond et icône en couleur ; achetable : l'icône seule en couleur, le rond neutre ; fermé ou trop cher : rond et icône en gris. Le grand rond du panneau de droite suit la même règle. **Arbre des paliers** (`.arbre-paliers`) : tous les arcs à la taille de ceux des moyens ronds, à 3 px du rond, du côté de leur palier ; pas de grossissement au survol ; le talent choisi se lit à son contour qui passe à l'or `#c99a3c`, halo léger, sans cercle de plus. **Vue de l'aventurier, arbre des paliers** : acquis, fond de sa nature et icône en couleur ; achetable, fond de sa nature, icône grise ; fermé ou trop cher, fond gris de l'aura un peu plus clair (`#7d7a74` à 24 % sur `--panel`), icône grise, contour du rond et de ses arcs d'une même couleur `--line-strong`. L'aura d'un palier dont le niveau n'est pas atteint passe au gris `#7d7a74` ; le lien entre deux paliers est une barre qui se remplit d'or, d'une part par niveau qui les sépare, gris `#7d7a74` au-delà. **Fenêtre de l'arbre** : en tête, le nom de l'aventurier (première lettre en capitale), ses chiffres dessous ; puis les onglets, ceux des bâtiments (`.vit-onglet`) — la classe, Bonus, l'espèce, le métier —, chacun à la teinte de ce qu'il ouvre (encre et liseré ; actif, plein) : la classe, l'espèce, le métier, Bonus en or `#c99a3c`. Teintes des métiers : Alchimiste `#7a5cb8`, Forgeron `#c2692a`, Tanneur `#8a5a2b`, Mineur `#6e6a66`, Herboriste `#2f7a4b`, Arcaniste `#3a6fc2`, un autre l'or `#9d7b1e`. Sans métier, l'onglet Métier dit, au milieu : « Vous n’avez pas encore de Métier, rendez-vous au Domaine pour en apprendre un ! » **Sphérier des Bonus** (`.spherier`, onglet Bonus) : sur le fond `--panel-2`, des ronds de 62 px placés librement par le MJ, le logo du bonus sur le fond pâle de sa teinte (22 % sur `--panel`) et sa valeur en pastille ; les liens en traits de 5 px, gris `#7d7a74` à 45 %, dorés `#c99a3c` quand l'aventurier tient leurs deux bouts ; un départ cerclé d'or `#c99a3c` ; acquis, achetable, fermé comme les talents de l'arbre. **Aura d'un palier** (`.aura-palier`) : derrière tout — ronds, chemin, niveaux —, un disque centré sur le talent initial, qui mord de 14 px sur le bord intérieur de chaque rond autour ; dégradé radial de l'or de la Radiance `#f2c14e` (60 % au cœur, 42 % aux trois quarts) à l'or de la Maîtrise `#c99a3c` (30 % au bord), liseré `#c99a3c` à 35 %.

**Sphérier des Bonus** : chaque rond porte l'icône de son bonus à 84 % de sa taille — pour la Vie, l'Endurance, les PV, l'XP et les Dégâts, toujours les icônes n°1 à 5 de la planche Caractéristiques 2 — et, dessous, son coût dans un cartouche doré (`.sphere-cout`, 11 px gras, liseré `#c99a3c`, gris tant qu'il ne s'achète pas), sous les crans des paliers s'il en a ; rien quand tout est acquis. Sa valeur se lit sur l'icône, comme sur la fiche : chiffre blanc cerné de `#1d1a16`, en bas à droite, un petit « + » devant. Chez le MJ : un clic sur le fond pose un bonus ; Maj + clic sur un autre bonus crée ou défait le lien ; double-clic ouvre son éditeur complet ; sous le bloc du bonus, son éditeur en place (`.sphere-editeur`) : une rangée d'icônes des natures de bonus (`.sphere-type`, la sienne cerclée d'or `#c99a3c`), puis trois pastilles au dessin des dés (`.die-pick`), mais pâles : la teinte fondue à 22 % dans `--panel-2`, liseré de la teinte à 45 %, encre `--ink`, boutons sur `--panel` — la valeur à la teinte du bonus, le prix et la taille des gemmes à celle de la gemme (Citrine `#d9b45a`, Émeraude `#2f7a4b`, Saphir `#3a6fc2`, Rubis `#b8352f`, Diamant `#8fa3ad`) ; Ctrl (⌘) + clic ou un rectangle tracé sur le fond (`.sphere-lasso`, tirets `#c99a3c`) sélectionnent plusieurs bonus — la même aura dorée, un peu plus franche (`.selec`) —, qui bougent ensemble ; Suppr supprime le bonus choisi et la sélection. Chez le MJ, un quadrillage de 40 px (`--line`) où chaque bonus s'accroche. Le plan colle aux bonus — ses bords à une case (40 px) des ronds les plus à gauche, à droite, en haut et en bas — et tient tout entier dans la fenêtre des arbres, sans défilement : la fenêtre s'élargit jusqu'à 96 % de l'écran, et au-delà le plan se réduit à l'échelle (`.sphere-plein`) ; un bonus tenu contre le bord droit ou le bas agrandit le plan de quatre cases, contre le bord gauche il fait glisser le reste de quatre cases vers la droite. Un bonus de compétence a un rond de 46 px, les autres de 62 px. Icônes figées aussi : PA et PM leurs bulles bleue et brune (`img/points/pa.webp`, `pm.webp`), DEF le bouclier `BONUS_DEF.webp` — l'écu de la DEF partout sur le site, le bouclier de cristal bleu, son chiffre dessiné dessus en blanc cerné de `#1d1a16`, comme les autres caractéristiques —, mètres de mouvement deux empreintes `#cf9152` cernées `#6b4320`, Armure `weapon_armure.png`, un état son icône d'état. À droite, un seul bloc : le grand rond, son coût dessous (`.detail-prix-rond`), le bonus sur une ligne en Killam (rapetissé s'il est long), son icône centrée sur le texte ; dessous sa nature — Caractéristique, Compétence ou Bonus — en encre `--muted`, filet `--line` dessous comme pour un talent ; puis, en italique `--muted`, ce que fait sa caractéristique (pour une compétence, à quoi servent ses tests en jeu). Les bonus se paient en gemmes : leur prix (`.puce-gemme`, la quantité en gras puis l'icône de la gemme ; en rouge `#b8352f` s'il en manque) sous le rond et sous le grand rond. Chez un aventurier, un clic choisit un rond : une aura dorée légère autour (`::before`, ombre `#c99a3c` à 55 %), comme un talent choisi. Un bonus tenu a l'anneau vert émeraude pâle `#58b09f` ; accessible — relié à un bonus tenu ou de départ — l'anneau doré `#c99a3c`, sur fond vert pâle quand les gemmes y sont, doré pâle quand elles manquent ; fermé, gris. Le lien de deux bonus tenus est vert `#58b09f`, d'un seul doré, d'aucun gris. Un clic dans le vide du plan décoche, et le panneau de droite se vide ; sous le bloc du bonus, centré, le bouton principal « Infuser les Sphères » suivi du prix total (ce bonus et les marqués), grisé quand le bonus n'est relié à rien de tenu ou que les gemmes manquent, absent quand tous ses paliers sont pris. Au MJ seul, sous un bonus infusé, le bouton ordinaire « Désacheter » suivi des gemmes rendues (`.sphere-desachete-bloc`, centré). Un bonus de PA ou de PM peut coûter plusieurs gemmes : toutes leurs puces se suivent, sous le rond, sous le grand rond et dans les boutons ; dans son éditeur en place, une rangée de pastilles par gemme en plus — couleur, quantité, taille — puis un × rond (`.sphere-retire`, liseré `--line-strong`), et le bouton ordinaire « + Gemme ». Le tableau des variétés — dans l'onglet Sphères (l'outil « Gemmes » de l'arbre est retiré) —, une ligne par entrée (icône, nom, variété), en quatre groupes séparés d'un titre en capitales `--muted` sur un filet `--line` (`.gemmes-bonus-groupe`) : Caractéristiques, Compétences, Bonus, États infligés (chaque état sa couleur).

**Onglet Sphères** (anciennement Gemmes ; MJ seul, `#gemmes-page`) : un panneau comme Icônes, des titres de section en Killam 17 px (`.gemmes-titre`), des tableaux sobres (`.gemmes-table`, en-têtes en petites capitales `--muted`, filets `--line`) : la table du dé par couleur (icône de la Brisure puis son nom), les déclencheurs (case Actif, nom, couleur avec son icône, dés, détection en `--muted`), les récompenses, puis le tableau des couleurs des bonus. Une Brisure qui tombe en jeu : le chiffre vert des gains (`.floater.gain`) suivi de l'icône de la gemme (`.floater-gemme`), et une ligne au journal, ton talent. Dans la fenêtre Richesses d'un aventurier (l'or de son inventaire, au MJ) : le bouton « 🎲 Dé de gemme », à gauche des actions. La bourse de gemmes d'un aventurier se lit dans son inventaire, sur une ligne au-dessus de l'or (`.gemmes-corps` : icône de 18 px et compte en Killam 13 px), et en tête de son arbre Bonus, à gauche d'« Infuser les Sphères » (`.sphere-bourse`).

**Sphère gagnée en jeu (v1.166)** : *v1.445 — plus rien sur le terrain : la gemme seule (62 % du token) paraît sur le token du combattant dans la fenêtre des combattants, brille, puis s'efface en montant (1,3 s), et suit le token si la liste bouge ; plusieurs s'étagent vers le bas ; token absent de la liste : rien. Ce qui suit décrit l'ancien rendu sur le terrain.* plus de ligne au journal ; elle se dessine sur son propre calque (`#couche-spheres`), au-dessus de tout sur la carte ; huit éclats (`.eclat-sphere`, petits losanges de la couleur de la gemme, lueur de la même couleur) jaillissent autour du socle puis se rassemblent ; là, à droite du socle, à mi-hauteur (`.flotte-sphere`), l'icône de la gemme (30 % du socle depuis v1.394, jamais plus de 45 % sur une carte aux petits socles depuis v1.395, ombre portée et léger halo blanc) et, depuis v1.444, plus de « +1 » (on n'en gagne qu'une ; « +n » seulement au-delà de 1) en chiffres blancs cernés de `#1d1a16` (contour à 11 % de la taille de la sphère, v1.403), qui grossit un instant, monte en s'écartant, puis s'efface ; plusieurs à la suite s'étagent vers le bas. Les dégâts et les états, eux, montent au-dessus du socle. La ligne « Le combat commence » ne se montre plus au journal.

**En-tête (v1.172)** : le bouton « Joueurs connectés » ne paraît que lorsqu'une table en ligne est ouverte. La page Talents ne montre plus les améliorations : elles se lisent dans l'arbre, sous leur talent.

**Taille de la fenêtre des arbres, au MJ (v1.170)** : le bouton ordinaire « ⤡ Redimensionner » (enfoncé quand il est actif) cerne la fenêtre de tirets `#c99a3c` et fait paraître deux poignées dorées `#c99a3c` : deux traits obliques au coin bas-droit (`.poignee-fenetre-arbres`), une barre verticale entre l'arbre et le panneau (`.poignee-blocs`, pâle, pleine au survol) ; « Taille auto » revient à la taille commune. La taille choisie vaut pour tous, joueurs compris, bornée à 98 % de l'écran.

**Titres qui donnent un Éclat (v1.189 ; une Brisure avant la v1.561)** (`.stats-prix.dore`, `.gemmes-titres tr.dore`) : aux Stats de Combat, la carte du titre est dorée — bordure `#c99a3c`, fond en dégradé `#fbf0d4` → `#f0dca6`, halo `#c99a3c66` et ombre `#c99a3c33`, son nom en `#7a5a1a` — et vient en premier ; dans l'onglet Sphères, la ligne du titre coché prend le fond `#fbf0d4`, son nom en `#7a5a1a`, et monte en tête.

**Fenêtre des arbres (v1.168)** : une taille commune à tous ses onglets — la plus grande dont l'un d'eux a besoin, bornée à 96 % de l'écran —, prise à l'ouverture ; elle ne change plus d'un onglet à l'autre, et le sphérier s'y cale, centré, réduit s'il le faut. Dans l'arbre Bonus, le bouton ordinaire « Coûts » (`.couts-sphere`, enfoncé quand ils se voient) montre ou cache le prix sous les ronds ; chez un aventurier, il se tient à droite de la bourse.

**Seuils des déclencheurs (v1.165)** : la case du seuil (`.gemmes-seuil`) se teinte selon la valeur — 2+ bleu clair `#d6e8f7`, 3+ vert clair `#d9efd5`, 4+ jaune clair `#f6edc2`, 5+ orange clair `#f8dcc0`, 6+ rouge clair `#f6cfcf` ; 1+ reste au fond ordinaire.

**Gemmes, suite (v1.160)** : au tableau des déclencheurs, une dernière colonne « Fois » (`.gemmes-fois`, 14 px gras aligné à droite ; à zéro, en `--muted`) — combien de fois chacun a joué depuis le début, tous aventuriers réunis — et, au-dessus des tableaux, le bouton ordinaire « Rafraîchir les stats de déclenchement » (`.gemmes-rafraichir`) ; la détection tient sur une ligne, le panneau s'élargit jusqu'à 1560 px. Aux Stats de Combat, le tableau des aventuriers finit sur une colonne « Sphères » (`.stats-sph`) : la ligne de gemmes gagnées pendant le combat, icônes 18 px, aussi au total. Sur le schéma d'inventaire d'un aventurier, l'or puis ses gemmes sur une seule ligne, au bas (`.richesses-corps`, icônes 14 px, chiffres 12 px). Dans l'éditeur du sphérier, Ctrl (⌘) + Z annule le dernier changement, jusqu'à cinquante.

**Indice** (`.token.objet.indice`) : posé et caché comme un objet ; son icône, sinon celle des Indices (actions spéciales), sinon une loupe. Repéré, il s'annonce au milieu de l'écran, « Indice Repéré ! » (`.annonce-indice`, `#9d7b1e`, la couleur des révélations), et le journal écrit la phrase du MJ.

**Boutons d'Interaction** (`.bouton-interaction` : rond Enjamber d'un piège, porte, fenêtre, coffre et objet au contact — Ouvrir, Inspecter —, test d'un Indice au survol, et tout bouton posé sur la carte) : un seul dessin, celui du rond Enjamber, dessiné à 58 px et mis à l'échelle de la carte (45 % du socle, `echelleInteraction()`) ; seule la couleur change avec l'usage — la compétence du test, l'orange `#cf9152` d'un Mouvement (PM). Ils passent sous les tokens des combattants, qui se prennent toujours. Les ronds des coffres et des objets (Ouvrir, Inspecter, Récolter) prennent la couleur de celui des portes, `#cf9152`, icône blanche. Une porte ou une fenêtre verrouillée à portée montre un cadenas, de la même couleur, sans geste ; sa bulle dit « Porte verrouillée » ou « Fenêtre verrouillée ».

**Seuil de Sel bleu** (`.seuil-sel`) : sur la carte, la ligne tracée en deux clics, trait bleu verre `#3f7bc0` pointillé, épaisseur fixe à tout zoom ; il s'efface à la fin du combat.

**Vitrine d'un bâtiment** (`.vitrine` : Magasin, Tannerie, Laboratoire, Forge, construits et intacts) : en tête l'icône de la fonction en `--green` et le nom du bâtiment, en Killam ; à droite qui agit ici et son or. Onglets pleine largeur : l'actif en `--green`, texte blanc `#fff`, les autres en `--panel-2`. Grille de 4 × 4 cases (`.vit-case`), recherche au-dessus, pages dessous : case verte (13 % de `--green` sur `--panel`) quand le geste se fait tout de suite, grise (`--panel-2`) sinon, bordure `--green` de 2 px pour la choisie. À droite, la fiche (`.vit-fiche`) : nom, grande icône, prix à la pièce d'or, texte, « Payer avec », bouton plein `--green` (`.vit-agir`, grisé en `--hover` s'il est refusé : la raison au survol), puis les autres. Établi (Fabriquer) : recettes à gauche, ingrédients en lignes à droite, le compte en rouge `--red-mat` ✕ ou vert ✓ ; au Laboratoire, Matériaux en vente et Recettes à apprendre dessous. L'onglet Bâtiment garde la fiche, les déplacements et les quêtes.

**Note de MJ** (`.shape.notemj`, `.note-mj`) : un rond sur `--panel`, liseré pointillé violet `#7a5cb8`, toujours la même icône (planche PARCHEMINS, n° 39 ; à défaut une feuille dessinée) ; sa bulle porte son titre en Killam gras au-dessus du texte ; le bouton 📜 de la barre du MJ la montre ou la cache à la table ; chez le MJ seul, dans l'éditeur et à la table, sous les jetons, sans geste ; sa note se lit au survol dans la bulle d'objet (`bulle-gear`).

**Terrain dangereux et terrain difficile à la table** (`#dangers-carte`, `#difficiles-bords`) : aucun trait dur ; le bord s'estompe vers le transparent, flouté à un quart du socle. Le dangereux rougeoie lentement dans sa couleur (voile de 18 à 42 %, 2,6 s) ; au survol, sa bulle pleine (`bulle-gear`) dit « Terrain Dangereux : nom », fond teinté à 16 % et texte de la couleur du terrain. Au journal : « **Ronces** blesse Drachir : 5 dégâts + [icône] **Saignée** » — le terrain en gras de sa couleur, les dégâts sans le détail des dés, chaque état avec son icône, en gras de sa couleur. Le dangereux garde sa couleur, son voile à 28 % ; le difficile garde ses hachures `#a2691f` nettes, son liseré seul est flouté. Le seuil de Sel bleu a son propre calque, net.

**Porte à la table** (`.door`) : dessinée comme une fenêtre — sous le brouillard, et chez un joueur seulement dans sa ligne de vue directe et éclairée ; close, trait plein orange `#c98a4b` de 1,2 ; ouverte, pointillé gris `#96a3a7`. Close, son bloc n'arrête ni la vue ni les ombres — la ligne de blocage dessous tient seule (sans matière dessous, son seul rectangle la bouche) ; ouverte, elle perce le mur. Le rond qui l'ouvre (`.btn-porte`) est un Bouton d'Interaction, à l'orange d'un Mouvement `#cf9152` ; son icône se choisit avec celles des actions spéciales.

**Talent allumé** (`.talent-allume`) : un talent qui s'allume et s'éteint (Éclat Vivant) garde, allumé, un halo fixe `#ffe08a` / `#ffcf5a`, même grisé.

**Pointeur de bond** (`.bond-visee`) : socle en pointillés, vert `#2e9b5f` où le bond peut retomber, rouge `#c0392b` barré d'une croix où il ne peut pas.

**Limite d'une Action bonus** (`.talent-limite`) : sous le nom dans la bulle, en italique, couleur atténuée ; rouge `#b03a48` et gras une fois prise dans son créneau, bulle grisée comprise.

**Hors contact** (`.hors-contact`) : dans la bulle grisée d'un talent ou d'une attaque au contact, sans adversaire au contact, « au contact » en rouge `#b03a48` gras.
| Au sol | `#a65b26` | gras |
| Aveugle | `#9c21de` | gras |
| Blindage | `#1b70bb` | gras |
| Ciblage | `#198014` | gras |
| Faille | `#c41ca7` | gras |
| Feu | `#cd331d` | gras |
| Foudre | `#786e11` | gras |
| Furie | `#d6271f` | gras |
| Gardé | `#1e8113` | gras |
| Gel | `#1b71bb` | gras |
| Invisible | `#5d6b7d` | gras |
| Onde | `#1b7e2d` | gras |
| Poison | `#ac20df` | gras |
| Saignée | `#d6231f` | gras |
| Vie | `#218019` | gras |
| Affaibli | `#97652b` | gras |
| Rage | `#d6281f` | gras |
| Coma | `#9e602e` | gras |
| Sommeil | `#1f6adb` | gras |
| Nécrose | `#5e7821` | gras |
| Corruption | `#a920df` | gras |
| Surpris | `#aa5a18` | gras |
| Charme | `#cd1d81` | gras |
| Caché | `#6e6a66` | gras |
| Entravé | `#7a5a2b` | gras |
| Tangible | `#4f6a86` | gras |
| Éthéré | `#5a7fa8` | gras |
| Autres états | `#a2691f` | gras |

Chaque état prend la **couleur dominante de son icône** (planche ETATS), foncée pour se lire sur fond clair. Le mot **Vie** garde la couleur de la caractéristique VIE.
| PV | `rgb(214,86,118)` | gras |
| Endurance | `rgb(44,140,133)` | gras |
| Vie | `rgb(122,92,184)` | gras |
| Dégâts | `rgb(180,72,58)` | gras |
| DEF | `rgb(96,110,118)` | gras |
| XP | `rgb(157,123,30)` | gras |
| **Incident** | `#b03a48` | gras *italique*, partout ; la ligne « Incident : … » entière en italique |
| `{plasma}` | dé rose `#c23fbe` | petite icône de dé |
| `{poison}` ou `{violet}` | dé de Poison violet `#7b4bb3` | petite icône de dé |
| `{état}` ou `[état]` | — | remplacé par l'icône de l'état |
| Mots du MJ (Paramètres) | leur couleur, sinon `--accent` | gras |

Palette des couleurs nommées que le MJ peut donner à ses mots : rouge `#b8352f`, orange `#c2692a`, or `#9d7b1e`, jaune `#b39222`, vert `#2f7a4b`, turquoise `#2c8c85`, bleu `#3a6fc2`, violet `#7a5cb8`, rose `#b04a8a`, plasma `#c23fbe`, brun `#8a5a2b`, gris `#6e6a66`, noir `#2a2622`.

---

## 5. Boutons

![Boutons](img/charte/boutons.webp)

| Bouton | Classe | Quand |
|---|---|---|
| Ordinaire | `button` | action secondaire : Précédent, Retirer, Importer… |
| Principal | `button.primary` | l'action qui fait avancer : Suivant, Créer, Enregistrer. **Un seul par fenêtre.** |
| Suppression | `button.danger` | supprimer, refuser, oublier : **rouge plein** (`--red-mat`), texte blanc gras |
| Icône | `button.ico` | outils d'une carte : ✎ modifier, ⧉ dupliquer, ✕ supprimer (`.ico.danger`, rouge au survol) |
| Décision en jeu | `button.btn-action` | boutons en relief des fenêtres de réaction et de début de combat. L'action principale (Activer, Intervenir) en **bleu** avec `.primaire` ; l'autre (Laisser) en **relief neutre** gris-brun `#8d8676` |
| Rond de talent | `talentRond()` | les talents et actions de la barre et des fiches (section 7) |

Le texte d'un bouton est un **verbe court**, à l'infinitif ou à l'impératif, sans point final.

---

## 6. Cartouches et pastilles

**Cartouche d'identité** (`.hero-cartouche`) : genre, espèce. Fond `#f4ecda`, bord `#cdbf9f`, coins ronds, `system-ui` 700 13 px.
**Cartouche de classe** (`.sheet-class`) : bord et encre de la teinte de la classe, fond à 16 % de cette teinte, MAJUSCULES espacées, le niveau en minuscules.

![Cartouches](img/charte/cartouches.webp)

**Pastilles de bonus** (`pastilleCarac`, `pastilleComp`) : icône de la carac ou de la compétence puis la valeur, à l'encre de sa teinte. Sur deux lignes à la création : Vitesse et caracs d'abord, compétences ensuite par ordre alphabétique.

![Pastilles de bonus](img/charte/pastilles-carac.webp)

**Pastille d'Extension** (`pastilleExtension(cle)`) : un rond de 26 px **au coin haut droit** de ce qui vient d'une extension, fond très pâle de la teinte du logo, bulle « Extension : … » au survol.

![Pastilles d'Extension](img/charte/pastilles-extension.webp)

| Extension | Teinte |
|---|---|
| Diablo | `#d2500a` |
| WoW | `#b8860b` |
| D&D | `#d32f2f` |
| Ravenloft | `#5b3a8c` |
| Faërun | `#1e5fb4` |
| Nimble | `#12898a` |
| Cthulhu | `#4f7a28` |
| Amertüme | `#1f4d55` |

**Barre de PV** (`lifebar`, jauge des tokens) : les PV en vert ; à droite, la Radiance et l'Armure collées aux PV, la Nécrose au bout de la jauge, chacune à sa part des PV max. *v1.525* : les PV chiffrés d'un aventurier au milieu de sa jauge, jamais sur la limite de ses PV (bout du vert) ni sur sa Nécrose — à défaut, juste avant ou juste après (`placePV`) :

| Part | Classe | Teintes |
|---|---|---|
| Radiance | `.pv-radiance` | or brillant `#f2c14e`, reflet `#fff3c4` |
| Nécrose | `.pv-necrose` | *v1.526* : à l'extrémité droite de la jauge (le bout des PV max qu'elle ôte), le vide des PV perdus avant elle ; aura vert sombre `#34410f`→`#4e5f19` traversée de taches `#9dbb3a99`/`#c2de5a77` et d'une lueur `#b6dc4a55`→`#c8ee5acc` qui fluctuent (2,8 s, comme un terrain dangereux) ; sa valeur dans la police des PV, en vert caca clair `#bfc65e` |
| Armure | `.pv-armure` | bleu électrique `#4fd8ff`, reflet `#b8f2ff` |

*v1.544* : les valeurs de la Radiance et de l'Armure s'écrivent sur leur part, dans la police et le contour des PV (comme la Nécrose) : la Radiance en or `#f2c14e`, l'Armure en argent bleuté `#d6ecf7`. Toutes deux tombent à la fin du combat.


**Points d'Action et de Mouvement** (`.pt.action`, `.pt.mvt`) : toujours leur icône, `img/points/pa.webp` (bleu) et `img/points/pm.webp` (brun) ; dépensé, grisé.

**Mouvement gelé** (`.gele`) : sous Gel, les points de Mouvement prennent le bleu du Gel `#8fd3f7`, cerclé de `#2f8fae`.

**Indice de performance** (`.indice-perf`, MJ seul) : en bas à gauche, dans la couche du dessus, sur toutes les pages. Une pastille de 10 px — vert `#2f7a4b` jusqu'à 50 ms par image, orange `#c2692a` jusqu'à 150 ms, rouge `#b8352f` au-delà —, puis les images par seconde en gras et la plus longue image des deux dernières secondes ; fond `#1b1410f2`, encre `#f6e9d8`, liseré `#d29180`, comme le bandeau de version. Sa croix le cache sur l'appareil ; les Réglages le rendent.

---

## 7. Ronds de talent

Un talent se montre en **rond** : fond pâle et anneau de la teinte de son type (section 3), logo au centre, nom dessous. Tailles : grand pour les actions, moyen pour les passifs, petit pour les bonus.

![Ronds de talent](img/charte/ronds-talents.webp)

Une **action bonus** (Action gratuite) a son rond **turquoise** `#2a9d8f` dans la barre d'actions (`.t-bonus`).

Un talent indisponible est **grisé**, jamais caché. Un talent qui s'ouvre (réaction, début de combat) **rayonne** de sa teinte.

---

## 8. Fenêtres

**Fenêtre** (`dialog(id, titre, html)`) : fond `--panel`, bord `--line-strong`, coins 12 px, titre en Killam, bouton ✕ en haut à droite, boutons d'action en bas à droite, le principal à droite.

![Fenêtre](img/charte/fenetre.webp)

**Fenêtre de réaction et de début de combat** (`.choix-intervention`) : sur la carte, sous sa barre de boutons, côte à côte sans se couvrir. Liseré gauche violet (réaction) ou or (début de combat), titre avec le logo du talent, deux boutons `btn-action` : le principal en bleu, l'autre en relief neutre, et une barre de temps en bas pour un délai.

![Fenêtre de réaction](img/charte/fenetre-reaction.webp)

---

## 9. Panneaux et sections

Une page est faite de panneaux `.panel` (fond `--panel`, bord `--line`). Une colonne ou une section a un titre en MAJUSCULES espacées, encre `--muted`, filet dessous (`.cat-col h3`), et son compteur dans une puce à droite.

![Panneau de talents](img/charte/panneau-talents.webp)

**Fiche d'aventurier** : en tête, l'avatar, le nom en Killam et les outils ; dessous, les cartouches genre, espèce et classe ; puis les caracs, les compétences, les talents et l'inventaire, chacun sous son titre de section.

![Fiche d'aventurier](img/charte/fiche.webp)

**Table plein écran** (écran de plus de 900 px, MJ et joueurs) : la carte prend toute la page sous le menu, d'un bord à l'autre et jusqu'en bas, sur un fond noir `#000`. Elle se tient dans la zone libre — entre les colonnes, sous sa barre, au-dessus de la place de la barre d'actions, à 12 px de chacune : ajustée, elle y tient entière ; zoomée, son bord vient au ras de cette zone, jamais plus loin. Sa barre (titre, outils, zoom) flotte en haut, entre les deux colonnes, panneau `--panel` à liseré `--line`. Les panneaux de la Table flottent par-dessus, rangés en colonnes, avec une ombre portée ; chacun se prend par son titre ou par la barrette qui paraît sur son bord haut au survol (`.prise-fenetre`), se pose où l'on veut et y reste sur l'appareil ; un double-clic sur sa prise le rend à sa colonne. Lâchée au-dessus d'une colonne, elle s'y range au-dessus ou au-dessous des autres, au même écart : une place en tirets `--line` s'ouvre là où elle ira. Aucun texte n'est ajouté. **Tab ⇥** cache cette interface — panneaux et barre de la carte ; la barre d'actions reste — et pose en haut de la carte, au style du bandeau de version (fond `#1b1410f2`, encre `#f6e9d8`, liseré `#d29180`), « Appuyez sur Tab ⇥ pour faire réapparaître l’interface. » ; Tab, un changement d'onglet ou de page la rendent.

---

## 10. Champs

Libellé au-dessus du champ, en `system-ui`, encre `--muted`. Champs sur fond `--field`, bord `--line`, focus en contour `--accent`. Une case à cocher a son libellé à droite (`.field-check`). Les champs se rangent en grille (`.edit-grid`).

![Champs](img/charte/champs.webp)

---

## 11. Journal

Une ligne par événement, en cartouche arrondi, fond et bord pâles du **ton** de l'événement. Les noms sont en gras à la couleur de leur camp, les chiffres en gras, et les dégâts s'écrivent avec l'icône des dégâts, pas avec le mot.

![Journal](img/charte/journal.webp)

| Ton | Couleur | Pour |
|---|---|---|
| `attaque` | `#3f7bc0` | coups portés |
| `talent` | `#8a63c9` | talents joués |
| `degats` | `#b8483a` | dégâts subis |
| `soin` | `#2f8a63` | soins |
| `etat` | `#a2691f` | états |
| `competence` | `#2f7d45` | tests |
| `reveal` | `#9d7b1e` | révélations |
| `carte` | `#8a6d3b` | carte, déplacements |
| `butin` | `#a8832c` | objets trouvés |

Une information qui se voit déjà (une recharge animée, un état affiché) **ne s'écrit pas** au journal.

**Aucune nouvelle ligne de journal** sans demande expresse : une porte ou des volets qu'on ouvre se voient sur la carte, ils ne s'écrivent pas.

---

## 12. Animations

- Courtes, de 400 à 700 ms, avec une courbe douce.
- Elles montrent un mouvement réel : une bille de Plasma qui part du token vers la Cellule, une flèche, une poussée.
- L'arrivée d'une animation se marque par un **éclat** bref (agrandissement et halo de la teinte).
- Si l'appareil demande de réduire les animations (`prefers-reduced-motion`), seul l'éclat reste.
- **Coups au contact (v1.442)** (`.vfx-planche`, `img/vfx/taillade|contondant|estoc.webp`) : au bout de l'élan du socle, la planche de l'arme se joue sur la cible — 16 images en bande, 530 ms, le noir de la planche changé en transparence. Lame et hache : taillade en croissant, posée en travers du coup (3,2 rayons de socle). Arme d'hast : estoc, dans le sens du coup, sa pointe dans le bord du socle (4 rayons). Le reste (masse, poings, attaque d'adversaire au nom inconnu) : choc en anneau (3,2 rayons). *v1.444* : griffes et serres — trois griffures rouges (`griffes`, 3 rayons). À distance, la flèche dessinée (`fleche`, en boucle pendant son vol) et, à l'arrivée, un éclat d'impact tourné dans le sens du tir (`impact-tir`, 2,6 rayons, du côté du tireur). Le Feu vole en boule de flammes (`feu-vol`, en boucle, tournée vers la cible, 1,6 socle) et s'ouvre en explosion (`feu-explosion`, 3,6 rayons). Chaque planche se pose à son heure — rien n'attend sur la cible. La couche des effets (`#floaters`, z-index 7) passe au-dessus des socles, même survolés. *v1.448 — États posés* : quand un état est posé sur un combattant (coup, talent, ou à la main), sa planche joue sur son socle — Gel (`etat-gel`, 3 rayons), Nécrose (`etat-necrose`, 3,2), Foudre (`etat-foudre`, 3), Poison (`etat-poison`, 3), Saignée (`etat-saignee`, 2,8), Feu (l'explosion `feu-explosion`, réduite à 2,6). Une fois par pose ; une boule de feu qui pose le Feu ne rejoue pas l'explosion. Chez les joueurs aussi, sauf sur un socle qu'ils ne voient pas. *v1.450* : le Feu qui brûle (au passage du tour, Attisement) — un anneau de flammes autour du socle (`etat-brulure`, 4 rayons) ; un soin reçu (`soin`, 3,6) ; de l'Armure gagnée et l'état Gardé (`bouclier`, une bulle, 3,2) ; un coup critique (`critique`, 4) et des dés de Plasma lancés (`plasma`, 3,6), sur la cible. Une fois par socle et par planche en 0,7 s. Le type vient de l'Armurerie, sinon du nom. Rien pour qui demande des mouvements réduits. Joué aussi chez les joueurs.
- **Ping, v1.545** (`.ping-carte`, Maj + clic sur le décor de la carte) — trois anneaux de 1,6 socle, bord de 4 px et halo, à la couleur de la classe de l'aventurier du joueur (le MJ : or `#c79a3b`), qui s'élargissent et scintillent, décalés de 0,35 s, 2,5 s en tout ; vus de toute la table. *Téléportation* (MJ, Cmd + clic sur le décor) : le combattant sélectionné va au point cliqué, sans rien déclencher.
- **Laboratoire, v1.538** — chaque pièce (à acheter, recette à apprendre, recette à fabriquer, matériaux) sous la forme de son bouton d'inventaire, au support de sa rareté (`kit-objet-*`, règles partagées avec l'inventaire et le coffre) ; dans la grille (*v1.540*), au pas de l'inventaire — 8 colonnes, 8 px d'écart, le bouton plein sa colonne, sans filets —, son prix dessous, sans nom ; l'onglet Acheter sans bloc « Autres articles » ; *v1.542* : toutes les pièces sur une seule page ; dans les listes, le bouton en 30 px devant le nom. *Recette à la Une* (MJ) : un bouton « ☆ / ★ Recette à la Une » sur la fiche de la recette (`.vit-une`, actif sur `#f6ebc8`, bord `#c79a3b`) ; la recette passe en tête des listes, marquée d'une ★ or `#c79a3b`.
- **Banc d'équilibrage, v1.536** (`#equilibrage`, Bestiaire, MJ) — le bouton « ⚖ Équilibrage » de l'en-tête remplace les colonnes par trois blocs (Duel, Matrice, Rencontre) sur le panneau `--panel`, titres en Killam 18. Tableaux en `system-ui` 13, filets `--line`. Cases de la matrice et cote de la rencontre : vert `#dff0da` (facile), jaune `#f6ebc8` (juste, moyenne), orange `#f3d9b8` (difficile), rouge `#f8d9d4` (le monstre gagne, mortelle).
- **Choix des talents d'une fiche, v1.534** (`.pick-grille`) — chaque talent en bouton carré sur le support de son genre, comme dans l'onglet Talents ; chez un adversaire, ses talents en tête, puis l'ordre alphabétique.
- **Coût d'une action dans sa bulle, v1.531** — l'icône de PA ou de PM (24 px) sur le coin supérieur gauche de la bulle, à cheval sur le bord, centrée 4 px en dedans du coin — comme la Marque d'une amélioration sur le coin opposé ; plusieurs points vont vers la droite.
- **Coffre de groupe, v1.530** — au dessin de l'inventaire de l'aventurier : ses cadres et ses couleurs, et dans chaque panneau les rangées du sac (Armes, Équipements, Objets, Trésors, Restes, Ressources, par rareté croissante), chaque pièce en carré au support de sa rareté (`kit-objet-*`), son compte au coin, sans nom dessous (sa bulle le dit). Un clic range ou reprend, Maj + clic tous les exemplaires.
- **Barre d'XP, v1.558** (`.barre-xp`) — la barre d'action d'un aventurier est le dessin fourni avec sa jauge d'XP (`img/ui/kit-barre-xp-g/-m/-d.webp`, la jauge évidée). Dessous, comme le portrait : le fond de jauge (`kit-xp-fond.webp`), l'orangé des Marques (v1.560 : `#f6b66b` → `#d8662b`) à la part du niveau en cours, pleine au dernier niveau, dix cases (`kit-xp-trait.webp`) et « 220 / 400 » au milieu, au dessin des PV (Killam 900 12 px, blanc cerné `#1d1a16`, la « / » à part). Au bout droit, par-dessus, à cheval sur la jauge et au-dessus de l'écu de DEF, l'icône de la Marque (28 px, `.barre-xp-marque` ; en bas à droite, au dessin de l'onglet Talents, v1.567 : toutes les Marques gagnées — le niveau —, dépensées ou non ; s'il en reste 1 ou plus à dépenser, la Marque rougeoie doucement (`.a-depenser`, halo `#d8662b`, 2,4 s, fixe si l'appareil réduit les animations) ; v1.569 : un clic ouvre toujours l'arbre de talents, sur l'onglet Talents ; v1.559 : celle de la planche dès qu'elle est chargée, l'étoile ✦ seulement à défaut). Les onglets de la barre (états, mouvement, ressource) montent de 8 px, au-dessus du cadre. La rangée des PV descend au milieu de sa bande (78 px des 192 de la barre). Le chiffre de la DEF de la barre se centre sur l'encre de l'écu, comme l'écu peint (`centreDefBarre`). La barre « / » des PV, à 56 % des chiffres, ne touche ni le haut ni le bas de la jauge. Le bouton Tests se grise, comme ses huit ronds, quand l'Action du tour est prise.
- **Barre du Grimoire, v1.572** (`.barre-grimoire`) — chez un aventurier qui tient le Grimoire Arcanique, au-dessus de la jauge d'XP, à gauche (v1.573 : contre le médaillon, à 150 px), glissé sous le cadre comme les onglets : le grimoire ouvert fourni (`img/ui/kit-grimoire.webp`, 344 × 83 px depuis la v1.574 : le dessin un peu aplati pour que ses cases soient carrées, de 40 px, et que le bouton du sort les remplisse) et ses 6 cases ; les sorts inscrits s'y posent, dans l'ordre du grimoire, au support et à la taille des Actions (`--b1`), et ne paraissent plus dans la barre d'action. Les onglets (états, mouvement, ressource) passent à sa droite. Sans l'habillage, les sorts restent dans la barre d'action.
- **Barre d'action, v1.527** — à gauche de la jauge de PV, la Vie et l'Endurance d'un aventurier puis ses Dégâts ; la DEF à droite de la jauge (`.pa-def`). Un bouton tiré et lâché hors de la barre la quitte (`.hors-barre`, place −1 dans `barre`), sauf l'Attaque. Depuis la fenêtre de l'aventurier, un talent de l'arbre ou de la fiche (passifs compris), un talent utilitaire, un objet à consommer du sac se glissent sur une place de la barre ; le rond suit le pointeur (`.fantome-barre`). Un passif ou un objet ajouté prend son support (gris passif, beige objet, son compte en pastille). Chez un adversaire, tous ses talents, passifs compris. *v1.529* : la Vie et l'Endurance s'écartent des Dégâts vers le médaillon (16 et 8 px), un jour égal et plus large entre les trois ; *v1.528* : pendant qu'on glisse, la fenêtre s'efface à 35 % et son voile tombe, le rond tiré est un carré au support de son genre, dans la couche du dessus ; dans la bulle des Tests, le nom de la compétence en étiquette au survol de son rond. Sur l'onglet Caractéristiques, à droite des Talents et à leur hauteur (v1.528), un bloc « Talents utilitaires » aux supports de la barre (Tests en Action, Analyser en Savoir, les autres en beige) (Analyser, Repos court, Crier, Tests de Compétence, Fouiller, Crocheter, Échanger un objet, Changer d'armes), au dessin des Talents.
- **Bouton Tests (v1.521)** — dans la barre d'actions, à droite de Crier (🎲, icône réglable comme les autres actions) : un clic épingle une bulle « Tests » avec les huit compétences en ronds (`.comp-rond`, deux rangées de quatre) ; un clic sur l'une lance le test et referme la bulle. *v1.526* : bouton d'Action (support bleu `kit-btn-action`, 1 PA dessous), à l'icône de la compétence Savoir ; la bulle « Tests de Compétence », son PA devant le titre, au bleu des Actions `#3f7bc0` ; 18 px entre les deux rangées.
- **Bouton des soins (v1.507)** — Repos court, dans la barre d'actions, sur un support vert soin (`img/ui/kit-btn-soin.webp`, le support turquoise des Actions bonus passé au vert).
- **PM hors combat (v1.506)** — sur la rosace de l'aventurier actif, hors combat, ses billes de PM restent pleines, un ∞ blanc cerné de noir (`.pt.mvt.infini`) ; *v1.533* : sur le bord bas de la bille, centré, en Killam 900 au contour noir de 3,5 px, comme les caractéristiques.
- **Course, Analyse, bulles de réaction (v1.501)** — À chaque pas d'un adversaire de l'IA, une traînée de poussière (`poussiere`, 2 sur 1, 1,4 socle de haut) part du dos de son socle, à l'opposé de son pas, 600 ms. L'Analyse joue sur l'adversaire analysé un anneau bleu et or que balaie une loupe (`analyse`, 3,6 rayons). Au-dessus d'un aventurier, un talent qui attend sa réponse (début de combat, Intervention, Vengeance) se montre dans une bulle à pointe au cadre de son type (`img/ui/kit-reaction-action|bonus|maitrise|reaction|mouvement|passif.webp`), son icône dans le carré avec de l'air autour, 0,6 socle de large (v1.502), au-dessus de la barre de PV, flottant de 3 px (v1.503, immobile sous la souris), un halo doré qui pulse. Joués chez les joueurs aussi ; rien pour qui demande des mouvements réduits (la bulle reste, sans pulsation).
- **Dés en relief (v1.582)** (`.des-relief`, `.de-relief`, Paramètres › Apparence, réglage de l'appareil, bouton Activer / Désactiver, éteint par défaut) — chaque jet roule sur la Table : un cube par dé, à la couleur du dé du jeu (`--die`), chiffres en Killam 900 (encre `#1b2124`, `#f4f6f2` sur un dé sombre), le reflet des dés du journal (`#ffffff66` → `#ffffff00` → `#0000002e`), arêtes `#0000002e`, faces de côté assombries (`#0000002e` → `#0000005e`), ombre au sol `#0000005e` ; 50 px, 40 au-delà de 10 dés, 30 au-delà de 20. La troupe lance de la gauche, les adversaires de la droite, la DEF lancée roule en face, sur sa rangée. 0,95 s, 25 ms entre deux dés, puis ils restent 1,1 s et s'effacent. Ils s'arrêtent dans la moitié de la carte où la cible n'est pas. Tant qu'ils roulent, rien ne dit le résultat : ni le chiffre qui monte, ni la ligne du journal (`.des-attend`), ni les PV, ni l'éclat du critique ou de l'état posé. Un clic ou une touche les arrête. Rien pour qui demande des mouvements réduits.
- **Section VFX de l'onglet Icônes (v1.576, MJ)** (`.vfx-liste`, `.vfx-carte`) : une carte par effet (`VFX_LISTE`, editor.js) — une image de sa planche sur fond `#000`, 120 px de haut (les images seules, arcs et traits, en entier), son nom de fichier, quand il se joue, et ce qui le joue dans le code (`code`, encre `--muted`). Cartes sur `--panel-2`, liseré `--line`. Un VFX ajouté s'y ajoute.
- **Sorts de l'Arcaniste (v1.575)** (`.vfx-arcane-vol`, `.vfx-arcane-impact`, `.vfx-trame`, `.vfx-trame-explosion`, images de Valentin dans `img/vfx/`, noir changé en transparence) : *Trait Arcanique* — un trait d'énergie bleu (16 images en boucle) file du lanceur au bord de la cible en 480 ms et y éclate (planche, 530 ms). *Forcer la Trame* — de chaque allié au contact de la cible, un trait (`trame-trait`, fin au départ, large à l'arrivée, né un peu derrière l'allié) se déroule jusqu'au centre de la cible, qui explose (planche). Les autres tables les voient ; un appareil au calme, non.
- **Foudre (v1.399)** (`.vfx-foudre`, `.vfx-foudre-impact`, images de `img/vfx/`) : quand le porteur de la Foudre se déplace, un arc jaune part de son socle vers le touché le plus proche, puis rebondit de touché en touché ; il tremble (trois dessins alternés) et s'efface en 400 ms, chaque rebond 95 ms après le précédent. Chaque touché reçoit un éclat en étoile, large de 1,2 socle. Aucun texte, aucune ligne au journal. Un joueur ne voit pas l'arc d'un combattant qu'il ne voit pas.
- **IA au tour par tour, v1.413** (`ia-tour.js`) : deux boutons de la barre de la carte du MJ, à droite de « Mouvement limité », du même modèle que les autres (`.on`, même bulle) — 🤖 « Adversaires menés par l’IA » et, affiché seulement quand le premier est allumé, 👥 « Aventuriers menés par l’IA ». Allumé, la bulle de 🤖 dit en une phrase où en est l'IA (v1.414) : ce qu'elle attend — « Elle attend que Kaël, Seth dépensent leurs PA — ou ton clic sur « Tour suivant ». », le combat parti tout seul, aucun adversaire révélé —, ou ce qu'elle fait. L'option allumée, « Débuter le combat » reste affiché tant que le MJ n'a pas lancé ce combat à la main. L'IA n'ajoute ni texte, ni ligne au journal, ni marque sur les socles : ses coups écrivent les lignes habituelles de la table.
- **Fiche d'adversaire, v1.410** : deux menus sur une ligne, sous Taille du socle / Type / Extension / Nature — « Focus » (Plus proche, PV bas, PV haut, DEF basse, Plus fort, Plus faible) et « Priorité d’action » (Au contact d’abord, À distance d’abord). Champs ordinaires du formulaire ; toujours une valeur choisie, jamais d'option vide.

---

## 12 bis. Habillage (v1.420 la Table, v1.421 tout le site, v1.422 la fiche Aventurier)

Le nouvel habillage tient dans `refonte.css`, entièrement sous `body.ui-refonte`. Il est allumé par défaut ; Paramètres › Apparence › « Nouvel habillage » (Activer / Désactiver, réglage de l'appareil) rend l'interface d'avant, partout. En mode nuit, l'interface reste celle du mode nuit. Il ne touche qu'aux supports : illustrations, icônes, jetons, portraits, dés, carte et logo restent tels quels.

- **Palette** : parchemin `#EDE5D2`, ivoire `#F7F2E7`, charbon `#191917`, brun sombre `#302820`, bronze `#AA8146`, encre `#29251F`, encre secondaire `#82796B`, rouge `#A24032`, vert `#608354`, bleu acier `#466B8C`. Filet : bronze à 35 % (`#AA814659`). Rayon : 3 px (4 px pour les modules).
- **Variables du site (v1.421)** : sur tout le site, elles prennent la palette — fond `#E6DCC6`, panneau `#F7F2E7`, panneau 2 `#EDE5D2`, champ `#FBF8F1` (plus de blanc), bouton `#EFE7D5`, survol `#E5D8BC`, piste `#D9CCB1`, sélection `#E9DFC7`, puce `#3028200f`, filet `#CDB993`, filet fort `#AA8146`, encre secondaire `#6F675A` (un peu plus foncée, pour se lire), accent `#8E6A36` (bronze foncé, lisible en texte), sur accent `#F7F2E7`, désactivé `#D6CDBB` / `#8B8371`, fond choisi `#EFE6CF`, gris des ronds inertes `#CFC5B2`.
- **Trois niveaux de surfaces (v1.421)** :
  - *Niveau 1* — les grands conteneurs (panneaux des pages, colonnes de la Table, blocs de l'Accueil et des Règles, fenêtres) : le cadre `img/ui/cadre-clair.webp` en neuf zones, 11 px, coins à encoche ; son centre, une vignette sans motif, s'étire. La fenêtre des Stats de combat garde son propre cadre doré.
  - *Niveau 2* — les modules (sections repliables, barres d'outils, réglages, cartes de héros, cartes de version…) : un filet `--line`, une surface sobre, 4 px d'arrondi.
  - *Niveau 3* — boutons, champs, cases : 3 px d'arrondi ; contour `--line-strong` pour les boutons du site, `--line` pour les champs ; focus clavier en bleu acier ; bouton principal en dégradé bronze `#b88d50`→`#8f6a35`, bord `#6f5226` ; désactivé à demi-teinte. Ces règles n'ont pas plus de poids que celles d'origine : un bouton qui a son propre style le garde.
- **Navigation** : le logo sur le parchemin, Vue / Partager / Table en ligne à droite sur la même ligne ; dessous, les onglets sur une bande brun-charbon bordée de bronze ; l'onglet actif souligné de bronze ; un onglet ouvert aux joueurs garde sa marque, un filet bleu acier.
- **Outils de la carte et barre d'action** : le cadre sombre `img/ui/cadre-sombre.webp` en neuf zones (11 px) ; boutons d'outils d'au moins 30 px, filet bronze ; l'outil actif en dégradé bronze.
- **Combattants** : lignes à filet léger `#CDB99399` sur ivoire translucide, le camp en filet à gauche (vert la troupe, rouge les adversaires), la sélection en bronze.
- **Infobulles (v1.438)** : avec l'habillage, toutes les infobulles du site — talents, objets, actions, outils, menus, compétences, modèles du Bestiaire, joueurs connectés, calculs — sont dans le même cadre : `img/ui/kit-bulle.webp` (neuf zones, 34 → 17 px, centre de parchemin `#f0e1cf`), marge intérieure 12 px 16 px 12 px 19 px, ombre portée `#29251f59`. La pointe est un morceau d'une bulle de la même planche, son bord compris (`kit-bulle-pointe.webp`, 40 × 23 px) : posée sur le bord bas, son trait prolonge celui du cadre ; retournée sur le bord haut quand la bulle passe sous ce qu'elle décrit ; toujours face au centre de l'élément survolé. Le cadre habille la carte de la bulle (chacune des deux bulles d'un palier, le cadre d'un satellite, la bulle des joueurs elle-même). La teinte de la bulle — type du talent (`--teinte`), rareté de l'objet (`--rarete`), sinon bronze `#B8935A` — se lit dans un filet de 3 px, arrondi, le long du bord gauche, à l'intérieur du cadre ; le fond n'est plus teinté. Les bulles de comparaison (Maj) ont le même cadre, sans pointe. Sans l'habillage : les bulles teintées d'avant. **Teintées (v1.439)** : la bulle d'un bouton de la barre d'action prend la couleur de son support (Action, Maîtrise, Mouvement, Réaction, Bonus, Passif) ; ailleurs, celle du type du talent qu'elle décrit. Cadres et pointes `kit-bulle-<genre>.webp`, `kit-bulle-pointe-<genre>.webp`, générés depuis ceux de la planche : bord à la couleur du bord du bouton (action `#4776a6`, maîtrise `#ad7922`, mouvement `#875c3c`, réaction `#83669d`, bonus `#468b80`, passif `#707070`), fond à celle de son centre éclaircie de moitié vers le blanc, reliefs gardés. Une bulle teintée n'a pas de filet ; les objets et les bulles sans genre restent en parchemin, avec leur filet.
- **Indice de performance (v1.437)** : avec l'habillage, la pastille « N i/s · N ms » se tient dans la bande sombre des onglets du menu, à droite, centrée sur sa hauteur (fond `#1919178c`, filet `#B8935A8c`, sans ombre) ; elle suit la bande quand la page défile. Sans l'habillage : en bas à gauche.
- **Boîtes de la Table libres (v1.435)** : en mode « ⇔ Redimensionner les panneaux », chaque boîte de la Table (Tour, Combattants, Points de vie, Journal) se prend n'importe où — hors boutons et champs — pour la déplacer, et se redimensionne par son coin inférieur droit (carré de 20 px, tirets orange comme les autres poignées). À moins de 11 px d'un bord de la Table ou d'une autre boîte, elle s'y colle à 12 px d'écart, ou s'aligne sur elle ; lâchée sur une colonne, elle s'y range comme avant. Place, largeur et hauteur sont gardées sur l'appareil. Double clic sur le coin : la boîte reprend sa hauteur d'elle-même. La barre d'action suit la même règle : on la tire pour la déplacer, son coin inférieur droit l'agrandit ou la réduit d'un bloc (de 0,4 à 2,5 fois) ; double clic sur son coin : elle revient au bas de l'écran, à sa taille d'elle-même. Une colonne ne s'arrête au-dessus de la barre que si celle-ci est au bas de l'écran.
- **Barre d'action d'un adversaire standard (v1.435)** : le même dessin en gris — `kit-barre-action-gris`, `kit-jauge-gris`, `kit-rond-gris` ; fond du médaillon sans portrait : rouge à 16 % sur `#E2E2E2`. Élites, boss et PNJ gardent la barre beige.
- **Journal : jetons et taille du texte (v1.435)** : dans une ligne du journal, le nom d'un combattant est remplacé par son jeton (1,7 em, cerclé de sa couleur ; sans image, son initiale) ; le nom se lit au survol. 2 px entre deux vignettes. Dans les options du journal, sous les filtres, deux boutons « A− » et « A+ » règlent la taille du texte et des vignettes, de 0,7 à 1,6 par pas de 0,1 (réglage de l'appareil).
- **Journal en vignettes (v1.434)** : chaque ligne du journal tient dans une vignette (`img/ui/kit-j-*.webp`), cadre en neuf zones (40 → 16 px), 40 px de haut au moins. Une ligne qui commence par le nom de quelqu'un de la troupe ou d'un PNJ allié, et une parole de joueur : flèche à gauche, 22 px d'écart à droite. Une ligne qui commence par le nom d'un adversaire : flèche à droite, 22 px d'écart à gauche. Une annonce, qui n'est de personne : la barre sans flèche `kit-j-annonce`, centrée. *v1.442 (planche fournie)* : cadre à bords droits en neuf zones (40 → 8,8 px) ; la flèche est une pièce à part, entière, sans fondu ni rognure (`kit-j-<variété>-g` / `-d`, 17,6 × 24,6 px), posée au milieu du bord qu'elle dépasse de 7,7 px, et qui ne se déforme pas quand la vignette grandit. v1.451 : une seule variété, le beige de la planche, pour toutes les lignes (annonces comprises, cadre sans flèche) ; 8 px de jour sous la dernière vignette. « Tour N » : la pilule `kit-j-tour` entre deux filets. Texte en encre sombre, même quand le journal est en transparence.
- **Hauteur du journal (v1.434)** : en mode « ⇔ Redimensionner les panneaux », une poignée au bas du journal règle sa hauteur (150 px au moins, gardée sur l'appareil avec les largeurs) ; double clic : il remplit de nouveau sa colonne.
- **Barre de carte sans titre (v1.434)** : avec l'habillage, le nom du lieu ne s'écrit plus dans la barre du MJ (l'XP et la part de gain restent) ; ronds de 28 px, 4 px entre deux : tout tient sur une ligne dès 900 px de barre.
- **Combattants en jetons (v1.429)** : le panneau Combattants ne montre que de petits jetons de 36 px, ceux de la carte — troupe : liseré `#9fc8b1` sur fond `#284a40` ; adversaires : `#d29180` sur `#633e38` ; PNJ alliés `#8fb6e0` sur `#2b4466`, neutres `#dcc074` sur `#5c4a1e` ; ombre `#0008` ; sélection : anneau blanc `#ffffffee` et halo de la couleur du camp (`#9fc8b1d9`, `#d29180d9`). Ni anneau de PV, ni DEF, ni pastilles, ni case autour ; nom et PV au survol, numéro des doublons en bas à gauche. La piste de dés et la fiche du combattant ne s'affichent plus sur la Table (`#piste-des`, `#sheet` cachés) : le journal dit les jets, la barre d'action porte le combattant sélectionné. **v1.441** : quatre jetons par ligne, dans chaque groupe (le groupe replié des adversaires cachés compris) ; sous chaque jeton, une bille bleue (`img/points/pa.webp`, 9 px) par point d'Action qui lui reste — elle s'en va quand il le dépense ; numéro des doublons en bas à gauche du jeton. Les adversaires sont rangés dans l'ordre de leurs numéros (ceux d'un même nom ensemble, à la place du premier) ; un vaincu garde sa place. Hors de vue de la troupe, ou pas encore révélé : le jeton grisé à 55 %, sans contour en pointillé. Le groupe s'appelle « Adversaires », chez le MJ comme chez les joueurs.
- **Arbre de talents en frise (v1.449)** (`editor.js`, `ARBRE_FRISE`) : de gauche à droite, une ligne dorée (12 px, `#c99a3c` ; grise `#7d7a74` à 40 % au-delà du dernier palier ouvert, une part du suivant dorée à proportion des Marques dépensées) qui finit en flèche. Le talent initial au bout gauche, sur la ligne. Puis une colonne par palier, séparées de pointillés : Actions, Mouvements, Réactions au-dessus de la ligne, Passifs et Actions bonus dessous, deux de front (au-delà, une rangée de plus, plus loin de la ligne), tous en carrés de 84 px ; le talent central d'un palier se range sur la rangée de sa nature. Chaque rangée est réunie par une accolade dont la pointe touche la ligne, sur le repère des Marques du palier (20, 40, 60, 100 ; rien sous le premier). Les améliorations : une rangée de Marques de 17 px sous leur talent (pleines si tenues, grises sinon). Avec l'habillage, les talents prennent le bouton carré de leur genre (`kit-btn-*`) : tenu en couleur, à prendre un peu pâli, hors d'atteinte en gris. La frise tient dans la largeur de la zone ; chez le MJ, les colonnes (tronc commun, spécialisations) s'empilent et la fenêtre défile. Les données ne changent pas : `ARBRE_FRISE` à false rend l'arbre en paliers.
- **v1.451** — *Arbre en frise, chez le MJ* : au bout de chaque rangée d'un palier, + (une place de plus, 8 au plus) et − (la dernière place vide en moins) ; les places se comptent par colonne, palier et rangée (`catalog.placesFrise`, 2 d'office) ; un talent au-delà des places se range après elles. Au survol d'un talent, ✕ au coin : il quitte l'arbre (reste au catalogue), sa place reste vide. Glisser un talent sur une place ou sur un autre talent l'y range ou les échange. *Focus* d'un adversaire standard : la rosace en gris (`kit-focus-gris`). *Barre d'action* : à gauche de la jauge de PV, le bonus de Dégâts et la DEF en icônes de 40 px (chiffre cerné, comme sur la fiche), tant que les PV se lisent ; la barre d'un adversaire fait 290 px de ligne au moins. *Cible au survol d'une attaque* : une flèche dorée (`#f2c14e` → `#c99a3c`) monte et descend au-dessus de chaque combattant visé. *Bulle d'un combattant* : grise pour un adversaire standard, beige sinon (plus la teinte de son premier talent). *Jauge de PV* : contre la Nécrose, la jonction est droite. *Carte d'aventurier* (page Aventuriers) : à la largeur de ce qu'elle porte.
- **v1.452 — PA et PM autour du médaillon** (`.pa-billes`) : avec l'habillage, les billes des points d'Action et de Mouvement quittent les onglets pour le cercle du médaillon de la barre d'action — les PA à gauche du losange du haut, les PM à droite, en arc (23° de l'une à l'autre depuis v1.457, 71 px du centre), billes de 28 px dans le rond du kit (`kit-rond`), l'icône à ras de son bord intérieur ; dépensée, le rond reste vide. Plus de rond du gabarit derrière les billes. Les onglets gardent les états, les cases de déplacement et la ressource de classe.
- **v1.453** — *Arbre en frise* : 3 paliers depuis v1.455, ouverts par le niveau de l’aventurier (1, 10, 20 ; le 30 de v1.453 a rejoint le 20) ; le repère d'un palier sur la ligne est une pilule « Niv. N » (fond `#F3E7D3`, bord `#c99a3c`). Chez le MJ, le ✕ d'un talent est toujours visible (le talent initial compris), et un ✕ rond à droite de chaque repère supprime le palier entier après confirmation (ses talents quittent l'arbre, ses places tombent à 0 ; + les rouvre). *Page Aventuriers* : la vignette entière prend la couleur de la classe (26 % sur le papier du kit), plus de barre en haut ; portrait et nom descendus ; le symbole de la classe (l'icône de son talent de classe, 18 px) devant son nom ; « Talents libres » est une seule case dans la barre du haut ; le bouton « Icônes des caracs et compétences » devient « Icônes ».
- **v1.454** — *Flèche de visée* : au survol d'une action, au-dessus de chaque cible, la flèche de la planche fournie (`kit-vise-<genre>`) à la couleur du bouton : bleu Action, turquoise Action bonus, or Maîtrise, violet Réaction, brun Mouvement, gris Passif ; 42 % du socle, elle monte et descend. *Infobulles* : plus de filet coloré à gauche ; la bulle d'une pièce prend la couleur de sa rareté (`kit-bulle-<inhabituel|rare|mystique|epique|ressource>`, commune : beige). *Barre d'action* : « + n » pour les Dégâts ; la jauge dit « 12 / 20 » suivie du symbole des PV (22 px) ; Dégâts, DEF, PV et chaque bille PA/PM ont leur bulle de détail au survol ; un point dépensé s'évanouit (la bille grossit à 2,1 et s'efface en 0,52 s, autour du médaillon et sous le jeton de la liste). Les états des onglets n'ont plus rien derrière eux ; leur compte, en pastille de 13 px au coin haut droit. *Jauge de PV* : l'Armure sans halo, la jauge rogne ses parts à son arrondi.
- **v1.455** — *Arbre en frise* : trois paliers (1, 10, 20) ; les bras des accolades finissent au milieu des talents. *Page Aventuriers* : la teinte de la classe couvre toute la vignette, cadre compris ; plus de joueur sur la vignette. *Accueil* : sous le niveau d'un aventurier, son joueur (« MJ » sans joueur), à la place du lieu. *Fiche* : la pastille d'Extension de la classe déborde du cartouche sans être rognée. *Mode ⇔* : chaque bord d'une boîte (8 px) la redimensionne de son côté, le pointeur prend la forme du bord.
- **v1.456** — *Flèche de visée* : un talent qui ne vise personne la montre au-dessus de son porteur (couleur de son genre) ; Analyser la montre au-dessus de l'adversaire visé. *Analyser* : bouton au bleu de la compétence Savoir (`kit-btn-savoir`). *Journal* : un état se dit par son icône (1,35 em, son nom au survol), dans les lignes d'attaque comme dans les autres. *Dégâts* de la barre : « +3 » resserré.
- **v1.457** — *Arbre en frise* : le talent initial plus près de la première colonne ; plus de flèche au bout de la ligne ; plus de bandeau de colonne (« Tronc commun ») ; la frise se centre en hauteur dans son bloc. *Flèche de visée* : rien pour un bouton indisponible. *Page Aventuriers* : les six boutons d'une vignette sur le carré des boutons de la barre (`kit-btn-autre`).
- **v1.458** — *Journal* : une vignette tient dans les 4/5 de sa ligne (la troupe à gauche, un adversaire à droite, une annonce au milieu) ; 12 px de jour sous la dernière ; plus de tête de mort ; au survol, l'icône d'un état ouvre sa bulle (nom, effet) et un jeton une bulle à son nom. *Jauge de PV* : la Nécrose puis l'Armure collées au bout des PV, le vide des PV perdus après elles. *Analyser* : sa bulle au bleu de Savoir (`kit-bulle-savoir`). *Bulles d'action* : plus de jetons des cibles au bout. *Cible d'un geste bénéfique* (un allié, soi-même) : cernée de vert `#3d7a5b`.
- **v1.459** — *Arbre en frise* : le repère « Niv. N » d'un palier à l'intersection (sur la séparation qui l'ouvre), son ✕ juste à droite ; le talent initial plus à droite sur la ligne ; la frise se cadre seule, sans seconde réduction : elle prend la largeur de son bloc ; un palier masqué sans talent central n'en montre plus. *VFX* : l'attaque d'opportunité (au déplacement, au tir ou au sort au contact), une croix de feu dans un anneau (`opportunite`, 3,4 rayons).
- **v1.461 — Arbre en frise, de haut en bas** (`FRISE_VERTICALE`) : le talent initial en haut, la ligne qui descend, les repères « Niv. N » sur la ligne aux intersections, séparations horizontales ; les Actions, Mouvements et Réactions à gauche de la ligne, les Passifs et Actions bonus à droite, l'un sous l'autre (124 px), réunis par une accolade tournée vers la ligne ; les Marques des améliorations sous chaque talent. Tout se transpose d'un bloc (x ↔ y) sans faire tourner le contenu des pièces ; à false, la frise couchée revient.
- **v1.463** — *Arbre en frise, chez le MJ* : plus de boutons + et − ; au bout de chaque rangée, une place en pointillés or « + » (84 px, 55 %) ajoute une place ; chaque place vide porte un ✕ qui la retire (les talents d'après remontent). Le ✕ d'un talent garde son clic sous Safari (le talent n'est plus glissable pendant l'appui sur un bouton).
- **v1.464** — *Journal* : plus de ligne « … est révélé / sont révélés » (le « Révélé ! » flotte toujours sur la carte). *Barre d'action* : le chiffre des Dégâts (27 px) à la hauteur de celui de la DEF (écu de 30 × 36 px).
- **v1.465 — Arbre en frise, chez le MJ** : debout, chaque rangée d'un palier est une seule file (gauche : Actions, Mouvements, Réactions ; droite : Passifs, Actions bonus), sans chevauchement ; la place « + » est la dernière de la file, posée comme les autres ; l'accolade réunit les seules vraies places, sa pointe au milieu d'elles (un talent seul : petite accolade) ; plus de place « centre » vide ; plus de ✕ pour supprimer un palier.
- **v1.466** — *Barre d'action* : la DEF s'écrit comme les Dégâts — l'écu vide (`BONUS_DEF`) en icône de 40 px, le chiffre en texte Killam 900, 24 px, contour 5 px, comme celui des Dégâts : même taille par construction (l'écu au chiffre dessiné dans l'image n'y sert plus).
- **Cellule à Plasma (v1.475)** — avec l'habillage, ses dés (22 px) se posent sur le quart bas gauche du cercle du médaillon (v1.480 ; le bas droit est à l'adversaire ciblé), au rayon des billes des PA/PM (71 px), centrés sur 135° et espacés de 25° (2 ou 3 dés) ; plus d'onglet Plasma au-dessus de la barre.
- **Arcanes de l'Arcaniste (v1.562)** (`.de-plasma.de-arcane`) — à la place de la Cellule (même anneau, mêmes 22 px), un dé bleu électrique `#1ea8e0` (v1.573 : la teinte de l'Arcaniste) par Arcane ; armé (`.arme`) il luit `#8fd3f7` et grossit (× 1,18). Rien quand il n'y a pas d'Arcane. v1.581 : au-delà de 5, les dés se resserrent sur 100° de l'anneau, sans jamais couvrir les PA et PM ; au survol, une bulle (`.bulle-extension`, teinte `#1ea8e0`) dit combien il y en a, combien partent au prochain sort, et ce qu'un clic fait. **Grimoire** (`#grimoire-dialog`) : la fenêtre ordinaire ; 3 lignes d'emplacements (rond du sort, nom, « Effacer » ; « — » si vide), puis les sorts connus avec « Inscrire » ; pendant les 3 secondes d'inscription, la barre de temps des choix (`.choix-intervention-compte`).
- **Frise sans bandeau (v1.475)** — hors de la fiche d'un aventurier (« Vue joueur » du MJ), aucun bandeau coloré ni barre d'XP au-dessus de la frise. La frise se cadre sur son contenu et ses places debout se suivent de 110 px : elle occupe davantage son onglet.
- **Bulle d'un objet (v1.474)** — la bulle d'une pièce prend exactement les couleurs de son bouton (fond et bord pris à `kit-objet-*`) : `kit-bulle-<rareté>.webp` et sa pointe, commune comprise (gris #d3d2d0 / #888986).
- **Journal (v1.488)** — ni filet entre les lignes ni bande colorée à gauche : le texte seul. Les combattants s'y montrent par leur jeton (v1.489, rétabli) : leur image cerclée de leur couleur, 1,7 em, leur initiale sans image ; le nom au survol.
- **Bouton « envoyer les joueurs ici » (v1.488)** — sous l'onglet actif, un rond de 24 px, fond #1d1a16, bord et signe ⌖ dorés (#c99a3c / #E0B36A), au-dessus de la page. Il ne paraît qu'au survol de l'onglet actif (v1.489) et s'efface un demi-instant après.
- **Fenêtre des PV (v1.489)** — à la taille de ses boutons, en largeur et en hauteur ; plus de bouton « Sortir du combat ».
- **Armure dans la jauge de PV (v1.482)** — l'Armure suit immédiatement les PV : elle part de sous le bout arrondi de la jauge verte (16 px glissés dessous, la jauge verte passe devant) et finit elle-même en arrondi ; aucun coin sombre entre les deux. Avec de la Nécrose ou de la Radiance entre elles, la jonction reste droite.
- **Cercle de l'adversaire ciblé (v1.480)** — dans la barre d'action, le cercle du focus prend la couleur du type de l'adversaire : standard gris (`kit-focus-gris`), solitaire rouge #c8523f, boss violet #9b6fb5, élite (alpha) doré #c9953f (`kit-focus-solitaire|boss|alpha.webp`, reteints depuis `kit-focus.webp`) ; un allié garde le beige.
- **Marques (v1.481)** — le prix d'un talent ou d'une amélioration de classe se montre en Marques (l'icône, sans chiffre) : une, ou deux pour une amélioration majeure ; seulement tant qu'il reste à acheter (rien sur ce qui est tenu ou gratuit), grisées quand l'aventurier n'en a pas assez. À cheval sur le coin haut droit (v1.484) : de la fiche du talent, de la carte d'une amélioration, du bouton dans la frise — 30 px à l'écran partout, le centre de la première 4 px en dedans de l'angle (sur son arrondi) ; la seconde (majeure) à sa gauche, sans la déplacer (v1.485). Colorées sur ce qui est accessible, grisées seulement sur un talent fermé (palier pas ouvert, arbre pas atteint) ou une amélioration dont le talent n'est pas pris. Sous le nom d'une amélioration : « Mineure » ou « Majeure », comme « Action » sous celui d'un talent. Chez le MJ qui édite une classe, un clic sur les Marques d'une amélioration la bascule mineure / majeure ; l'éditeur de talent le règle aussi (Coût : Mineure — 1 Marque / Majeure — 2 Marques), et coche le « Talent de départ (gratuit, 0 Marque) » d'un talent.
- **Vignette d'aventurier (v1.499)** — sous la pastille de classe, le niveau « Niv. N » dans la pastille de l'Accueil (`.vignette-niv`, même style que `.accueil-niv`) ; le portrait remonte pour que le bloc reste centré, la vignette garde sa hauteur.
- **Onglet Talents à Marques (v1.496)** — seulement s'il reste 1 Marque ou plus à dépenser : à droite du nom, l'icône de Marque (26 px) et le nombre blanc cerné de noir (`.marque-gain.onglet-marques`) ; l'onglet rayonne doucement d'un halo doré (#f2a53a, 2,4 s, fixe si l'appareil réduit les animations).
- **Talents de la page Caractéristiques (v1.494)** — en boutons carrés sur le support de leur genre (`img/ui/kit-btn-*.webp`), comme dans l'onglet Talents et l'arbre ; les bonus gardent leur forme. L'habillage (`img/ui/`) employé par les feuilles de style se charge d'avance, à l'ouverture de la partie.
- **Améliorations dans une bulle (v1.492)** — chaque ligne d'amélioration commence par l'icône de Marque (14 px, `.am-marque`), à la place de l'ancien ⇧. Au survol d'un talent de l'arbre, sa bulle liste toutes ses améliorations, grisées (`.non-acquise`) celles que l'aventurier n'a pas ; la fiche du talent dans le panneau ne les répète pas. Les cartes d'amélioration du panneau ont 16 px de plus au-dessus, pour que leurs Marques ne touchent pas la carte du dessus.
- **Cartouche du niveau (v1.481)** — le niveau de l'aventurier, sur la ligne de la frise, a la taille des cartouches des paliers (11 / 19 px, bord 2 px) et le doré orangé des Marques (dégradé #f2a53a → #e07b1c, texte blanc, bord blanc).
- **Bloc d'espèce (v1.478)** — ses talents s'écartent comme ceux d'un palier de l'arbre (écart de 0,31 × leur taille, soit 26 px pour 84) ; le titre a 16 px au-dessus et 12 px dessous. Le cadre de l'arbre ne dépasse jamais sa zone : son bord bas reste visible.
- **Fiche d'un aventurier, onglet Talents (v1.477)** — le bloc de l'arbre a exactement la hauteur qui reste dans la fenêtre telle qu'elle s'affiche vraiment (plafonnée par le navigateur) : la frise est cadrée et rognée dans sa zone, la fiche du talent prend ce que l'espèce lui laisse — la fenêtre ne défile jamais. Les talents d'espèce ont la taille à l'écran de ceux de la frise (`--taille-talent`), et leur bloc s'y adapte.
- **Onglet Talents d'un aventurier (v1.476)** — tout tient dans la fenêtre (même taille pour tous les onglets, celle du Bonus quand il y en a un) : rond de la fiche à 68 px, améliorations deux par ligne (prix à 0,7 en haut à droite de chacune). Le bloc d'espèce : son titre, puis ses quatre talents en carrés de 52 px au bouton de leur type, deux par deux, centrés. Si la fenêtre défile encore, la frise se recadre plus petite. La ligne de la frise s'arrête 16 px après les dernières places.
- **Frise : deux colonnes au plus (v1.474)** — chaque rangée d'un palier a au plus deux colonnes de deux places de chaque côté de la ligne (quatre places) ; plus de « + » au-delà.
- **Objets de l'inventaire (v1.472)** — dans la fiche d'un aventurier, chaque objet (porté ou dans le sac) prend en entier le bouton de sa rareté, contour compris : `img/ui/kit-objet-gris|vert|bleu|violet|orange.webp` (planche 877) pour commun, inhabituel, rare, épique, légendaire ; plus de cadre beige par-dessus.
- **Fenêtres sans titre (v1.472)** — Tour de combat, Combattants et Points de vie n'affichent plus leur titre ; le numéro du tour reste. Le Tour de combat porte « Tour ennemi » (MJ, en combat), entre « Tour suivant » et « Fin du combat ».
- **Ressusciter depuis la vignette (v1.551, `.vignette-rez`)** : chez le MJ seul, sur la vignette d'un aventurier mort (page Aventuriers), un bouton icône `button.ico` portant l'icône des planches nommée « Vie » (30 px ; *v1.552*), à défaut « ❤ » en `--red-mat` 20 px, au coin supérieur droit ; il sort du gris de la carte (enveloppe `.vignette-rez-porte`). Infobulle « Ressusciter <nom> ».
- **Combat v2 (v2.001, `#combat-v2-switch`)** : chez le MJ, dans les Paramètres, sous l'indice de performance, une ligne `.reglage` « Combat v2 (bêta) » et un bouton du site, « Activer » ou « Désactiver » (principal quand il est allumé). Le libellé dit ce qu'il porte : « DEF lancée ». Le Combat actif (temps réel) est retiré en v2.012.
- **DEF lancée sur l'écu (v2.001)** : sous Combat v2, le chiffre de l'écu reste blanc cerné de `#1d1a16` pour une DEF blanche, rouge `#e5483b` pour une DEF rouge ; le Blocage s'écrit « +2 » en petit (38 % de la hauteur de l'écu), blanc cerné de `#1d1a16`, en bas à droite de l'écu. Partout où l'écu paraît (fiche, liste des combattants, bulles de pièce, Bestiaire). Formulaire d'objet et tableaux de l'Armurerie et du Bestiaire : « DEF rouge » (case à cocher, `field-check`) et « Blocage » (champ du site), seulement sous Combat v2.
- **DEF lancée au combat (v2.001)** : sur la piste des dés, une seconde ligne, celle de la cible : ses dés de DEF (dés Simples blancs ou Lourds rouges), son Blocage en bonus. Dans la bulle des dégâts du journal (`bulle-detail-degats`) : « − », les dés de DEF, puis « − 2 de Blocage », avant le total ; aucun dé n'est plus barré par la DEF.
- **DEF noire (v2.002)** : une DEF noire s'écrit sur l'écu en chiffre noir `#2a2622` cerné de `#f6e9d8`. Formulaire d'objet et tableaux de l'Armurerie et du Bestiaire : « Couleur de DEF » (liste Blanche, Rouge, Noire) remplace la case « DEF rouge ».
- **Écus de DEF par couleur (v2.003)** : sous Combat v2, l'écu de chaque couleur de DEF prend l'icône que le MJ lui donne dans « Icônes des caracs et compétences » (titre « Écus de DEF (Combat v2) » : DEF blanche, DEF rouge, DEF noire), tirée en grand de sa planche (`planches/DEF.webp`, six formes × trois couleurs, découpée d'office) ; le chiffre par-dessus, à sa couleur, comme avant. Sans icône choisie, ou Combat v2 éteint, l'écu bleu `BONUS_DEF.webp`.
- **Écu net et franc (v2.004)** : l'écu se redessine à la taille du zoom à deux doigts (une fois le geste fini) ; une DEF tenue de l'équipement (`.ecu.verrou`) garde son écu à pleine opacité — seul le curseur dit qu'on ne la clique pas.
- **DEF de Combat v2 dans la barre d'action (v2.005)** : l'écu vide de sa couleur (celui choisi, sinon le bleu) en icône de 40 px, le chiffre en texte par-dessus, rouge `#e5483b` pour une DEF rouge, noir `#2a2622` cerné de `#f6e9d8` pour une noire ; le Blocage « +2 » en petit (14 px, blanc cerné de `#1d1a16`) en bas à droite. L'icône de la DEF elle-même (bonus, textes) devient l'écu de la DEF blanche choisi. Tout cela quel que soit le mode de combat (tour par tour ou Combat actif), dès que l'interrupteur Combat v2 est allumé.
- **Carré d'une armure ou d'un bouclier (v2.006, `.cat-pill.gear-carre.k-armor`)** : le logo de la pièce sur tout le carré (3 px du bord), centré, derrière ; l'écu de DEF par-dessus, dans le coin inférieur droit, 42 % de la largeur et 50 % de la hauteur du carré (un quart du carré), ombre légère ; l'effet de la pièce, s'il y en a un, dans le coin inférieur gauche. Toute la colonne Armures (casques, bottes, anneaux, amulettes compris).
- **Armure : carré et bulle (v2.007)** : le logo à 86 % du carré, centré ; l'écu à 46 % de la largeur, à ses proportions (229 × 277), sans ombre ; son chiffre à 0,8 de la taille normale (`CHIFFRE_ECU_ARMURE`). Dans le sac et sur le corps, une armure montre aussi son écu. Dans la bulle d'une armure, l'écu est posé sur l'icône, en bas à droite — plus de ligne de DEF en bas — et la bulle s'élargit jusqu'à 560 px pour que la valeur en or reste dedans.
- **Armure dans le sac, chiffre d'écu, nombre d'exemplaires (v2.008)** : dans le sac, une armure a le même carré que portée (logo à 86 %, centré, écu devant). Sur un écu tiré d'une planche, le chiffre se centre sur l'encre de l'écu, à 46 % de sa hauteur, un peu plus petit. Le nombre d'exemplaires (sac, objets de la fiche, pièces portées) : en haut à gauche, Killam 900 16 px, blanc cerné de `#1d1a16` (3 px), sans fond ni bord.
- **Toute pièce comme une armure (v1.571)** : arme, munition, objet, composant, reste, ressource — leur logo à 86 % du carré, centré, derrière, comme une armure ; les dés d'une arme (et l'état qu'elle inflige) dans le coin inférieur droit, par-dessus, comme l'écu de DEF : ils peuvent couvrir une partie du logo. Là où un carré ne montre pas ses dés (sac, corps, création), rien ne change.
- **Chiffres de la barre d'action (v1.471)** — Dégâts, DEF et compteur de PV : Killam 900, blanc, contour #1d1a16 de 3,5 px (peint sous le remplissage). Le compteur de PV en 20 px, dans la jauge. Dans le compteur (v1.473), les chiffres descendent de 2 px pour s'aligner sur le cœur, et la barre « / » passe aux 3/4 de la taille, relevée de 2 px, pour tenir entière dans la jauge.
- **Journal sans titre (v1.471)** — le titre « Journal de combat » n'est plus affiché ; le journal descend de 14 px sous le fleuron.
- **Outils de la carte en vue joueur (v1.470)** — en vue des joueurs, plus de barre brune au-dessus de la carte : ses outils (portées, fouilles, distances, ⇔, zoom, Ajuster, Centrer, Zone) se posent dans la barre noire des menus, à gauche de l'indice de performance (au bout de la barre sans lui), centrés sur sa hauteur, sans cadre ni fond. Le MJ garde la barre brune.
- **Filtres du journal (v1.470)** — le bouton des filtres est au bout de la ligne d'écriture, à droite de la flèche d'envoi ; la liste s'ouvre au-dessus. La ligne du haut ne garde que Nouvelle session et Vider (MJ), et disparaît quand elle est vide.
- **Fenêtres de la Table (v1.469)** — les fenêtres des colonnes de la Table (Tour de combat, Combattants, Points de vie, Journal…) portent le cadre à fleuron `img/ui/kit-fenetre.webp` (planche 868), en neuf zones à 0,5 (tranches 125 50 45 100, débord 6,5 / 8 / 0,5 / 8 px) : le fleuron et les ailettes dépassent, le bord du cadre tombe sur celui de la fenêtre. Leur titre commence 22 px plus loin, à droite du fleuron. Le journal en transparence garde son fond sombre.
- **Journal en texte (v1.468)** — retour au journal d'avant les vignettes : une ligne par entrée sur toute la largeur, le ton en filet de 2 px à gauche, les noms écrits en clair dans leur couleur. Plus de vignettes `kit-j-*`, de flèches, de jetons ni de limite aux 4/5 : ces entrées (v1.434, v1.435, v1.442, v1.451, v1.458) ne valent plus. Les icônes d'états et la taille A−/A+ restent.
- **Vue des joueurs (v1.468)** — les fenêtres Tour de combat et Combattants sont au MJ seul ; les joueurs gardent le journal.
- **Onglets de la barre d'action (v1.468)** — de gauche à droite : ressource de classe (Plasma), états, mouvement, quel que soit ce qui est affiché.
- **PA et PM dépensés (v1.468)** — la bille vide garde son rond, percé d'un vide noir (#000).
- **Arbre en frise : grille et ✕ (v1.467)** — chaque rangée d'un palier est une grille de deux places de front le long de la ligne, qui gagne une colonne vers l'extérieur (gros à gauche, moyens à droite) ; les « + » du MJ occupent la place libre de la colonne entamée et la colonne suivante, jamais dessous. Le ✕ d'un talent ou d'une place est posé sur la frise au coin haut droit de la pièce, hors de la pièce glissable ; pas de barre d'outils dans la frise. Le niveau de l'aventurier est une pastille pleine dorée (#c99a3c, bord blanc) sur la ligne, là où elle cesse d'être dorée.
- **Bandeau de la barre d'action (v1.467)** — Dégâts, DEF et PV sont centrés sur l'intérieur dessiné du bandeau (47,5 à 94,5 px des 192 px), pas sur son cadre.
- **Onglet Talents en boutons carrés (v1.446)** : avec l'habillage, chaque talent de la page Talents (colonnes et bibliothèque) prend le bouton carré de la barre d'action — le support de son genre (`kit-btn-action`, `-maitrise`, `-mouvement`, `-reaction`, `-bonus`, `-passif` ; critique et âme sur `kit-btn-autre`), arrondi 11 %, sans anneau ni ombre ; tailles inchangées.
- **Gros token de la barre d'action (v1.425)** : le combattant sélectionné, 108 px, cerclé de 5 px à la couleur de sa classe (rouge `--red-mat` pour un adversaire), posé à gauche de la barre d'action ; en tête de la barre, sa barre de PV (« 3 / 6 PV », cachée tant que la troupe ne connaît pas ses PV) et ses états. Rien pour un lot de plusieurs combattants. Sous 700 px, le token rentre dans la barre (56 px).
- **Barre d'action (v1.434)** : avec l'habillage, la barre est le dessin fourni, à son ratio — `img/ui/kit-barre-action.webp`, 192 px de haut à l'échelle 1, jamais étiré en hauteur ; v1.443 : 734 px de large pour un aventurier (790 avant), en trois couches qui se chevauchent — médaillon `kit-barre-action-g`, bout droit `-d`, milieu `-m` étiré en largeur seulement — pour qu'aucune jointure ne se voie. Elle a le bas de l'écran pour elle, centrée sur toute la largeur. Son échelle (`--ech`) : 1 dès que ses 790 px tiennent, davantage sur un grand écran (60 % de la largeur ou 27 % de la hauteur de la Table, 1,5 au plus) ; réduite d'un bloc sur une fenêtre plus étroite. Une colonne de la Table que la barre atteindrait s'arrête au-dessus d'elle (`--bas-g`, `--bas-d`) : le Journal raccourcit, la liste des combattants défile.
  - *Adversaire* (`.adverse`) : la barre prend la largeur de ce qu'il a — ses boutons, 290 px au moins (v1.451 : Dégâts et DEF à gauche de la jauge) pour ses PV — sans places libres ni grands boutons ; le médaillon et le bout à pointe gardent leur dessin, seul le milieu s'adapte.
  - *Médaillon* : le portrait du combattant sélectionné le remplit entièrement, glissé sous l'anneau du dessin — ni contour coloré, ni parchemin visible. Sans portrait : l'initiale sur la teinte de la classe à 24 % (rouge `--red-mat` pour un adversaire) sur `#F3E7D3`.
  - *Onglets, au-dessus de la barre (v1.436)* : une rangée d'onglets (v1.442 : forme « à épaules » de la planche fournie, bas ouvert, 38 px de haut, 3 px entre deux ; trois couches qui se chevauchent — `kit-barre-onglet-g`, `kit-barre-onglet` étiré au milieu, `kit-barre-onglet-d` — plutôt qu'un neuf-zones, dont les jointures se voyaient sur la barre mise à l'échelle) posée sur le bord haut de la barre, à droite du médaillon, glissée sous son cadre. Un onglet par chose à lire, dans cet ordre : points d'Action, points de Mouvement (autant de places que de points par tour, chaque bille du jeu sur un `kit-rond`, un point dépensé en bille sombre `#5b5348`), états (leurs icônes de 24 px, compte en pastille, bulle au survol ; v1.569 : deux onglets, les états subis à l'intérieur rouge orangé clair `#f2a07e` (v1.570), ceux qui servent — ceux que l'Onde laisse passer, et Gardé — à l'intérieur vert clair `#d9efd5`, le liseré inchangé : `kit-barre-onglet-mal-*` et `kit-barre-onglet-bon-*` ; la bulle d'un état porte son icône en grand à gauche du nom, comme l'en-tête d'un talent), cases de déplacement restantes et réserve (en combat), ressource de classe (la Cellule à Plasma du Mécaniste, dés de 20 px). Un onglet sans rien ne se montre pas. Adversaire standard : onglets en gris. Sans l'habillage : PA et PM en tête de la barre sombre, le reste au-dessus d'elle comme avant.
  - *Au-dessus du trait* : la barre de PV seule, sur toute la largeur (26 px, texte 15 px), dans son logement `kit-jauge`.
  - *Focus (v1.437)* : au coin inférieur droit du médaillon, une sphère (`img/ui/kit-focus.webp`, 72 × 82 px depuis la v1.439, dans la place libre entre le médaillon, les boutons et le bas de la barre, à 12 px des boutons et du bas depuis la v1.440) montre le jeton de la cible du combattant — l'adversaire qu'il a désigné, sinon celui que sa prochaine attaque frapperait d'elle-même (le plus proche à portée) ; *v1.525* : jamais estompé, le jeton reste opaque. Son nom au survol. Rien sans cible, ni pour un adversaire que la troupe n'a pas vu.
  - *Sous le trait, à gauche (v1.437)* : deux rangées de boutons carrés, l'icône du talent seule au centre de son support — plus de ronds. Le support s'affiche tel que dessiné : l'arrondi du bouton (11 %) reste en deçà du sien. Première rangée, huit places de 40 px : attaques, actions, mouvements, réactions (et les Orbes). Seconde rangée, dix places de 33 px : actions bonus, maîtrises, autres actions. Les deux rangées, réparties sur 366 px (v1.443 ; 422 avant — environ 6,5 px entre deux grands, 4 px entre deux petits), commencent et finissent au même endroit ; 7 px sous le trait, 4 px entre les rangées, 11 px au-dessus du bord. Une place libre se montre : le support beige à 50 %. **Les places se choisissent** : on fait glisser un bouton sur une autre place — libre, ou prise (les deux boutons échangent alors) ; la place visée est cernée d'or `#C79A3B`. Les places sont gardées avec le combattant (`barre`) ; un bouton passé sur la première rangée prend la grande taille. Les chiffres des raccourcis (1 à 9) suivent l'ordre des places ; v1.444 : cachés, sauf « Afficher les raccourcis claviers » allumé dans les Paramètres (réglage de l'appareil) — les touches répondent toujours. Plus de dix-huit boutons : la seconde rangée les rétrécit. Le support dit le genre : `kit-btn-action` (bleu), `kit-btn-maitrise` (or), `kit-btn-mouvement` (brun), `kit-btn-reaction` (violet), `kit-btn-bonus` (turquoise), `kit-btn-passif` (gris), `kit-btn-autre` (beige). L'attaque retenue : un halo `#FFF8EA` puis `#C79A3B` qui suit la forme du support. Le coût en billes (27 % du bouton) et le chiffre du raccourci (13 px) tiennent sur le bord du bouton.
  - *Sous le trait, à droite (v1.437)* : deux grands boutons de 60 px sur le support beige — Inventaire et Talents, ceux de la fiche (ils l'ouvrent sur leur onglet). Plus de troisième bouton.
  - Les lignes d'information s'écrivent au-dessus de la barre, en clair `#f0d9b5`. Sous 900 px de large et sans l'habillage : la barre sombre d'avant, ses ronds, sans les grands boutons.
- **Accueil (v1.426)** : en tête, le titre, le sous-titre et « + Créer un aventurier » ; dessous, « Vos aventuriers » en bandeau pleine largeur avec, à droite, Grille / Liste (l'actif en `--accent`), Tri (Nom, Classe, Niveau, Lieu), le lieu (Tous les états, Au domaine, Sur la route, En aventure) et la recherche par nom ; l'affichage et le tri restent sur l'appareil (`amertume-accueil`). En grille, une carte debout par aventurier : portrait carré au cadre de 2 px de la couleur de sa classe, nom en Killam 22 à cette couleur, pastille de classe en capitales teintées, pastille « Niv. N », le lieu, trois boutons qui ouvrent la fiche sur Caractéristiques, Inventaire, Talents. En liste, une ligne par aventurier, les trois boutons à droite. Au bas, côte à côte, « Dernières actualités » (l'illustration et « Lire les détails → » vers Versions, les cinq dernières publications datées « Aujourd'hui », « Hier » ou « 12 janv. ») et « Accès rapides » (six tuiles, seulement les onglets ouverts à la vue). Plus de blocs Joueurs connectés ni Hauts faits. Habillage : blocs au cadre bronze de la page Aventuriers, tuiles en cartes ivoire, boutons en fentes de parchemin.
- **Journal** : à l'intérieur du cadre, une surface de lecture claire et presque unie `#FBF8F1` ; texte en sans-serif 13,5 px ; le ton en filet à gauche, un filet bronze léger entre les lignes, les messages du système en italique encre secondaire ; les boutons d'en-tête et le champ de saisie au style des boutons et champs du site.
- **Points de vie** : −1/−5/−10 sur `#F3E2D9`, bord et texte rouges ; +1/+5/+10 sur `#E4EBDC`, bord vert, texte `#4a6640` ; Mort et Soin pleins.
- **Piste de dés** : fond brun-charbon, bord bronze, liseré parchemin `#EDE5D2` puis bronze à 50 % autour, relief intérieur.
- **Fiche Aventurier (v1.422)** : la fenêtre `#arbres.fiche-aventurier` garde le bord du cadre clair mais plus son parchemin étiré : intérieur ivoire `#F5F0E5` uni. Palette resserrée (variables `--f-*`) : ivoire `#F5F0E5`, parchemin `#E9DEC8`, sable `#D8CBB2`, bronze `#A58A5D`, brun `#514333`, charbon `#29251F`, vert `#608354`, or `#C79A3B`. Trois surfaces : intérieur ivoire, panneaux parchemin à filet sable (4 px), cartes ivoire à filet sable (caractéristiques et compétences sur la même carte ; Talents, Espèce et Création en encarts frères). Onglets de classeur de 40 px, ivoire bordé au repos, la teinte de la section ouverte, bordure d'épaisseur constante. Titres en brun : page Killam 24, panneau 20, catégorie 12–13 en capitales espacées (emplacements 11). Emplacements vides en pointillé bronze, pleins au survol, la cible d'un dépôt en vert. Statistiques en lignes alternées ivoire / sable clair `#EFE7D7`. Métier sans métier : une carte en pointillé bronze. Les ronds des arbres, les icônes, portraits, dés, la silhouette et les teintes de classe ne changent pas.
- **Supports dessinés de la fiche (v1.423)** : découpés un à un dans les planches d'interface, dans `img/ui/` : `fiche-panneau.webp` (panneaux, bord doré en neuf zones 18 → 9 px, centre uni `#E3C69C`, pas étiré), `fiche-carte.webp` (cartes de caractéristiques et compétences, 12 → 6 px), `fiche-onglet.webp` (languette ivoire ; l'onglet ouvert y pose la teinte de sa section en multiplication), `fiche-vide.webp` (emplacement vide en pointillé), `fiche-support.webp` (cadre doré d'un objet, sa rareté garde son fond), `fiche-filet.webp` (filet à losange des titres). Le bord dessiné déborde sur la marge intérieure : aucune boîte ne change de taille.
- **Page Aventuriers (v1.424)** : d'après la maquette validée, avec les pièces de sa planche dans `img/ui/` — `page-cadre.webp` (cadre bronze à coins biseautés de la page et des cartes, neuf zones), `parchemin.webp` (fond de page, couvrant, jamais en mosaïque), `casque.webp` (devant le titre, Killam 30 brun, filet à losange), `bouton-parchemin.webp` et `bouton-bronze.webp` (filtres ; « + Nouvel aventurier » en bronze, texte clair), `liste.webp` (tri et assignation, flèche dessinée, bord droit à l'échelle de la hauteur), `filet-losange.webp` (séparateurs ACTIFS / INACTIFS en capitales serif, losange à gauche), `fente.webp` (les six cases d'icônes, neutres), `case.webp` / `case-cochee.webp` (sélection de carte, Talents libres). Liseré du haut de carte à la couleur de la classe ; anneau du portrait à la couleur de la classe avec reflet ; ombre douce `0 3px 6px #29251f33`. Contenu, ordre et comportements inchangés.

### Kit unique des boîtes (v1.427)

Depuis la v1.427, **toutes les boîtes de l'habillage sortent d'un seul kit**, découpé dans les planches de composants et rangé dans `img/ui/kit-*.webp`. Les pièces des versions précédentes (cadre-clair, cadre-sombre, page-cadre, fiche-*, fente, parchemin, bouton-parchemin…) sont supprimées ; ne pas en réintroduire. Les pièces se posent en neuf zones, à demi-échelle, par les variables de `refonte.css` :

| Variable | Pièce | Emploi |
|---|---|---|
| `--rf-cadre` | `kit-panneau` (30 → 15 px) | grands conteneurs : panneaux des pages, colonnes de la Table, blocs de l'Accueil, fenêtres, fiche Aventurier |
| `--k-carte` | `kit-carte` (20 → 10 px) | cartes et panneaux intérieurs : cartes d'aventurier, tuiles, panneaux de la fiche |
| `--k-cadre` | `kit-carte-contour` | le même bord, centre vide : modules qui gardent leur propre fond (réglages, sections repliables, supports d'objets à la couleur de leur rareté) |
| `--k-vide` | `kit-contour` | emplacements vides |
| `--k-champ` | `kit-champ` | surfaces de lecture et cartes claires : journal, cartes de caractéristiques |
| `--k-carre` | `kit-carre` | cases d'icônes, cellules des combattants |
| `--k-pilule` | `kit-pilule` | pastilles : classe, niveau, compte, version |
| `--k-bouton`, `--k-bouton-on` | `kit-bouton`, `kit-bouton-on` | boutons ; l'état actif |
| `--k-bouton-or`, `-rouge`, `-vert` | teintes du bouton | bouton principal (texte `#FFF8EA`), Mort, Soin |
| — | `kit-mj-barre`, `kit-mj-rond`, `kit-mj-pilule` | barre du MJ (outils de la carte) : la barre brune en neuf zones (30 → 15 px) ; un rond de 30 px sous chaque outil et sous − / + ; une pilule de 30 px de haut (bouts gardés) sous Ajuster, Centrer, Zone. Icônes inchangées, texte parchemin. Outil actif : anneau `#E0B36A` de 2 px et halo `#E0B36Ab3`. Survol : éclaircissement. |
| — | `kit-onglet` | onglets de la fiche ; l'onglet ouvert pose la teinte de sa section en multiplication |
| — | `kit-case`, `kit-case-on`, `kit-radio`, `kit-radio-on`, `kit-fleche`, `kit-losange` | cases à cocher et boutons radio de tout le site, flèche des listes, losange des filets (filet `#B8935A`) |

Les variantes teintées (or `#d9a55a`, rouge `#d9705c`, vert `#8fb37a` en multiplication) sont générées depuis les pièces du kit, jamais dessinées à part. Les champs de saisie et les boutons sans classe reprennent en CSS les couleurs du kit : fond `#F9F0E3` / `#F1DDBE`, bord `#B8935A`, rayon 8 px. Palette du site alignée sur le kit : fond `#EADFC8`, panneau `#F6E7D4`, panneau 2 `#F0DFC4`, survol `#EBD3AD`, piste `#DCC9A6`, sélection `#EBD9B8`, ligne `#D9BF96`. L'essai vérifie que `refonte.css` ne cite que le kit (et le casque du titre Aventuriers).

## 13. Contrôles automatiques

`checks.cjs` vérifie à chaque publication, et la publication échoue en cas d'écart :
- **Infobulles** : chaque `ouvrirBulle(…)` utilise une classe de bulle déjà connue (`bulle-talent`, `bulle-calcul`, `bulle-comp`, `bulle-gear`, `bulle-modele`, `bulle-test`, `bulle-detail-degats`, `bulle-fouilleur`, `bulle-joueurs`, `bulle-satellite`), et aucune nouvelle bulle n'est ouverte sans classe. Une nouvelle classe de bulle ne s'ajoute qu'avec l'accord de Valentin, dans cette charte puis dans le contrôle.
- **Couleurs** : dans `editor.css`, sous le repère « Charte graphique », toute couleur écrite en dur (`#…`) figure dans cette charte.
- **Fond des bulles** : aucun `className='talent-detail large'` nu ; une bulle porte toujours sa teinte (`t-…`, `bulle-teintee`, ou une classe de bulle dédiée).
- **Charte présente** : `CHARTE.md` et ses captures `img/charte/` existent.

Les autres règles (texte non demandé, `texteEnrichi()` pour les textes de jeu, français du site) se relisent à la main avant chaque publication.

**Objet employé coup sur coup au journal** (v1.415) : la ligne juste au-dessus — même combattant, même objet, même gain (PV, Armure), même tour — se remplace par le cumul : « Seth emploie 3 Rations : +11 PV (2 + 3 + 6). » — le nombre, le nom de l'objet au pluriel, le total, puis chaque gain entre parenthèses.

**Filtres du journal** (v1.416, `.journal-filtres-liste`) : un seul bouton « Filtres » (icône 📜, ou celle choisie dans la fenêtre des icônes) sur la ligne des boutons du journal, à gauche de Nouvelle session et Vider. Il ouvre, sous cette ligne, une liste à cocher : titre « FILTRES » en capitales espacées entre deux filets (comme un séparateur de tour), puis une case par catégorie, son nom à droite — Attaques et dégâts, Soins, États, Talents, Tests de compétence, Déplacements et opportunités, Exploration, Butin et objets, Discussion, Tours et annonces. Fond `--panel`, liseré `--line-strong`, ombre `#0005`, cases à l'`--accent`. Le bouton est allumé (`.on`) tant que la liste est ouverte ou qu'une catégorie est cachée. Un clic dehors ou Échap la ferme.

**Journal en transparence** (v1.416, `body.journal-translucide`, Paramètres › Apparence, réglage de l'appareil, bouton Activer / Désactiver) : le panneau du journal prend un fond noir translucide `#0c0a08a6` (liseré `#ffffff1f`), la carte se voit derrière ; ses variables prennent les teintes du mode nuit (`--ink` `#edf0e9`, `--muted` `#a4b1b5`, `--accent` `#e2ae72`), filets `#ffffff24` et `#ffffff40`, champ `#00000059`, boutons `#ffffff14` / `#ffffff24`, puces `#ffffff0f`, liste des filtres `#0c0a08e6`. Les lignes perdent leur cartouche (fond et liseré transparents), le texte porte une ombre `#000c` ; les noms et les objets gardent leur couleur, éclaircie (`brightness(1.8)`) ; les nombres prennent les couleurs du mode nuit : perte et échec `#f0866e`, trésor `#e0c060`, PV `#8ac96e`, réussite `#7fd38c`.

**Repos court au journal** : « Remus effectue un **Repos Court** (vert `#2f8a63`) : **Soin 7 PV**. », puis, s'il en avait, « Il perd tous ses **états négatifs** (rouge `#b8352f`). ». Rien d'autre.

**Terrain nommé dans une bulle de pièce** (`.mot-terrain`) : le nom d'un type de terrain dangereux — « Ronces » — s'écrit en gras, de la couleur du terrain (celle de la carte ouverte d'abord, sinon de la première carte qui le définit).

**Exemplaires d'une pièce posée sur la carte** (`.quantite-bulle`) : une seule bulle par pièce ; leur nombre, s'il dépasse un, dans un rond de 26 px à cheval sur le coin supérieur droit de la bulle (fond `--panel`, liseré `--line`, chiffre gras à l'encre).

**Sélecteur d'un objet de la carte** (`.objet-liste`) : le nombre d'exemplaires choisis (×2…) en pastille en bas à droite du carré, comme dans l'inventaire ; la coche reste en haut à droite.

**Zone d'un objet lancé** (`#zone-lancer`) : la zone de contact de la taille réglée, coupée par les murs, qui suit le pointeur : voile et tirets orange `#c2692a` (voile à 18 %) ; grisée `#7d7a74` là où l'objet ne peut pas tomber.

**Bulle d'une pièce de l'Armurerie** (`.gear-detail` dans `bulle-gear`) : en tête (`.gear-tete`), l'icône de la pièce (64 px) à gauche ; le nom en Killam gras 20 px et, dessous, sa sorte en italique `--muted` (sous-type d'une potion, sorte d'arme, emplacement d'une armure…) ; la valeur en haut à droite, chiffre en Killam doré `#a0761a` 20 px et pièce d'or ; texte du corps en 14 px. Le nom (sauf au-delà de 28 caractères) et la sorte tiennent chacun sur une ligne : la bulle s'élargit jusqu'à 480 px. Un trait fin (`.gear-trait`), puis le reste — dés, défense, bonus, notes. Fond et liseré gauche restent ceux de la rareté.

**Bulle d'un talent** (`.talent-detail` dans `bulle-talent`) : comme celle d'une pièce. En tête (`.talent-tete`), l'icône du talent (56 px) à gauche ; le nom en Killam gras 20 px (son coût en PA/PM juste devant, son palier en chiffre romain derrière) et, dessous, sa nature et son déclencheur en italique `--muted` (« Action · Début de combat », « Passif · À 50% des PV »… ; une limite déjà prise en rouge `#b03a48`) ; à droite, à la place de l'or, ses dés et les états qu'il porte. Un trait fin (`.talent-trait`), puis le texte du talent, comme avant. Fond et liseré gauche : la teinte de sa nature. Un bonus de caractéristique garde sa bulle.

**Texte d'une pièce** (Notes) : chaque retour à la ligne ouvre une ligne ; une ligne qui commence par « - », « • » ou « * » devient une puce (`.gear-puce`), au losange des affixes.

**Code d'un coffre** (`#code-coffre`) : la fenêtre ordinaire, titrée « Code » ou « Mot de passe » ; un code se saisit en autant de cases que de chiffres (`.code-cases`, chiffres gras à chasse fixe, le curseur passe seul à la suivante) ; un mot de passe, sur une ligne ; un seul bouton plein, « Ouvrir ».

**Recette** (catégorie `recette`, colonne « Recettes » de l'Armurerie) : nommée « Recette : <pièce> », de la couleur de rareté de la pièce qu'elle fabrique ; son icône est celle des recettes de son métier (Herboristerie, Tannerie, Forge), choisie dans les icônes communes, section « Recettes » ; à défaut 📜. Sa sorte, sous le nom : « Recette d'herboristerie », « de tannerie », « de forge ».

**Réordonner les cartes et les lieux** (éditeur de cartes) : une carte glissée sur une autre se pose juste avant elle, dans son lieu ; un bandeau de lieu glissé sur un autre passe juste avant lui. Là où ça se posera, un trait `--line-strong` au-dessus.

**Coffre de groupe** (`#coffre-groupe`) : au dessin de la vitrine des bâtiments — *v1.542* : la fenêtre d'un bâtiment (`#dom-fiche-fenetre`) garde la hauteur de son onglet le plus haut, mesurée à l'ouverture, 90 % de l'écran au plus (*v1.530* : ses grilles au dessin de l'inventaire, voir plus haut). Titre en Killam précédé du logo du coffre, en vert `--green` ; un filet dessous. À gauche, les onglets du coffre (`.vit-onglet`, l'onglet ouvert en vert, celui à acheter en tirets) et le nombre de places en puce ; à droite, un onglet au jeton et au nom de l'aventurier. Dessous, chacun son panneau `--panel` : l'or en Killam, son champ et son bouton, un filet, puis les pièces en cases (`.vit-case` : fond `--panel-2`, coins 10 px, nom en Killam, soulevées au survol).

**À qui est l'aventurier** (`.vignette-proprio`, onglet Aventuriers, chez un joueur) : sous les icônes de chaque vignette, une pastille au nom de son joueur (« MJ » sans joueur), `system-ui` 700 11 px, encre `--muted`, fond `--panel-2`. Le sien : pastille et liseré de la vignette en `--green` (« à moi »).

**Renommer** (`.joueur-connecte .renommer`, liste des joueurs connectés) : sur sa propre ligne seulement, petit bouton `system-ui` 600 11 px à droite ; il change le nom du compte et du siège, que toute la table voit.

**Fragment d'Âme** (`.joueur-connecte .fragment-ame`, liste des joueurs connectés, chez le MJ) : petit bouton `system-ui` 600 11 px, encre violette `#7a5cb8`, liseré `#c4b4e0`, avant « Exclure ». Après le nom, « · n » : les aventuriers que ce joueur peut encore créer.

**Talents libres** (`.vignette-talents-libres`, vignette d'aventurier, chez le MJ) : case à cocher et son mot, `system-ui` 600 12 px, encre `--muted`, sous le choix du joueur.

**Pas d’Éclats** (`.map-sans-brisures`, barre de l'éditeur de cartes ; « Pas de Brisures » avant la v1.561) : case à cocher `field-check`, comme « PvP », juste après elle.

**Stats de Combat en deux colonnes (v1.378)** (`.stats-mise`) : à gauche (`.stats-principal`) les trois scores — sous les dégâts d'un camp, « (n directs + n d'états) » en `system-ui` 600 12 px `--muted` (`.stats-score-detail`) — puis les tableaux des camps ; à droite (`.stats-cote`, liseré gauche `--line-strong`) le titre « Distinctions » en Killam 16 px capitales `#7a5a1a` entre deux filets, les titres à Brisure en cartes dorées (la gemme calée à droite ; plus de « +1 » depuis v1.444), puis les autres titres en lignes : token 32 px, nom, valeur à droite, filet `--line-strong` dessous. Sous 1100 px, une seule colonne.

**Stats de Combat, bandeau et cadres (v1.379)** (`#stats-combat`) : la fenêtre est bordée de 2 px `#c99a3c`, doublée à l'intérieur d'un filet `#c99a3c66` ; ombre `#0007`. Le titre tient dans un **bandeau** collé en haut : dégradé `#7a2630` → `#521820`, filet bas 2 px `#c99a3c`, ombres `#00000026` et `#0003` ; titre en Killam 700 26 px `#f6e8cf`, ombre `#0008` ; le bouton ✕ sur `#f6e8cf`, liseré `#c99a3c`, croix `#521820`. Chaque **cadre** — scores, tableau d'un camp (`.stats-camp`, liseré `#2f7a4b55` ou `#b8352f55`, fond `#fffdf7` → `--panel`), colonne des distinctions (`.stats-cote`, liseré `#c99a3c88`, fond `#fbf3df` → `--panel`) — a un double liseré : un trait `--panel` de 3 px puis un filet doré (`#c99a3c40`, `#c99a3c33`, `#c99a3c44`), et une ombre `#0000001f` ou `#0000001a`. Le cadre des tours : liseré `#c99a3c`, fond `#fbf0d4` → `#f3e4bd`. **Icônes** (`.stats-ico`, 14 à 16 px) : celles de l'onglet Icônes — Dégâts (Infligés, Subis, et les titres de dégâts), Soin (Soignés, Meilleur soigneur, Survivant ; à défaut la potion de soin), Coma (Mise à Mort, Exécuteur).

**Stats de Combat, colonnes (v1.380)** : le nom et les sphères prennent chacun 19 % de la largeur, les huit colonnes chiffrées se partagent le reste à parts égales, chiffres centrés ; le tableau des adversaires garde la place des sphères, vide, pour s'aligner sur celui des aventuriers. En-têtes : l'icône Dégâts seule (dégâts infligés), « États » et « Subis » derrière l'icône Dégâts, « Soignés » derrière l'icône Soin, l'icône Mouvement seule (distance), « Attaques », « Critiques », « Kills » derrière l'icône Coma. Une icône seule fait 20 px ; son nom se lit au survol.

**Durée du combat (v1.381)** (`.stats-duree`, Stats de Combat) : sous « Tours », « ⏱ 12 min 04 s » en `system-ui` 700 12 px `--accent`. À la fiche Statistiques, la ligne « Temps en combat », au même format.

**Nom de la carte ouverte (v1.381)** (`.annonce-flottante.annonce-carte`) : au milieu de la carte, comme « Début du combat », mais à l'inverse : texte brun `#6b4320` sur parchemin `#f6e9d8f2`, liseré 2 px `#c99a3c`, doublé d'un trait `#f6e9d8f2` puis d'un filet `#c99a3c66` ; ombre `#0006`. Chez le MJ quand il ouvre une autre carte, chez chaque joueur quand elle arrive — pas à l'arrivée à la table.

**Durée du combat, sa case (v1.382)** (`.stats-score.tours.duree`) : la durée ne se lit plus sous « Tours » : elle a sa case, à sa droite, au même dessin doré — la durée en grand (« 12 min 34 s »), « Durée » dessous. Les quatre cases : les deux de dégâts se partagent la place qui reste. Les scores du haut prennent l'icône Dégâts de l'onglet Icônes, comme les colonnes.

**Fouiller partie (v1.385)** (`#fouiller.en-cours`) : au clic, le rond s'enfonce un instant (2 px, 94 %, un peu plus clair) le temps que la fouille se joue ; un second clic dans les 0,7 s ne la relance pas. Le calque des fouilles passe sous les objets et les socles (`#fouilles-layer`, plan 0).

**Inventaire sur la table (v1.386, v1.391)** (`#inventaire-table`) : dans la rangée des ronds de la barre des Actions, juste à droite de « Changer d'armes », un rond crème clair `#f6e8cf`, icône brune `#6b4320`, séparé d'un trait (`.barre-sep`) ; sa bulle prend le brun `#8a6440` — l'icône Inventaire des vignettes (celle choisie dans les Icônes, sinon le sac dessiné). Il paraît quand l'aventurier sélectionné est à soi, et ouvre son inventaire.

**Importer un masque de collision (v1.584, v1.585)** (`#map-masque`, éditeur de cartes, famille « Blocage ») : bouton ordinaire, après les outils. Il fait choisir un PNG puis ouvre une fenêtre du site (`#masque-fenetre`, 1320 px au plus). En tête, les dimensions en `.muted` et le zoom, aux mêmes boutons que l'éditeur (−, %, +, Ajuster). À gauche, l'aperçu sur la carte (`#masque-apercu`, dans un cadre `--field`) : les bloqueurs en place comme dans l'éditeur (`.wall-skin`), ceux du masque en magenta `#ff00ff`, à l'opacité choisie, 60 % au départ (`.masque-skin`). À droite (310 px ; dessous sous 900 px), trois curseurs, leur valeur dans le libellé : « Tolérance de la couleur », « Simplification des contours », « Retrait des murs » ; puis « Ajustement du masque », section repliée (`.bloc-replie`) : position, échelles et rotation en champs, « Garder les proportions », l'opacité, « Réinitialiser le recalage ». Ouverte, elle montre sur la carte le cadre du masque (`.masque-boite`, pointillé magenta de 2 px) et ses huit poignées `.grip` de 12 px. Sous l'aperçu, toujours en vue : le compte des bloqueurs, les avis de géométrie en `.notice`, l'avertissement `.form-error` et sa case « Étirer le masque… » si les proportions diffèrent, la case « Remplacer les bloqueurs déjà tracés ». En bas, « Annuler » et « Valider » (principal).

**Effacer les murs automatiques (v1.408)** (`#map-murs-auto-effacer`, éditeur de cartes) : la détection des murs est retirée ; ce bouton du site reste dans la barre de la carte, à côté de « Retirer l’image », seulement sur une carte qui porte encore des murs détectés.

**Aventures (v1.405)** (`#bloc-aventures`, Paramètres, sous les Campagnes, chez le MJ) : une ligne `.reglage` par aventure importée — son nom en gras, ce qu'elle a apporté et sa date en `.muted`, « Retirer » à droite — puis « ⇧ Importer une aventure » en `.side-actions`. La fenêtre `#aventure-fenetre` (aperçu d'un import, bilan d'un retrait) : un titre de section (`.reglage-titre`) par sorte avec son nombre, les noms à la suite ; un nom déjà pris, ou ce qui sert ailleurs, en italique `--muted`. Annuler, puis le bouton principal (« Importer » ou « Retirer ») ; au retrait, une case « Retirer aussi ce qui sert ailleurs », décochée.

**Recherche globale (v1.404)** (`#recherche-globale`, Ctrl+K ou ⌘K, chez le MJ) : une fenêtre du site, titre « Recherche », un champ, puis une ligne par trouvaille (`.recherche-ligne`) : l'icône de la chose (28 px), son nom, et sa sorte en `.muted` à droite (Talent, Objet, Bestiaire, PNJ, Aventurier, Sur la carte, Carte, Paysage, Règles). La ligne choisie, au clavier ou sous la souris, prend le fond `--line`. Entrée ou un clic l'ouvre là où elle se modifie.

**Filtres du journal (v1.400)** (`#journal-filtres`) : sous le titre du journal, quatre puces au style de « Vider » (`.journal-vider`), une icône chacune — 📜 Tout, ⚔ Combat, 🧭 Exploration, 💬 Discussion —, leur nom dans leur bulle ; celle qui est choisie à l'encre `--ink`. Le MJ peut remplacer chaque emoji par une icône du site (fenêtre des icônes, « Filtres du journal », v1.402), posée à 18 px. Au bout de la même ligne, à droite, « Nouvelle session » (🆕) et « Vider » (🧹), chez le MJ, en icônes elles aussi, leur nom dans leur bulle, leur icône au choix de même (v1.403) : tout tient sur une ligne. Aucun champ de recherche (v1.401). Un filtre cache des lignes à l'écran, il n'en retire aucune.

**Touches de la barre d'actions (v1.400)** (`[data-touche]`) : sur les écrans à clavier, chacun des neuf premiers ronds de la ligne du haut (attaques et talents ; pas la ligne du bas, v1.401) porte son chiffre en haut à gauche, dans un petit rond de 16 px (fond `--panel`, liseré `--line`, chiffre gras à l'encre `--ink`).

**Comparaison d'une pièce (v1.400)** : Maj tenue au survol d'une arme, d'une armure ou de munitions, où que ce soit, pose à gauche de la bulle celle de ce que l'aventurier sélectionné porte au même endroit (`.bulles-comparaison`, déjà en place dans l'inventaire et le journal).

**Diagnostic (v1.398)** (`#bloc-diagnostic`, Paramètres, appareil du MJ seul) : aucun style neuf. Un titre de section (`.reglage-titre`), puis des lignes `.reglage` : le nom en gras, la mesure en `.muted` dessous, et à droite, quand il y a lieu, un bouton du site (« Mesurer » en bouton principal ; « Demander », « Nettoyer », « Reprendre », « Supprimer »). Dessous, « Copies de la partie » : une ligne par copie, sa date en toutes lettres, son contenu en `.muted`. « Erreurs récentes » (`#bloc-erreurs`, tout appareil, seulement s'il y en a) : l'heure et l'endroit en gras, le message dessous ; « Copier » et « Vider » en `.side-actions`. Tout effacement passe par une confirmation.

**Débuter le combat (v1.387)** (`#debuter-combat`) : chez le MJ, dans le cadre du tour, au-dessus de « Tour suivant », sur toute la largeur, le bouton principal « ⚔ Débuter le combat » (15 px). Il paraît tant que le combat qui vient de commencer garde les socles verrouillés ; il s'en va de lui-même à la première Action dépensée ou au tour 2 (v1.393).

**Zone gratuite du départ (v1.388)** : pendant un geste dans la zone de contact du départ du tour, le même cercle que la zone d'ajustement (`#zone-ajustement`) paraît autour de ce départ ; contre son bord, il s'allume (`.au-bord`). La barre de mouvement ne compte que ce qui dépasse la zone.
