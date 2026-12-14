# Le plan 2D, vue légère et centrale du Lab (lots PV)

Date : 2026-12-13. Statut : audit des onglets, lots PV ; PV-1, PV-2, PV-3, PV-3b et PV-4 livrés.

Demande de greg (2026-12-13, points 5 et 6) : le plan 2D devient un élément central du Lab, pour
éviter la vue 3D, coûteuse, dans les onglets qui n'en ont pas besoin. L'accent est sur les
interfaces et la logique de placement des contrôles, pas sur l'optimisation poussée.

## 1. Audit : qui a besoin de la 3D ?

| Onglet | Ce que la vue 3D y fait | Besoin réel | Piste |
|---|---|---|---|
| Construire | Poser, déplacer, tourner, régler les objets ; tracés ; conduits | Oui pour la hauteur, les surfaces, l'aspect | Le plan pour poser vite au sol et retrouver un objet (PV-3) |
| Plan 2D (modale) | — (déjà 2D) | — | Restes PL-13 / PL-2c (cotes, saisie au clavier) |
| Animer | Poses, timeline, caméra | Oui | Aucune |
| Automatiser | Une petite vue au-dessus du graphe pour **montrer** l'objet choisi | Non : il suffit de savoir où il est | **PV-1 (livré)** : le plan à la place, avec objets reliés et fils |
| ZIA | Rien : la page prend toute la largeur ; ses « Lieux » sont un petit plan SVG à part (Z-9) | Non | PV-5 : Lieux sur le plan commun (après le fil ZIA) |
| Sons | Son propre plan sur canevas (SO-U10) | Non | PV-5 : plan commun (après le fil audio v2, hors de ce fil) |
| Meshs | Sa propre scène (le rendu est prêté) | Oui, pour l'objet | Aucune |
| Réglages du niveau | Rien (modale) ; départ du robot, objectifs donnés par listes | Non | PV-4 : départ, capsule et zones d'objectif montrés et posés sur le plan |
| Moniteur de ressources | Son propre plan (salles colorées selon leur coût) | Non | PV-5 : plan commun |

Constat technique : trois copies du même code de plan (canevas, glisser, molette, ajustement) —
modale du plan, Sons, moniteur — et une quatrième en SVG pour ZIA. PV-1 crée le composant commun
`apps/plan/plan-panel.ts` ; les autres y passeront lot par lot, sans toucher aux fils en cours.

## 2. PV-1 : Automatiser sur le plan (livré)

- Bouton **« Plan 2D »** dans l'en-tête du panneau d'Automatiser (la vue 3D par défaut, réponse 680 ;
  le choix est retenu dans le navigateur, clé `agi-r-automation-plan`). Pendant l'édition, le plan de l'étage remplace la petite
  vue 3D ; pendant le test, la vue 3D revient (le jeu se joue en 3D).
- La vue 3D est **prêtée** pendant que le plan est montré (comme à Meshs) : la salle ne dessine plus
  et ne simule plus, et revient telle quelle.
- Sur le plan : les objets en couleur selon leur rôle (vert : envoie un signal, orange : en reçoit,
  bleu : les deux, gris : relié à rien), les fils en traits avec une flèche à l'arrivée, en tirets
  quand ils passent par des blocs logiques (un bloc n'a pas de place dans la salle). La sélection est
  cerclée de blanc, ses fils sont plus clairs.
- Un clic choisit l'objet (dans la salle, l'inspecteur et le graphe, qui se centre sur son nœud) ;
  Maj+clic en ajoute ; glisser déplace le plan, la molette zoome, double clic ou « Tout voir » montre
  tout l'étage ; une liste choisit l'étage s'il y en a plusieurs. Une infobulle nomme l'objet survolé.
- Code : `content/plan-wiring.ts` (pur : objets, fils à travers les blocs, objet sous un point, étage
  d'une hauteur), `apps/plan/plan-panel.ts` (composant commun), `apps/automation-editor/index.ts`.
- Diagnostics du canevas : `data-plan-marks`, `data-plan-wires`, `data-plan-selected`, `data-plan-spots`.

### PV-2 : les réactions sur le plan (livré)

- Dans « Réactions », la réaction ouverte se lit sur le plan : ce qui la lance en vert, ce qu'elle
  lit ou commande en orange, une flèche de l'un à l'autre ; les autres objets s'effacent. Sans
  réaction ouverte, ou dans « Câblage avancé », le plan montre les fils comme avant.
- « ⌖ » (désigner un objet) marche par un clic sur le plan.
- Code : `reactionWires` (`content/plan-wiring.ts`), `shown` de l'hôte du panneau des réactions.

## 3. PV-3 : Construire sur le plan (livré)

- Bouton **« Plan 2D »** en tête des aides de la vue (barre au-dessus de la vue 3D). La vue 3D reste
  celle par défaut ; le choix est retenu (`agi-r-build-plan`). Le plan se met de côté quand un
  atelier a sa propre vue (Animer, Automatiser, ZIA, Meshs, Sons) et pendant le test.
- La vue 3D est prêtée pendant ce temps ; la barre de la vue et les outils (Sélection, Déplacer…)
  restent, le cube de vue et les cotes de saut se cachent.
- Les objets de la salle à leur taille et dans leur couleur ; la sélection cerclée de blanc, avec un
  trait sur sa face avant. Un clic choisit un objet (Maj : en ajoute), **glisser le déplace au sol**
  avec ce qui lui est lié (calé sur la grille de la vue, une étape d'annulation), un clic dans le
  vide vide la sélection ; glisser le vide déplace le plan, la molette zoome.
- Les touches de la vue marchent depuis le plan : R tourne, flèches, Suppr, Ctrl+Z, Ctrl+D…
- La structure du plan d'étage (murs, portes) refuse d'être déplacée, avec le message habituel.
- Code : `apps/plan/build-plan.ts`, `apps/plan/view-lease.ts` (prêt de la vue, partagé avec
  Automatiser), `slideSelection` et `movable` de l'éditeur. Le composant de plan prend ses gestes
  avant l'éditeur de la vue (sinon un clic sur le plan visait aussi un objet 3D sous lui).

### PV-3b (livré)

- Le catalogue vise le plan quand il est montré : un clic sur un élément l'ajoute vers le milieu du
  plan, un glisser le pose là où on le lâche (sur le sol, ou sur une table : un rayon vertical part
  de sous le plafond de la pièce). Les outils qui visent un point (départ du robot, spot) aussi.
- Un objet choisi ailleurs (arborescence, inspecteur) : le plan passe à son étage et glisse jusqu'à
  lui s'il est hors de vue.
- Limite : un élément de mur (affiche, interrupteur mural) posé depuis le plan vise le sol ; il se
  pose en 3D, ou se glisse ensuite.

## 3b. PV-4 : le parcours du niveau sur le plan (livré)

- « Réglages du niveau › Objectifs » montre le plan du niveau : **D** le départ (la capsule quand
  R-01 y démarre), puis l'objet de chaque étape numéroté, reliés en tirets quand l'ordre compte.
- Les objets qui donnent un signal sont en gris : **un clic en ajoute une étape** ; un clic sur un
  objet déjà suivi montre son étape.
- Le départ et la capsule se déplacent toujours dans Construire (glisser le robot ou la capsule, en 3D
  ou sur le plan).
- Code : `levelRoute` (`content/plan-wiring.ts`), `level-objectives-tab.ts`.

## 3c. PV-5a : les mêmes contrôles sur tous les plans (livré)

Demande de greg (2026-12-13, 21 h 47) : le sélecteur d'étage et de zoom de l'onglet Sons est gardé partout, avec « le même code pour la même interface » et les mêmes boutons pour cacher ou montrer des choses.

- `src/apps/plan/plan-corner.ts` est le coin de Sons (puces RDC/+1/+2, puis − / + / cadrer, en bas à droite), déplacé dans le dossier commun. Il accepte en option « + » (ajouter un étage) et « × » (retirer l'étage du haut) pour le modal. `sound-editor/plan-corner.ts` le reprend tel quel avec ses anciennes classes.
- `src/apps/plan/plan-layers.ts` fournit la barre « Montrer sur le plan », reprise des boutons de types de Sons : un bouton pressé par couche, le clic montre ou cache, le double-clic garde la couche seule.
- Branchés : les panneaux de plan (Automatiser, Construire, Objectifs), le modal Plan 2D (étages, zoom ; la réglette de zoom est retirée ; ses couches Conduits, Tuyaux, Câbles, Marquage, Objets passent en boutons) et le moniteur de ressources (zoom et cadrage ; le bouton « Recadrer » est retiré).
- Reste pour Sons : ses boutons de types passeront sur `planLayers` dans le fil audio v2, qui y ajoutera sa couche « Matières / bruit au sol ».

## 4. Lots suivants

Priorité de 0 à 10 (10 = le plus urgent), selon les priorités de greg du 2026-12-13 (interfaces et
placement des contrôles d'abord, liens entre onglets, pas d'optimisation poussée) :

| Lot | Contenu | Priorité |
|---|---|---|
| PV-6 | Modale du plan : restes de PL-13 et PL-2c (cotes, saisie au clavier) | 4 |
| PV-5 | Un seul composant de plan : moniteur de ressources, puis Lieux de ZIA et plan de Sons quand leurs fils ont fusionné | 3 |

## 5. Questions (680-699)

Réponses de greg (2026-12-13 16 h 55) :
- 680 : les deux possibles, la 3D par défaut (fait).
- 681 : la 3D revient pendant le test (fait).
- 682 : oui, PV-3 ensuite.
- 683 : le mobilier gris est gardé.
