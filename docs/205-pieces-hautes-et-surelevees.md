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
| **Monte jusqu'à** | Choisir un étage : la pièce y monte d'un seul volume. Les étages qui manquent sont ajoutés, ceux traversés gardent leur hauteur. « Son étage » la redescend et retire les étages restés vides. |
| **Posée à (m)** | Toute la pièce (sol, murs, plafond) à cette hauteur au-dessus du sol de l'étage, sans étage à créer. Le plafond des pièces sur lesquelles elle s'ouvre monte s'il est trop bas, et l'outil le dit. |
| **Boule orange** dans la vue | Le même réglage à la souris (la boule bleue reste celle du plafond). |
| **La poser à**, pour « Nouvelle pièce » | La pièce tracée à côté d'une autre est reliée et posée à cette hauteur d'un seul geste. |

- À l'étage, tracer une pièce contre la pièce haute avec « Passage » ou « Porte » suffit : l'ouverture donne dessus. Le haut de la pièce est dans la liste (« (haut) ») et un clic ramène à la pièce.
- Une ouverture au-dessus du vide a « Garde-corps côté vide » (barreaux de 1 m) dans l'inspecteur, et « Marches jusqu'à l'ouverture » jusqu'à 4 m. Les marches ne viennent plus jamais seules (PIECES-24).
- L'inspecteur et le plan 2D ont aussi « Posée à » ; le plafond va jusqu'à 24 m.

## Deux étages ouverts sur une grande pièce, d'un geste (PIECES-24)

Retours de greg après essai (2026-12-28) : les contrôles renvoyaient au plan 2D, deux étages ouverts sur une grande pièce demandaient trop d'étapes, et une ouverture vers une pièce plus basse posait des marches sans qu'on les demande.

- **« Sur : un seul étage / 2 / 3 / 4 étages »** pour une nouvelle pièce : un seul tracé contre la grande pièce crée la pièce sur chaque étage, l'ouverture choisie à chacun. La case à côté fait monter la pièce voisine d'autant ; les étages qui manquent sont créés.
- **« + Même pièce à l'étage du dessus »** dans la pièce choisie : l'étage suivant, avec ses ouvertures partout où une pièce se trouve derrière.
- **Portes et trappes** : on clique un mur à la hauteur de l'étage voulu ; une ouverture se glisse sur tout mur de tout étage et garde ses réglages.
- **Marches en option** : une nouvelle ouverture vers une pièce plus basse n'en a pas. La case « Marches jusqu'à l'ouverture » de l'inspecteur les pose. Celles des niveaux existants ne bougent pas.
- **Plus de renvoi au plan 2D** : l'inspecteur dit « Modifier dans l'outil Pièces » ou « … Conduits » et ouvre l'outil dans la vue, le bon étage et la bonne pièce choisis. L'arborescence et la fiche du niveau aussi. Le plan 2D ne s'ouvre plus que par le bouton de l'en-tête.
- Un niveau sans plan (ancien fichier, modèle) : ses murs deviennent une pièce dès que l’outil « Pièces » s’ouvre.

Code : `src/content/room-stack.ts` (`stackRoom`, `moveOpening`), `withStepsOnlyAsked` (`floor-plan.ts`), `withFloorPlan` (`plan-from-shell.ts`).

## Dans les données

Champs optionnels (pas de nouvelle version du schéma) : `rooms[].elevation` (0,05 à 20 m), `rooms[].height` jusqu'à 24 m, `doors[].climb` (marches forcées ou refusées), `doors[].rail`.

- Une pièce haute reste **une** pièce du document. Ses parties hautes sont calculées (`tallRoomPieces`) et présentes dans le plan de chaque étage traversé (`storeyPlan`), sous l'identifiant `<pièce>-haut-<n>` ; `withStorey` ne les enregistre jamais.
- `src/content/room-levels.ts` : les opérations (`roomOntoStoreys`, `setRoomCeiling`, `setRoomElevation`), pures, vérifiées sur le plan entier.
- `roomFloorY` et `roomCeilingY` (`room-rects.ts`) : les seules hauteurs absolues d'une pièce ; `roomHeight` et `roomRaise` restent comptées depuis sa place.
- Éclairage et coupe de la vue : `room-mask.ts` compte les hauteurs fixes des étages (elles étaient ignorées), une pièce haute est éclairée sur toute sa hauteur, et quatre niveaux sont distingués au lieu de trois.
- Le contenu posé dans une pièce monte et descend avec elle (`rebuiltByPlan`).

## Limites

- Une ouverture tient dans un seul étage : dans un niveau à plusieurs étages, une pièce ne se pose pas à moins de 1,2 m sous l'étage du dessus. L'outil le dit ; on la trace alors à cet étage, et on peut l'y poser plus haut.
- Rien d'autre ne peut se trouver dans le volume d'une pièce haute aux étages traversés.
- Un conduit ne monte pas à plus de 2 m : il n'atteint pas une pièce posée plus haut.
- Huit étages au plus, rez-de-chaussée compris, comme avant ; la lumière propre à chaque pièce distingue les quatre premiers niveaux.

## Où essayer

Complexe : passage au sud de l'accueil. Le grand hall (7,4 m), le balcon de l'étage de ZIA avec son garde-corps, le local posé à 1,5 m avec ses marches (`parties/42-grand-hall.ts`).
