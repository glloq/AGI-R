# Vue du robot, tête orientable, saut chargé et projection réglable

Conception et état du 2026-12-01. Décision structurante : [ADR 0025](adr/0025-visee-de-la-tete-dans-le-monde.md).

## 1. Saut chargé (livré)

| Geste | Effet |
|---|---|
| Appui court sur Espace (moins d’un quart de seconde) | Le saut simple : environ 35 cm, R‑01 monte sur une plateforme de 40 cm |
| Espace maintenu | La charge monte de 0 à 1 en 2 s, sans rien afficher (greg, 2026-12-26) : seule la coque se baisse |
| Espace relâché | Le saut, de 35 cm (charge 0) à 45 cm (charge 1) : R‑01 (38 cm) monte alors sur 50 cm. La charge monte vite au début (la moitié en moins d’une seconde) et finit en 2 s |

- **Animation** : pendant la charge, la coque descend contre les chenilles en un tiers de seconde (3,5 cm), puis se balance de gauche à droite, de plus en plus fort.
- **Règles** : on ne saute que depuis le sol. La hauteur s’arrête sous ce qui est au-dessus de la tête, testée tous les 4 cm. En montant, un plafond arrête le saut et le robot retombe.
- **Rejeu** : l’action `jump` porte sa puissance (`power`, 0 à 1, deux décimales). La charge est comptée en pas de simulation, pas en temps d’écran : un rejeu redonne le même saut.
- **Limite** : le modèle GLB détaillé (facultatif) ne s’accroupit pas encore ; le modèle low poly par défaut, si.

## 2. Tête orientable sur trois axes (livré)

| Axe | Limites | Commandes |
|---|---|---|
| Lacet (tourner) | ±90° | vue robot : glisser, `"` et `'` ; vue 3e personne : la tête suit la caméra |
| Tangage (haut, bas) | ±45° | vue robot : glisser ; vue 3e personne : la tête lève les yeux quand la caméra regarde en l’air |
| Roulis (pencher) | ±45° | boutons à gauche du cadre, touches C et V, par pas de 9° ; bouton du milieu : redresser |

- **Un seul axe** : la caméra de la vue robot, la lampe frontale et le projecteur partagent la même visée (`runtime/head-sight.ts`). La lampe est à 8 cm devant l’œil sur cet axe ; son cône passe de 25,7° à 30° de demi-angle pour éclairer encore le sol à 60 cm quand la tête regarde droit devant.
- **Dans le monde** : la visée fait partie de l’état du robot (action `aim`, instantané). Les marquages révélés par la lampe et les capteurs de lumière suivent donc la tête.
- **Pencher la tête** : l’image de la vue robot penche, la photo aussi, et la diapositive du projecteur tourne avec elle.

- **Tête repliée (compact)** : l’œil est à 17 cm devant le centre de R‑01, donc jusqu’à 3 cm d’une paroi touchée. La caméra dessine à partir de 1,5 cm (`FOLDED_NEAR`), la lampe est à 2 cm devant l’œil, et la tête descend et s’incline avec la pente sous elle (`World.headDip`, `World.headTilt`) : dans un conduit, l’œil et la lampe restent toujours sous le toit (`tests/duct-camera.test.ts`, 2026-12-23).

## 3. Caméra en vue 3e personne (livré)

- La caméra reste à moins de 90° de chaque côté de l’arrière du robot, et la tête la suit.
- En passant en vue robot, le robot regarde là où regardait la caméra. En revenant, la caméra se place derrière la tête.
- **Transition** : la caméra glisse en 0,45 s d’une vue à l’autre. Le corps du robot disparaît à la fin de la transition en entrant, et réapparaît dès le début en sortant. Une photo demandée pendant la transition attend la fin du glissement.

## 4. Commandes de la vue robot (livré)

```text
┌─────────────────────────────────────────────────────────────┐
│                                       [photo gardée]        │
│                                    [dernière photo]  ←clic : la projeter
│                                          [Garder]  (disquette mémoire photo)
│        ┌─────── cadre photo ───────┐                        │
│  [↺]   │                           │   ( anneau de zoom )   │
│  [—]   │             +             │   (   obturateur   )   │
│  [↻]   │                           │   [ Projecteur ]       │
│   0°   └───────────────────────────┘   [trapèze, miroirs]   │
└─────────────────────────────────────────────────────────────┘
```

- **Obturateur** (E) entouré d’un **anneau de zoom** : glisser sur l’anneau, la molette ou les flèches. L’objectif va de 65° (large) à 12° (serré).
- **Projecteur** (P) : allume ou éteint la projection de la photo choisie.
- **Deux emplacements photo**, en haut à droite, dans les deux vues :
  - la dernière photo ;
  - derrière elle, décalée à droite et vers le bas, la photo gardée.
  
  Un clic sur l’une la fait projeter. Chacune garde son rapport de projection 1:1, celui du moment où elle a été prise.
- **Disquette mémoire photo** (rouge, type `photo`, schéma v10) : tant que le robot la porte, « Garder » copie la dernière photo dans l’emplacement gardé. Dans la campagne, cette photo est enregistrée avec la visite (sauvegarde v2, champ `photoMemory`). La salle « Secret visuel en deux images » en propose une derrière le robot.

## 5. Réglages de la projection (livré, première version)

Pour la cryptographie visuelle, une image prise sous un angle doit parfois être corrigée pour se superposer à l’écran B. Sous le bouton Projecteur, quand il est allumé :

| Icône | Réglage | Pas, limites |
|---|---|---|
| Trapèze gauche, droite | Le côté gauche ou droit plus haut que l’autre | 5 %, ±40 % |
| Trapèze haut, bas | Le haut ou le bas plus large | 5 %, ±40 % |
| Miroirs | Gauche-droite, haut-bas | — |
| Retour | Image d’origine | — |

Les autres réglages existent déjà :
- **Taille** : le rapport de projection, avec Page↑ et Page↓ ;
- **Rotation** : pencher la tête ;
- **Position** : viser.

- **Calcul** : la diapositive est redessinée seulement quand un réglage change. Elle est découpée en une grille de 8 × 8 cases, chacune en deux triangles affines sur un canvas 2D. Il n’y a ni passe WebGL en plus ni coût par image.
- **Ce que vérifie le jeu** : l’auto-alignement (`match.snap`) cale toujours exactement la photo sur l’écran, sans ces corrections. Une énigme sans auto-alignement se lit à l’œil : le joueur ajuste jusqu’à voir le chiffre, puis le saisit au terminal. Les corrections ne changent pas le code lu par un lecteur de photo.
- **Pistes** : correction de perspective exacte (homographie au lieu de la grille), réglages mémorisés avec la photo gardée, aide « caler sur l’écran visé » qui calcule le trapèze depuis l’angle de vue.

## 6. Tests

- **Vitest** :
  - saut chargé (puissance, hauteur, poutre, caisse de 40 cm) ;
  - visée (axes, roulis, lampe sur l’axe, limites, instantané) ;
  - trapèze (coins, centre fixe).
- **e2e `robot-view.spec.ts`** :
  - vue robot complète : disquette rouge ramassée, zoom à l’anneau, tête penchée puis redressée, photo, « Garder », seconde photo, choix de la photo gardée, projecteur, corrections puis retour ;
  - saut court puis saut chargé de 2 s (plus de 30 cm).
