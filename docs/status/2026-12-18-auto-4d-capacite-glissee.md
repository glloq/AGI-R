# AUTO-4d — glisser une capacité dans le graphe (docs/97)

Date : 2026-12-18. Fil « Améliorer l'onglet Automatiser ».

## Fait
- Les puces de l'onglet « Capacités » (ce que l'objet signale, sait faire, et « Toujours disponibles ») se glissent dans le « Graphe » : la réaction pré-remplie est créée et sa fiche s'ouvre à droite (comme le clic, qui reste).
- Le graphe s'entoure de pointillés turquoise pendant le survol.

## Tests
- tests/e2e/automatiser-graphe-fils.spec.ts (2e test) ; automatiser-capacites inchangé et vert.
