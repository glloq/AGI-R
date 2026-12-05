# 46. Étude : animer depuis les réactions — une seule fiche pour « quand », « quoi » et « comment ça bouge »

Date : 2026-12-05. Statut : **étude, puis mise en œuvre le même jour** (lots MV-1 à MV-10, schéma v35, [ADR 0082](adr/0082-mouvements-des-reactions-mise-en-oeuvre.md) ; état de chaque lot au § 12). **MV-0 (maquette et essai par un auteur) n'a pas été fait.** Le texte ci-dessous est l'étude telle qu'écrite avant le code. Deux décisions du concepteur, le même jour (§ 13, [ADR 0081](adr/0081-mouvements-stockes-et-cles-posees-dans-la-vue.md)) : les mouvements sont **stockés tels qu'écrits** et se créent aussi **en posant des clés sur l'objet sélectionné dans la vue 3D** (§ 6.5) ; l'atelier séparé « Mettre en scène » n'est **pas abandonné mais reporté**, à revoir une fois la logique du Lab validée. État lu : commit `86fea59` (schéma v33, réactions RX-1 à RX-5 et leur seconde passe d'ergonomie, atelier « Animer » AN-00 à AN-17, « Automatiser » AT-1 à AT-21). Suite de [docs/39](39-atelier-animation.md), [docs/41](41-etude-ateliers-du-studio.md) et [docs/45](45-audit-et-refonte-automatiser.md) ; décisions relues : ADR [0070](adr/0070-espace-de-travail-animer.md), [0077](adr/0077-une-suite-d-actions-est-une-sequence.md), [0078](adr/0078-les-reactions-sont-stockees-et-jouees.md).

## 1. La demande

> Pas de code, étude amélioration graphique pour simplifier la construction de la logique d'actions/réaction/cinématiques etc. => proposer une évolution de l'UI actuelle pour permettre une plus grande flexibilité sur les animations tout en restant extrêmement intuitif et user friendly.

**Méthode.** Lecture des docs 39 à 45, du schéma des réactions (`src/content/reactions.ts`), des captures d'« Animer » (`docs/assets/animer/`) et de l'atelier des réactions tel qu'il est après sa seconde passe. **Aucun essai avec un auteur, aucune mesure nouvelle.** Les nombres de gestes du § 9 sont comptés sur l'interface actuelle et sur les maquettes de cette étude : ce sont des estimations, pas des mesures. La comparaison du § 5 vient de la connaissance de ces logiciels, pas d'essais refaits.

## 2. En une page

**Le constat.** Faire *bouger* quelque chose *en réaction* à un geste du joueur passe aujourd'hui par **deux ateliers et trois formes d'écriture** :

- l'animation (pistes, clés, comportements) s'écrit dans « Animer » ;
- son déclenchement s'écrit dans une réaction d'« Automatiser » ;
- la cinématique est une troisième sorte d'animation, avec ses propres pistes (caméra, robot), toujours dans « Animer ».

Une réaction sait *lancer* une animation, pas *en décrire une*. Et sa liste d'actions est strictement séquentielle : rien ne s'y passe « en même temps ». Pour un auteur, le plus simple de ses désirs — *« quand on tire le levier, la grille se lève en 2 s pendant que le voyant clignote, puis on montre la grille »* — demande trois animations, quatre allers-retours d'atelier et une trentaine de gestes.

**La proposition, en une phrase.** La fiche de réaction devient l'endroit où l'on écrit **ce qui arrive, dans l'ordre et dans le temps**, mouvements et caméra compris ; « Animer » devient l'atelier **expert** des courbes et des clés, où l'on ne va que pour aller plus loin.

Cinq changements, du plus important au moins important :

1. **« Avec la précédente » / « Après la précédente »** sur chaque action (le modèle des logiciels de présentation). Deux mots suffisent pour écrire le parallélisme.
2. **Deux vues d'une même liste** : la **Liste** (ce qu'on a aujourd'hui) et la **Chronologie** (des barres sur des lignes, une par objet), qu'on peut glisser à la souris. Mêmes données, pas de traduction.
3. **Des actions « Mouvement »** dans la liste : *déplacer de…*, *tourner de…*, *faire apparaître*, *faire clignoter*, *changer la couleur*, réglées **en montrant le geste** dans la vue 3D. **Décidé** : on peut aussi poser des **clés** sur l'objet sélectionné (on le déplace, on pose une clé 5 s plus loin sur la chronologie, et le mouvement entre les deux poses — position, rotation, taille — est créé), § 6.5.
4. **La caméra et le robot comme des actions** : *montrer [objet]*, *revenir au joueur*, *R-01 va à…*, et une option de fiche « **Prendre la main** » (verrou des commandes). Une cinématique n'est plus une sorte d'animation : c'est une réaction qui prend la caméra.
5. **Les mouvements réutilisables** : un mouvement réussi s'enregistre sous un nom et se rejoue sur un autre objet (« Ouverture battante » sur les quatre portes).

**Ce qui ne change pas.** Les données d'« Animer » (clips, pistes, clés, comportements, caméras), le moteur d'animation, le contrat de performance (rendu à la demande, 20 images/s, plafond 30), la règle « aucun indice nécessaire en propriété visuelle ». Les salles existantes restent identiques.

**Coût.** Une version de schéma (v35, additive), des actions de plus dans l'exécuteur des réactions qui s'appuient sur l'évaluateur d'animation existant, une vue « Chronologie » en Canvas 2D. Dix lots au § 12, dont le premier est une maquette cliquable **essayée par un auteur** avant tout code.

## 3. Ce qui existe : où l'on écrit le temps aujourd'hui

| Ce que l'auteur veut | Où il l'écrit | Forme | Limite pour lui |
|---|---|---|---|
| Une lampe qui clignote en continu | « Animer » → Comportements | Un clic sur un préréglage | Rien à redire : c'est le geste le plus simple du Studio. Mais il faut quitter « Construire » pour le trouver |
| Une grille qui se lève | « Animer » → Timeline | Nouvelle animation, « Enregistrer », poses, clés, pivot, interpolation | Vocabulaire de logiciel d'animation ; 10 à 15 gestes |
| La lever quand on tire un levier | « Automatiser » → Réactions | « Quand [levier] est actionné : jouer « Grille » » | L'animation doit exister avant ; on écrit le *quand* ailleurs que le *quoi* |
| Lever la grille **et** faire clignoter le voyant **en même temps** | Impossible dans la liste d'actions (séquentielle) | Deux animations lancées l'une après l'autre sans attendre, ou une séquence dans « Animer » | Le parallélisme n'a pas de mot ; il se devine (« jouer » n'attend pas, « jouer et attendre » si) |
| Attendre, puis enchaîner | Réaction : « Attendre 1 s » ; ou séquence d'« Animer » (piste `events`) ; ou suite d'actions (AT-21, compilée en séquence) | Trois formes pour le même besoin | L'auteur ne sait pas laquelle prendre ; « Animer » range ces séquences dans un groupe à part |
| Montrer la grille avec la caméra | « Animer » → caméras virtuelles + piste `camera` d'une cinématique | Poser une caméra (« Caméra depuis la vue »), créer un clip, une piste, des plans | Une caméra se pose avant de savoir quoi filmer ; le plan ne dit pas *ce qu'il montre* |
| Faire agir R-01 seul | « Animer » → volet « Robot » | Palette d'actions dans une piste `robot` | Une piste par animation ; le déclenchement est encore ailleurs |
| Afficher un texte | Réaction : « Afficher un message au joueur » | Une action | Bien ; mais pas dans une cinématique d'« Animer » |
| Le même mouvement sur quatre portes | « Animer » → dupliquer, ou une piste à 4 cibles | Copier pour la sélection, ou cibles multiples + `stagger` | Les valeurs sont absolues (pose de la salle) : une porte tournée autrement demande ses clés |

**Les notions qu'un auteur rencontre** pour ces sept cas : animation (clip), usage (ambiance, mécanisme, séquence, cinématique, robot), piste (sept types), clé, comportement, préréglage, cible, pivot, interpolation, boucle, fin (garder/rendre), priorité, groupe exclusif, « démarre avec le niveau », contrôleur, état d'animation, valeur d'animation, coulisses, caméra virtuelle, plan, verrou, passage, réaction, déclencheur, condition, action, mémoire, message, suite d'actions. **Vingt-neuf.** Un auteur occasionnel en a besoin d'une dizaine.

## 4. Diagnostic : huit frictions

| # | Friction | Cause | Gravité |
|---|---|---|---|
| F1 | **Le *quoi* et le *quand* sont séparés.** Une animation n'est qu'un nom dans la réaction ; pour la retoucher, on change d'atelier et on perd la fiche de vue | Une réaction ne sait que *commander* un clip | Forte |
| F2 | **Pas de « en même temps ».** La liste « Faire » est une file stricte ; le parallélisme passe par une subtilité (« Jouer » n'attend pas) | Le schéma n'a pas de notion de départ | Forte |
| F3 | **Le temps est invisible dans la liste.** Une fiche de dix actions avec trois attentes ne dit pas combien elle dure, ni ce qui se recouvre | La liste n'a qu'une dimension | Moyenne |
| F4 | **Animer, c'est poser des clés.** Entre le préréglage (fermé) et la timeline (complète, intimidante), il manque le geste réglé : « tourner de 80° en 2 s autour de la charnière » | La timeline est la seule écriture libre | Forte |
| F5 | **Trois formes pour une suite d'actions** (réaction, séquence, suite AT-21) | Histoire des lots : la suite AT-21 était une séquence, la réaction est arrivée après | Moyenne |
| F6 | **La caméra se pense en coordonnées.** On place une caméra, puis on fait un plan ; on ne dit jamais « montrer la grille » | La cinématique est construite sur des caméras virtuelles, pas sur des sujets | Moyenne |
| F7 | **Pas de réutilisation par rôle.** Un mouvement est lié à ses cibles et à des valeurs absolues | Les pistes nomment des identifiants d'objets | Moyenne |
| F8 | **Vocabulaire en double** : animation / clip / séquence / suite / cinématique ; « Animer » range par usage déduit, « Automatiser » par énigme | Deux ateliers écrits à des moments différents | Faible, mais constante |

F1, F2 et F4 font l'essentiel de la difficulté ressentie : ce sont elles que la proposition traite d'abord.

## 5. Ce que font les outils qui réussissent

| Outil | Ce qu'on en retient |
|---|---|
| **Logiciels de présentation** (volet d'animation : « au clic », « avec la précédente », « après la précédente ») | Le parallélisme en **deux mots**, compris par tout le monde ; la liste et la frise sont la même chose |
| **Scratch** (« glisser en 1 s à… », « jouer le son jusqu'au bout ») | Un mouvement est **une action avec une durée**, pas un ensemble de clés ; « … et attendre » est explicite |
| **RPG Maker** (route de déplacement, case « attendre la fin ») | La mise en scène est la **même liste d'actions** que la logique |
| **Roblox** (interpolation d'un objet : cible, propriétés, durée, courbe) | Le mouvement le plus utilisé tient en **quatre réglages** |
| **Unity Timeline, Unreal Sequencer** | Lignes par objet, barres glissables, piste de plans caméra. À garder pour l'expert |
| **Dreams** (enregistrer un mouvement en le faisant) | **Montrer** le geste plutôt que le décrire |
| **Construct, GDevelop** (feuilles d'événements) | Conditions à gauche, actions à droite, lisibles d'un coup d'œil (c'est déjà notre fiche) |
| **Monteurs vidéo grand public** | Un plan se choisit par **ce qu'il montre** ; la vignette sert de repère |

**Principes retenus pour AGI-R :**

1. **Une liste d'abord, une frise sur demande**, et ce sont les mêmes données.
2. **Un mouvement est une action** : objet, ce qui change, durée, allure. Les clés sont un niveau expert.
3. **Montrer plutôt que saisir** : la vue 3D sert à régler l'arrivée d'un mouvement, la charnière, le cadrage.
4. **La caméra filme un sujet** ; ses coordonnées sont un détail qu'on peut ajuster.
5. **Trois niveaux de profondeur** : le geste en un clic, l'action réglée, les pistes et clés. On passe de l'un à l'autre sans rien perdre, et sans y être obligé.

## 6. La proposition

### 6.1 Le modèle mental : ce qui reste et ce qui disparaît

| Notion visible | Ce que c'est | Remplace (pour l'auteur) |
|---|---|---|
| **Objet** | Ce qui est dans la salle | — |
| **Réaction** | Quand… / Seulement si… / Faire… — y compris bouger, filmer, faire agir R-01 | Réaction, suite d'actions, séquence, cinématique, contrôleur d'animation |
| **Mouvement** | Une action qui change un objet dans le temps (déplacer, tourner, apparaître, clignoter…) ; il peut être **enregistré** pour resservir | Clip à clés simples, préréglage ponctuel |
| **Ambiance** | Ce qu'un objet fait en continu (néon, ventilateur, gyrophare) ; réglée sur l'objet | Clip d'ambiance « démarre avec le niveau » |
| **Mémoire** | Inchangée | — |

Les autres notions (piste, clé, priorité, groupe exclusif, contrôleur, état et valeur d'animation, coulisses) **restent**, mais seulement dans « Animer » et dans le câblage avancé, pour qui veut aller plus loin.

La phrase répétée à l'auteur devient : **« Une réaction dit ce qui arrive. Une ambiance dit ce qui ne s'arrête jamais. »**

### 6.2 « Après la précédente » / « Avec la précédente »

Chaque action de « Faire » reçoit un **départ** :

- **Après la précédente** (par défaut, le comportement actuel) : elle attend que l'action d'au-dessus soit finie ;
- **Avec la précédente** : elle part en même temps ;
- **Avec la précédente, N s plus tard** : un décalage, réglé dans la ligne ou en glissant la barre (§ 6.3).

Une action instantanée (ouvrir, allumer, envoyer un message) dure zéro seconde. Un mouvement dure sa durée. « Jouer l'animation » dure zéro (elle part et on continue) ; « Jouer l'animation et attendre la fin » dure celle du clip, comme aujourd'hui.

Dans la liste, le départ est une **pastille à gauche de la ligne**, qu'un clic fait tourner : `↓` (après) ou `⇉` (avec). Les lignes qui partent ensemble sont reliées par un trait vertical : on *voit* le groupe.

```
FAIRE                                                       Liste │ Chronologie
  ↓   ⠿  Ouvrir           [⌖ Grille]                                     ⋯
  ⇉ ┃ ⠿  Faire clignoter  [⌖ Voyant]   pendant 2 s                       ⋯
  ⇉ ┃ ⠿  Jouer le son     [alarme]                                       ⋯
  ↓   ⠿  Montrer          [⌖ Grille]   en 1,5 s · plan large             ⋯
  ↓   ⠿  Afficher         « La grille est ouverte. »                     ⋯
```

Ce seul changement couvre F2 et rend inutile la moitié des séquences d'« Animer » écrites pour du parallélisme.

### 6.3 La Chronologie : la même liste, vue dans le temps

Un sélecteur **Liste │ Chronologie** en haut du bloc « Faire ». La chronologie est une frise :

```
            0 s        1 s        2 s        3 s        4 s        5 s
            ┊          ┊          ┊          ┊          ┊          ┊
 Grille     ◆ ouvrir ─────────────────────▶                                 (la porte joue sa course)
 Voyant     ▓▓▓▓▓▓▓▓▓▓▓▓ clignote ▓▓▓▓▓▓▓▓▓
 Sons       ♪ alarme
 Caméra                                     ▇▇▇▇▇ montrer « Grille » ▇▇▇▇▇▇▇▇▇▇ ↩
 Textes                                                       ▭ « La grille est ouverte. » ▭▭▭
            ▲ tête de lecture (glisser pour prévisualiser)
```

- **Une ligne par objet** touché, plus quatre lignes fixes quand elles servent : Caméra, Robot, Sons, Textes. Les mémoires et messages vont sur une ligne « Logique », discrète.
- **Barres** pour ce qui dure, **losanges** pour ce qui est instantané. La couleur est celle de la famille, comme dans la liste.
- **Glisser une barre** change son départ ; c'est réécrit en « avec la précédente, N s plus tard » ou en « après la précédente » + une attente, et la liste suit. **Tirer le bord droit** change la durée. Aimant au dixième de seconde et aux bords des autres barres.
- **Les attentes inconnues** (« attendre que la porte soit ouverte », « attendre la fin de »…) sont dessinées en **pointillé élastique**, avec leur durée estimée quand on la connaît (la course d'une porte) et un `?` sinon. On ne fait pas semblant de savoir.
- **« Répéter » et « Si »** sont des bandeaux qui encadrent leurs barres ; « Répéter 3 fois » montre un passage et l'indication « × 3 », pas trois copies.
- **Glisser la tête de lecture** prévisualise dans la vue d'édition ce qui est visuel et calculable sans jouer le niveau : mouvements, caméra, textes, avec la doublure de R-01 qu'« Animer » sait déjà dessiner. Les commandes de mécanismes (ouvrir une porte) sont montrées par leur pose d'arrivée en fantôme. Le vrai comportement reste dans « ▶ Essayer ».
- **Pendant l'essai**, la tête de lecture de la réaction qui joue avance d'elle-même ; une barre en erreur passe en rouge, avec la raison au survol (le journal existe déjà).

La chronologie est dessinée en **Canvas 2D**, seulement quand la fiche change ou que la tête bouge, et à 10 Hz au plus pendant l'essai : elle ne demande aucune image de plus à la vue 3D.

### 6.4 Les actions « Mouvement »

Une nouvelle famille dans le menu « + action », entre « Objets » et « Temps » :

| Action | Réglages visibles | Réglages repliés |
|---|---|---|
| **Déplacer** [objet] **de** (ou **jusqu'à**) | distance par axe, durée, allure | trajet adouci, retour automatique |
| **Tourner** [objet] **de** | angle, autour de [charnière], durée, allure | sens, tours complets |
| **Agrandir / rétrécir** | facteur, durée | depuis [point] |
| **Faire apparaître / disparaître** | en fondu ou d'un coup, durée | — |
| **Allumer / éteindre en fondu** (lumière, émission) | intensité d'arrivée, durée | couleur |
| **Changer la couleur** | couleur, durée | — |
| **Faire clignoter / pulser / vibrer / tourner sans fin** | pendant N s, **jusqu'à la fin de la réaction**, ou jusqu'à nouvel ordre | vitesse, amplitude |
| **Arrêter le mouvement** de [objet] | revenir à la pose de la salle, ou rester où il est | — |
| **Jouer le mouvement** « nom » sur [objet] | (mouvement enregistré, § 6.7) | vitesse |

**L'allure** remplace la liste des neuf interpolations par **cinq pastilles dessinées** : *Régulière*, *Douce*, *Qui démarre*, *Qui freine*, *Avec un rebond*. Le petit dessin de la courbe existe déjà (AN-17). Les noms techniques restent dans « Animer ».

**Montrer le geste.** Sur une action « Déplacer » ou « Tourner », le bouton **« Montrer l'arrivée »** :

1. passe la vue en mode pose (comme « Enregistrer » d'« Animer », pour cet objet seulement) ;
2. l'auteur déplace ou tourne l'objet avec les poignées habituelles ;
3. « Valider » écrit l'écart dans l'action (« de 0 ; 2 ; 0 m », « de 80° »), remet l'objet à sa place et laisse un **fantôme** de l'arrivée avec un trajet en pointillé, tant que la fiche est ouverte.

**La charnière** se choisit d'un clic : *centre*, *bord gauche*, *bord droit*, *haut*, *bas* (des boutons qui dessinent le point sur l'objet), ou « ⌖ point dans la vue ». C'est le `pivot` d'aujourd'hui, sans coordonnées.

**Relatif par défaut.** « Déplacer **de** » et « Tourner **de** » partent de la pose courante de l'objet : un même mouvement se rejoue tel quel sur un autre objet, ou deux fois de suite. « Jusqu'à » (une pose absolue) reste possible.

**Plusieurs objets.** Le champ objet accepte une sélection (Maj+clic dans la vue) ; un réglage replié **« un par un, décalés de N s »** donne le chenillard, que la chronologie dessine en escalier.

**Ce qu'un mouvement a le droit de toucher** est le registre des propriétés existant, sans exception. Les règles d'aujourd'hui sont dites **avant** le geste, dans la ligne même :

- sur un objet solide, « Déplacer » est simulé : il porte le robot et s'arrête devant lui ;
- « Tourner » est visuel : sur un objet solide, la ligne porte l'avertissement « la collision ne tourne pas » (celui d'« Animer », § 10.5 de docs/39) ;
- « Faire disparaître » un objet qui sert d'indice est refusé avec sa raison (règle d'AGENTS.md) ;
- un mouvement sur un objet déjà animé par une ambiance ou une animation affiche le conflit et la règle qui le départage (priorité, dernier parti).

### 6.5 Poser des clés sur l'objet sélectionné (décidé)

**La demande du concepteur.** *« Si on déplace l'objet et qu'on ajoute une clé 5 secondes plus tard sur la chronologie, ça crée la logique d'animation du déplacement entre les deux points et états, et taille ou rotation. »*

C'est le geste des logiciels d'animation, ramené à ce qu'il a de plus simple : **la vue 3D sert à poser l'objet, la chronologie à dire quand.** Il complète « Montrer l'arrivée » (§ 6.4) plutôt qu'il ne le remplace : les deux écrivent la même action.

**Le parcours.**

```
 1. Sélectionner « Grille » dans la vue            → sa ligne apparaît dans la chronologie de la fiche ouverte
 2. Tête de lecture à 0 s, ◆ Clé (ou K)             → la pose actuelle devient la clé de départ ; la vue passe en mode « Enregistrer »
 3. Tête de lecture à 5 s                           → glisser la tête, ou taper 5 dans le champ du temps
 4. Monter la grille de 2 m, la tourner de 80°,     → poignées habituelles ; un fantôme marque la pose de départ
    l'agrandir de 10 %
 5. ◆ Clé                                           → une barre de 0 à 5 s : « Animer « Grille » : monte de 2 m, tourne de 80°, × 1,1 »
 6. Glisser la tête entre 0 et 5 s                  → la grille passe par les poses intermédiaires, dans la vue d'édition
```

```
            0 s        1 s        2 s        3 s        4 s        5 s        6 s
 Grille     ◆━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━◆
            départ        ⌒ douce                                 monte 2 m · tourne 80° · × 1,1
                                                     ▲ tête : la grille est à mi-course dans la vue
```

**Les règles du geste**, toutes dites à l'écran pendant qu'il se fait :

- **Le mode « Enregistrer »** est explicite : tant qu'il est actif, la vue a un liseré rouge et un bandeau dit *« Les déplacements posent des clés de « Ouvrir la grille » à 5,0 s — Échap pour sortir »*. Hors de ce mode, déplacer l'objet le **déplace dans la salle**, comme aujourd'hui. Le premier ◆ y entre ; Échap ou « Terminer » en sort. C'est la règle d'« Animer », reprise telle quelle pour qu'un auteur n'en apprenne qu'une.
- **Une modification sans clé reste « en attente »** (le fantôme orange d'« Animer ») jusqu'à ◆ ou jusqu'à « Abandonner la pose ». La case **Auto** pose la clé d'elle-même à chaque modification, pour qui préfère.
- **Seules les propriétés qui changent** entre deux clés sont animées : déplacer sans tourner ne crée pas de rotation. Les trois de la vue sont la **position**, la **rotation** et la **taille** ; un ◆ à côté des champs de l'inspecteur (intensité d'une lumière, couleur, opacité) pose une clé sur une autre propriété du registre.
- **Tête sur une clé existante** : modifier l'objet met cette clé à jour. Clic droit sur un losange : *Aller à la clé*, *Supprimer*, *Allure jusqu'à la suivante*.
- **Plus de deux clés** donnent un trajet en plusieurs étapes ; « trajet adouci » (replié) arrondit les angles du chemin. Chaque segment a son allure (les cinq pastilles du § 6.4), réglée d'un clic sur le segment.
- **La charnière** : la poignée de rotation tourne autour de la charnière choisie (§ 6.4), dessinée sur l'objet, pour que la clé enregistrée soit exactement ce qui sera joué.
- **Plusieurs objets sélectionnés** : ◆ pose une clé sur chacun. Chaque objet garde sa ligne et son action ; elles partent ensemble (« avec la précédente »).
- **Là où l'action se place** : la première clé fixe le départ de l'action dans la fiche. La liste l'écrit en « après la précédente » si elle tombe à la fin de l'action d'au-dessus, sinon en « avec la précédente, N s plus tard ». Glisser la barre entière déplace toutes ses clés.
- **D'où part le mouvement en jeu.** Par défaut, l'action garde les **écarts** par rapport à sa clé de départ et les joue depuis là où l'objet se trouve : rejouée deux fois, la grille monte deux fois. Le réglage replié « Partir de la pose de la première clé » la ramène d'abord à cette pose (le comportement absolu). Ce choix est la décision 4 du § 13, toujours ouverte ; il ne change pas le geste.
- **Les règles du registre** s'appliquent dès la pose de la clé : la position d'un objet solide est simulée (il porte le robot, s'arrête devant lui) ; une rotation ou une taille sur un objet solide affiche *« la collision ne tourne pas »* au moment du ◆, pas après.

**Dans la liste**, l'action se lit en une ligne générée depuis ce qui est stocké :

```
 ↓  ⠿  ◆ Animer [⌖ Grille]   2 clés · 5 s   monte de 2 m, tourne de 80°, × 1,1   ⌒ douce        ⋯
```

Une action « Animer » à **deux clés et une seule propriété** s'affiche et se règle comme les actions simples du § 6.4 (« Tourner de 80° en 2 s ») : c'est la **même donnée**, présentée par des champs plutôt que par des losanges. Ajouter une troisième clé ou une seconde propriété la fait passer d'elle-même à la présentation par clés ; rien n'est converti, rien n'est perdu.

**Passerelle avec « Animer » sans perte.** Les clés d'une action « Animer » ont la forme des pistes `keys` d'« Animer » (mêmes propriétés du registre, mêmes interpolations, même pivot). « Affiner dans « Animer » » est donc une copie exacte, et « Simplifier en action » marche pour toute animation qui ne contient que des pistes de clés sur un seul objet, quel que soit leur nombre de clés (§ 6.9).

### 6.6 Ambiance : sur l'objet, dans « Construire »

Le cas le plus fréquent d'« Animer » (un préréglage en boucle qui démarre avec le niveau) n'a pas besoin d'un atelier. L'inspecteur de « Construire » gagne une section **« Ambiance »**, à côté de la section « Réactions » ajoutée par la seconde passe :

```
▾ Ambiance
   Cet objet [ ne bouge pas          ▾]      ← clignote, pulse, néon défectueux, tourne, balance…
   ── quand un choix est fait ──
   Vitesse ▭▭▭▭○▭▭  Amplitude ▭▭○▭▭▭▭        Coût : économe ●
   Seulement [ toujours ▾ ]                   ← toujours · tant que [⌖ objet] est allumé · jamais au départ
   Ouvrir dans « Animer » ↗
```

- Les 21 préréglages, par famille et colorés selon leur classe de coût, comme aujourd'hui ; grisés avec la raison quand l'objet ne les accepte pas.
- **« Tant que »** branche un lien d'état sur le contrôleur (mode `enable`), sans que l'auteur voie le contrôleur. C'est le lot RX-6 de docs/45, appliqué au cas le plus courant.
- Les données ne changent pas : c'est un clip d'ambiance, comme ceux qu'« Animer » écrit.

### 6.7 Mouvements enregistrés : réutiliser par rôle

Le menu `⋯` d'une action « Mouvement » propose **« Enregistrer comme mouvement… »**. Le mouvement reçoit un nom (« Ouverture battante ») et apparaît dans un onglet **« Mouvements »** de la liste de gauche, à côté de « Réactions » et « Mémoires ».

- Il est **relatif** et **sans cible** : il décrit « l'objet » (son rôle), pas « Porte A ». Il peut grouper plusieurs actions (tourner, puis vibrer, puis allumer le voyant de l'objet si l'objet en a un).
- **« Jouer le mouvement « Ouverture battante » sur [Porte B] »** le rejoue sur n'importe quel objet compatible ; l'incompatibilité (un mouvement de lumière sur un mur) grise l'objet dans la pipette, avec la raison.
- **Modifier un mouvement enregistré** modifie tous ses usages ; la fiche le dit (« utilisé par 4 réactions ») avant de valider.
- Il s'exporte dans la bibliothèque `agi-r-animations` existante, pour passer d'un niveau à l'autre.

C'est la flexibilité sans la complexité : on écrit le geste une fois, on le pose partout.

### 6.8 La caméra, le robot et les textes, dans la même fiche

**Option de fiche « Prendre la main »** (dans les options repliées, et proposée dès qu'on ajoute une action de caméra ou de robot) :

- *Non* : le joueur garde tout ;
- *Le déplacement* : il regarde, il ne roule pas ;
- *Tout* : c'est une cinématique.

En dessous, « Le joueur peut passer (Entrée) » est coché ou grisé **automatiquement**, avec la raison quand il ne le peut pas (« R-01 agit : le monde ne peut pas sauter ce qu'il fait »). C'est la règle de validation actuelle, dite au bon endroit.

**Famille « Caméra »** :

| Action | Ce que l'auteur règle | Ce qui est créé |
|---|---|---|
| **Montrer** [objet] | durée ; plan *large*, *moyen*, *serré* ; transition *coupe* ou *glissé* | Une caméra virtuelle calculée pour cadrer l'objet depuis le côté du joueur ; **« Ajuster dans la vue »** la fige à la main (elle devient une caméra virtuelle ordinaire, nommée d'après le sujet) |
| **Suivre** [objet ou R-01] | durée, distance | Un plan en suivi (existant) |
| **Tourner autour de** [objet] | durée, tours | Un plan en orbite (existant) |
| **Depuis la caméra** « X » | durée, transition | Un plan sur une caméra virtuelle déjà posée |
| **Revenir au joueur** | transition | Fin du cadrage |

Dans la chronologie, la ligne « Caméra » montre des **plans nommés par leur sujet** (« Grille · large · 2 s »). Un clic sur un plan met la vue d'édition **dans** la caméra du plan, avec le cadre au format du jeu ; « Vue libre » en sort. Des vignettes, faites une fois à la demande et jamais en continu, peuvent venir plus tard ; le nom du sujet suffit pour commencer.

**Famille « Robot »** : les actions du volet « Robot » d'« Animer » (aller à ⌖, se tourner, regarder ⌖, tête, sauter, lampe, actionner ⌖, saisir, réagir), avec les mêmes garanties : R-01 n'est jamais téléporté, une action impossible prend fin après son délai, « sinon : continuer / arrêter ».

**Famille « Sons et textes »** : le son et « Afficher un message au joueur » existent ; s'y ajoute un **style** au texte (*sous-titre*, *titre au centre*, *note du carnet*), à cadrer avec les messages du niveau pour ne pas créer un troisième système de texte (point déjà soulevé par docs/41 § 6).

**L'atelier « Mettre en scène ».** Décision du concepteur (§ 13, point 3) : il n'est **pas abandonné**, il est **reporté** ; on le reconsidérera une fois la logique du Lab validée. En attendant, une cinématique est une réaction qui prend la main, et sa chronologie peut s'**agrandir** (bouton « En grand ») pour occuper le bas de la fenêtre avec la vue par la caméra au-dessus. Si l'atelier vient plus tard, il sera une **autre disposition des mêmes données** (la fiche, sa chronologie, ses plans), comme docs/41 le prévoyait déjà : rien de ce qui est proposé ici ne l'empêche ni ne devra être refait.

### 6.9 « Animer » devient le niveau expert

Rien n'est retiré d'« Animer ». Il change de place dans le parcours :

- **Depuis une action Mouvement** : `⋯` → **« Affiner dans « Animer » »** convertit l'action en une animation à clés (même résultat à l'image), la réaction la joue désormais (« Jouer « Grille · ouverture » et attendre »), et l'atelier s'ouvre sur sa timeline. Courbes, clés intermédiaires, propriétés multiples, priorités : tout y est.
- **Retour** : une animation qui ne contient que des pistes de clés sur un seul objet peut redevenir une action « Animer » (« Simplifier en action »), quel que soit son nombre de clés (§ 6.5). Au-delà (comportements, plusieurs objets, pistes d'événements), elle reste une animation, et la fiche l'affiche comme une barre unique, ouvrable.
- **La bibliothèque par usage** d'« Animer » garde ses groupes ; « Séquences » et « Cinématiques » y montrent aussi les réactions qui en tiennent lieu, en lecture, avec le lien vers la fiche.

### 6.10 Vocabulaire

| Aujourd'hui | Proposé, côté auteur | Où le mot technique reste |
|---|---|---|
| Clip, animation | **Animation** (dans « Animer ») ; **mouvement** (dans une réaction) | Code, schéma |
| Séquence, suite d'actions | **Réaction** | « Animer », pour les séquences existantes |
| Cinématique | **Réaction qui prend la main** ; le mot « cinématique » reste comme étiquette dans la liste | « Animer » |
| Contrôleur, état / valeur d'animation | (caché) | Câblage avancé |
| Interpolation | **Allure** | « Animer » |
| Pivot | **Charnière** (rotation), **point d'appui** (échelle) | « Animer » |
| Préréglage en boucle | **Ambiance** | « Animer » → Comportements |

## 7. Les écrans

### 7.1 « Automatiser », vue Réactions, fiche ouverte en Chronologie

```
┌ Réactions │ Mémoires │ Mouvements ┐┌─ Réaction « Ouvrir la grille » ──────── Énigme : Sas ▾ ── ▶ Essayer  ⧉  🗑 ┐
│ ▾ Sas                               ││ Quand on tire « Levier », ouvre « Grille », fait clignoter « Voyant »…      │
│   ● Ouvrir la grille        ⚡ 🎥   ││ QUAND   [⌖ Levier] [est actionné ▾]                                         │
│   ● Fermer après 10 s               ││ SI      (aucune condition)  + condition                                     │
│ ▾ Intro                             ││ FAIRE                                                    Liste │ Chrono ▣  │
│   ● Présentation du niveau  🎥 1×   ││        0 s       1 s       2 s       3 s       4 s       5 s              │
│                                     ││ Grille ◆ouvrir────────────────▶                                         │
│ + Nouvelle réaction  Modèles ▾      ││ Voyant ▓▓▓▓▓ clignote ▓▓▓▓▓▓                                             │
│                                     ││ Sons   ♪                                                                  │
│                                     ││ Caméra                     ▇▇▇ Grille · large ▇▇▇▇▇ ↩                     │
│                                     ││ Textes                                      ▭ « La grille… » ▭▭           │
│                                     ││        ▲                                       + action à 2,4 s           │
│                                     ││ ▸ Options : relance ignorée · Prendre la main : le déplacement             │
└─────────────────────────────────────┘└────────────────────────────────────────────────────────────────────────────┘
```

- Pastilles dans la liste de gauche : `🎥` la réaction prend la caméra, `⚡` elle bouge quelque chose, `1×` une seule fois (existant).
- **« + action à 2,4 s »** : un clic dans un vide de la frise ouvre le menu d'actions, et place l'action à cet instant (« avec la précédente, 2,4 s plus tard » ou « après » selon ce qui précède).
- La fiche garde ses trois blocs colorés ; seule la présentation de « Faire » change.

### 7.2 Une action « Tourner », dépliée

```
 ⇉ ⠿  ⟳ Tourner  [⌖ Portail]  de [ 80 ]°   autour de  [ ◧ bord gauche ▾ ]   en [ 2 ] s
        Allure   ( ─ régulière ) ( ⌒ douce ● ) ( ╱ qui démarre ) ( ╲ qui freine ) ( ∿ rebond )
        [ Montrer l'arrivée ]   [ ▶ Aperçu ]                 ⚠ « Portail » est solide : la collision ne tourne pas
        ▸ Plus : sens · tours complets · retour automatique                       ⋯ Enregistrer · Affiner dans « Animer »
```

### 7.3 « Construire », inspecteur d'un objet

```
▾ Connexions …
▾ Réactions (2)                              ← existe depuis la seconde passe
   ● Ouvrir la grille — « est commandée »
   + Quand il est actionné…   + Le commander…
▾ Ambiance                                   ← nouveau (§ 6.6)
   Cet objet [ néon défectueux ▾ ]   Seulement [ tant que « Disjoncteur » est allumé ▾ ]
```

## 8. Données et exécution (esquisse, pour chiffrer)

Rien de ceci n'est décidé ; c'est ce qui permet d'estimer le coût et de vérifier que la proposition tient dans le moteur actuel.

**Schéma v35, additif.** Une salle v33 reste identique.

| Ajout | Forme proposée | Remarque |
|---|---|---|
| Départ d'une action | champ optionnel `start: 'with'`, `offset` (s) sur toute action ; absent = « après » | Aucune action existante ne change |
| Mouvement (décidé : stocké tel qu'écrit) | `{ do: 'animate', entity, keys: [{ t, values: { 'motion.offset'?, 'transform.rotation'?, 'transform.scale'?, … }, ease? }], pivot?, from: 'here' \| 'first-key' }` ; une action par objet | Une seule forme pour « Déplacer », « Tourner », « Agrandir », les fondus et les clés posées dans la vue ; propriétés du registre seulement, mêmes bornes et mêmes interpolations que les pistes `keys` d'« Animer ». Les valeurs sont des écarts par rapport à la première clé |
| Mouvement continu | `{ do: 'loop-motion', entity, behaviour, params, until: 'seconds' \| 'reaction-end' \| 'stopped' }` | Un comportement de la bibliothèque, piloté par la réaction |
| Arrêter un mouvement | `{ do: 'stop-motion', entity, rest: 'room' \| 'hold' }` | |
| Mouvement enregistré | bloc `motions` de la salle : `{ id, label, steps }` sans cible ; action `{ do: 'motion', motion, entities }` | Exporté avec la bibliothèque d'animations |
| Caméra | `{ do: 'shot', subject \| camera, framing, seconds, cut }`, `{ do: 'camera-back' }` | Un plan « par sujet » calcule sa pose à l'exécution, de façon déterministe |
| Robot | `{ do: 'robot', action, … }` : la liste fermée de la piste `robot` | Mêmes délais, même « sinon » |
| Prendre la main | option de réaction `lock: 'none' \| 'move' \| 'all'` ; `skippable` calculé, refusé s'il y a robot ou attente | Même règle que les cinématiques |

**Exécution.** Pas de second moteur d'animation. L'exécuteur des réactions (`runtime/reactions.ts`) gère déjà les attentes ; un groupe « avec la précédente » devient une **branche** de la même instance, qui finit quand sa plus longue action finit. Un mouvement est confié au **moteur d'animation existant** comme une piste anonyme possédée par l'instance de réaction : même évaluation, mêmes priorités, même domaine (fonctionnel ou visuel), même sauvegarde. Une salle sans mouvement ne crée toujours aucun moteur d'animation.

**Stockage (décidé, [ADR 0081](adr/0081-mouvements-stockes-et-cles-posees-dans-la-vue.md)).** Comme le veut l'ADR 0078, la fiche est stockée telle qu'écrite, mouvements et clés compris. Rien n'est compilé en clip caché : la ligne de la liste et la barre de la chronologie se relisent depuis la donnée elle-même.

**Limites** (identiques dans tous les profils, à fixer au lot MV-1) : par exemple 8 branches parallèles par réaction, 16 mouvements actifs par réaction, 64 dans la salle, 32 clés par mouvement, 32 cibles par mouvement enregistré, 32 mouvements enregistrés. Elles s'ajoutent aux limites actuelles (48 actions par liste, 3 niveaux d'imbrication, 256 actions par pas).

**Performance.** Le contrat ne bouge pas :

- un mouvement ne demande des images que **pendant qu'il bouge** (classe « ponctuel ») ; un mouvement continu a la classe de son comportement, affichée dans la ligne ;
- la chronologie n'est dessinée que sur changement, et à 10 Hz au plus pendant l'essai ;
- l'aperçu à la tête de lecture réutilise l'aperçu d'« Animer », sans seconde vue ;
- aucune vignette en continu ;
- pour le joueur, le coût est celui d'une piste d'animation de plus par mouvement en cours, que `bench:sim` mesure déjà.

## 9. Avant / après, sur six cas

Nombre de gestes **estimé** (clics, saisies, changements d'atelier) sur l'interface actuelle et sur les maquettes ci-dessus ; à remesurer au lot MV-0.

| Cas | Aujourd'hui | Proposé |
|---|---|---|
| **Grille qui se lève quand on tire le levier** | « Animer » : nouvelle animation, sélection, Enregistrer, pose de départ, tête à 2 s, poignée, clé, décocher « démarre avec le niveau » ; « Automatiser » : réaction, déclencheur, « Jouer ». ≈ 16 gestes, 2 ateliers | Réaction depuis l'inspecteur du levier ; grille sélectionnée, ◆, tête à 2 s, poignée, ◆. ≈ 6 gestes, 1 atelier (ou « + Tourner », pipette, « Montrer l'arrivée » : ≈ 7) |
| **… et le voyant clignote pendant ce temps, l'alarme sonne** | Une seconde animation (préréglage, décocher le départ), deux « Jouer » qui n'attendent pas : il faut savoir que « Jouer » n'attend pas. ≈ +9 gestes | « + Faire clignoter », « + Son », deux clics sur `⇉`. ≈ +5 gestes |
| **… puis la caméra montre la grille 2 s** | Caméra depuis la vue (après avoir cadré à la main), nouvelle cinématique, piste caméra, deux plans, réglage du verrou, « Jouer et attendre » dans la réaction. ≈ +12 gestes, 3e aller-retour | « + Montrer », pipette, « plan large », « Revenir au joueur ». ≈ +4 gestes |
| **Même ouverture sur quatre portes, en chenillard** | Piste à quatre cibles et `stagger`, ou quatre animations ; valeurs absolues à reprendre si une porte est tournée autrement | Sélection des quatre portes dans la pipette, « un par un, décalés de 0,3 s ». Relatif : rien à reprendre |
| **Néon qui grésille tant que le disjoncteur est allumé** | « Animer » : préréglage, décocher le départ ; contrôleur, « Automatiser » : lien vers son entrée `enable`. ≈ 10 gestes, 2 ateliers | Inspecteur du néon : Ambiance « néon défectueux », « tant que », pipette. ≈ 4 gestes, 0 changement d'atelier |
| **Présentation du niveau (caméra, texte, R-01 qui avance)** | Une cinématique dans « Animer » (caméras posées, plans, piste robot), puis une réaction « Quand le niveau commence : jouer ». ≈ 25 gestes | Une réaction « Quand le niveau commence », Prendre la main : tout ; Montrer, Afficher un message, R-01 va à ⌖, Revenir. ≈ 12 gestes |

## 10. Ce qui reste plus simple ailleurs

La proposition ne remplace pas tout. Le dire évite de promettre trop :

- **Les animations complexes** (bras robotique à plusieurs pièces, chorégraphie à vingt clés) restent dans « Animer ». La fiche les joue, elle ne les écrit pas.
- **Les états continus calculés** (un miroir qui suit le cran d'un levier, un compteur affiché) restent des liens d'état ou du câblage avancé (docs/45).
- **Les modèles importés** (`model.part`) restent pilotés par leur piste dans « Animer ».
- **Le parallélisme** se limite à « avec la précédente » dans une même liste : pas de synchronisation entre deux réactions autrement que par un message ou une mémoire.

## 11. Accessibilité et petits écrans

- La **Liste** reste la vue par défaut et la vue complète : tout ce que fait la chronologie se fait au clavier dans la liste (départ, décalage, durée). La chronologie est un confort, pas un passage obligé.
- La chronologie se pilote au clavier : ←/→ déplacent la barre choisie du pas d'aimant, Maj+←/→ sa durée, Entrée ouvre la ligne correspondante dans la liste.
- Les pastilles de départ, d'allure et de charnière ont un nom pour les lecteurs d'écran (« part avec la précédente, 0,5 s plus tard »).
- À 1024 × 600, la chronologie remplace la liste au lieu de s'y ajouter ; les lignes fixes vides (Robot, Textes) disparaissent.

## 12. Lots proposés

| Lot | Contenu | Dépend de | Taille | Vérification |
|---|---|---|---|---|
| **MV-0** | **Maquette HTML cliquable** de la fiche en Liste et en Chronologie, d'une action « Tourner » et de la section « Ambiance » ; **essai par une ou deux personnes** sur trois tâches (grille + voyant, néon tant que, présentation du niveau) | — | Petite | Compte rendu : temps, hésitations, erreurs. Le RX-0 de docs/45 a été sauté ; celui-ci ne devrait pas l'être |
| **MV-1** | Départ « avec la précédente » (schéma v35, exécuteur en branches, sauvegarde au milieu d'un groupe) ; pastilles `↓`/`⇉` dans la liste | MV-0 | Moyenne | Unitaires (déterminisme, rejeu, sauvegarde), `bench:sim`, scène `?scene=reactions` étendue |
| **MV-2** | Chronologie en lecture : lignes, barres, losanges, pointillés élastiques, bandeaux « Répéter »/« Si », tête pendant l'essai | MV-1 | Moyenne | Parcours navigateur à 1024 × 600 et 1440 × 900 ; mesure du dessin |
| **MV-3** | Action « Animer » à clés, stockée telle qu'écrite (§ 6.5, § 8), et ses présentations simples « Déplacer », « Tourner », « Agrandir », « Faire apparaître/disparaître », « Allumer en fondu », « Changer la couleur » ; allures ; charnière ; « depuis là où il est » ; avertissements du registre | MV-1 | Grande | Unitaires (parité avec un clip à clés équivalent : même pose à chaque pas ; sauvegarde au milieu d'un segment), classe de coût mesurée comme pour les préréglages |
| **MV-4** | **Poser des clés dans la vue** : sélection → ligne, ◆ / K, mode « Enregistrer » explicite, pose en attente, Auto, clés sur plusieurs objets, losanges éditables ; « Montrer l'arrivée » ; fantôme et trajet ; aperçu à la tête de lecture ; écriture dans la chronologie (glisser, étirer, « + action à t ») | MV-2, MV-3 | Grande | Parcours navigateur du geste exact de la demande (déplacer, clé à 5 s, mouvement joué entre les deux poses, taille et rotation comprises) ; aucune image demandée au repos |
| **MV-5** | Mouvements continus (clignoter, pulser, vibrer… « jusqu'à la fin de la réaction ») ; « Arrêter le mouvement » | MV-3 | Moyenne | Unitaires ; classe de coût affichée = mesurée |
| **MV-6** | « Ambiance » dans l'inspecteur de « Construire », avec « tant que » | MV-5, RX-6 (en partie) | Moyenne | Parcours ; une salle existante s'ouvre identique |
| **MV-7** | Caméra (« Montrer » par sujet, suivre, orbite, revenir), « Prendre la main », passage calculé ; vue par la caméra du plan | MV-2 | Grande | Unitaires (pose déterministe, plan par sujet) ; parcours ; comparaison avec une cinématique équivalente d'« Animer » |
| **MV-8** | Robot et styles de texte dans la fiche | MV-7 | Moyenne | Unitaires (délais, « sinon »), parcours |
| **MV-9** | Mouvements enregistrés (onglet, relatif, rôle, usages) ; plusieurs cibles et décalage ; export | MV-3 | Moyenne | Allers-retours d'export ; un mouvement rejoué sur quatre objets |
| **MV-10** | Passerelles « Affiner dans « Animer » » et « Simplifier en action », sans perte pour les pistes de clés d'un objet ; vocabulaire unifié ; guides docs/40 et docs/42 réécrits | MV-4, MV-9 | Moyenne | Parité à l'image avant/après conversion ; relecture des guides |

**État des lots (2026-12-05, après mise en œuvre ; [ADR 0082](adr/0082-mouvements-des-reactions-mise-en-oeuvre.md)).** *Implémenté et testé* veut dire : tests unitaires et parcours navigateur en rendu logiciel. Rien n'est qualifié sur matériel ; **aucun auteur ne l'a essayé**.

| Lot | État | Ce qui manque |
| --- | --- | --- |
| MV-0 | **Non fait** | Ni maquette, ni essai : le concepteur a demandé toutes les modifications d'un coup. Les gestes du § 9 restent des estimations. |
| MV-1 | Implémenté et testé | Pastilles `↓`/`⇉` et délai dans la liste ; groupes dans l'exécuteur ; sauvegarde au milieu d'un groupe testée. |
| MV-2 | Implémenté et testé, en partie | Barres, losanges, pointillés élastiques. « Répéter » et « Si » sont dits en tête de leurs barres, sans bandeau dessiné. Pendant l'essai, l'action en cours est surlignée ; pas de tête de lecture qui avance. |
| MV-3 | Implémenté et testé | Charnière, allures, refus du registre. Classe de coût non mesurée à part. |
| MV-4 | Implémenté et testé, en partie | Geste exact de la demande vérifié dans le navigateur. Les losanges se glissent un par un (souris, ← →, Suppr ; ajouté après la fusion avec `main`). « Montrer l'arrivée » existe sous une forme réduite : il **montre** la fin de l'action dans la vue (aperçu à la tête de lecture), il ne passe pas en mode pose — régler l'arrivée se fait par « Poser des clés ». **Non fait** : clés sur plusieurs objets à la fois, fantôme et trajet dessinés, menu contextuel du losange. |
| MV-5 | Implémenté et testé | « pendant N s » ou « jusqu'à la fin de la réaction » ; « Arrêter le mouvement ». |
| MV-6 | Implémenté et testé | Préréglages en boucle, « toujours », « tant que… », « jamais au départ ». |
| MV-7 | Implémenté et testé, en partie | Plans par sujet, suivre, orbite, glisser depuis le plan précédent, « Rendre la vue », « Prendre la main ». Le cadrage contourne les solides (ajouté après la fusion avec `main`, `shotPlace`) : centre de l'objet seulement, à sa place de départ. Une cinématique de réaction ne se passe pas. |
| MV-8 | Implémenté et testé | Aller, tourner, regarder, tête, sauter, lampe, interagir, réagir ; « sinon » ; titre et note. Durées de R-01 dessinées élastiques. |
| MV-9 | Implémenté et testé, en partie | Onglet « Mouvements », relatif, usages, suppression quand inutilisé. **Non fait** : décalage « chenillard » sur plusieurs cibles, vignettes, export direct. |
| MV-10 | Implémenté et testé | « Affiner dans « Animer » », « Simplifier en action », « Enregistrer comme mouvement » ; guides docs/40 et docs/42 complétés (pas réécrits). |

L'ordre met l'**essai** avant le moteur (MV-0), puis la valeur la plus large au plus tôt : MV-1 seul rend déjà le parallélisme dicible, MV-3 seul supprime la plupart des allers-retours vers « Animer ».

## 13. Décisions

Réponses du concepteur, le 2026-12-05, aux points 2 et 3 ; consignées dans l'[ADR 0081](adr/0081-mouvements-stockes-et-cles-posees-dans-la-vue.md). Les autres points restent ouverts, avec leur recommandation.

1. **Le mouvement s'écrit dans la réaction** (et « Animer » devient le niveau expert), plutôt que de garder « Animer » comme seul endroit où l'on décrit un mouvement. *Recommandé* ; la réponse au point 2 le suppose.
2. **Stocker les mouvements tels qu'écrits** (dans la continuité de l'ADR 0078), plutôt que de les compiler en clips (comme l'ADR 0077 l'a fait pour les suites). **Décidé : oui**, avec en plus **la pose de clés sur l'objet sélectionné dans la vue 3D** : déplacer l'objet, poser une clé plus loin sur la chronologie, et le mouvement entre les deux poses (position, rotation, taille) est créé (§ 6.5).
3. **Une cinématique est une réaction qui prend la main**, et l'atelier « Mettre en scène » (AT-2 de docs/41) n'est pas créé. **Décidé : l'atelier est reporté, pas abandonné.** On le reconsidérera une fois la logique du Lab validée. D'ici là, les actions de caméra et « Prendre la main » vivent dans la fiche (§ 6.8, lot MV-7), sans rien fermer pour la suite.
4. **Relatif par défaut** pour « Déplacer » et « Tourner ». *Recommandé.* **Retenu** (ADR 0082).
5. **Plans par sujet** (« Montrer [objet] ») en plus des caméras virtuelles posées. *Recommandé.* **Retenu.**
6. **Ambiance dans l'inspecteur de « Construire »**, au prix d'un dédoublement avec l'onglet « Comportements » d'« Animer » (même données, deux entrées). *Recommandé.* **Retenu.**
7. **Les séquences existantes** : laissées telles quelles, avec « Convertir en réaction » sur demande (comme RX-7 le prévoit pour les suites). *Recommandé* ; pas de migration automatique. **Retenu** : pas de migration ; « Simplifier en action » convertit une action « Jouer » dont l'animation est faite de clés sur un objet. « Convertir en réaction » une séquence entière n'est pas fait.
8. **Commencer par MV-0**, maquette et essai, avant tout code. *Recommandé.* **Non suivi** : le concepteur a demandé toutes les modifications recommandées ; le code a été écrit sans maquette ni essai (ADR 0082).

## 14. Risques et limites

- **La fiche grossit.** Une réaction peut désormais tout faire ; le risque est une fiche de quarante lignes. Atténuations : la chronologie (qui résume), les mouvements enregistrés (qui factorisent), « Envoyer un message » pour découper en plusieurs réactions, et un conseil « À vérifier » au-delà de vingt actions.
- **Deux façons d'animer** (action Mouvement et animation d'« Animer »). Atténuations : les passerelles du lot MV-10, et une règle simple dite dans l'aide : *un geste → une action ; une chorégraphie → « Animer »*.
- **L'aperçu n'est pas le jeu.** La tête de lecture montre les mouvements et la caméra, pas la physique ni la logique. Le fantôme des mécanismes et le bouton « ▶ Essayer » doivent rester visibles pour que l'auteur ne confonde pas.
- **Les plans par sujet** peuvent mal cadrer dans une salle encombrée (un mur entre la caméra et l'objet). « Ajuster dans la vue » est le recours. *Atténué* : le cadrage cherche une place dégagée (`shotPlace`, voir MV-7) ; restent les plans qui suivent ou tournent, non revérifiés en route.
- **Rotation visuelle seulement** : la limite physique de docs/39 § 14 reste ; la proposition la dit plus tôt, elle ne la lève pas.
- **Aucun essai par un auteur**, aucune maquette réalisée, gestes estimés : c'est la raison d'être de MV-0.
