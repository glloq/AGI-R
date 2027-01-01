# 205 · Pièces très hautes et pièces posées en hauteur (PIECES-23)

Demande de greg (2026-12-27) : dans Construire, « placer une pièce très haute avec 2 à 3 étages qui donnent
sur la pièce avec un plafond haut, ou placer une pièce en hauteur par rapport à une autre (pour ne pas avoir
à faire un étage vide pour placer une pièce haute avec une ouverture en hauteur dans la pièce à côté) ».

## Ce qui existait

- La hauteur de chaque pièce (8 m au plus) et la hauteur fixe d'un étage : une pièce plus haute que son étage le traversait (PIECES-19). Mais aucune pièce d'étage ne pouvait s'ouvrir sur elle : l'ouverture « donnait sur l'extérieur ».
- Les pièces « Vide sur l'étage du dessous » empilées (PIECES-14) : le même volume, à la main, pièce par pièce.
- Le sol surélevé (1 m au plus), qui remplit le dessous et pose des marches.

## Ce qui change pour l'auteur

Outil « Pièces », pièce choisie :

| Réglage | Effet |
|---|---|
| **Volume : Haute** (« Monte jusqu'à » avant PIECES-25) | La pièce monte d'un seul volume sur le nombre d'étages choisi. Les étages qui manquent sont ajoutés, ceux traversés gardent leur hauteur. « 1 étage » la redescend et retire les étages restés vides. |
| **Posée à (m)** | Toute la pièce (sol, murs, plafond) à cette hauteur au-dessus du sol de l'étage, sans étage à créer. Le plafond des pièces sur lesquelles elle s'ouvre monte s'il est trop bas, et l'outil le dit. |
| **Boule orange** dans la vue | Le même réglage à la souris (la boule bleue reste celle du plafond). |
| **La poser à**, pour « Nouvelle pièce » | La pièce tracée à côté d'une autre est reliée et posée à cette hauteur d'un seul geste. |

- À l'étage, tracer une pièce contre la pièce haute avec « Passage » ou « Porte » suffit : l'ouverture donne dessus. Le haut de la pièce est dans la liste (« (haut) ») et un clic ramène à la pièce.
- Une ouverture au-dessus du vide a « Garde-corps côté vide » (barreaux de 1 m) dans l'inspecteur, et « Marches jusqu'à l'ouverture » jusqu'à 4 m. Les marches ne viennent plus jamais seules (PIECES-24).
- L'inspecteur et le plan 2D ont aussi « Posée à » ; le plafond va jusqu'à 24 m.

## Deux étages ouverts sur une grande pièce, d'un geste (PIECES-24)

Retours de greg après essai (2026-12-28) : les contrôles renvoyaient au plan 2D, deux étages ouverts sur une grande pièce demandaient trop d'étapes, et une ouverture vers une pièce plus basse posait des marches sans qu'on les demande.

- **Portes et trappes** : on clique un mur à la hauteur de l'étage voulu ; une ouverture se glisse sur tout mur de tout étage et garde ses réglages.
- **Marches en option** : une nouvelle ouverture vers une pièce plus basse n'en a pas. La case « Marches jusqu'à l'ouverture » de l'inspecteur les pose. Celles des niveaux existants ne bougent pas.
- **Plus de renvoi au plan 2D** : l'inspecteur dit « Modifier dans l'outil Pièces » ou « … Conduits » et ouvre l'outil dans la vue, le bon étage et la bonne pièce choisis. L'arborescence et la fiche du niveau aussi. Le plan 2D ne s'ouvre plus que par le bouton de l'en-tête.
- Un niveau sans plan (ancien fichier, modèle) : ses murs deviennent une pièce dès que l’outil « Pièces » s’ouvre.

Code : `src/content/room-stack.ts` (`stackRoom`, `moveOpening`), `withStepsOnlyAsked` (`floor-plan.ts`), `withFloorPlan` (`plan-from-shell.ts`).

## Une pile réglée comme une seule pièce (PIECES-25)

Demande de greg (2026-12-28) : « bien réfléchir l'UI et UX pour création des pièces et la gestion de pièces superposées avec ouverture vers pièce commune, proprement et de façon optimisée ». Maquette validée par lui le même jour.

Le parcours, dans la vue :

1. **Tracer** la pièce contre la pièce commune. Elle devient la pièce choisie.
2. **Empiler** : « Étages − 1 + » au-dessus d'elle. Chaque « + » pose la même pièce un étage plus haut ; la pièce commune monte avec la pile, et redescend avec elle. La vue recule pour tout montrer.
3. **Ouvrir** : un « + » vert sur le mur commun, à chaque étage. Le même choix est dans l'inspecteur, étage par étage ou « Partout » : Mur, Passage, Porte.
4. **Modifier** : déplacer, tirer un mur, changer une largeur, un style ou supprimer prend toute la pile. « Agir sur : Cet étage » limite à un étage, qui quitte la pile si sa forme change.

| Geste | Avant | Maintenant |
|---|---|---|
| Déplacer une pile qui a des passages | refusé | un glisser |
| Supprimer une pile de 3 | étage, pièce, supprimer, trois fois | un clic |
| Ouvrir 3 étages sur la pièce commune | un clic de porte par étage, dans un autre outil | « Partout : Passage » |

- **Volume** : « 1 étage », « Haute », « Empilée » remplacent « Monte jusqu'à », « + Même pièce à l'étage du dessus » et « Sur : 2 étages ». Hauteur, taille et position sont repliées sous « Mesures ».
- Une ouverture qui ne mène plus nulle part après un déplacement est retirée, et l'outil le dit ; avant, le déplacement était refusé.
- Rien n'est enregistré pour la pile : ce sont les pièces de même emprise, posées l'une sur l'autre (`pileOf`). Les niveaux existants en profitent donc sans conversion.
- **Poids** : les murs extérieurs d'une pièce haute sont d'un seul tenant (`withOnePieceTallWalls`), sans bande à chaque étage traversé. Le mur commun, lui, garde ses étages. Exemple, pièce commune et pile de 3 : 52 objets avant, 36 maintenant.

Code : `src/content/room-pile.ts` (opérations pures), `src/apps/room-tool-volume.ts` (inspecteur et repères dans la vue).

## L'outil garde la vue comme elle est (PIECES-26)

Demande de greg (2027-01-01) : « quand j'ouvre l'outil ça n'affiche que le premier étage, il ne faudrait pas que ça empêche l'édition ; garder les mêmes contrôles ».

- **Ouvrir l'outil ne cache rien.** Il part de l'étage regardé (hauteur de la caméra) et non du rez-de-chaussée. Avec « Choisir », un clic prend la pièce, le mur ou l'ouverture de n'importe quel étage montré.
- **Un seul jeu de contrôles** : « Étage seul », « Masquer les plafonds », « Pièce seule » et la coupe des murs, au-dessus de la vue, décident de ce qui est montré. La case « les plafonds » de l'outil, en double, est retirée. Un clic traverse ce qui n'est pas affiché.
- **La hauteur de la caméra change l'étage de travail**, sauf si quelque chose est choisi ou en cours de tracé. Les boutons d'étage de l'outil amènent la vue à l'étage, comme avant.
- **Propre au tracé** : avec un outil qui trace ou pose (pièce, cloison, pilier, escalier…), les étages du dessus se cachent pour laisser voir le sol, et reviennent avec « Choisir ». La case « les étages du dessus en traçant » l'évite.

## Dans les données

Champs optionnels (pas de nouvelle version du schéma) : `rooms[].elevation` (0,05 à 20 m), `rooms[].height` jusqu'à 24 m, `doors[].climb` (marches forcées ou refusées), `doors[].rail`.

- Une pièce haute reste **une** pièce du document. Ses parties hautes sont calculées (`tallRoomPieces`) et présentes dans le plan de chaque étage traversé (`storeyPlan`), sous l'identifiant `<pièce>-haut-<n>` ; `withStorey` ne les enregistre jamais.
- `src/content/room-levels.ts` : les opérations (`roomOntoStoreys`, `setRoomCeiling`, `setRoomElevation`), pures, vérifiées sur le plan entier.
- `roomFloorY` et `roomCeilingY` (`room-rects.ts`) : les seules hauteurs absolues d'une pièce ; `roomHeight` et `roomRaise` restent comptées depuis sa place.
- Éclairage et coupe de la vue : `room-mask.ts` compte les hauteurs fixes des étages (elles étaient ignorées), une pièce haute est éclairée sur toute sa hauteur, et quatre niveaux sont distingués au lieu de trois.
- Le contenu posé dans une pièce monte et descend avec elle (`rebuiltByPlan`).

## Limites

- Une ouverture tient dans un seul étage : dans un niveau à plusieurs étages, une pièce posée en hauteur rehausse son étage s'il le faut, jusqu'à 8 m ([docs/219](219-niveau-d-essai-complet.md)). Tracée à la hauteur de l'étage du dessus, elle va à cet étage.
- Rien d'autre ne peut se trouver dans le volume d'une pièce haute aux étages traversés.
- Un conduit rejoint une pièce haute ou posée en hauteur depuis CONDUITS-15 ([docs/212](212-conduits-hauts.md)).
- Huit étages au plus, rez-de-chaussée compris, comme avant ; la lumière propre à chaque pièce distingue les quatre premiers niveaux.

## Où essayer

Complexe : passage au sud de l'accueil. Le grand hall (7,4 m), le balcon de l'étage de ZIA avec son garde-corps, le local posé à 1,5 m avec ses marches (`parties/42-grand-hall.ts`).

## Un étage ajouté se voit tout de suite (ETAGES-VUS-1)

Retour de greg (2027-01-01) : après avoir ajouté des étages, il fallait jouer avec les boutons de la vue pour les voir.

- **Cause** : « Masquer les plafonds », allumé d'office, prenait le sol d'un étage pour un plafond, et « Étages + » laissait la vue au rez-de-chaussée. Il ne restait que des murs autour d'un puits.
- **Maintenant** : la vue monte à l'étage ajouté. Son sol et ceux du dessous sont toujours montrés (`floorsUpTo`, `src/content/storey-view.ts`) ; ceux du dessus restent cachés, pour voir dans l'étage où l'on travaille.
- L'étage de travail suit l'outil, la hauteur de la caméra, et tout étage ajouté (escalier, ascenseur, plan 2D).
- Le bouton des plafonds ne change plus d'état quand on ajoute un étage, et « Étage seul » passe à l'étage ajouté.
