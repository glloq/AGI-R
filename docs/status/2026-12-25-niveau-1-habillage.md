# Niveau 1, habillage (2026-12-25)

Demande de greg : « chercher à mieux habiller le niveau 1 ». Détail par pièce : `docs/183-niveau-01-recrutement.md`, « L'habillage ».

- Décor : `src/content/maps/niveau-1/06-habillage.ts` et `surfaces.ts` ; matières des sols et des murs dans `commun.ts`.
- Moteur : un texte ou une flèche peints au sol ou au plafond suivent maintenant le quart de tour de leur objet
  (`rendering/surfaces/decal.ts`). Avant, tous se lisaient vers le nord : les flèches du parcours du test 2 ne montraient pas le bon côté.
- Coût, vue par vue (dessins / triangles, avant puis après) : départ 124 / 36 900 puis 160 / 43 800 ; fête depuis la scène 125 / 38 900 puis
  83 / 40 000 ; test 3 à l'entrée 118 / 36 600 puis 87 / 19 400. Mesuré en rendu logiciel : la fluidité sur le PC de greg reste à confirmer.
- Le trajet complet du niveau est rejoué par `tests/niveau-1.test.ts`.
