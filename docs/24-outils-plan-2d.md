# Outils d’édition du plan 2D — étude des besoins

Date : 2026-12-01. Statut : étude, à valider avant les lots PL-2 à PL-6. Complète la [conception du plan d’étage et des niveaux](23-plan-etage-et-niveaux.md) (§ 5 et § 8) et l’[ADR 0021](adr/0021-niveaux-et-ouvertures.md).

But : rendre la création et la modification des cartes (pièces, murs, ouvertures, niveaux) **rapide, précise et prévisible**, à la souris comme au clavier, sans jamais produire un plan que le moteur refuserait.

## 1. Point de départ

| Élément | État au 2026-12-01 |
|---|---|
| Fenêtre | `apps/floor-plan-dialog.ts` (544 lignes) : vue, outils, rendu et inspecteur dans un seul module |
| Opérations pures | `content/floor-plan.ts` : génération, validation, `wallRuns`, `wallAt`, `moveWall`, `moveRoom`, `slideOpening`, `applyRoomTheme` (testées) |
| Outils | Pièce (tracer), Ouverture (type et largeur, clic sur un mur), Choisir (pièce, mur ou ouverture ; glisser) |
| Vue | Cadrage automatique à l’ouverture seulement : pas de zoom ni de déplacement |
| Retours | Aperçu vert/rouge du tracé, cotes du tracé, problèmes en liste |
| Manques | Annuler, raccourcis, poignées, aimantation aux autres pièces, cotes permanentes, sélection multiple, copier/coller, niveaux, liaisons verticales, plein écran, liste accessible des éléments |

Problèmes d’usage observés :
- L’ouverture se pose à la position du clic, calée sur la grille, mais on ne voit sa largeur qu’après le clic.
- Un mur droit se choisit d’un bout à l’autre : c’est utile pour un couloir, mais on ne peut pas déplacer un seul tronçon (le mur d’un bureau sans celui du voisin).
- Sur un grand plan, sans zoom, les murs font quelques pixels et deviennent difficiles à attraper.
- Une erreur (un chevauchement, par exemple) n’est signalée que dans la liste, sans repère sur le plan.

## 2. Principes

1. **Les opérations sont pures, la fenêtre ne fait que les appeler.** Chaque geste devient une fonction `plan → plan` testée (`content/floor-plan*.ts`). La fenêtre gère l’état du geste, l’aperçu et l’historique, jamais la géométrie.
2. **Toujours un aperçu avant de valider** : ce qui va changer est dessiné en couleur (vert si valide, rouge sinon) avec la raison au survol. Relâcher applique, Échap annule le geste.
3. **Toujours valide après validation** : un geste qui rendrait le plan invalide est soit corrigé, soit refusé avec la raison. Exemples de correction : la pièce s’arrête au bord de sa voisine, la largeur est ramenée au minimum de 1 m. La liste des problèmes ne sert qu’aux plans importés ou anciens.
4. **Aimanter plutôt que demander la précision** : à la grille, aux bords et aux coins des autres pièces, aux axes des ouvertures. Maj désactive l’aimantation, et la saisie numérique reste disponible.
5. **Tout au clavier aussi** : chaque outil a une touche, chaque sélection se règle dans l’inspecteur, et une liste des éléments double le dessin (accessibilité, tests).
6. **Économe** : le plan se redessine sur un événement et pas à chaque image ; aucune dépendance ajoutée (canvas 2D).

## 3. Disposition de la fenêtre

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Plan d’étage — Nom de la salle        [Niveau −1][Niveau 0][+1] [+]   [⛶] [×]│
├────┬───────────────────────────────────────────────────────┬─────────────────┤
│ V  │                                                       │ Inspecteur      │
│ R  │        plan (grille, pièces, murs, ouvertures,        │ (sélection)     │
│ O  │        cotes, filigrane du niveau du dessous)         │                 │
│ W  │                                                       │ Éléments        │
│ L  │                                                       │ (liste)         │
│ M  │                                         [−][100 %][+] │                 │
├────┴───────────────────────────────────────────────────────┴─────────────────┤
│ ↶ ↷ · Grille 50 cm · Aimants ✓ · 8 pièces · 56/110 · ⚠ 0     [Créer][Appliquer]│
└──────────────────────────────────────────────────────────────────────────────┘
```

- Barre d’outils verticale à gauche (icônes, raccourcis en info-bulle). Les options de l’outil actif s’affichent dans une petite barre au-dessus du plan : type et largeur d’ouverture, modèle de pièce.
- Le pied montre l’état (annuler, grille, aimants, budget, nombre de problèmes) et les actions finales.
- Plein écran (⛶) recommandé pour les grands plans. La fenêtre reste utilisable à 1280 × 720.

## 4. Navigation dans le plan

| Besoin | Geste | Détail |
|---|---|---|
| Zoom | Molette, ou boutons − / + | Centré sur le pointeur, de 5 à 400 px/m |
| Déplacer la vue | Espace + glisser, clic du milieu ou clic droit glissé | Le curseur devient une main |
| Tout voir | Touche F, bouton « Tout voir » | Cadre le niveau actif avec une marge de 1 m |
| Voir la sélection | Maj+F | |
| Échelle | Règle en bas à gauche (1 m, 5 m, 10 m selon le zoom) | |
| Coordonnées | Pied de la fenêtre : x, z du pointeur | Utile pour saisir |

Seuils de lisibilité : sous 20 px/m, les noms des pièces se réduisent à leur initiale et les cotes se masquent. Les murs gardent au moins 3 px d’épaisseur à l’écran pour rester attrapables.

## 5. Sélection

- **Cibles, par priorité sous le pointeur** : poignée, ouverture, tronçon de mur, pièce. La cible survolée est mise en surbrillance avant le clic.
- **Tronçon ou mur entier** : un clic choisit le **tronçon** (entre deux jonctions). Un double-clic, ou Alt+clic, étend au **mur droit entier** (comportement actuel).
- **Sélection multiple** : Maj+clic ajoute ou retire, et un rectangle tracé dans le vide choisit les pièces entièrement dedans. Une sélection multiple se déplace, se supprime, se copie et reçoit un thème.
- **Échap** désélectionne. **Tab** passe à l’élément suivant de la liste, ce qui permet de parcourir le plan au clavier.

## 6. Outils

Chaque outil est une petite machine à états (repos → survol → geste → aperçu → valider ou annuler), dans un module à part. Raccourcis entre crochets.

### Choisir et déplacer [V]
- Glisser une pièce la déplace avec ses ouvertures. Elle s’aimante aux bords et aux coins des autres pièces et s’arrête au contact au lieu de chevaucher.
- Glisser un tronçon ou un mur le déplace perpendiculairement. Les pièces des deux côtés suivent, sans passer sous 1 m, et les ouvertures restent dessus.
- Glisser une ouverture la fait coulisser le long de son mur, avec ses cotes aux deux angles. Elle reste à une épaisseur de mur des angles.
- Les flèches décalent d’un pas de grille, Maj+flèches de 10 pas.
- Ctrl+D duplique la sélection à côté. Ctrl+C / Ctrl+V copient et collent, entre niveaux aussi.

### Poignées (outil Choisir, sur une pièce sélectionnée)
- Des carrés sur les quatre bords et les quatre coins redimensionnent la pièce.
- **Bord libre** : seule la pièce change. **Bord partagé** : demander, ou Ctrl inverse le choix entre « déplacer le mur partagé » (la voisine suit) et « détacher » (la pièce rentre seule, un vide apparaît).
- Les cotes de la pièce s’affichent pendant le geste.

### Pièce [R]
- Glisser un rectangle. L’aperçu est rouge s’il chevauche une pièce, et la pièce peut être ajustée automatiquement à l’espace libre (option « Remplir l’espace libre »).
- **Clic seul dans un espace fermé par d’autres pièces** : une pièce le remplit (combler un couloir).
- **Maj+glisser sur une pièce existante** : ajoute un rectangle à cette pièce (forme en L, T ou U, lot PL-3).
- Le modèle de la nouvelle pièce se choisit dans la barre d’options : thème, ou « comme la pièce choisie ».

### Diviser [S]
- Tracer un trait d’un mur à l’autre à travers une pièce : elle devient deux pièces. La seconde est nommée « … (2) » avec le même thème. Le trait s’aimante à la grille et aux ouvertures d’en face.
- **Fusionner** (bouton de l’inspecteur, sélection de deux pièces voisines) : le mur entre elles disparaît, ainsi que ses ouvertures.

### Ouverture [O]
- Le type et la largeur se règlent dans la barre d’options, avec des préréglages : 0,9 / 1,2 / 1,6 / 2 m.
- Au survol d’un mur, le **fantôme** de l’ouverture suit le pointeur, à la bonne largeur et calé, en vert s’il est posable. En rouge, il donne la raison : angle trop proche, extérieur, chevauchement.
- Le clic pose l’ouverture. Glisser le long du mur au moment du clic règle sa largeur directement (les deux bords suivent le pointeur).
- Les touches 1 à 5 changent le type pendant l’outil.

### Mur [W] (lot PL-7)
- Clic sur un tronçon : son épaisseur, son type (plein, bas, garde-corps) et la finition de chacun de ses côtés.
- Glisser d’un coin à l’autre trace une **cloison** dans une pièce, ce qui revient à la diviser (l’outil Diviser sous un autre geste).

### Liaison verticale [L] (lot PL-6)
- Tracer l’emprise (escalier, rampe, ascenseur, trappe). La direction se règle avec les flèches.
- Elle s’affiche sur les deux niveaux concernés, en plein sur le niveau de départ et en contour sur l’autre. La trémie est réservée automatiquement.
- Le contrôle de pente, de tête et de palier est fait en direct.

### Mesurer [M]
- Clic, clic : distance et cotes horizontale et verticale. Rien n’est modifié.

### Pipette et pinceau de finitions [I] / [B]
- La pipette prend le thème ou les finitions d’une pièce. Le pinceau les applique d’un clic aux pièces cliquées, ce qui permet d’habiller un étage vite.

## 7. Cotes et retours visuels

- **Cotes permanentes** (à masquer avec une case) : largeur et profondeur de chaque pièce. Pour la sélection : distances d’une ouverture aux angles, longueur d’un mur.
- **Pendant un geste** : la cote change en direct. Une saisie au clavier pendant le geste (« 3.5 ⏎ ») fixe la valeur exacte, comme dans un logiciel de CAO.
- **Guides d’alignement** : traits fins quand un bord s’aligne avec celui d’une autre pièce, ou quand une ouverture s’aligne avec une ouverture d’en face.
- **Problèmes sur le plan** : la pièce ou l’ouverture fautive est hachurée en rouge. Un clic sur un problème de la liste la sélectionne et la cadre.
- **Budget** : la jauge passe à l’orange à 90 éléments et au rouge à 110, avec le détail par niveau.

## 8. Historique et sûreté

- Annuler et Rétablir (Ctrl+Z, Ctrl+Y) dans la fenêtre, sur 100 pas. Un geste vaut un pas, l’aperçu n’en est pas un.
- **Brouillon** : la fenêtre travaille sur une copie, et « Fermer » avec des changements non appliqués demande confirmation. Le brouillon de la salle est gardé localement par le navigateur, ce qui ne sert qu’au confort : rien ne casse sans stockage.
- « Appliquer à la salle en cours » donne un seul pas d’annulation dans l’éditeur 3D (c’est déjà le cas).

## 9. Niveaux (lot PL-5)

- Onglets de niveaux en haut. Le niveau du dessous apparaît en filigrane pour superposer les cages et les murs porteurs.
- Ajouter un niveau au-dessus ou en dessous, en copiant ou non les murs extérieurs du niveau actif. On le renomme, on change son altitude et sa hauteur.
- Les liaisons verticales sont visibles sur les deux niveaux. Supprimer un niveau qui en porte demande confirmation.

## 10. Architecture proposée

| Module | Rôle | Testé par |
|---|---|---|
| `content/floor-plan.ts` | Modèle, génération, validation | Vitest (existant) |
| `content/floor-plan-ops.ts` | Opérations pures : redimensionner un bord, diviser, fusionner, dupliquer, coller, aimanter (`snapPoint`, `snapRect`), ajuster à l’espace libre | Vitest |
| `apps/plan/view.ts` | Transformation plan ↔ écran, zoom, déplacement, cadrage | Vitest (pur) |
| `apps/plan/render.ts` | Dessin canvas : grille, pièces, murs, ouvertures, cotes, guides, aperçus | e2e (captures) |
| `apps/plan/tools/*.ts` | Un module par outil (machine à états : survol, geste, aperçu, valider) | Vitest (états purs) + e2e |
| `apps/plan/history.ts` | Annuler, rétablir, brouillon | Vitest |
| `apps/floor-plan-dialog.ts` | Assemblage : barre, inspecteur, liste, pied | e2e |

Le découpage évite que la fenêtre actuelle (544 lignes) devienne un monolithe (règle AGENTS). Les tests purs couvrent la géométrie ; les e2e couvrent les gestes à la souris et au clavier.

## 11. Lots affinés

| Lot | Contenu | Critères |
|---|---|---|
| PL-2a | Découpage des modules (vue, rendu, outils, historique) sans changement visible ; zoom, déplacement, Tout voir ; Annuler/Rétablir ; raccourcis V/R/O/Échap/Suppr | Tests purs de la vue et de l’historique ; e2e inchangés plus zoom et annulation |
| PL-2b | Survol et fantôme d’ouverture ; aimantation aux pièces ; poignées de pièce ; tronçon ou mur entier ; flèches | Tests de `snap*`, de `resizeEdge`, de `moveSegment` ; e2e de poignée et de fantôme |
| PL-2c | Cotes permanentes et en direct, saisie au clavier pendant un geste, guides, problèmes sur le plan, problème → sélection | e2e (problème cliqué → sélection, cote saisie) |
| PL-2d | Sélection multiple, rectangle, dupliquer, copier/coller ; pipette et pinceau ; liste des éléments | Tests des opérations ; e2e au clavier seul |
| PL-3 | Pièces composées, Diviser, Fusionner, Remplir l’espace | Tests de génération sans mur interne |
| PL-5 / PL-6 | Niveaux, filigrane ; liaisons verticales | Voir docs/23 |

Ordre recommandé : PL-2a (base saine), PL-2b (le plus grand gain de confort), PL-2c, PL-2d, puis PL-3, PL-5, PL-6.

## 12. Hors périmètre, et pourquoi

- **Murs en biais et pièces courbes** : les collisions sont des boîtes alignées sur les axes. Il faut attendre les boîtes orientées (S6).
- **Import d’un plan dessiné (image de fond à calquer)** : utile, mais demande une image de référence à l’échelle. Prévu comme option du lot PL-2c si le besoin est confirmé (aucune dépendance ajoutée : une image dessinée sous la grille).
- **Édition du plan directement dans la vue 3D** : la vue 3D règle l’apparence et le contenu, la forme reste dans le plan. Les responsabilités restent séparées.
