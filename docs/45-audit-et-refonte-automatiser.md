# 45. Audit des menus et réglages d'« Automatiser », critique du choix technique, et proposition : des « réactions » à la place de la phrase qui câble

Date : 2026-12-05. Statut : **implémenté en partie le même jour**, à la demande du concepteur (« fais ce que tu recommandes »). Sont implémentés et testés :
- RX-1 ;
- RX-2, avec l'entrée depuis l'inspecteur de « Construire » (seconde passe, même jour), sans le clic droit ;
- RX-3 ;
- RX-4 ;
- RX-5, sans « Pourquoi ? » ;
- RX-8 en partie : modèles et message au joueur, sans ordre attendu.

Une seconde passe d'ergonomie a suivi, le même jour, sur la demande « encore trop brouillon ». Elle apporte :
- des onglets « Réactions » / « Mémoires » ;
- des icônes par famille ;
- un interrupteur et des pastilles dans la liste ;
- un bandeau de l'objet sélectionné ;
- une fiche en trois blocs de couleur ;
- « ▶ Essayer » ;
- le menu « + action » par famille, l'insertion, la duplication et le glisser d'une action ;
- la phrase aux noms cliquables ;
- des options repliées ;
- les réactions d'un objet dans l'inspecteur.

Voir [STATUS](STATUS.md).

Ne sont pas faits : RX-0, l'essai par un auteur, sauté ; RX-6, les liens d'état dans la fiche (le câblage avancé les garde) ; RX-7, la migration des suites. Décisions : [ADR 0078](adr/0078-les-reactions-sont-stockees-et-jouees.md). Mesures : [STATUS](STATUS.md). Le texte ci-dessous est l'étude d'origine. État audité : commit `ba4d4e4` (schéma v32, lots AT-3 à AT-21). Suite de [docs/41](41-etude-ateliers-du-studio.md), [docs/43](43-etude-blocs-et-palette.md), [docs/44](44-critique-automatiser.md) ; décisions relues : ADR [0063](adr/0063-blocs-logiques-en-coulisses.md), [0071](adr/0071-atelier-automatiser.md), [0072](adr/0072-blocs-de-temps-de-memoire-et-de-nombres.md), [0073](adr/0073-la-phrase-ecrit-des-blocs.md), [0075](adr/0075-retoucher-une-regle-c-est-modifier-le-bloc-lu.md), [0077](adr/0077-une-suite-d-actions-est-une-sequence.md).

## 1. La demande

> Il faut faire un audit des menus et réglages de la partie « automatiser ». Faire une critique du choix technique pour les réglages d'actions à faire. On va devoir faire évoluer l'interface d'automatisation, car le choix actuel n'est pas intuitif du tout ! Définir le meilleur système pour automatiser et faire des « programmes » de réaction ou d'animation liés au jeu : bien étudier tout le problème, puis l'interface et la logique d'utilisation, et enfin proposer une meilleure méthode pour simplifier la création.

**Méthode.** Lecture du code de l'atelier (`src/apps/automation-editor/`, 3 700 lignes), du modèle (`src/content/wiring-*.ts`, 2 400 lignes), du moteur de signaux (`src/runtime/signals.ts`), du guide [docs/42](42-guide-automatiser.md) et des 28 captures du dépôt (`docs/assets/automatiser/`, refaites au lot AT-21). **Aucune mesure nouvelle, aucun essai avec un auteur** : c'est toujours la limite principale (docs/44 § 12). La comparaison avec d'autres logiciels (§ 8) vient de leur connaissance, pas d'essais refaits.

## 2. En une page

**Le constat.** L'atelier a été amélioré lot après lot (vingt et un lots, cinquante actions de docs/44), et chaque lot a tenu ses promesses. Il reste peu intuitif parce que le défaut n'est pas dans les menus : il est **dans le modèle que l'auteur doit avoir en tête**. Tout ce qu'on écrit devient un **circuit** — des niveaux oui/non ou des nombres recalculés à chaque pas, une entrée par fil, des portes, des mémoires, des minuteries. Or ce qu'un auteur veut écrire, la plupart du temps, ce sont des **réactions** : *quand le joueur fait ceci, faire cela, puis cela*. Entre les deux, l'atelier traduit — et la traduction se voit partout : blocs « en coulisses » qui apparaissent dans l'arborescence, menu « ET / OU / à la place » quand une porte est déjà commandée, « tant que c'est vrai » par défaut, phrases relues qui ne ressemblent plus à ce qu'on a écrit, réglage partagé entre deux règles, suite d'actions éclatée en trois bandes du graphe.

**La critique du choix technique, en une phrase.** Les ADR 0073, 0075 et 0077 ont choisi « Scratch comme façon d'écrire, pas comme moteur », et **rien n'est stocké de ce que l'auteur a écrit** : seule la sortie compilée (blocs et fils) est gardée, puis relue. C'était cohérent pour éviter un second moteur ; c'est la cause directe de l'essentiel des défauts relevés au § 6. Et l'argument du « second moteur » est plus faible qu'il n'y paraît : il en existe déjà un, le lecteur de séquences d'« Animer », dans lequel les suites d'actions sont compilées.

**La proposition.** Deux notions au lieu d'une vingtaine :

1. **Les réactions** — la forme principale. Une fiche *Quand* (un événement) / *Seulement si* (des conditions, facultatives) / *Faire* (une liste d'actions, avec attendre, répéter, si/sinon). **La fiche est stockée telle quelle** dans la salle et jouée par un petit exécuteur déterministe, dans le pas de simulation. Pas de bloc caché, pas de relecture.
2. **Les liens d'état** — le cas « tant que » : *la porte est ouverte tant que la plaque est pressée*, *le miroir suit le cran du levier*. Réglés sur l'objet commandé ; c'est le circuit actuel, réduit à ce qui se relit exactement.

Autour : des **mémoires** nommées (drapeau, compteur, étape d'énigme), des **messages** nommés, une **pipette** dans la vue 3D, des **modèles** d'énigmes, un **journal** pendant le test. Le graphe actuel devient la **carte** (lecture, débogage) et le « câblage avancé » (le circuit à la main, pour qui le veut).

**Coût.** Une migration de schéma (v33, additive : aucune salle existante ne change de comportement), un module d'exécution de quelques centaines de lignes, une nouvelle interface d'écriture qui remplace la barre de phrase et le panneau de suite. Lots proposés au § 14 ; décisions à prendre au § 15.

## 3. Le problème : ce qu'un auteur veut automatiser

### 3.1 Les besoins, rangés

| # | Besoin | Exemples dans une salle d'AGI-R | Nature |
|---|---|---|---|
| 1 | **Réagir à un geste** | Le bouton ouvre la porte ; l'interrupteur allume la lampe ; le terminal validé déverrouille la sortie | Événement → action |
| 2 | **Suivre un état** | Porte ouverte tant que la plaque est pressée ; miroir orienté selon le cran du levier ; vitesse du convoyeur selon le sélecteur | État → état (continu) |
| 3 | **Combiner pour une énigme** | Code à trois molettes ; deux plaques sur trois ; appuyer dans l'ordre A, C, B | Condition sur plusieurs états |
| 4 | **Se souvenir** | Une fois résolu, ça reste ; trois appuis ; une énigme en phases (fermé → armé → ouvert) | Mémoire, état d'énigme |
| 5 | **Enchaîner dans le temps** | Allumer, attendre 1 s, ouvrir, attendre 3 s, refermer ; clignoter 5 fois ; alarme | Suite d'actions |
| 6 | **Raconter** | Au début du niveau : cinématique, puis message ; à la fin : son, texte, porte de sortie | Suite d'actions sur le jeu entier |
| 7 | **Faire vivre le décor** | Néon qui grésille, ventilateur, gyrophare | Animation en boucle (déjà bien servie par « Animer ») |

### 3.2 Deux natures différentes, que le système actuel confond

Les besoins 2 et 3 sont des **états** : à tout instant, la porte est ouverte *si et seulement si* une condition est vraie. Un circuit (le modèle du moteur, docs/10) est la meilleure représentation qui soit : déterministe, sans mémoire cachée, explicable.

Les besoins 1, 4, 5 et 6 sont des **événements suivis d'actions** : il se passe quelque chose à un instant, et le jeu *fait* des choses — qui *restent* faites. « Le bouton ouvre la porte » veut presque toujours dire « la porte s'ouvre et reste ouverte », pas « la porte est ouverte tant que le bouton est enfoncé ».

Le système actuel n'a qu'une représentation, le circuit. Pour écrire un événement, il faut donc le **simuler** avec des blocs à mémoire : « et le garder » pose une mémoire, « en l'inversant » une bascule, « pendant 5 s » une minuterie d'impulsion, « N fois » un bloc Ordre, « depuis 3 s » une minuterie, et une suite d'actions devient une séquence d'animation à pistes de signal. **La distinction la plus importante pour l'auteur — « au moment où » ou « tant que » — est précisément celle que l'interface ne montre pas** (docs/44 § 4.2 point 7, traitée au lot AT-14 par un choix *après* l'action, avec « tant que c'est vrai » par défaut, c'est-à-dire le cas le moins fréquent pour un bouton).

C'est le cœur du problème. Tout le reste en découle.

## 4. Ce qui existe : trois couches d'écriture sur un seul circuit

```
 ce que l'auteur manipule                         ce qui est stocké dans la salle
 ─────────────────────────────────────────        ─────────────────────────────────────
 la phrase « Quand… alors… + … Relier »   ──┐
 la palette (5 familles, 16 blocs)        ──┼──▶  entities[] : objets ET blocs logiques
 le graphe (fils tirés à la main)         ──┤     (en coulisses, comptés dans les 150)
 l'inspecteur (réglages d'un bloc)        ──┤     links[]    : un fil par entrée (150 max)
 le panneau « suite d'actions »           ──┼──▶  animations : une séquence à pistes de
 l'onglet « Logique » d'« Animer »        ──┘     signal + un contrôleur + un bloc de
                                                  lecture par objet commandé
 la vue « Règles » (phrases)              ◀──── relue depuis le circuit (rien n'est stocké)
```

Six façons d'écrire, une de relire, toutes vers le même circuit. Le moteur, lui, est sain : 3,8 µs par pas à la limite du format, déterministe, sauvegardable, expliqué par « Pourquoi ? ».

## 5. Audit des menus et réglages

### 5.1 Surface par surface

Captures de référence : `01-graphe.jpg`, `08-phrase.jpg`, `09-regles.jpg`, `26-suite-d-actions.jpg` (1440 × 900).

| Surface | Ce qu'on y trouve | Problèmes | Gravité |
|---|---|---|---|
| **Colonne de gauche** | L'arborescence de « Construire », avec « Lier par contact », « Tout déplier », « Tout replier », « Masquer les plafonds », la recherche, l'aide des touches | Outils de construction sans rapport avec l'automatisme. **Les blocs en coulisses y apparaissent avec leurs noms de compilateur** : « 2 fois · Bouton « … », « Garde · Balise cli… », « Inverser (NON) », « Total des appuis ». Aucune liste des *règles* à gauche, alors que c'est ce qu'on cherche | Forte |
| **Vue 3D** | Réduite en haut, vignette avec « Graphe en grand » | C'est là que l'auteur reconnaît ses objets, mais on ne peut pas y **désigner** un objet pour remplir la phrase (pas de pipette, A10 non fait) | Moyenne |
| **Inspecteur à droite** | Celui de « Construire » : nom, apparence, fonctionnement, « Câblage de la salle (N) » | Pour un bloc en coulisses, on y règle un mécanisme interne (« mode : pulse », « atLeast ») ; deuxième endroit où se modifie une règle, sans lien visible avec elle | Moyenne |
| **Barre du graphe, ligne 1** | Énigme ▾ · Conditions · Mémoire · Temps · Nombres · Jeu · Couper le fil · Dupliquer · Pourquoi · Règles · 4 icônes (graphe en grand, toutes les entrées, ajuster, replier) | Treize commandes qui mêlent **écrire** (palette), **éditer le dessin** (couper, dupliquer), **voir** (énigme, ajuster, toutes les entrées) et **déboguer** (pourquoi). La palette propose le vocabulaire du circuit (porte, bascule, minuterie) comme premier geste visible | Moyenne |
| **Barre de phrase, ligne 2** | Quand ▾ · état ▾ · [valeur] · alors ▾ · durée ▾ · ET/OU/à la place ▾ · sinon ▾ · + … ▾ · Relier | Jusqu'à **quinze contrôles sur une ligne** qui se replie ; libellés tronqués (« Allumer « Lampe centrale » — déjà : Interrupteur de ») ; des champs **apparaissent et disparaissent** selon les choix précédents ; « + … » est une liste déroulante utilisée comme menu ; la question « ET / OU / à la place » surgit quand une entrée est déjà prise ; **la source peut être un bloc interne** (« Quand Inverser (NON) est actif ») ; le verbe d'écriture est « Relier », mot du graphe ; après « Relier » la barre se vide : **la règle n'existe plus comme objet** qu'on rouvre | **Très forte** |
| **Graphe** | Disposition calculée, bandes par énigme nommées d'après leurs cibles, ports a/b/c/d, « mémoriser / remettre à zéro / inverser », « + 6 autres commandes » | Lisible pour qui pense en circuit. Une **suite d'actions écrite d'un bloc** y devient trois bandes : « Contrôle · Sas », « Sas · sortie 1 » → voyant, « Sas · sortie 2 » → porte. Les noms de bandes sont calculés (« VOYANT « TROIS », VOYANT « 6 OU PLUS » +1 ») | Forte |
| **Vue « Règles »** | Phrases relues, crayon, « À vérifier » | La meilleure surface de lecture, mais **reconstruite** : une règle avec « sinon » se relit « Quand « Valeur × cran » vaut au moins 6 ou (« Bouton « +1 » » n'a pas été déclenché 2 fois et « Total des appuis » vaut moins de 5) : … » — ce n'est plus la phrase écrite. Le crayon ne change que des nombres et la cible ; pas la source, pas « et »/« ou », pas une condition de plus | Forte |
| **Panneau « suite d'actions »** | Nom, étapes en liste, ↑ ↓ ×, « + Étape », « Répéter » | **La meilleure surface d'écriture de l'atelier** : une liste verticale, lisible, dans l'ordre. Mais cachée derrière le premier choix d'une liste « alors », limitée (pas de nombre, pas de si/sinon, « répéter » sur toute la suite) et cassée par une retouche dans « Animer » | Moyenne |
| **Ligne d'état** | Ce qui vient d'être posé en coulisses, recherche, zoom, budget | L'information clé (« bloc ajouté en coulisses : … ») tient sur une ligne tronquée | Faible |
| **Commandes du test** | Pause, un pas, vitesse, lancer, forcer un nœud | Bonnes ; à garder | — |
| **« Animer » › Logique** | Résumé en phrases, et l'édition des contrôleurs et blocs de lecture | Septième endroit où s'écrit un déclenchement | Moyenne |

### 5.2 Ce que l'auteur doit apprendre

Pour se servir de l'atelier aujourd'hui sans être surpris, il faut connaître : signal oui/non et nombre ; niveau et front (« tant que » / « au moment où ») ; entrée, sortie, port ; une entrée ne reçoit qu'un fil ; portes Toutes / Au moins une / Au moins N / Une seule ; inverseur ; mémoire et ses trois entrées avec leur priorité ; Ordre ; Compter ; Temps et ses trois modes ; Comparer, Calculer, Valeur, Choisir ; délai d'un pas ; État du jeu ; contrôleur d'animation et ses huit commandes ; bloc de lecture ; en coulisses / en scène ; énigme (bande calculée) ; séquence ; suite ; « déjà commandée → ET / OU / à la place » ; réglage partagé entre deux règles ; plafond de 150 objets qui compte les blocs cachés. **Environ vingt-cinq notions**, presque toutes d'électronique logique. La proposition du § 9 en demande **cinq**.

### 5.3 Les dix défauts, rangés par cause

| # | Défaut vu par l'auteur | Cause technique |
|---|---|---|
| 1 | Un bouton qui « ouvre la porte » ne la garde pas ouverte ; il faut savoir demander « et le garder » | L'action est une **entrée tenue** (un niveau), pas une commande |
| 2 | Deux règles vers la même porte : question « ET / OU / à la place » | **Une entrée = un fil** ; deux règles doivent fusionner en porte logique |
| 3 | Changer un seuil change aussi une autre règle | Le réglage vit sur un **bloc partagé**, pas sur la règle |
| 4 | Une règle relue ne ressemble pas à celle écrite (« sinon » relu en De Morgan) | **Rien n'est stocké** ; la phrase est reconstruite depuis le circuit |
| 5 | On ne peut pas changer la source ni ajouter une condition à une règle existante | Même cause : il n'y a pas de règle, seulement des blocs à reconnaître |
| 6 | Des objets inconnus (« Garde · … », « 2 fois · … ») dans l'arborescence | Les blocs cachés sont des **entités de la salle** |
| 7 | La salle « se remplit » de logique (150 objets) | Même cause |
| 8 | Une suite d'actions éclate en trois bandes et casse si on la touche dans « Animer » | La suite est **compilée en séquence d'animation**, reconnue à sa forme |
| 9 | Pas de « si » ni de « répéter » au milieu d'une suite ; pas de nombre dans une étape | Une piste d'animation n'a ni branche ni boucle partielle |
| 10 | Sept endroits pour écrire, un seul pour relire | Chaque besoin nouveau a été ajouté comme une **façon de plus d'écrire le circuit** |

## 6. Critique du choix technique pour les réglages d'actions

### 6.1 Ce qui était juste, et qu'il faut garder

- **Un moteur de signaux déterministe** : niveaux recalculés à pas fixe, sans hasard, sauvegardable, rejouable, expliqué. C'est la bonne base pour le besoin 2 (suivre un état) et le socle de tout le reste.
- **Des types qui empêchent l'erreur** : oui/non contre nombre, fils refusés avant le geste avec la raison.
- **Pas de code dans les contenus** : listes fermées d'actions et de blocs.
- **Les outils de test** : valeurs en direct, forcer, pause, pas à pas, « Pourquoi ? ».
- **Une seule annulation** par geste d'écriture.

### 6.2 Ce qui ne l'était pas

**a) « Une action, c'est une entrée tenue. »** « Ouvrir « Porte » » ne commande rien : il relie la condition à l'entrée `in` de la porte, qui est ouverte *tant que* le signal est vrai. Il n'existe pas d'action « Fermer » dans la phrase — fermer, c'est que le signal retombe. Toutes les durées d'action (« pendant », « et le garder », « en l'inversant ») sont donc des **blocs à mémoire déguisés en adverbes**. Un auteur pense « ouvrir », « fermer », « basculer » : trois verbes, trois commandes. Le système lui demande de penser « l'entrée vaut la condition, sauf si une mémoire la tient ».

**b) « Une entrée reçoit un seul fil. »** Règle saine pour un circuit (pas d'ambiguïté), absurde pour des réactions : « le bouton A ouvre la porte » et « le terminal ouvre la porte » sont deux faits indépendants. Le système oblige à les fusionner (« OU ce qui la commande déjà »), donc à comprendre qu'il y a une porte logique entre les deux.

**c) « Le réglage vit sur le bloc. »** « vaut au moins 3 », « pendant 4 s » sont des champs de blocs, réutilisés quand la même question est posée deux fois (ADR 0073). D'où le réglage partagé d'ADR 0075 : retoucher une règle en retouche une autre, et l'interface doit le signaler en pointillés.

**d) « Rien n'est stocké de ce qu'on écrit. »** C'est la décision qui coûte le plus. Elle évite un second modèle à garder d'accord avec le premier — mais elle oblige à :
- **reconnaître** après coup ce qu'une phrase aurait posé (`wiring-reading.ts`, 470 lignes ; `readStack`, qui recompile une séquence pour vérifier que c'est bien une suite) ;
- **renoncer** à modifier la structure d'une règle (source, conditions, « et »/« ou ») ;
- **relire** des montages que personne n'a écrits sous cette forme (le « sinon » relu en négation de conjonction) ;
- **perdre** l'intention dès qu'on touche au circuit à la main ou dans « Animer ».

Les noms donnés par l'auteur, l'ordre de ses actions, ses commentaires, le regroupement de ses règles par énigme : rien de cela n'a de place.

**e) « Une suite d'actions est une séquence d'animation » (ADR 0077).** Astucieux — aucun moteur ajouté — mais c'est une piste de clés oui/non par objet commandé, plus un bloc de lecture par piste, plus un contrôleur, plus une porte OU quand l'objet était déjà commandé. Un mécanisme de *mouvement* est détourné pour faire de la *logique*, et la logique en hérite les limites : ni branche, ni boucle partielle, ni nombre, ordre des actions simultanées « canonique » plutôt que celui écrit.

**f) L'argument du « second moteur ».** ADR 0073 écartait un interpréteur parce qu'il « doublerait le moteur, l'état à sauver et les sources de pannes ». Mais le lecteur de séquences d'« Animer » **est déjà** un interpréteur dans le temps — avec attentes, attente d'un signal, lancement d'autres animations, sons — et son état est déjà sauvé. Le système actuel a donc deux moteurs ; il fait seulement passer la logique par celui qui n'est pas fait pour elle. Un exécuteur de réactions borné (§ 10.2) coûte moins en complexité totale que la traduction et la relecture qu'il remplace.

### 6.3 Verdict

Le choix « tout est circuit » est le bon pour le **moteur** et pour le besoin « suivre un état ». Il est le mauvais pour l'**écriture** des réactions, des mémoires et des enchaînements — c'est-à-dire pour la majorité de ce qu'un auteur d'énigmes veut faire. Vingt et un lots d'interface ont raccourci la traduction sans pouvoir la supprimer. **Améliorer encore la phrase ne rendra pas l'atelier intuitif ; il faut changer ce qui est stocké.**

## 7. Les options

| | Option | Principe | Pour | Contre |
|---|---|---|---|---|
| A | **Continuer à polir** | Pipette, modèles, recherche, phrase plus longue (actions restantes de docs/44) | Aucune donnée, aucun risque | Ne touche aucune des causes du § 5.3 |
| B | **Règles stockées, compilées en circuit** | La salle garde les règles écrites ; le Studio (ou le compilateur de niveau, ADR 0047) en tire blocs et fils à chaque changement | Un seul moteur ; intention gardée ; règles entièrement modifiables | Les blocs générés restent (plafond, débogage : il faut une table de correspondance bloc → règle). **Si / sinon et répéter dans une suite restent impossibles** (piste d'animation). Les défauts a, b et e demeurent sous le capot |
| C | **Réactions stockées, jouées par un exécuteur** | Fiche *Quand / Si / Faire* stockée ; un module d'exécution, à pas fixe, lit les signaux du circuit et commande les objets | Modèle de l'auteur = modèle stocké = modèle joué. Branches, boucles, mémoires, messages naturels. Plus de blocs cachés. « Pourquoi ? » dit « étape 3 de « Sas » » | Un module de plus à tester, sauvegarder, expliquer ; règle à fixer pour une entrée commandée à la fois par un lien et par une réaction |
| D | **Graphe à fils d'exécution** (à la Blueprint) | Des fils blancs « puis » entre les actions, à côté des fils de données | Très expressif | Le plus difficile à lire pour qui ne programme pas ; deux sortes de fils ; la disposition calculée ne suffit plus |
| E | **Scripts par objet** (à la Scratch) | Chaque objet porte ses scripts en blocs emboîtables | Très connu des débutants | Éparpille une énigme sur plusieurs objets ; on perd la vue d'ensemble que l'atelier a gagnée |

**Recommandation : C**, en gardant le circuit pour les liens d'état (besoin 2) et pour le câblage avancé. B est un repli si le concepteur refuse un module d'exécution : il règle les défauts 3 à 7, pas les défauts 1, 2, 8 et 9.

## 8. Ce que font les outils qui réussissent

| Outil | Ce qu'il fait | Ce qu'on en prend |
|---|---|---|
| **Domotique « déclencheur / condition / action »** | Une automatisation = un déclencheur, des conditions facultatives, une liste d'actions (avec attente, choix, répétition) ; un *mode* dit quoi faire si elle est relancée pendant qu'elle tourne (ignorer, recommencer, mettre en file) | La **forme de la fiche** et les **modes de relance** |
| **Scratch** | Un script commence par un chapeau (« quand… »), les blocs s'empilent, « répéter » et « si » enveloppent d'autres blocs, les messages découplent | Les **blocs enveloppants** (retrait + barre de couleur), les **messages** |
| **Feuilles d'événements** (GDevelop, Construct) | Conditions à gauche, actions à droite, sous-événements imbriqués | Lisibilité en liste ; **leur piège** — conditions évaluées à chaque image, « déclencher une fois » à ajouter — est exactement le nôtre : on ne le reproduit pas |
| **RPG Maker** | Un événement = des conditions + une liste d'actions ; des *pages* selon un interrupteur ou une variable | Les **étapes d'énigme** comme mémoire nommée |
| **Éditeur de Portal 2, Unity (événements dans l'inspecteur)** | On relie depuis l'objet lui-même | L'**entrée par l'objet** : « ce que fait ce bouton », « ce qui ouvre cette porte » |
| **Game Builder Garage, Node-RED** | Valeurs vivantes sur le graphe pendant le test ; journal | La **carte** et le **journal** pendant le test |

## 9. Le système proposé

### 9.1 Le modèle mental : cinq notions

| Notion | Ce que c'est | Exemple |
|---|---|---|
| **Objet** | Ce qui est dans la salle (déjà connu de « Construire ») | Bouton du sas, Porte du sas |
| **Réaction** | *Quand* il se passe quelque chose, *si* c'est le moment, *faire* une liste d'actions | Quand on actionne le bouton du sas : allumer le voyant, attendre 1 s, ouvrir la porte |
| **Lien d'état** | Un objet *suit* l'état d'un autre, en continu | La grille est ouverte tant que la plaque est pressée ; le miroir suit le cran du levier |
| **Mémoire** | Une valeur nommée de la salle : drapeau (oui/non), compteur (nombre), étape (une liste de noms) | « Alarme déclenchée », « Appuis », « Étape du sas : fermé / armé / ouvert » |
| **Message** | Un nom qu'une réaction envoie et qu'une autre attend | « alarme », « coupure de courant » |

Une phrase suffit à les distinguer, et l'interface la répète à la création : **« Quand… faire… » pour ce qui arrive ; « … tant que… » pour ce qui dure.**

### 9.2 La fiche de réaction

```
┌─ Réaction « Ouvrir le sas » ─────────────────────── Énigme : Sas ▾ ── ⋯ ┐
│  Quand on actionne « Bouton du sas » allume « Voyant », attend 1 s, …    │  ← phrase générée, exacte
│                                                                          │
│  QUAND   [⌖ Bouton du sas] [ est actionné        ▾]                      │
│          + autre déclencheur (l'un ou l'autre)                           │
│                                                                          │
│  SEULEMENT SI   (facultatif)          toutes ▾                           │
│          • [⌖ Porte A] [ est fermée ▾]                              ×    │
│          • [Étape du sas] [ vaut ▾] [armé ▾]                        ×    │
│          + condition                                                     │
│                                                                          │
│  FAIRE                                                                   │
│   ⠿ 1  Allumer        [⌖ Voyant du sas]                             ×    │
│   ⠿ 2  Attendre       [1] s                                         ×    │
│   ⠿ 3  Ouvrir         [⌖ Porte du sas]                              ×    │
│   ⠿ 4  Répéter        [3] fois                                      ×    │
│   ┃    ⠿ Jouer le son [bip ▾]                                            │
│   ┃    ⠿ Attendre     [0,5] s                                            │
│   ┃    + action                                                          │
│   ⠿ 5  Fermer         [⌖ Porte du sas]                              ×    │
│   ⠿ 6  Mettre         [Étape du sas] à [ouvert ▾]                   ×    │
│   + action          (Objets · Temps · Mémoires · Animations · Sons ·     │
│                      Textes · Messages · Contrôle)                       │
│                                                                          │
│  OPTIONS  Relancée pendant qu'elle se déroule : [ l'ignorer ▾ ]          │
│           ☐ Une seule fois par partie                                     │
└──────────────────────────────────────────────────────────────────────────┘
```

- **Verticale**, comme le panneau de suite d'actions actuel (la surface qui marche le mieux) : rien n'est tronqué, rien n'apparaît ni ne disparaît sur une même ligne.
- **⌖ = pipette** : un clic sur le champ, puis sur l'objet dans la vue 3D, la carte ou la liste. Le champ ne propose que les objets qui conviennent (ceux qui ont ce déclencheur, ce verbe).
- **Objet d'abord, verbe ensuite** : une fois l'objet choisi, la liste des verbes est la sienne (une porte : ouvrir, fermer, basculer, verrouiller ; une lampe : allumer, éteindre, basculer, régler l'intensité).
- **Les blocs enveloppants** (« Répéter », « Si… sinon ») ont un retrait et une barre de couleur ; on y glisse des actions.
- **La phrase en tête est générée depuis la fiche stockée** : elle redit exactement ce qui est écrit, dans l'ordre écrit.
- **Le nom** est donné par l'auteur (proposé : l'action principale). **L'énigme** est un groupe nommé par l'auteur (B9 de docs/44), plus calculé.

### 9.3 Les déclencheurs (« Quand »)

Proposés selon l'objet choisi, avec des verbes de jeu, jamais « est actif » :

| Objet | Déclencheurs |
|---|---|
| Commande du joueur (interrupteur, boutons, levier, manivelle, sélecteur, clavier, terminal, console) | **est actionné** · s'allume · s'éteint · change de cran · **arrive au cran** N · reçoit le bon code |
| Capteur (plaque, plaque à poids, zone, capteur de face, caméra, récepteur laser, lecteur photo, socle) | **détecte** · **ne détecte plus** · détecte depuis N s |
| Objet commandé (porte, ascenseur, convoyeur) | a fini de s'ouvrir · de se fermer · est arrivé · est chargé |
| Animation, cinématique | commence · **se termine** |
| Le niveau | **commence** · un objectif est atteint · tous les objectifs sont atteints |
| Mémoire | change · **atteint** une valeur · passe à l'étape X |
| Message | « X » est envoyé |
| Le temps | toutes les N s |

Plusieurs déclencheurs = **l'un ou l'autre** (« quand l'une des trois molettes change »). Un déclencheur est toujours un **instant** : il n'y a plus de « tant que » dans une réaction.

### 9.4 Les conditions (« Seulement si »)

Un état lu au moment du déclenchement : objet (« est ouverte », « est allumée », « vaut 3 », « est entre 2 et 4 »), mémoire, animation (« est en cours »). Combinées par **toutes**, **au moins une**, **au moins N**. Une condition peut comparer deux nombres (« la molette A vaut autant que la molette B »).

### 9.5 Les actions (« Faire »)

| Famille | Actions |
|---|---|
| **Objets** | Ouvrir · Fermer · Basculer · Verrouiller · Déverrouiller · Allumer · Éteindre · Démarrer · Arrêter · Régler (vitesse, intensité) à N · Mettre au cran N (miroir, lentille, coulisse) · Imprimer · Annoncer (haut-parleur) |
| **Temps** | Attendre N s · Attendre que (une condition) · Attendre la fin de (une animation) |
| **Mémoires** | Mettre à oui / non · Basculer · Ajouter N · Retirer N · Mettre à N · Passer à l'étape X |
| **Animations** | Jouer · Jouer et attendre la fin · Arrêter · Mettre en pause · Remettre au début |
| **Sons et textes** | Jouer le son · Afficher un message au joueur (E2 de docs/44, nouveau) |
| **Messages** | Envoyer « X » |
| **Contrôle** | Répéter N fois { … } · Répéter tant que { … } (borné) · Si … { … } sinon { … } · Arrêter cette réaction · Arrêter la réaction « Y » |

Une action **commande** : la porte ouverte le reste jusqu'à ce qu'une action la ferme. « Ouvrir pendant 5 s » est un raccourci de la liste (ouvrir, attendre 5 s, fermer), déplié dans la fiche.

### 9.6 Les liens d'état

Réglés **sur l'objet commandé**, dans son inspecteur et dans l'atelier :

```
Porte nord — comment elle s'ouvre
  ◉ par des réactions   (2 réactions l'ouvrent ou la ferment)
  ○ elle suit un état : ouverte tant que [toutes ▾] de :
        • [⌖ Plaque A] [est pressée ▾]
        • [Mémoire « Alarme »] [vaut non ▾]
Miroir 2 — orientation
  ○ réglée par des réactions
  ◉ elle suit [⌖ Levier] (cran 1 → 0°, un cran → 15°)
```

C'est le circuit actuel (liens, une porte, un inverseur, un comparateur), **réduit à ce qui se relit exactement** : une liste de conditions et un mot. Ce qui dépasse (calculs, mémoires du circuit, boucles) reste possible dans le **câblage avancé**, l'atelier actuel, conservé pour qui le veut.

**Une entrée a un seul maître** : soit elle suit un état, soit elle obéit aux réactions. La fiche le dit avant qu'on choisisse l'objet (« Porte nord suit « Plaque A » : passez-la à « par des réactions » ou utilisez une mémoire dans son état »). C'est la règle la plus simple à expliquer ; la mémoire sert de pont quand on veut les deux.

### 9.7 Les mémoires

Une liste à gauche de l'atelier, une ligne par mémoire : nom, sorte, valeur de départ, et pendant le test sa valeur courante.

| Sorte | Valeurs | Remplace |
|---|---|---|
| **Drapeau** | oui / non | Retenir (mémoriser, remettre à zéro, inverser) |
| **Compteur** | un nombre entre deux bornes | Compter |
| **Étape** | une liste de noms (« fermé », « armé », « ouvert ») | Compteur + comparateurs, « énigme en phases » (C3, impossible lisiblement aujourd'hui) |
| **Ordre attendu** | une suite de noms à donner dans l'ordre | Ordre (A puis C puis B), avec « ajouter « A » » et le déclencheur « l'ordre est complet » / « l'ordre est faux » |

Une mémoire est lisible par le circuit et par les objectifs du niveau (elle a une sortie, comme un bloc), donc aussi par un lien d'état.

### 9.8 Sept exemples écrits avec la proposition

1. **Le bouton ouvre la porte** — Quand « Bouton » est actionné : Ouvrir « Porte ».
2. **Deux façons d'ouvrir** — deux réactions indépendantes, ou une : Quand « Bouton » est actionné, ou quand « Terminal » reçoit le bon code : Ouvrir « Porte ». Plus de porte OU à connaître.
3. **Va-et-vient** — Quand « Interrupteur » est actionné : Basculer « Lampe ».
4. **Code à trois molettes** — Quand « Molette A », « B » ou « C » change, seulement si A vaut 3, B vaut 7 et C vaut 1 : Ouvrir « Coffre », Jouer le son « réussite », Afficher « Le coffre s'ouvre ».
5. **Trois appuis** — Mémoire « Appuis » (compteur 0 à 3). Quand « Bouton » est actionné : Ajouter 1 à « Appuis ». Quand « Appuis » atteint 3 : Ouvrir « Porte », Mettre « Appuis » à 0.
6. **Intro du niveau** — Quand le niveau commence : Jouer « Arrivée » et attendre la fin, Afficher « Trouvez la sortie », Mettre « Étape » à « exploration ».
7. **Alarme** — Quand « Caméra » détecte, une seule fois par partie : Fermer « Sortie », Envoyer « alarme », Répéter 5 fois { Allumer « Gyrophare », Attendre 0,5 s, Éteindre « Gyrophare », Attendre 0,5 s }. Ailleurs : Quand « alarme » est envoyé : Jouer « Chenillard rouge ».

Aucune de ces sept ne demande de connaître une porte logique, une bascule, une minuterie, un bloc de lecture ou un contrôleur d'animation. Les exemples 4, 6 et 7 sont impossibles ou très coûteux aujourd'hui (pas de son ni de texte dans la même règle, pas de « répéter » partiel, pas de « une seule fois »).

## 10. Données et exécution

### 10.1 Format (schéma v33, additif)

Deux sections nouvelles dans la salle, à côté de `entities`, `links` et `animations`. Listes fermées, identifiants stables, validées par le schéma comme le reste ; aucune expression, aucun code.

```json
{
  "memories": [
    { "id": "etape-sas", "label": "Étape du sas", "kind": "steps", "values": ["fermé", "armé", "ouvert"], "initial": "fermé" },
    { "id": "appuis", "label": "Appuis", "kind": "counter", "min": 0, "max": 3, "initial": 0 }
  ],
  "reactions": [
    {
      "id": "r-ouvrir-sas",
      "label": "Ouvrir le sas",
      "group": "Sas",
      "when": [{ "on": "activated", "entity": "bouton-sas" }],
      "if": { "all": [
        { "entity": "porte-a", "is": "closed" },
        { "memory": "etape-sas", "is": "armé" }
      ] },
      "do": [
        { "do": "turn-on", "entity": "voyant-sas" },
        { "do": "wait", "seconds": 1 },
        { "do": "open", "entity": "porte-sas" },
        { "do": "repeat", "times": 3, "steps": [
          { "do": "sound", "cue": "bip" },
          { "do": "wait", "seconds": 0.5 }
        ] },
        { "do": "close", "entity": "porte-sas" },
        { "do": "set-memory", "memory": "etape-sas", "value": "ouvert" }
      ],
      "rerun": "ignore",
      "once": false
    }
  ]
}
```

Les verbes (`open`, `turn-on`…) sont tirés du registre des ports (`ports` de `room.ts`) : un verbe n'est proposé et validé que pour un objet qui a l'entrée correspondante. Bornes proposées, distinctes du plafond des 150 objets : 64 réactions, 48 actions par réaction, imbrication sur 3 niveaux, 32 mémoires.

### 10.2 L'exécuteur

Un module `runtime/reactions.ts`, appelé une fois par pas de simulation (1/30 s), **après** le pas des signaux :

1. **Détecter** les événements : fronts des signaux surveillés (comparés au pas précédent), seuils atteints, début du niveau, animations terminées (déjà connues du moteur d'animation), messages envoyés au pas précédent, horloges.
2. **Lancer** : pour chaque événement, dans l'ordre de la liste des réactions, évaluer « seulement si » et démarrer une instance selon le mode de relance (ignorer, recommencer, mettre en file d'une place).
3. **Avancer** chaque instance en cours : exécuter ses actions jusqu'à une attente. Garde-fou : 256 actions par instance et par pas ; au-delà, l'instance s'arrête et « À vérifier » le dit (« Répéter » sans attente).
4. **Écrire** l'état commandé des objets et des mémoires, lu par le circuit au pas suivant (même latence d'un pas que `tick-delay` aujourd'hui, 33 ms). Un message envoyé est reçu au pas suivant : pas de récursion dans un même pas.

**État à sauver** : par instance, la position dans la liste (chemin dans les blocs imbriqués), le temps d'attente restant, les tours de « Répéter » ; les mémoires ; les réactions « une seule fois » déjà jouées ; la valeur précédente des signaux surveillés. Quelques octets par réaction, sérialisables avec le point de reprise existant. `tests/reaction-chaos.test.ts` tire des réactions au hasard (déclencheurs, actions, « Répéter », « Si », mémoires, robot et gestes) et des commandes au hasard. Il vérifie les bornes des mémoires, les places finies et qu'une partie relue de sa sauvegarde continue à l'identique : 12 graines de 600 pas dans la suite, 300 en chasse, sans défaut trouvé.

**Déterminisme** : pas fixe, ordre fixe (celui de la liste), aucun hasard. Les rejeux et `tests/optics-parity.test.ts` ne sont pas concernés tant qu'aucune action ne touche l'optique hors de ses entrées existantes.

**Explication** : « Pourquoi ? » sur un objet dit qui le commande (« Porte du sas : fermée par « Ouvrir le sas », action 5, à 14,2 s ») ; sur une réaction, pourquoi elle n'est pas partie (« « Porte A » était ouverte à 12,3 s »).

**Coût estimé** (à mesurer au lot RX-1, `npm run bench:sim`) : linéaire en signaux surveillés et en instances en cours, quelques microsecondes par pas pour une salle chargée, soit l'ordre de grandeur du pas de signaux actuel (3,8 µs). Aucun rendu, aucune boucle d'image : le contrat de docs/03 n'est pas touché.

### 10.3 Ce qui ne change pas

Le circuit, ses blocs, ses fils et son évaluateur ; les animations et « Animer » ; les objectifs (qui gagnent la lecture des mémoires) ; le compilateur de niveau ; le Player. Une salle v32 se charge en v33 avec deux listes vides et **joue à l'identique**.

## 11. L'interface

### 11.1 Disposition de l'atelier

```
┌ barre du haut (inchangée) : Construire · Animer · Automatiser ──────────────────────────┐
├────────────────────┬─────────────────────────────────────────┬──────────────────────────┤
│ 🔍 chercher         │                                         │ FICHE DE LA RÉACTION      │
│ RÉACTIONS          │        Vue 3D, grande                   │ (§ 9.2)                   │
│ ▾ Sas         (3)  │        pipette active quand un          │                           │
│   ● Ouvrir le sas  │        champ ⌖ est choisi ; survol       │ ou                        │
│   ● Alarme         │        d'une réaction = ses objets      │ FICHE D'UNE MÉMOIRE       │
│ ▾ Coffre      (1)  │        surlignés                        │ ou                        │
│ MÉMOIRES           │                                         │ LIEN D'ÉTAT d'un objet    │
│   Étape du sas     ├─────────────────────────────────────────┤                           │
│   Appuis       2   │ Carte  │ Journal (pendant le test)      │                           │
│ MESSAGES           │ (repliable)                             │                           │
│   alarme           │                                         │                           │
│ LIENS D'ÉTAT  (4)  │                                         │                           │
│ ＋ Réaction ▾       │                                         │                           │
└────────────────────┴─────────────────────────────────────────┴──────────────────────────┘
```

- **À gauche, ce qu'on a écrit** — et non l'arborescence de « Construire » : réactions groupées par énigme, mémoires, messages, liens d'état. Recherche sur tout.
- **Au centre, la salle** — grande, parce que c'est là qu'on reconnaît et qu'on désigne les objets. En dessous, la carte ou le journal, repliables.
- **À droite, la fiche** de ce qui est choisi à gauche, sur 380 à 460 px.
- **Le câblage avancé** (l'atelier actuel : graphe éditable, palette, phrase) est un bouton de la carte, pas l'écran d'arrivée.

En 1024 × 600 : la carte se replie, la vue 3D se réduit en vignette (le bouton « Graphe en grand » actuel), la fiche garde toute la hauteur. Toutes les commandes de la fiche sont au clavier (Tab, Entrée, flèches dans les listes, Alt+↑/↓ pour déplacer une action).

### 11.2 Les entrées

- **Depuis l'objet, partout** : l'inspecteur de « Construire » gagne une section « Réactions » (« Quand on l'actionne : Ouvrir le sas · + Ajouter ») ou, pour un objet commandé, « Ce qui le commande ». Clic droit sur un objet dans la vue 3D : « Nouvelle réaction quand… », « Commander cet objet… ». L'atelier s'ouvre sur la fiche, l'objet déjà rempli.
- **Depuis « + Réaction »** : vide, ou **depuis un modèle**.
- **Salle sans réaction** : trois exemples cliquables (« Un bouton ouvre une porte », « Un interrupteur va-et-vient », « Une intro au début du niveau »), comme F3 de docs/44.

### 11.3 Les modèles

« + Réaction › Depuis un modèle » : porte à bouton, va-et-vient, porte temporisée, code à N molettes, N appuis, deux plaques sur trois, appuis dans l'ordre, énigme en étapes, alarme clignotante, intro de niveau, fin de niveau. Un modèle **écrit de vraies réactions et mémoires**, avec ses champs ⌖ vides surlignés : il reste à désigner les objets. Rien n'est une boîte noire ; un modèle est une donnée du dépôt (liste fermée), pas du code.

### 11.4 La carte

Le graphe actuel (`graph-view.ts`, disposition calculée), redessiné avec d'autres nœuds : les objets qui déclenchent à gauche, **une réaction = un nœud** au milieu (son nom, son déclencheur, « 6 actions »), les mémoires et les messages comme relais, les objets commandés à droite. Pendant le test, la réaction en cours s'allume et dit son action courante. Lecture et navigation ; on écrit dans la fiche. Les liens d'état y sont des fils continus, les réactions des flèches.

### 11.5 Tester et comprendre

- **Commandes du test actuelles gardées** : pause, un pas, vitesse, forcer un objet.
- **Dans la fiche**, l'action en cours est surlignée, avec le temps d'attente restant.
- **Journal**, borné aux 200 derniers faits : « 12,4 s · « Bouton du sas » actionné → « Ouvrir le sas » lancée », « 13,4 s · « Porte du sas » ouverte (« Ouvrir le sas », action 3) », « 15,0 s · « Code » non lancée : « Molette B » vaut 4, il faut 7 ». Cliquer une ligne ouvre la fiche à la bonne action.
- **À vérifier** : réaction sans déclencheur possible, objet supprimé, verbe vers un objet qui suit un état, « Répéter » sans attente, mémoire jamais lue, message jamais attendu.
- **Essayer une réaction** depuis sa fiche pendant le test (« ▶ Lancer maintenant »), comme cliquer un bloc dans Scratch.

## 12. Avant / après

Comptes de notions à connaître (§ 5.2) et estimations de gestes, sur l'interface actuelle (docs/44 § 5, § 13.2 à § 20) et sur la maquette du § 9 : **estimations faites sur le papier, sans auteur**.

| # | L'auteur veut | Aujourd'hui | Avec les réactions |
|---|---|---|---|
| 1 | Le bouton ouvre la porte, qui reste ouverte | 4 gestes ; savoir qu'il faut « et le garder » (une mémoire) | 4 gestes ; « Ouvrir » |
| 2 | Deux façons d'ouvrir la même porte | Seconde règle → « ET / OU / à la place » ; une porte OU en coulisses | Deux fiches, ou un second déclencheur ; rien à savoir |
| 3 | Va-et-vient | « en l'inversant à chaque fois » (une bascule) | « Basculer » |
| 4 | Ouvrir 5 s puis refermer | « pendant 5 s » (minuterie d'impulsion) | « Ouvrir pendant 5 s », déplié en trois actions lisibles |
| 5 | Code à trois molettes, avec son et texte | 13 gestes, 4 blocs ; son et texte : impossible dans la même règle | ≈ 14 gestes, aucun bloc ; son et texte dans la fiche |
| 6 | Compter 3 appuis, total lisible, remise à zéro | ≈ 9 gestes, palette, deux fils | Une mémoire, deux fiches (≈ 10 gestes), total visible dans la liste |
| 7 | Énigme en phases | Compteur + comparateurs : illisible | Une mémoire « étape » |
| 8 | Alarme : fermer une fois, clignoter 5 fois | Impossible (« répéter » vaut pour toute la suite) | Une fiche, « une seule fois », « Répéter 5 fois { … } » |
| 9 | Intro au début du niveau, puis texte | Bloc « État du jeu » + règle + séquence ; texte : impossible | Une fiche |
| 10 | Le miroir suit le levier | 1 fil | 1 lien d'état (inchangé) |
| | **Notions à connaître** | ≈ 25 | 5 |
| | **Blocs cachés dans la salle** | un à cinq par règle | aucun |

## 13. Migration et compatibilité

- **Salles existantes** : rien à faire. Leurs fils et leurs blocs restent un circuit valide ; dans le nouvel atelier, ils apparaissent comme **liens d'état** quand ils s'y relisent exactement (un fil direct, une porte de sources, un inverseur, un comparateur à valeur écrite), sinon dans le **câblage avancé**, avec un compte (« 6 blocs du câblage avancé »).
- **Suites d'actions** (ADR 0077) : la migration v32 → v33 les reconnaît avec `readStack` (qui existe) et les réécrit en réactions ; la séquence, ses blocs de lecture et son contrôleur sont retirés. Les scènes du dépôt (`?scene=suites`) servent de test d'aller-retour : même jeu avant et après, objectifs compris.
- **Règles de la phrase** : « Convertir en réaction » proposé sur une phrase de la vue « Règles » quand la règle a un sens d'événement (mémoire, bascule, minuterie d'impulsion, « N fois ») ; jamais automatique, parce que « tant que » et « au moment où » ne donnent pas le même jeu.
- **Ce qui est retiré de l'écran d'arrivée** : la barre de phrase, la palette, le panneau de suite. Ils restent dans le câblage avancé tant qu'un essai n'a pas montré qu'ils ne servent plus.
- **« Animer » › Logique** : devient un résumé (« Lancée par « Intro » ») avec le lien vers la fiche, comme le prévoyait docs/41 § 4.3.
- **Code réutilisé** : registre des ports et verbes (`actionText`), outils du test, `graph-view.ts` pour la carte, `stack-editor.ts` comme base de la liste d'actions, « À vérifier », `readStack` pour la migration.

## 14. Lots proposés

| Lot | Contenu | Dépend de | Taille | Vérification |
|---|---|---|---|---|
| **RX-0** | Décision (ADR 0078) ; **maquette HTML cliquable** de la fiche et de la liste ; **essai par une ou deux personnes** sur trois tâches (porte à bouton, code, alarme) | — | Petite | Compte rendu de l'essai : temps, hésitations, erreurs |
| **RX-1** | Schéma v33 (`reactions`, `memories`) et validation ; `runtime/reactions.ts` : déclencheurs « est actionné », « détecte », « ne détecte plus », « le niveau commence », « se termine » ; actions sur objets oui/non, attendre, jouer / arrêter une animation, son ; modes de relance ; sauvegarde ; « Pourquoi ? » | RX-0 | Moyenne | Unitaires (déterminisme, sauvegarde au milieu d'une attente, rejeu identique), `bench:sim`, scène `?scene=reactions` |
| **RX-2** | Atelier : liste à gauche, fiche, pipette, phrase générée, entrée depuis l'inspecteur et le clic droit ; annulation par geste | RX-1 | Moyenne | Parcours navigateur à 1024 × 600 et 1440 × 900 ; **second essai par un auteur** |
| **RX-3** | Conditions (toutes / au moins une / au moins N, nombres) ; mémoires (drapeau, compteur, étape) ; messages ; déclencheurs sur nombres et mémoires | RX-2 | Moyenne | Unitaires, scène étendue |
| **RX-4** | Contrôle : « Répéter », « Si… sinon », « Attendre que », « une seule fois » ; actions sur nombres (régler, mettre au cran) | RX-3 | Moyenne | Unitaires (garde-fou des 256 actions), parcours |
| **RX-5** | Test : action courante surlignée, journal, « À vérifier », « Lancer maintenant » | RX-2 | Petite à moyenne | Parcours, mesure du coût du journal |
| **RX-6** | Liens d'état sur l'objet commandé ; règle du maître unique ; carte avec les réactions ; câblage avancé derrière un bouton | RX-3 | Moyenne | Toutes les scènes du dépôt s'ouvrent sans perte ; relecture exacte |
| **RX-7** | Migration des suites en réactions ; « Convertir en réaction » ; résumé dans « Animer » ; guide docs/42 réécrit | RX-4, RX-6 | Moyenne | Allers-retours sur `?scene=suites` et sur toutes les scènes |
| **RX-8** | Modèles d'énigmes ; afficher un message au joueur (E2) ; ordre attendu | RX-4 | Moyenne | Chaque modèle joué jusqu'à ses objectifs dans une scène |

L'ordre est pensé pour qu'un essai par un auteur arrive **avant** d'avoir tout construit (RX-0 sur maquette, RX-2 sur la vraie fiche), ce qui manque à tous les lots précédents.

## 15. Décisions à prendre

1. **Changer ce qui est stocké** : la salle garde les réactions telles qu'écrites, ce qui revient sur le « rien n'est stocké » des ADR 0073, 0075 et 0077. *Recommandé.*
2. **Exécuteur (option C) ou compilation en circuit (option B)** (§ 7). *Recommandé : C.*
3. **Une entrée, un maître** (lien d'état *ou* réactions), plutôt que « la dernière commande l'emporte ». *Recommandé.*
4. **Le câblage avancé reste**, derrière un bouton, au moins jusqu'à l'essai de RX-2. *Recommandé.*
5. **Migration automatique des suites** ; conversion des phrases sur demande seulement. *Recommandé.*
6. **Afficher un message au joueur** dans le premier jeu d'actions (RX-1) ou plus tard (RX-8) ? Il touche au jeu lui-même (sous-titre, carnet) : *recommandé RX-8, après accord sur la forme à l'écran.*
7. **Commencer par RX-0** (maquette et essai) avant d'écrire du moteur. *Recommandé.*

## 16. Risques et limites

- **Deux mondes à expliquer** (réactions et liens d'état). Atténuation : une phrase répétée à la création, et la règle du maître unique, dite avant le geste.
- **Un module d'exécution de plus** : sauvegarde, rejeu, explication à tenir. Atténuation : lot RX-1 entièrement testé avant toute interface ; format fermé ; garde-fous.
- **La latence d'un pas** entre une réaction et le circuit (33 ms) : invisible au joueur, mais à documenter pour l'auteur qui mélange les deux.
- **Les salles riches en circuit** (optique, calculs) gardent le câblage avancé : la proposition ne les simplifie pas, elle les laisse intactes.
- **Ce document n'a pas d'essai par un auteur** ; les gestes du § 12 sont des estimations sur une maquette, pas des mesures. C'est la raison d'être de RX-0.
- La comparaison du § 8 vient de la connaissance de ces outils, pas d'essais refaits pour cette étude.
