# Le plan 2D, vue légère et centrale du Lab (lots PV)

Date : 2026-12-13. Statut : audit des onglets, lots PV ; PV-1 livré.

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

- Bouton **« Plan 2D »** dans l'en-tête du panneau d'Automatiser (enfoncé par défaut, retenu dans le
  navigateur, clé `agi-r-automation-plan`). Pendant l'édition, le plan de l'étage remplace la petite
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

## 3. Lots suivants

| Lot | Contenu |
|---|---|
| PV-2 | Réactions sur le plan : « ⌖ » (désigner un objet) par un clic sur le plan ; seuls les objets de la réaction ouverte en couleur |
| PV-3 | Construire : bouton « Plan » dans les aides de la vue ; poser, glisser et tourner les objets au sol sur le plan, retrouver un objet de l'arborescence ; la 3D reste pour la hauteur et l'aspect |
| PV-4 | Réglages du niveau : départ du robot, capsule et zones d'objectif montrés et posés sur le plan |
| PV-5 | Un seul composant de plan : moniteur de ressources, puis Lieux de ZIA et plan de Sons quand leurs fils ont fusionné |
| PV-6 | Modale du plan : restes de PL-13 et PL-2c (cotes, saisie au clavier) |

## 4. Questions (680-699)

- 680 : le plan à la place de la vue 3D dans Automatiser, par défaut : oui (fait) ou 3D par défaut ?
- 681 : pendant le test dans Automatiser, la vue 3D revient (fait) ; ou le plan avec le robot dessus ?
- 682 : prochain lot PV-3 (placer les objets sur le plan dans Construire) avant PV-2 ?
- 683 : le mobilier « relié à rien » en gris sur le plan : utile pour se repérer, ou à cacher ?
