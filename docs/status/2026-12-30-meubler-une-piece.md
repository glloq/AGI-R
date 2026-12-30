# MEUBLER-1 : meubler une pièce par thème

- Fait : outil Pièces, partie « Meubler » de la pièce choisie : Bureau, Autre tirage, Retirer ces meubles (docs/241, ADR 0313).
- Tests : `tests/furnish-room.test.ts` (4 tailles de pièce, 12 tirages chacune ; 40 tirages tous différents ; pièces de Complexe déjà occupées), `tests/e2e/construire-meubler.spec.ts`.
- Mesuré : 4 à 30 ms par tirage ; 13 à 18 objets pour 9 m², environ 75 pour 48 m², 100 au plus.
- Jeu : rien de plus à charger.
- Suite possible : d'autres thèmes (une entrée de données chacun), adosser aux murs intérieurs.
