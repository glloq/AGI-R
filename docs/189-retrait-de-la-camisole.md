# 189 — Retrait de la camisole (SORTIE-4)

Demande de greg (2026-12-20, reprise le 2026-12-25, relancée le 2026-12-27) : la scène où un bras ôte la camisole de R-01, avec un premier essai raté. Elle servira entre les niveaux 3 et 5. Elle ne revient ni dans Complexe ni dans le niveau 1.

## La voir

- Lab, « Charger », « Retrait de la camisole », ou `/AGI-R/Lab/camisole`.
- Avancer tout droit sur le plateau. « Recommencer » la rejoue.

## Ce qui se passe (18 s)

| Instant | Scène |
| --- | --- |
| 0 à 2 s | Deux cales sortent du plateau et tiennent les chenilles ; R-01 est ramené au milieu, le plateau monte. |
| 2 à 4 s | Le plateau tourne R-01 dos au bras, qui se réveille et vient au-dessus. R-01 le suit des yeux. |
| 6 s | Premier essai : la camisole s'étire de 11 cm, échappe à la pince et revient d'un coup. Le bras regarde sa pince vide. |
| 10,2 s | Second essai, plus fort : elle vient d'un coup vers l'arrière. |
| 11 à 13,6 s | Le bras la retourne, montre le dos marqué TRAINEE, la fait pivoter. |
| 14,6 s | Il la jette dans le chariot à linge ; elle se pose à plat sur le linge. |
| 15,4 à 18 s | R-01 sort ses bras, le plateau redescend et le tourne vers la pièce, les cales rentrent. |

## Ce qui a changé par rapport à SORTIE-3 (docs/123)

- **Pince à la taille de la camisole** : `public/robot/agi-r-bras-pince.glb`, tiré du bras de l'atelier par `tools/robot-arm/make-grabber.mjs`. Outil qui tourne, deux mâchoires qui glissent.
- **Camisole souple** : seule la partie tirée s'étire, les pointes restent sur les bras. Tenue, elle se balance. Lâchée, elle garde son élan, puis se pose à plat (`src/rendering/robot-jacket.ts`, chargé seulement pour un stagiaire).
- **Articulations décalées** : la base part, puis l'épaule, le coude et le poignet. Tant que la pince tient le tissu, elle le suit exactement (`src/content/jacket.ts`, nombres communs au dessin et à la carte).
- **R-01 réagit** : trois gestes, faits avec les canaux d'Animer.

## Pour l'auteur, dans Animer et Orchestrer

- « Camisole lâchée » : hauteur où elle se pose (0 : elle tombe et disparaît, comme avant).
- « Bras » : sortir ou ranger les bras de R-01.
- « Porté par ce qui le tourne » : case pour le ramener au milieu.
- **Correction** : deux actions de R-01 posées au même instant jouent toutes les deux. Avant, la seconde était perdue sans rien dire.

## Reprendre la scène ailleurs

Tout part de `SPOT` (milieu du plateau), `FOOT` (pied du bras) et `CART_AT` (chariot) dans `src/content/maps/camisole.ts`. Le calcul du bras refuse une pose hors de portée.
