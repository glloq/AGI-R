# 58 — Onglet « Construire » : réorganisation (lots C1 à C5)

Demande du concepteur (2026-12-08) : rendre la construction d'un niveau simple et intuitive, avec
tous les outils et assets accessibles, et des liens clairs vers les autres ateliers (Animer,
Automatiser, Terminaux, Meshs). Le plan 2D (conduits, téléportation, découpe de salles) est un
chantier à part ; les « mini-jeux » (laser, logique, électricité) viendront plus tard.

Chaque lot est fusionné sur `main` une fois vérifié. Les questions de retour du concepteur sont
listées à la fin de chaque lot.

## Lots

| Lot | Contenu | État |
|---|---|---|
| C1 | Inspecteur : « Ouvrir dans Meshs » ; « Apparence » retirée pour les objets | implémenté, testé |
| C2 | Vue 3D : plafonds, murs de dos, pièce courante seule, caméra façon Meshs, éclairage de travail | implémenté, testé |
| C3 | Catalogue : assets, assemblages, tracés (marquages, câbles, tuyaux) ; « Tracé » sort de la colonne d'outils | implémenté, testé |
| C4 | Câbles et tuyaux : points de passage 3D à ajouter, retirer, déplacer ; raccords de tuyaux | implémenté, testé |
| C5 | Arborescence → « Niveau » : racine avec réglages, plan 2D, objectifs | implémenté, testé |

## C1 — Inspecteur

Choix du concepteur (carte de décision du 2026-12-08) : **« Apparence » est retirée pour les
objets seulement**.

- **« Ouvrir dans Meshs »** remplace la ligne du type d'objet entre le nom et le coût. Le bouton
  garde le type (« Bloc à pousser », « Décor du kit · Bureau »…) à gauche. Il ouvre l'atelier
  Meshs sur ce qui dessine l'objet :
  - modèle publié depuis « Mes créations » : son asset source ;
  - autre modèle importé (GLB) : une copie éditable ;
  - élément du kit (choisi ou par défaut du mécanisme) : une copie éditable dans un nouvel asset,
    à la couleur de l'objet.
- **Publier** cet asset donne le modèle à l'objet d'où l'on vient (`importedModel`), en une
  étape d'annulation de la salle ; ses réglages, sa taille et ses connexions restent.
- **« Apparence »** :
  - objets (meubles et décors du kit, mécanismes, modèles importés, affichages) : plus de section ;
  - murs, sols, plafonds du plan, et volumes de construction sans modèle (bloc, rampe, escalier) :
    la section reste (matériau par face, couleur) — `isConstruction`, `content/inspector-profile.ts` ;
  - affichages : contenu (texte, symbole, image, œuvre, document) et sa couleur passent dans
    « Fonctionnement », au-dessus de « Visibilité et indice » ;
  - le choix de **variante du kit** (porte en bois, en métal…) passe sous « Ouvrir dans Meshs » :
    c'est le choix du mesh qui dessine l'objet.
- Pas de bouton pour un affichage (une face plate, pas un modèle) ni pour un élément du plan.

**Tests** : `tests/e2e/construire-inspecteur.spec.ts` (ouvrir, publier, objet redessiné,
réouverture sur l'asset source) ; `agir-studio.spec.ts` (caisse du kit sans « Apparence »,
affichage réglé dans « Fonctionnement ») ; `tests/inspector-profile.test.ts` (`isConstruction`).

**Questions de retour (C1)** :
1. Le choix de variante du kit est resté, sous le bouton Meshs : le garder là, ou tout passer par Meshs ?
2. La couleur d'un meuble du kit ne se change plus dans Construire (il faut passer par Meshs et
   publier) : est-ce trop lourd pour un simple changement de teinte ?
3. Un bloc, une rampe ou un escalier sans modèle garde son matériau dans l'inspecteur : d'accord
   pour les considérer comme de la construction et non comme des objets ?
4. Publier depuis Meshs applique le modèle à l'objet d'origine seulement : faut-il proposer de
   l'appliquer aux autres objets qui utilisaient le même élément du kit ?

## C2 — Aides de la vue 3D

Cinq boutons sous les outils de la vue (Vue, Sélection, Déplacer, Tourner, Échelle, Tracé), après
un trait (`apps/view-aids.ts`). Rien ne change le niveau : ce sont des réglages de l'éditeur.

- **Masquer les plafonds** : tous les plafonds et ce qui y pend, cachés dans l'éditeur (le jeu les
  garde). Le bouton est enfoncé tant qu'ils sont cachés. Il remplace celui de l'arborescence.
- **Couper les murs devant la caméra** (« murs de dos ») : activé par défaut, comme avant. Désactivé,
  tous les murs restent montrés, ceux devant la caméra compris. Gardé dans ce navigateur.
- **Pièce seule** : montre la pièce de la sélection (sinon celle au centre de la vue), avec ses
  murs, les murs partagés qui la ferment et ce qui y est posé ; cache le reste. Choisir un objet
  d'une autre pièce (arborescence) passe à cette pièce. Encore un clic : tout revient. Désactivé
  sans plan d'étage. `roomAlone`, `roomOfPoint` (`content/room-groups.ts`, purs).
- **Caméra libre** (comme Meshs) : le clic droit (ou Maj + glisser) déplace la vue dans le plan de
  l'écran, donc aussi en hauteur ; la caméra au sol (défaut) glisse sur le sol. Gardé dans ce
  navigateur. Le reste est déjà commun aux deux ateliers : glisser tourne, molette zoome, cube de vue.
- **Éclairage de la vue** : un clic passe de la lumière de travail à l'éclairage du jeu toutes lampes
  allumées, puis à l'éclairage du départ (pour voir une pièce sombre comme le joueur), puis revient.
  Même réglage que l'onglet « Ambiance » des réglages du niveau ; le bouton est ambré hors travail.

**Tests** : `tests/e2e/construire-vue.spec.ts`, `tests/view-aids.test.ts` ; tests existants qui
masquaient les plafonds depuis l'arborescence (`agir-studio.spec.ts`) relancés.

**Questions de retour (C2)** :
1. Les boutons sont sous la colonne d'outils à droite de la vue ; préfères-tu la barre du haut ?
2. « Pièce seule » suit la sélection d'une pièce à l'autre : utile, ou faut-il la figer ?
3. La caméra libre ne change que le glisser au clic droit ; faut-il aussi un déplacement au clavier
   (ZQSD) façon vol libre ?
4. Une pièce cachée laisse voir l'ombre de contact de ses objets au sol : à masquer aussi ?

## C3 — Catalogue en trois parties

Sous « Rechercher », trois onglets (`catalogParts`, `apps/studio-catalog.ts`) :

- **Objets** : les familles du kit en pastilles (Construction, Portes, Commandes, Logique, Lumière,
  Indices, Décor, Mes modèles), comme avant, sans les assemblages. La recherche couvre tout le
  catalogue, assemblages compris.
- **Assemblages** : les assemblages prêts (portes, énigmes de porte, optique, ateliers), sans pastilles.
- **Tracés** : marquages au sol, câbles et tuyaux, une tuile par modèle avec sa couleur. Un clic
  lance l'outil de tracé dans la vue avec ce modèle, point par point ; la fenêtre flottante
  « Tracés » s'ouvre avec les étapes, « Relier deux objets », les réglages et la liste des tracés
  de la salle.
- Le bouton **« Tracé » sort de la colonne d'outils** de la vue. La touche `T` le lance toujours ;
  choisir un tracé existant dans la vue (outil Sélection) rouvre sa fenêtre.

### Fenêtre déplaçable pour d'autres cas (étude)

`apps/floating-window.ts` est générique (titre, repli, fermeture, place gardée). Candidats, par
ordre d'intérêt pour la construction d'un niveau :

1. **Points de passage d'un câble ou d'un tuyau** (lot C4) : liste des points, ajout, retrait,
   coordonnées, raccords — dans la fenêtre « Tracés », pas dans l'inspecteur.
2. **Relier un signal dans la vue** (« Relier dans la vue » de l'inspecteur) : l'objet de départ,
   l'entrée visée et les étapes, comme « Relier deux objets ».
3. **Visée d'un spot ou d'un projecteur** et **départ du robot** (`studio-tools.ts`) : aujourd'hui
   un mode sans fenêtre ; une petite fenêtre dirait ce qui est visé et comment sortir.
4. **Rayons laser** (futurs mini-jeux) : suivre un faisceau, voir ses branches et ce qu'il touche.

**Tests** : `tests/e2e/construire-catalogue.spec.ts` ; `agir-studio.spec.ts` (ordre des outils sans
« Tracé ») ; voisins relancés : `tube-tool`, `floor-line-tool`, `imported-models`, `meshs-atelier`,
`agir-studio` en entier (58 tests, serveur de développement).

**Questions de retour (C3)** :
1. La fenêtre « Tracés » répète le choix du type et du modèle déjà fait dans le catalogue : la
   simplifier (étapes, réglages et liste seulement) quand on vient du catalogue ?
2. La section « Tuyaux, gaines et câbles » de Construction (pièces rigides du kit : coudes, tés,
   gaines) reste dans Objets : la déplacer dans Tracés, à côté des tuyaux tracés ?
3. Faut-il une partie « Mes créations » (assets de Meshs non publiés) dans le catalogue, ou
   « Mes modèles » (publiés) suffit-il ?

## C4 — Points de passage et raccords

Ce qui existait (lots T1 à T6, docs/55) : une croix par point, qu'on glisse le long des surfaces ;
Alt + clic sur le tube ajoute un point ; Suppr retire le point choisi. Ce qui manquait : un point
en l'air, un ajout ou un retrait sans raccourci caché, et les raccords.

- **Liste des points** dans la fenêtre « Tracés », sous les réglages du tube choisi
  (`apps/tube-tool.ts`) : numéro, X, Y (hauteur), Z, « + » (un point après, à mi-chemin du suivant,
  ou 25 cm plus loin que le dernier), « − » (retirer). Un clic sur le numéro choisit le point : sa
  croix s'allume dans la vue. Taper une coordonnée déplace le point ; changer sa distance à sa
  surface (le long de la normale) le met **en l'air**, le reste le garde sur sa surface. Un tuyau,
  une gaine ou une canalisation se redresse à angle droit comme pour un glisser. Une étape
  d'annulation par changement.
- **Raccords en té** (`content/tube-junctions.ts`, pur) : un bout de tuyau sur l'axe d'un autre
  tuyau (pas à son extrémité) le rejoint.
  - Dans l'outil : en traçant un tuyau, cliquer sur un autre tuyau pose le point sur son axe
    (« Raccordé au tuyau « … » ») ; la dernière partie arrive à angle droit du tuyau rejoint. Glisser
    le bout d'un tuyau sur un autre fait de même.
  - Au rendu (`rendering/tube-mesh.ts`) : pas de fond sur ce bout, un manchon plus large (1,18 rayon)
    autour du tuyau rejoint, fermé aux deux bouts : +16 triangles par té, dans le même maillage
    (aucun appel de dessin de plus).
  - Rien n'est enregistré en plus : le té est là où sont les points. Un câble ne fait pas de té.

**Tests** : `tests/tube-junctions.test.ts`, `tests/e2e/construire-traces.spec.ts` ; voisins :
`tube-tool.spec.ts`, `floor-line-tool.spec.ts`, `construire-catalogue.spec.ts`, unitaires des tubes.

**Questions de retour (C4)** :
1. Les coordonnées tapées suffisent-elles pour les points en l'air, ou faut-il une poignée verticale
   dans la vue (glisser en hauteur avec Ctrl, par exemple) ?
2. Le té est un simple manchon : faut-il un vrai raccord en T du kit (avec brides) ?
3. Faut-il des raccords pour les câbles (boîte de dérivation) et pour les gaines ?
4. Un té ne suit pas si l'on déplace le tuyau rejoint : le bout reste où il est. Le faire suivre ?

## C5 — Arborescence « Niveau »

Choix du concepteur (2026-12-08) : l'inspecteur sans sélection reste tel quel (À vérifier,
mécanismes par type, Pour commencer, ADR 0138) ; les pièces du plan, les objectifs et les réglages
spéciaux se retrouvent dans l'arborescence, sous « Niveau ».

L'arborescence part d'une racine **« Niveau « titre » »**, ouverte (`apps/scene-tree.ts`) :

1. **Plan 2D du niveau** (nombre de pièces) : ouvre le plan d'étage ;
2. **Réglages du niveau**, repliés : une ligne par onglet de « Réglages niveau » (Général, Objectifs
   avec son nombre d'étapes, Ambiance, Robot, Ghost Protocol, Browser Protocol, Chargement, Moteur
   & performances, Vérification) ; un clic ouvre la fenêtre sur cet onglet ;
3. **Tracés** (s'il y en a) : un clic choisit le tracé, sa fenêtre montre ses réglages et ses points ;
4. puis, comme avant : **Robot R-01** (départ), **Lumière globale**, les **pièces** du plan (ou la
   salle sans plan), les murs partagés, ce qui est hors des pièces.

La recherche garde sa liste à plat. « Tout replier » laisse la racine ouverte.

**Tests** : `tests/e2e/construire-niveau.spec.ts` ; `mesh-config.spec.ts` et `agir-studio.spec.ts`
(arborescence, robot en tête) mis à jour pour la racine.

**Questions de retour (C5)** :
1. Les réglages restent dans la fenêtre « Réglages niveau » (une ligne de l'arborescence l'ouvre sur
   le bon onglet) : faut-il plutôt les montrer dans l'inspecteur à droite quand on choisit la ligne ?
2. Les objectifs : les lister un par un dans l'arborescence (avec l'objet qu'ils observent) ?
3. Le terminal du niveau (un seul par niveau) et les réactions d'Automatiser ont-ils leur place sous
   « Niveau » ?
