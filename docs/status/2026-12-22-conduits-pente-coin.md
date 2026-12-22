# Conduit en pente qui tourne : R-01 ne se coince plus au coin (2026-12-22)

Retour de greg (2026-12-22, 3 h 20) : « en test jeu dans conduits qui monte, ça bloque le robot au
changement d'angle ».

## Cause

Une pente continue (`incline`) commençait à une demi-largeur de conduit du point. Quand ce point est
un coin, le carré du coin garde le toit plat de l'autre côté : le toit relevé avant le pied de la
pente (`SLOPE_LEAD`, 40 cm) tombait dans ce carré et n'était pas posé. R-01 replié, l'arrière encore
sous le toit plat, s'y coinçait en montant comme en descendant.

## Correctif

`sideClimb` : quand le bas d'une pente est à un coin, elle commence `SLOPE_LEAD` plus loin. Le toit
se relève sur cette longueur, sur le côté lui-même. En ligne droite et en haut de pente, rien ne
change (Complexe : `conduit-chute` est droit, inchangé).

## Tests

- Reproduit avec R-01 conduit comme un joueur (`World.drive`, adhérence comprise) : 9 cas sur 26
  bloqués avant, 26 sur 26 passent après (`tests/duct-slope-corner.test.ts` : pentes douces et
  raides, coin avant/après, en hauteur, deux pentes de part et d'autre d'un coin, aller et retour,
  conduits de 45 et 34 cm).
- Complexe : `conduit-chute` monté puis redescendu au volant, sans blocage (vérifié à part).
- En entier : typecheck, lint, unitaires (4876). e2e : `conduits-refonte`, `conduits-trace-3d`.
