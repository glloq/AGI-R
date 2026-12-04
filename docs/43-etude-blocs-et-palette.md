# 43. Étude : de quels blocs l'automatisme a-t-il besoin, et comment les présenter

Date : 2026-12-04. Statut : **étude validée par le concepteur le 2026-12-04** (points 1 à 5 du § 8). Faits : les lots AT-8, AT-9, AT-10 et AT-11 (§ 10, schéma v31), puis AT-12 (§ 11, schéma v32), lancé par le concepteur après les lots AT-13 à AT-15. Les § 1 à 9 gardent le texte de l'étude ; les écarts de l'implémentation sont au § 10. Suite de [docs/41](41-etude-ateliers-du-studio.md) (ateliers du Studio) et de l'[ADR 0071](adr/0071-atelier-automatiser.md) (atelier « Automatiser »).

## 1. La demande

> Étudier le besoin pour les nœuds, afin d'avoir le bon nombre nécessaire aux automatisations sans surcharger la palette. On doit avoir quelque chose comme : **action → réaction**, avec entre les deux tous les états logiques et mathématiques, la répétition, les animations. On doit pouvoir construire un maximum de logiques de réaction, sans avoir trop de nœuds. Savoir ce qui est nécessaire, et comment brancher la logique au jeu.

Trois questions, donc : **que faut-il pouvoir dire** (le besoin), **avec combien de blocs** (le jeu de blocs), **où cela se branche** (les entrées et sorties vers le jeu). La barre d'outils vient après, et découle des réponses.

## 2. Ce qui existe, mesuré

### 2.1 Les 56 types de mécanismes, rangés par rôle

Compté dans `ports` (`src/content/room.ts`) :

| Rôle | Nombre | Types |
|---|---|---|
| **Action** : émet un signal, ne reçoit rien | 19 | *Le joueur agit* : interrupteur, bouton temporisé, bouton compteur, bouton à crans, sélecteur, levier, manivelle, clavier, terminal, console IA, socle. *Le jeu constate* : plaque, plaque à poids, zone, capteur de face, capteur de lumière, récepteur laser, matrice photo, affichage révélé |
| **Réaction** : reçoit un signal | 18 | Porte, sortie, lampe, lumière, projecteur, projecteur photo, filtre optique, ascenseur, pièce articulée, convoyeur, coulisse, miroir, lentille, diaphragme, séparateur, prisme, engrenage, lecteur photo. Cinq d'entre eux émettent aussi (ascenseur arrivé, convoyeur chargé, engrenage, lecteur, projecteur photo) |
| **Entre les deux** : blocs logiques | 16 | ET, OU, OU exclusif, NON, bascule, délai d'un pas, séquence, minuterie, somme, comparateur, oui/non en nombre, sélecteur de nombre, sélecteur oui/non, contrôleur d'animation, état d'animation, valeur d'animation |
| Sans port | 3 | Indice photo, objet à ramasser, bloc à pousser |

Le schéma « action → réaction » demandé est donc déjà celui des données. Ce qui manque n'est pas une structure, c'est le **bon contenu de la colonne du milieu** et une façon de le présenter.

### 2.2 Ce que les scènes du dépôt utilisent

Compté sur les **33 scènes du catalogue du Lab** (script jetable, non conservé) : 272 fils, 75 blocs logiques dans 21 scènes, dont 40 en coulisses.

- **120 fils sur 272 (44 %) relient directement une action à une réaction**, sans aucun bloc. Le cas simple est le cas courant.
- Blocs logiques, du plus au moins utilisé : contrôleur d'animation 17, ET 16, comparateur 15, NON 8, état d'animation 6, minuterie 3, OU 2, bascule 2, somme 2, sélecteur de nombre 1, délai 1, séquence 1, valeur d'animation 1.
- **Jamais utilisés** : OU exclusif, sélecteur oui/non, oui/non en nombre.
- Sur un contrôleur d'animation, les entrées reliées sont « démarrer » (14), « autoriser » (7), « pause » (4), « arrêter » (3), « vitesse » (1) ; « remettre à zéro », « inverser » et « avancement » jamais.

Réserve : ces scènes sont des démonstrations écrites par le projet, une par capacité. Elles disent ce que **nos** scènes ont demandé, pas ce qu'un auteur voudra. Elles sous-estiment sans doute les besoins de temps et de comptage, peu présents dans des scènes de démonstration.

## 3. Le besoin : les réactions qu'un auteur veut écrire

Liste établie à partir des mécanismes d'énigmes courants (salles d'évasion, jeux de réflexion à leviers et portes) et de nos scènes. Pour chacune : ce que cela coûte **aujourd'hui**. Les montages marqués *vérifié* ont été construits et joués dans le moteur (tests jetables, non conservés).

### 3.1 Déjà simple : 0 ou 1 bloc

| # | L'auteur veut | Aujourd'hui |
|---|---|---|
| 1 | A déclenche B | 0 bloc — la phrase |
| 2 | A **et** B ; A **ou** B | 1 bloc, posé par la phrase |
| 3 | Quand A **n'est pas** actif | 1 inverseur, posé par la phrase |
| 4 | Une fois déclenché, **ça reste** | 1 bascule, posée à la main |
| 5 | A doit **tenir N secondes** (rester sur la plaque) | 1 minuterie |
| 6 | **Dans l'ordre** A, puis B, puis C | 1 séquence (3 entrées, 16 pas) |
| 7 | **N fois** (trois appuis) | 1 séquence réglée « a, a, a » — *vérifié*, mais rien ne le suggère |
| 8 | Un **nombre atteint un seuil**, vaut un code | 1 comparateur |
| 9 | Une animation **finie** lance la suite | 0 ou 1 bloc, posé par la phrase |
| 10 | **Choisir** entre deux valeurs selon un oui/non | 1 sélecteur |

### 3.2 Possible, mais cher ou obscur

| # | L'auteur veut | Aujourd'hui |
|---|---|---|
| 11 | **Pendant N secondes** après un déclenchement (la porte reste ouverte 5 s) | Un bouton temporisé, si la source est un bouton. Pour un capteur : bascule + minuterie bouclées, 2 blocs et 3 fils, et le cycle recommence si le signal reste actif — *vérifié* |
| 12 | **Répéter** toutes les N secondes | NON + minuterie bouclés : 2 blocs, et le résultat est une impulsion d'un pas (1/30 s) toutes les N s, pas un clignotement régulier — *vérifié*. Ou une animation en boucle avec une piste « signal », dans « Animer » |
| 13 | **Inverser à chaque déclenchement** (une plaque qui allume, puis éteint) | Un interrupteur, si la source est un bouton. Pour un capteur : **8 blocs, 12 fils** — *vérifié* |
| 14 | **Au moins 2 parmi 3** | 3 conversions + 2 sommes + 1 comparateur : **6 blocs** — *vérifié* |
| 15 | **Code à trois molettes** | 3 comparateurs + 2 ET : 5 blocs (la porte ET n'a que deux entrées) |

### 3.3 Impossible

| # | L'auteur veut | Pourquoi non |
|---|---|---|
| 16 | **Donner une valeur** à un nombre quand… (vitesse du convoyeur à 0,8 si A, sinon 0,2) | Aucun bloc ne fournit une constante. « Oui/non en nombre » ne donne que 0 ou 1 ; l'engrenage (× rapport + décalage) est un objet de la salle, pas un bloc en coulisses |
| 17 | **Compter** et lire le total (3 fusibles posés sur 5 ; un score) | Aucune mémoire de nombre |
| 18 | Un **calcul** autre que l'addition (différence, plus petit, plus grand, produit) | Un seul opérateur : la somme |
| 19 | Réagir **au début du niveau** | Seul le réglage « Démarre avec le niveau » d'une animation le fait ; aucune source « début » |
| 20 | Réagir à un **objectif atteint** | Les objectifs lisent les signaux, ils n'en émettent pas |

### 3.4 Lecture

- Les lignes 1 à 10 justifient presque tous les blocs existants : ET, OU, NON, bascule, minuterie, séquence, comparateur, sélecteur.
- Les lignes 11 à 13 sont **le temps et la répétition**, précisément ce que la demande nomme. C'est le manque le plus net : trois besoins courants, entre 2 et 8 blocs chacun, avec des boucles que seul quelqu'un qui connaît le moteur trouvera.
- Les lignes 16 à 18 sont **les nombres** : on sait comparer et additionner, on ne sait ni fixer, ni retenir, ni calculer.
- Les lignes 19 et 20 sont **le branchement au jeu** (§ 6).
- Trois blocs n'ont jamais servi (OU exclusif, sélecteur oui/non, oui/non en nombre) et un quatrième (délai d'un pas) ne sert qu'à fermer une boucle : ils occupent la palette sans répondre à un besoin d'auteur.

## 4. Proposition : le jeu de blocs

### 4.1 Règles de choix

1. **Un bloc mérite sa place** s'il remplace au moins trois blocs pour un besoin courant, ou rend possible ce qui ne l'était pas.
2. **Un réglage plutôt qu'un bloc.** Trois comportements voisins = un bloc à trois modes, pas trois entrées de palette.
3. **Ce que la phrase pose seule n'a pas à encombrer la palette** (inverseur, porte ET/OU, blocs d'animation).
4. **Aucun bloc à code libre, aucun hasard.** Le premier est interdit par les règles du dépôt. Le second casserait la répétabilité des essais et des enregistrements ; le scintillement décoratif existe déjà dans les comportements d'« Animer ».
5. **Compatibilité.** Aucun type retiré des données : une salle existante garde ses blocs. On étend, on regroupe à l'affichage.

### 4.2 Le jeu proposé : 11 entrées, 5 familles

| Famille | Entrée de palette | Ce qu'elle dit à l'auteur | Données | Besoins couverts |
|---|---|---|---|---|
| **Conditions** | **Combiner** | Toutes · au moins une · une seule | `and`, `or`, `xor` existants, **une** entrée dont le mode change le type | 2 |
| | **Inverser** | Le contraire | `not` existant | 3 |
| **Mémoire** | **Retenir** | Retenir, effacer, **inverser à chaque fois** | `latch` + une entrée `toggle` (nouvelle) | 4, **13** |
| | **Ordre** | Dans l'ordre ; N fois | `sequence` existant, avec un préréglage « N fois » | 6, 7 |
| | **Compter** | +1 à chaque déclenchement, remise à zéro, bornes | **nouveau** type `count` (entrées `up`, `down`, `reset` ; sortie nombre) | **17** |
| **Temps** | **Temps** | Après N s tenu · **pendant N s** · **toutes les N s** | `signal-timer` + un réglage `mode` (nouveau) | 5, **11**, **12** |
| **Nombres** | **Comparer** | Égal, au moins, au plus, entre, l'un de | `compare` existant | 8 |
| | **Calculer** | a + b, **a − b, a × b, plus petit, plus grand** | `sum` + un réglage `operation` (nouveau) | **18** |
| | **Valeur** | Vaut X ; vaut Y quand l'entrée est active | `to-number` + deux réglages `low`, `high` (nouveaux ; 0 et 1 par défaut) | **16** |
| | **Choisir** | L'une ou l'autre de deux valeurs | `number-select`, `boolean-select` existants, une entrée | 10 |
| **Jeu** | **État du jeu** | Le niveau a commencé ; tel objectif est atteint ; tous le sont | **nouveau** type `game-state` (sortie oui/non) | **19, 20** |

Hors palette, parce que posés par la phrase ou réservés à un usage rare :

- **Animations** (contrôleur, état, valeur) : la phrase les crée (« Lancer… », « est terminée »). Un contrôleur déjà posé reste réglable dans le graphe.
- **Délai d'un pas** : rangé sous « Avancé ». Il ne sert qu'à fermer une boucle, et les blocs « Temps », « Retenir » et « Compter » couvrent les boucles qu'on écrivait avec lui.

### 4.3 Bilan

| | Aujourd'hui | Proposé |
|---|---|---|
| Entrées du menu « + Bloc logique… » | 13 types, dont 11 offerts par le menu (§ 10.3), en une liste | 11, en 5 familles (+ 1 sous « Avancé ») |
| Types de blocs dans les données | 16 | 18 (deux nouveaux : `count`, `game-state`) |
| Types étendus par un réglage ou une entrée | — | 4 (`signal-timer`, `latch`, `sum`, `to-number`) |
| Besoins du § 3 à 0 ou 1 bloc | 10 sur 20 | 18 sur 20 |
| « Inverser à chaque déclenchement » | 8 blocs | 1 |
| « Pendant N s », « toutes les N s » | 2 blocs en boucle | 1 |

Restent à plus d'un bloc : « au moins 2 parmi 3 » (6 blocs) et le code à trois molettes (5 blocs). Les deux se régleraient par une même extension, **non proposée d'emblée** : quatre entrées sur « Combiner » et un mode « au moins N ». Elle touche des blocs très utilisés (16 ET dans nos scènes) ; à décider après usage (§ 8, point 4).

### 4.4 Ce que cela coûte au moteur

Chaque type ou réglage nouveau se paie à sept endroits : schéma et migration, table des ports, évaluation, état sauvé dans les instantanés et les points de reprise, explication (« Pourquoi ? »), champs de l'inspecteur, guide de l'auteur — plus les tests. D'où le choix de **quatre extensions et deux types** plutôt que huit blocs nouveaux.

- Les quatre extensions ont une valeur par défaut égale au comportement actuel : une salle existante se relit à l'identique. Le schéma passe de v26 à v31 avec une migration qui n'ajoute rien, comme v20 → v21.
- « Temps » en mode « pendant » ou « toutes les » et « Compter » gardent un état (temps écoulé, total) : il entre dans l'instantané du monde, à côté de celui des minuteries.
- Coût à l'exécution : une comparaison et une addition par bloc et par pas de simulation. Pas de mesure nécessaire avant implémentation ; la scène de qualification du lot la donnera.

## 5. La barre d'outils

### 5.1 Trois niveaux, du plus simple au plus libre

1. **La phrase** reste l'entrée principale : 44 % des fils n'ont besoin de rien d'autre. Elle peut absorber le temps, qui est le besoin le plus courant après ET/OU :
   > **Quand** [A] [est actif] **depuis** [3 s] **alors** [Ouvrir la porte] **pendant** [5 s]

   Les deux compléments sont facultatifs et posent le bloc « Temps » en coulisses, comme « est inactif » pose l'inverseur. L'auteur écrit une minuterie sans savoir qu'elle existe.
2. **La palette**, pour ce que la phrase ne dit pas : une rangée de **cinq boutons** (Conditions, Mémoire, Temps, Nombres, Jeu), chacun ouvrant deux à quatre blocs avec une ligne d'explication en mots d'auteur. Elle remplace le menu « + Bloc logique… ».
3. **Le fil tiré**, pour tout le reste.

### 5.2 Trois gestes pour poser un bloc

Poser un bloc « dans le vide » oblige ensuite à tirer deux fils. La palette agit selon ce qui est sélectionné :

| Sélection | Le bloc choisi… | Fils à tirer ensuite |
|---|---|---|
| **Un fil** | **s'insère sur ce fil** (la source entre dans le bloc, le bloc entre dans la cible) | 0 |
| **Un nœud qui émet** | est **branché à sa sortie** | 1 |
| Rien | est posé dans « Non reliés » (comportement actuel) | 2 |

« Insérer sur le fil » est le geste qui correspond à la demande : *action → [ce qu'on met entre les deux] → réaction*.

### 5.3 Coût

Des boutons HTML dans la barre existante ; aucun dessin supplémentaire, aucune boucle. La palette vit dans le module de l'atelier, chargé à la demande. À 1024 px de large, cinq boutons-icônes tiennent sur la ligne du haut de la barre (à vérifier par mesure à l'implémentation).

## 6. Brancher la logique au jeu

### 6.1 Les entrées : ce que le jeu fait savoir

| Source | Types existants | Manque |
|---|---|---|
| **Le joueur agit** | Interrupteur, boutons, sélecteur, levier, manivelle, clavier, terminal, console IA | — |
| **Le robot est quelque part, porte quelque chose** | Plaque, plaque à poids, zone, capteur de face, socle (objet déposé) | « Le robot tient tel objet » (non proposé : aucun besoin relevé) |
| **La lumière arrive** | Capteur de lumière, récepteur laser, lecteur photo, matrice photo, affichage révélé | — |
| **Une machine a fini** | Ascenseur arrivé, convoyeur chargé, animation terminée ou en cours | — |
| **Le niveau** | — | **Début du niveau, objectif atteint** → bloc « État du jeu » |

### 6.2 Les sorties : ce que la logique fait faire

| Réaction | Comment |
|---|---|
| Ouvrir, déverrouiller, allumer, projeter, filtrer, monter, faire tourner, orienter | Les 18 types « réaction », nommés par leur verbe dans la phrase |
| **Tout le reste qui bouge ou change** : déplacer un objet, changer une lumière ou une matière, cadrer une caméra, faire agir le robot, enchaîner | **Lancer une animation.** C'est la réaction universelle : tout ce qu'une animation sait faire se déclenche par un signal, sans type de bloc nouveau |
| Dire quelque chose au joueur | Un affichage révélé, aujourd'hui. Les textes d'histoire sont le lot AT-5 (non commencé) |
| Faire entendre quelque chose | Les sons suivent les mécanismes (porte, bouton, capteur). Pas de son déclenché par l'auteur — non proposé ici |
| Finir le niveau | La sortie ; les objectifs |

Conséquence pour la palette : **du côté des réactions, aucun bloc n'est à ajouter.** Le manque est à l'entrée (début, objectif) et au milieu (temps, mémoire, nombres).

## 7. Lots proposés

| Lot | Contenu | Données | Taille |
|---|---|---|---|
| **AT-8** | Palette par familles avec les blocs **existants** ; « insérer sur le fil », « brancher à la sortie ». **Fait** (voir [STATUS](STATUS.md), [guide](42-guide-automatiser.md)) : quatre familles, la famille « Jeu » n'ayant encore aucun bloc. **Non fait** : « Combiner » et « Choisir » en une entrée chacun (les 13 blocs restent listés un par un), préréglage « N fois » de « Ordre » (seule l'aide du bloc le dit) — **faits depuis**, avec AT-9 à AT-11 (§ 10) | Aucune (v26) | Petite |
| **AT-9** | **Temps** : modes « pendant » et « toutes les » ; **Retenir** : entrée « inverser » ; compléments « depuis » et « pendant » de la phrase. **Fait** (§ 10) | v31, compatible | Moyenne |
| **AT-10** | **Valeur**, **Calculer**, **Compter** ; la phrase propose « Régler … à [valeur] ». **Fait** (§ 10) | v31 | Moyenne |
| **AT-11** | **État du jeu** : début, objectif atteint. **Fait** (§ 10) | v31 ; recoupe AT-5 | Petite |
| AT-12 (option) | « Combiner » à quatre entrées, mode « au moins N », comparer deux nombres. **Fait** (§ 11) | v32, compatible | Moyenne |

Chaque lot avec moteur livre sa scène de qualification (une salle par bloc nouveau, dans le catalogue du Lab), ses tests et sa page du guide.

## 8. Décisions à valider

Les cinq points ont été validés par le concepteur le 2026-12-04, chacun selon la recommandation : AT-12 attend donc un retour d'usage.

1. **Le jeu de blocs du § 4.2** : 11 entrées, dont deux types nouveaux et quatre extensions. *Recommandé.*
2. **Le temps dans la phrase** (« depuis », « pendant ») plutôt que seulement dans la palette. *Recommandé* : c'est le besoin le plus courant après ET/OU.
3. **Pas de hasard, pas de variables libres.** Le compteur est la seule mémoire de nombre. *Recommandé.*
4. **« Au moins N parmi M » et portes à quatre entrées** : maintenant (AT-12) ou après retour d'un auteur ? *Recommandé : après.*
5. **Ordre des lots** : AT-8 (sans changement de données) puis AT-9 (le temps), AT-10, AT-11. *Recommandé.* AT-9 à AT-11 changent le format des salles : ils attendent votre accord.

## 9. Limites de cette étude

- Les chiffres d'usage viennent de nos propres scènes de démonstration, pas de salles écrites par des auteurs.
- La liste des besoins du § 3 vient de la connaissance des mécanismes d'énigmes courants ; elle n'a pas été confrontée à un cahier d'énigmes réel du projet. Une énigme prévue qui n'y entre pas est le meilleur test de cette étude.
- Les montages « vérifiés » l'ont été par des tests jetables, non conservés dans le dépôt.
- Les noms proposés (« Combiner », « Retenir », « Temps », « Valeur ») n'ont été lus par aucun auteur.
- À la date de l'étude, hors le lot AT-8, rien n'était implémenté ni mesuré. Depuis : § 10.

## 10. Ce qui a été fait (AT-9, AT-10, AT-11 et les restes d'AT-8)

Fait le 2026-12-04, schéma **v31**. Détail des essais et des mesures : [STATUS](STATUS.md). Mode d'emploi : [guide](42-guide-automatiser.md). Décision : [ADR 0072](adr/0072-blocs-de-temps-de-memoire-et-de-nombres.md). Scène de qualification : « Temps, mémoire et nombres » (`?scene=automates`).

### 10.1 Le jeu de blocs, tel que livré

| Entrée | Variantes dans la palette | Données |
|---|---|---|
| Combiner | Toutes (ET) · Au moins une (OU) · Une seule | `and`, `or`, `xor`. Un bloc posé se change sur place (liste dans la barre) : mêmes fils |
| Inverser (NON) | — | `not` |
| Retenir | — | `latch`, entrée `toggle` (« inverser ») |
| Ordre | Dans l'ordre · Trois fois | `sequence` ; « Trois fois » = pas réglés à `a, a, a` |
| Compter | — | `count` : `up`, `down`, `reset` ; `min`, `max`, `wrap` |
| Temps | Après N s · Pendant N s · Toutes les N s | `signal-timer`, `mode` : `hold`, `pulse`, `repeat` |
| Comparer | — | `compare` |
| Calculer | — | `sum`, `operation` : `add`, `subtract`, `multiply`, `min`, `max` |
| Valeur | — | `to-number`, `low`, `high` |
| Choisir | Entre deux nombres · Entre deux oui/non | `number-select`, `boolean-select` |
| État du jeu | Début du niveau · Objectifs atteints | `game-state`, `read` : `started`, `complete`, `objective` (+ `step`) |
| *Avancé* : Délai d'un pas | — | `tick-delay` |

Onze entrées en cinq familles et une à part, dix-neuf choix en tout. La phrase pose seule « depuis N s » et « pendant N s » (un bloc « Temps ») et « à X (sinon Y) » (un bloc « Valeur »).

### 10.2 Les besoins du § 3, recomptés

Les lignes 11, 12, 13, 16, 17, 18, 19 et 20 se font en un bloc, joué dans le moteur (`tests/logic-blocks.test.ts`) : 18 besoins sur 20 à 0 ou 1 bloc, comme annoncé au § 4.3. Restaient à plus d'un bloc les lignes 14 et 15 : voir le § 11.

### 10.3 Écarts et corrections

- **Les réglages de « Valeur » s'appellent `low` et `high`**, non `off` et `on` : `on` est déjà un champ booléen d'autres mécanismes.
- **Correction d'un chiffre de l'étude et du lot AT-8.** Le menu « + Bloc logique… » offrait 11 blocs, non 13 : « délai d'un pas » et « sélecteur oui/non » n'avaient pas de pièce de catalogue, et le menu les passait sans le dire. La palette d'AT-8 les listait ; un clic sur l'un d'eux aurait échoué (« Élément inconnu »). Ce défaut, livré avec AT-8 et non vu par ses tests, est corrigé ici : les deux pièces existent, et un test pose chaque bloc de la palette.
- **« Toutes les N s » est un clignotement à moitié allumé** (allumé la première moitié de la durée), pas une impulsion réglable. Sans fil sur son entrée il tourne toujours ; avec un fil, seulement tant qu'elle est active.
- **« Pendant N s » repart à chaque nouveau déclenchement** ; il ne s'allonge pas tant que l'entrée reste active.
- **« État du jeu » pour une étape précise des objectifs** se règle dans l'inspecteur (identifiant de l'étape) ; la palette n'offre que « début » et « objectifs atteints ».
- **La phrase crée un bloc par règle** : deux règles « depuis 3 s » sur la même source posent deux blocs « Temps ».
- **« Régler à » ne dit pas l'unité** : la valeur est le nombre brut attendu par l'entrée (un cran, une vitesse).
- **Coût mesuré** (Node, cette machine, test jetable non conservé) : un pas de simulation de la scène de qualification coûte 2,4 µs avec ses dix blocs logiques, 0,9 à 1,4 µs sans eux — de l'ordre de 0,1 µs par bloc et par pas, pour un pas de 33 ms. Dans l'atelier, la scène (23 nœuds, 16 fils) se dessine en 0,5 à 0,6 ms. Rien n'est mesuré sur un ancien PC.

## 11. AT-12 : portes de deux à quatre entrées, « au moins N », comparer deux nombres

Fait le 2026-12-04, schéma **v32**, à la demande du concepteur (« continuer les améliorations et capacités des nœuds »), sans le retour d'usage que la décision 4 du § 8 attendait : aucun auteur n'a encore essayé l'atelier. Décision : [ADR 0074](adr/0074-portes-larges-et-comparaison-de-deux-nombres.md). Scène de qualification : « Combiner et comparer » (`?scene=combinaisons`). Essais et mesures : [STATUS](STATUS.md).

| Ce qui change | Données | Ce qui ne change pas |
|---|---|---|
| « Combiner » prend les entrées `a` à `d` | `and`, `or`, `xor` : ports `c` et `d`, comptés une fois reliés | `a` et `b` comptent toujours : une salle v31 se joue à l'identique |
| « Au moins N » | `or.atLeast`, entier de 1 à 4, facultatif | Absent : 1, soit le « ou » d'avant |
| « Une seule » sur trois ou quatre entrées | `xor` : exactement une entrée active | À deux entrées : le « ou exclusif » d'avant |
| Comparer deux nombres | `compare` : port `with`, facultatif | Sans fil sur `with` : la valeur écrite. « Entre » et « l'un de » l'ignorent |

Aucun type de bloc n'est ajouté. La palette gagne une variante (« Au moins 2 » sous « Combiner ») : onze entrées, **vingt** choix.

**Les deux besoins qui restaient chers (§ 3, lignes 14 et 15).**

| # | Besoin | Avant | Après |
|---|---|---|---|
| 14 | Au moins 2 parmi 3 | 3 « Valeur » + 2 « Calculer » + 1 « Comparer » : 6 blocs | **1 bloc** (« Combiner », au moins 2) |
| 15 | Code à trois molettes | 3 comparateurs + 2 ET : 5 blocs | 3 comparateurs + 1 ET à trois entrées : **4 blocs** |

Les vingt besoins du § 3 tiennent donc en 0 ou 1 bloc, sauf le code à trois molettes, qui garde un comparateur par molette.

**Écarts.**

- **Le nœud ne montre pas ses entrées libres au-delà de `b`** : une porte posée a deux lignes, comme avant ; elle grandit quand on y relie un troisième fil (lâché sur le corps du nœud, ou par « Toutes les entrées »). Sans cela, chaque porte des salles existantes aurait pris deux lignes vides.
- **« Au moins N » est un réglage de `or`, pas un type** : il se choisit dans la palette, dans la liste « Combiner » de la barre, ou dans l'inspecteur. Un `or` qui demande plus d'entrées qu'il n'en a de reliées est signalé dans « À vérifier ».
- **La phrase pose une seule porte** pour deux à quatre conditions (une chaîne de portes à deux entrées avant).

