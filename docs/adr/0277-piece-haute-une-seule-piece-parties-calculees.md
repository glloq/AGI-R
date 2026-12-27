# ADR 0277 · Une pièce haute reste une seule pièce, une pièce surélevée a sa hauteur de pose

Date : 2026-12-27. Lot PIECES-23, docs/205.

## Contexte

greg veut des pièces sur lesquelles donnent deux ou trois étages, et des pièces posées en hauteur sans étage vide. On pouvait empiler des pièces sans sol, une par étage : trois objets à garder alignés pour un seul volume.

## Décision

1. Une pièce haute est une seule pièce du document, avec sa hauteur. Ses parties aux étages traversés sont calculées et présentes dans le plan de chaque étage : murs, portes, vérifications et sélection y voient une voisine ordinaire. Elles ne sont jamais enregistrées.
2. « Monte jusqu'à » fixe la hauteur des étages traversés à leur valeur du moment : les étages du dessus ne bougent pas quand la pièce change.
3. La hauteur de pose est un champ à part (`elevation`), pas une extension du sol surélevé (`raise`) : le sol surélevé remplit le dessous et amène des marches, la pose laisse le vide et un mur plein sous l'ouverture.

## Écarté

- Un étage partiel ou des étages à hauteurs différentes par zone : tout le plan (escaliers, ascenseurs, conduits) suppose un sol par étage.
- Autoriser une ouverture à cheval sur deux étages : aucun besoin exprimé, et chaque mur appartient à un étage.
