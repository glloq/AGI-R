# Lab / Studio (hors budget du jeu)

- **Contenu** : `src/apps` côté Studio, page `studio/`. Pas de plafond de poids, mais l'ouverture compte (vieux PC de greg).
- **Mesuré** (2026-12-11) : Complexe dans l'éditeur, 57 shaders, ~1,2 Go RSS, plus longue tâche ≈ 1,3 s (SwiftShader) ; ouverture Éco 2,6 s, Normal 2,3 s (OP-5).
- **Déjà fait (ne pas refaire)** : OP-5 ; OP-9 (72 → 56 shaders) ; PR 111 (vignettes sans atlas : envois de 1024 px 33 → 24) ; OP-11 (vignettes gardées dans IndexedDB par build : dès la 2e visite 72 → 48 shaders, tâches longues 3,9 → 2,5-3 s) ; OP-12 (structure et affiches fixes fusionnées dans l'éditeur : Complexe 458 → 227 appels par image).
- **Atelier Sons** (SO-U1, 2026-12-12) : module à la demande, 41,3 → 43,7 ko brut (15,8 ko gz), CSS 9,3 → 9,6 ko. Les panneaux, séparateurs et largeurs gardées sont ceux du Lab : aucun code de redimensionnement ajouté. Rien à l'ouverture du Lab, rien dans le jeu.
- **Atelier Sons** (SO-U2, 2026-12-12) : arbre des sources par pièce (`planRoomGroups`, calculé une fois par état du niveau, pas à chaque dessin du plan), 43,7 → 45,9 ko brut (16,6 ko gz), CSS 9,6 → 10,3 ko.
- **Atelier Sons** (SO-U4, 2026-12-12) : types de points en couleurs et filtres cumulables. Le type de chaque source est calculé une fois par état du niveau (une table par identifiant), pas à chaque dessin du plan ; les pastilles restent des boutons DOM (une icône SVG chacune). 45,9 → 46,7 ko brut (16,9 ko gz), CSS 10,3 → 11,8 ko.
- **Atelier Sons** (SO-U5, 2026-12-12) : ligne de budget « Sons ». Le budget est recalculé une fois par état du niveau (un parcours des objets et des réactions), jamais à chaque dessin du plan ; son détail n'est construit qu'à l'ouverture du survol. 46,7 → 53,1 ko brut (19,2 ko gz), dont environ 3 ko de textes d'aide ; CSS 11,8 → 12,5 ko.
- **Atelier Sons** (SO-U3, 2026-12-12) : inspecteur par usage. Aucun calcul ajouté : les mêmes champs, rangés autrement, reconstruits comme avant à chaque changement du niveau (pas à chaque dessin du plan). 53,1 → 55,0 ko brut (19,8 ko gz), CSS 12,5 → 13,5 ko.
- **Pistes restantes** : réduire ce que le Lab charge à l'ouverture (familles chargées d'office par `apps/studio-decor`).
- **À surveiller** : les ateliers ajoutés par d'autres fils (MS-3 lampes de plafond : +10 shaders à l'ouverture). Recompter les shaders de l'ouverture après chaque changement de rendu.
- **Revu le** : 2026-12-12.
