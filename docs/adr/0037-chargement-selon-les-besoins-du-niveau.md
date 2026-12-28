# 0037 — Chargement et préparation selon les besoins du niveau

## Contexte

[Audit de chargement](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/32-audit-chargement.md) § 9 : le moteur ne chargeait à la demande que par route et par salle. Tous les niveaux téléchargeaient les outils d'édition du Lab (59 Ko gzip) et toutes les salles de présentation (un seul morceau). Le plan 2D téléchargeait Three.js. À l'exécution, chaque niveau rendait l'ombre du soleil et préchauffait les variantes du projecteur, même sans aucun mécanisme qui en dépende.

## Décision

- **`levelNeeds(room)`** (`src/content/level-needs.ts`, testée) dit ce qu'une salle validée utilise : photo (indice, lecteur, matrice, capteur de projecteur, disquette photo), images optiques (miroir, lentille, séparateur, prisme, filtre), lasers, consoles, plan d'étage, spot d'indice d'ombre. La logique de tous les mécanismes reste chargée : la validation atomique, les instantanés et le rejeu en ont besoin.
- **Ombres en économique : seulement celles que l'auteur a demandées.** Le spot d'indice et les lampes à `shadows` gardent leur ombre, dans la limite du budget (ADR 0016). Le soleil par défaut et la lampe du robot ne projettent plus d'ombre en éco. Une salle sans ombre demandée ne rend alors aucune carte d'ombre, et ses shaders n'ont pas de code d'ombre (mesuré en § 5 : l'ombre du soleil coûte ~37 % du temps d'image en rendu logiciel). Normal et fluide sont inchangés. Le tableau de [docs/03](../03-performance.md) est précisé en conséquence.
- **Préchauffage du projecteur** seulement si le niveau a un besoin photo (sinon P compile ses variantes au premier usage) ; ses images dans les miroirs seulement si le niveau a une optique.
- **Cartes d'ombre invalidées par lumière** : le projecteur ou la lampe qui bougent ne redessinent que leur propre carte (`shadow.autoUpdate = false`, `needsUpdate` par lumière).
- **Code chargé à la demande** :
  - les outils d'édition du Lab (`lab-editing.ts`) au premier clic sur « Éditer » ou « Nouvelle scène », ou à l'ouverture d'un fichier de salle ou d'un brouillon du plan 2D (téléchargement commencé au survol de ces boutons) ;
  - les couches de débogage à la première case cochée ;
  - chaque station d'une salle de présentation avec sa salle.
- **Les textes HTML** des panneaux d'édition sont séparés de leur code (`studio-markup.ts`, `floor-plan-markup.ts`), et les données du plan (thèmes, ouvertures, rectangles, liste des modèles) de sa construction (`floor-plan-data.ts`, `floor-plan-preset-list.ts`). La page reste identique dès le départ.
- **Peinture 2D des surfaces sans Three.js** (`surfaces/marking.ts`, `surfaces/patches.ts` pour la partie 3D) : le plan 2D ne télécharge plus le moteur de rendu.

## Conséquences

JavaScript compressé téléchargé (build statique) :

| Page | avant | après |
|---|---:|---:|
| Lab, vitrine | 371 Ko | 310 Ko |
| Lab, « Portes et commandes » | 383 Ko | 315 Ko |
| Player | 290 Ko | 282 Ko |
| Plan 2D | 211 Ko | 73 Ko |

À 4 Mbit/s et 80 ms de latence, « prêt » passe de 1967–2177 ms à 1782–1872 ms sur la vitrine, et de 789–803 ms à 496–509 ms sur le plan 2D. Programmes de shaders au démarrage de « Portes et commandes » : 37 → 20.

Le premier clic sur « Éditer » attend le module d'édition s'il n'a pas déjà été téléchargé au survol (46 Ko gzip). Restent liés à la session, mesurés et non découpés (~10 Ko gzip au total, pour un risque élevé car les vues les utilisent pendant leur construction synchrone) : rendu des projections photo, écrans de console, masque des lampes du plan d'étage, fabrique de tous les objets du kit.
