# 189 — Retrait de la camisole (SORTIE-4 à SORTIE-6)

Demande de greg (2026-12-20, reprise le 2026-12-25, relancée le 2026-12-27) : la scène où un bras ôte la camisole de R-01, avec un premier essai raté. Elle servira entre les niveaux 3 et 5. Elle ne revient ni dans Complexe ni dans le niveau 1.

## La voir

- Lab, « Charger », « Retrait de la camisole », ou `/AGI-R/Lab/camisole`.
- Avancer tout droit sur le plateau. « Recommencer » la rejoue.

## Ce qui se passe (22 s)

| Instant | Scène |
| --- | --- |
| 0 à 2 s | Deux cales sortent du plateau et tiennent les chenilles ; R-01 est ramené au milieu, le plateau monte. |
| 2 à 4 s | Le plateau tourne R-01 dos au bras, qui se réveille et vient au-dessus. R-01 le suit des yeux. |
| 6 s | Premier essai : la camisole s'étire de 11 cm, échappe à la pince et revient d'un coup. Le bras regarde sa pince vide. |
| 10,2 à 11,4 s | Second essai, à fond : trois à-coups, elle s'étire de 24 cm en tremblant, R-01 bascule en arrière. Elle cède d'un coup, ses pointes la rattrapent et rebondissent. |
| 11,5 à 14,4 s | Le bras la retourne, montre le dos marqué TRAINEE, la fait pivoter. |
| 15 à 17,4 s | Face à la poubelle, il la fait rebondir deux fois, se ramasse, lance bras tendu et garde le poignet cassé. |
| 18,6 s | Après deux tours en l'air, elle tombe dans la poubelle, qui bascule. Le bras hoche la tête et claque des mâchoires. |
| 19 à 22 s | R-01 garde ses bras rangés, le plateau redescend et le tourne vers la pièce, les cales rentrent. |

## Ce qui a changé par rapport à SORTIE-3 (docs/123)

- **Pince à la taille de la camisole** : `public/robot/agi-r-bras-pince.glb`, tiré du bras de l'atelier par `tools/robot-arm/make-grabber.mjs`. Outil qui tourne, deux mâchoires qui glissent.
- **Camisole souple** : seule la partie tirée s'étire, les pointes restent sur les bras. Tenue, elle se balance. Lâchée, elle garde son élan, puis se pose à plat (`src/rendering/robot-jacket.ts`, chargé seulement pour un stagiaire).
- **Articulations décalées** : la base part, puis l'épaule, le coude et le poignet. Tant que la pince tient le tissu, elle le suit exactement (`src/content/jacket.ts`, nombres communs au dessin et à la carte).
- **R-01 réagit** : trois gestes, faits avec les canaux d'Animer.

## Pour l'auteur, dans Animer et Orchestrer

- « Camisole lâchée » : hauteur où elle se pose (0 : elle tombe et disparaît, comme avant).
- « Camisole tirée » : case « Tirée à fond » (SORTIE-5). Mettre « Camisole prise » 1,25 s après : c'est là qu'elle est le plus étirée.
- « Camisole tirée » : « Tirée par » une pièce (SORTIE-6). Le tissu suit exactement cette pièce, même si R-01 bascule.
- Réglages du robot, sous « Robot stagiaire » : « Sort les bras une fois la camisole retirée » (SORTIE-6). Décoché par défaut : le joueur les sort avec R.
- « Camisole lâchée » : « Lancée dans » un objet (SORTIE-5). Elle part d'où elle est, monte 85 cm plus haut et finit debout dans l'objet, à la hauteur choisie (0 : au fond).
- « Bras » : sortir ou ranger les bras de R-01.
- « Porté par ce qui le tourne » : case pour le ramener au milieu.
- **Correction** : deux actions de R-01 posées au même instant jouent toutes les deux. Avant, la seconde était perdue sans rien dire.

## Reprendre la scène ailleurs

Tout part de `SPOT` (milieu du plateau), `FOOT` (pied du bras) et `BIN_AT` (poubelle) dans `src/content/maps/camisole.ts`. Le calcul du bras refuse une pose hors de portée.
