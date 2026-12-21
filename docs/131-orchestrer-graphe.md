# 131 — Orchestrer : vue d'ensemble, feuilles de logique et fenêtre Quand / Faire

Étude du 21 décembre 2026, sans code, sur main 369a30a (Complexe ouverte dans Orchestrer, écran de 1600 × 900).
Lots ORCH-G1 à G7, ADR 0203, questions 1700-1719. Maquettes (HTML, à ouvrir dans un navigateur) dans `docs/131-orchestrer-graphe/` : `C0-ensemble.html`, `C1-feuille.html`, `C2-modale.html` (solution retenue), `A-tout-en-noeuds.html`, `B-liste-et-modale.html`.

## 1. Ce qui ne va pas aujourd'hui

### Mise en page et espace
1. **La même logique est montrée deux fois** : la liste « Logique du niveau » à gauche (83 lignes en 8 familles) et le graphe au centre. Aucun des deux ne dit « où » se passe quoi d'un coup d'œil.
2. **Le graphe n'en est pas vraiment un** : c'est un tableau en 4 colonnes fixes (Quand… / Logique / Signaux et dialogues / Agit sur) découpé en 6 bandes. Sur Complexe il fait **8 000 px de haut** (10 écrans) pour 122 nœuds. On ne place rien, on ne zoome pas, les fils traversent toute la page (les tirets orange qui descendent sur toute la hauteur).
3. **Le centre commence par le moins utile** : la bande « Tout le niveau » arrive en premier et ses 6 premiers nœuds sont la plomberie des portes (« Lien continu 1 · Porte industrielle · Accueil / Salle rouge (2e vantail) · Ouvrir « … (2e vantail) » tant que « … » est actif »). Ces liens automatiques devraient être rangés sous « Intégré aux objets ».
4. **Le volet droit mélange trois choses** : la vue 3D, la fiche du niveau (« Pour commencer », « Mécanismes du niveau ») et, sous elles, la fiche de la réaction choisie. On édite le Quand / Faire dans 300 px de large, en faisant défiler.

### Barre du graphe : 11 contrôles sur deux lignes
5. « Niveau entier » est en fait le choix de la **feuille** : rien ne le dit. « + Feuille » ouvre une liste de cases à cocher, sans lien avec les pièces.
6. **Quatre filtres qui se recoupent** : liste « Toutes les pièces », bandes repliables, bouton « Par pièce » du volet gauche, puce de l'objet choisi. Plus « Tout / Réactions / Circuits », « Tous les signaux » et « Focus ». On ne sait plus pourquoi un nœud est caché.
7. La légende des couleurs d'onglet (Construire, Animer…) prend la place d'une info utile ; l'aide en bas d'écran est tronquée.

### Le Quand / Faire
8. **Une réaction est un seul nœud qui contient toute sa phrase** : le déclencheur, la condition et les actions sont du texte dans la carte. La condition (« Seulement si ») n'apparaît jamais dans le graphe ; le chemin « déclencheur → si → faire » que tu cherches n'est pas dessiné.
9. **Les nœuds de calcul n'existent que dans « Circuits »** (ET, OU, minuterie, compteur des liens d'état). Une réaction compte avec une mémoire qu'il faut créer à la main. Deux modèles cohabitent (réactions « quand » et liens « tant que ») et l'auteur doit savoir lequel choisir.
10. La fiche de droite a 3 rangées de boutons (« En grand / Fermer », 5 ancres Nom/Quand/Seulement si/Faire/Options, 5 icônes sans texte), puis la phrase, puis les blocs éditables, et encore trois façons de voir les actions (Liste / Résumé / Chronologie).
11. Choisir l'objet d'un déclencheur ou d'une action passe par une liste déroulante de tous les objets ; le choix dans la vue 3D n'est pas proposé à cet endroit.

### Sélection depuis la 3D (ta question)
12. **Oui, c'est déroutant** : l'objet choisi dans Construire grise tout le graphe en arrivant (« En clair : … »), sans qu'on l'ait demandé dans Orchestrer. Observé aussi : un clic sur une réaction redessine le graphe et le ramène en haut, la réaction cliquée sort de l'écran.

### Ce qui marche et qu'on garde
- Tout comportement d'un asset apparaît déjà (« Intégré aux objets », instants, IA, dialogues) : le principe « aucune logique cachée » est tenu.
- Les renvois ↗ vers Animer, ZIA, Sons et Construire ; « À vérifier » (message reçu par rien) ; l'éclairage d'une chaîne ; la phrase lisible d'une réaction ; ▶ Essayer.
- L'onglet ZIA a déjà le bon outil : toile libre avec ports, zoom, palette de nœuds, « Ranger », onglets de pages, inspecteur à droite avec essai.

## 2. Trois solutions

### A. Tout en nœuds, une toile par niveau (`A-tout-en-noeuds.png`)
Chaque déclencheur, chaque test et **chaque action** est un nœud, comme un Blueprint d'Unreal. Les pièces sont des cadres sur une seule grande toile.
- Pour : la forme la plus libre, le même outil que ZIA.
- Contre : Complexe passerait de 83 lignes à environ 300 nœuds ; une chaîne de 5 actions devient 7 nœuds ; l'ordre « de haut en bas » devient des fils à suivre. Il faudrait changer le stockage des réactions, avec un vrai risque pour les niveaux existants.

### B. Liste par pièce et fenêtre Quand / Faire (`B-liste-et-modale.png` + `C2-modale.png`)
Le centre devient des accordéons par pièce ; une ligne = une chaîne (Quand | Seulement si | Faire). Double clic : la grande fenêtre Quand / Faire.
- Pour : le plus simple à lire et à faire, réutilise la fiche actuelle en grand.
- Contre : on ne voit plus les liens entre chaînes (messages, mémoires, portes partagées) ; ET, compteur, minuterie restent cachés dans la fenêtre ; s'écarte de l'onglet ZIA.

### C. Recommandée : vue d'ensemble + feuilles en nœuds + fenêtre Quand / Faire
Trois niveaux de lecture, du plus large au plus fin.
1. **Vue d'ensemble** (`C0-ensemble.png`) : le plan des pièces, étage par étage. Chaque pièce dit ce qui s'y déclenche (⚡ déclencheurs, ◇ logique, ▶ actions, ⚙ intégré, IA, ⚠ alertes) ; des flèches montrent ce qui passe d'une pièce à l'autre (message, porte partagée). En dessous, les feuilles qui traversent les pièces : « Tout le niveau », les énigmes (le champ `group` déjà écrit sur les réactions : Portes, ZIA, IA, Sortie de boîte) et les feuilles perso. Un clic ouvre la feuille.
2. **Feuille de logique** (`C1-feuille.png`) : la toile de l'onglet ZIA réutilisée (zoom, Ranger, palette, onglets de pages). Une feuille par pièce existe d'office ; les énigmes et feuilles perso s'ajoutent. Chaque chaîne se lit de gauche à droite : **⚡ Quand → ◇ Si / ET / OU / Compteur / Comparer / Minuterie → ▶ Faire**.
   - Les objets ne sont plus des nœuds à part : ils sont des puces dans les nœuds (avec ↗), ce qui retire environ un tiers des nœuds (42 objets sur 122 dans Complexe).
   - Les actions d'une chaîne restent groupées dans **un seul nœud Faire** (3 premières lignes visibles). Le détail s'édite dans la fenêtre Quand / Faire.
   - Ce qui sort de la feuille devient une **porte** (« → vers Accueil », « ✉ plaque-ok → Niveau », « ← depuis Étage de ZIA ») au lieu d'un fil de 8 000 px ; un clic ouvre l'autre feuille sur ce nœud.
   - Les liens « tant que » (Circuits) sont sur la même toile, en trait gris épais : un seul endroit, deux styles de fil. Le « sinon » est un fil en tirets.
   - En bas, une barre repliée « ⚙ Intégré aux objets de la pièce (n) » avec « Remplacer par une chaîne », pour que rien ne soit caché sans encombrer.
   - Volet droit = inspecteur du nœud choisi uniquement : petite 3D qui éclaire ses objets, ses réglages, **la chaîne entière en phrase**, ▶ Essayer la chaîne.
3. **Fenêtre Quand / Faire** (`C2-modale.png`) : ta proposition de modale. Trois colonnes larges : Quand (un seul suffit, ⊕ = choisir l'objet dans la vue 3D) | Seulement si (tout / au moins un, groupes) | Faire (de haut en bas, glisser pour réordonner, attendre, si / sinon, répéter, « en même temps »). En bas : la phrase complète, la 3D des objets de la chaîne, ▶ Essayer. Elle s'ouvre par double clic sur un nœud Faire ou « ⤢ Quand / Faire ».

**Sélection depuis la 3D** dans C : Orchestrer ne grise plus rien en arrivant. Il s'ouvre sur la dernière feuille (la Vue d'ensemble la première fois). L'objet choisi dans Construire s'affiche dans le sommaire (« Bouton de la salle rouge · 2 chaînes · Voir ») : c'est toi qui décides d'y aller.

**Pourquoi C** : il répond aux quatre demandes (vue de toutes les automatisations par pièce et par niveau, plusieurs feuilles entre lesquelles naviguer, un graphe déclencheur → calcul → action, la fenêtre Quand / Faire) sans exploser le nombre de nœuds comme A. Il reprend l'outil de ZIA, donc les deux onglets se manient pareil. Et il **ne change pas le format des réactions** : les nœuds de calcul s'écrivent dans ce qui existe déjà (condition de la réaction, mémoire, bloc de Circuits), les positions sur la toile sont des données de Lab retirées à l'export, comme les feuilles aujourd'hui.

## 3. Plan en lots (solution C)

| Lot | Contenu | Ce que greg teste sur Complexe |
| --- | --- | --- |
| ORCH-G1 | **Sommaire à gauche** (Vue d'ensemble, Niveau, Pièces dans l'ordre du plan, Énigmes = `group`, feuilles perso, objet choisi « Voir », À vérifier). Fin du grisage automatique en arrivant de Construire ; clic sur un nœud sans saut de défilement. Volet droit = inspecteur seul (la fiche du niveau va dans « Réglages du niveau »). | Arriver depuis Construire avec un objet choisi : rien n'est grisé, l'objet est dans le sommaire. |
| ORCH-G2 | **Fenêtre Quand / Faire** à la place de « En grand » : 3 colonnes, ⊕ choix dans la 3D, glisser pour réordonner, phrase + Essayer. La fiche de droite devient un résumé avec un bouton qui l'ouvre. | Ouvrir « Ouvrir la salle rouge », ajouter une attente et un si / sinon, Essayer. |
| ORCH-G3 | **Toile de feuille** : le graphe en colonnes remplacé par la toile de l'onglet ZIA (code commun sorti de `dialogue-editor.ts`), onglets de feuilles, une feuille par pièce d'office, objets en puces, nœuds Quand / Si / Faire, Ranger automatique, positions gardées dans `logicSheets` (champ facultatif, retiré à l'export, sans montée de schéma). | Feuille Salle rouge : 5 chaînes lisibles sur un écran, sans défilement. |
| ORCH-G4 | **Portes entre feuilles** (messages, portes partagées, mémoires lues ailleurs) ; « Intégré aux objets » en barre repliée ; liens « tant que » sur la même toile. | Suivre « zia-rouge » de l'Étage de ZIA à la Salle rouge par la porte. |
| ORCH-G5 | **Nœuds de calcul** dans la palette : ET / OU / NON, Comparer (sur la condition), Compteur et Minuterie (écrits en mémoire + condition, ou en bloc de Circuits). Tirer un fil entre nœuds crée ou modifie la chaîne. | Construire « 3 appuis ouvrent » uniquement avec des nœuds. |
| ORCH-G6 | **Vue d'ensemble** : plan des pièces par étage, compteurs, flèches entre pièces, cartes des énigmes. | Voir d'un coup d'œil quelles pièces ont de la logique et ce qui les relie. |
| ORCH-G7 | Complexe adaptée à chaque lot (crash test map), anciens contrôles retirés (« Tout / Réactions / Circuits », listes de filtre, liste Logique), docs, tests e2e par repères `data-*`. | Passe complète. |

Ordre conseillé : G1 et G2 d'abord (gains immédiats, peu de risque), puis G3 → G5, G6 en dernier. Rien ne touche src/audio ni le format des niveaux du jeu.

## 4. Décision
greg a choisi la solution C le 21 décembre 2026 (10 h 17 UTC). ADR 0203.

## 5. Avancement
- **ORCH-G1 (fait)** : onglet « Sommaire » à gauche (`logic-sommaire.ts`) : Tout le niveau, pièces du plan avec leurs comptes (⚙ = intégré aux objets), énigmes (`group` des réactions : leurs réactions + messages, mémoires et dialogues partagés), feuilles (+ Nouvelle feuille), objet choisi avec « Voir ». La liste des lignes reste dessous (« Toutes les lignes »). L'objet choisi dans Construire ne grise plus le graphe à l'arrivée (`arrive()`), un clic sur un nœud prend la main sur l'objet choisi. Le graphe garde sa place quand il est redessiné (plus de retour en haut au clic). Une fiche dockée à droite cache la fiche du niveau.
- **ORCH-G2 (fait)** : fenêtre « Quand / Faire » au-dessus du graphe (`[data-quand-faire]`), trois colonnes, ouverte par « ⤢ Quand / Faire » ou deux clics sur la réaction ; Échap rend le graphe. C'est la même fiche (reactionsPanel.dock), déplacée.
- **ORCH-G3 (fait)** : feuilles en onglets (`[data-sheet-tabs]`) ; une pièce, une énigme ou une feuille d'auteur s'ouvre en toile de nœuds (`src/content/logic-sheet.ts` pur, `logic-sheet-view.ts`) ; « Tout le niveau » reste le graphe des liens jusqu'à G6. Places glissées gardées pour la session (enregistrement dans le niveau : suite).
- **ORCH-G4 (fait)** : portes (`SheetDoor`, `[data-sheet-door]`) sur les nœuds Quand / Faire pour un message dont l'autre bout est hors de la feuille ; un clic ouvre la feuille de l'autre bout, ou ZIA pour un dialogue.
- **ORCH-G5 (fait)** : marques de calcul sur les nœuds (`calc` : ET, OU, au moins N, compteur Σ, minuterie ⏱) et palette de la feuille (`[data-sheet-palette]` : Quand…, Compteur, ET, Minuterie, Clignoteur) qui écrit de vraies réactions via les énigmes toutes prêtes ; dans une feuille d'auteur, elles rejoignent la feuille.
- **ORCH-G6 (fait)** : onglet « ▦ Vue d'ensemble » (`[data-logic-overview]`, `src/content/logic-overview.ts`) : plan des pièces par étage avec leurs chaînes et l'intégré, flèches entre pièces (message ou mémoire), cartes des énigmes et feuilles ; un clic ouvre la feuille.
- **ORCH-G7 (fait)** : retrait de « Tout / Réactions / Circuits », des listes « Pièce du plan » et « Feuille auteur » ; feuilles d'auteur créées du Sommaire, ouvertes en onglet avec « Modifier la feuille » (`[data-sheet-edit]`) ; la pièce de l'objet ouvre sa feuille. Suites possibles : enregistrer les places des nœuds dans le niveau (champ Lab retiré à l'export), ouvrir Orchestrer sur la Vue d'ensemble.
