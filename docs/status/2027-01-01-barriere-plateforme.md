# 2027-01-01 · Barrière de la plateforme, à l'étage de ZIA

Branche `claude/project-thread-3fyary`, point 23 de la liste de greg (« la barrière de l'ascenseur est sans collisions »).

## Cause

La « barrière » jaune et noire devant la plateforme était une bande peinte (`bande-danger`), tracée sur un mur. Le balcon a ensuite été ouvert à cet endroit : la bande restait en l'air, et R-01 passait au travers et tombait de 3 m.

## Ce qui change dans les niveaux

- Complexe : la bande peinte est retirée. À sa place, une lisse solide (`porteur-barriere`), porte palière de la plateforme : elle se lève quand la plateforme attend à l'étage et se rabaisse quand elle repart. Le robot porteur passe comme avant.
- Le lien se voit sur la plateforme, réglage « Arrêts ».

## Schéma

Rien.

## Tests

`complexe-barriere-plateforme` (trois postures, baissée, levée, rabaissée), `complexe-robot-porteur`.
