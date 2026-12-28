# 122 — Conduit à tapis roulant, virage relevé (TAPIS-37)

Note 37 du plan global de greg (2026-12-16) : « conduit à tapis roulant qui monte, descend et tourne
avec un virage relevé ». Reportée jusqu'à la refonte des conduits (docs/110, docs/117) ; lancée le
2026-12-20 (greg : « 37 ok »).

## 1. Ce que voit l'auteur

- **Outils › Conduits**, un conduit choisi : ligne **Tapis roulant**, juste sous « Montées en pente
  continue » : aucun, ou *vers l'arrivée* / *vers le départ*, lent (0,5 m/s), normal (0,8) ou rapide (1,4).
- Le tapis couvre tout le fond : il monte et descend avec les pentes du conduit, et ses virages sont
  relevés. Retirer le tapis (« aucun ») rend le conduit d'avant.

## 2. Données

- Champ facultatif **`floorPlan.ducts[].belt`** : vitesse en m/s, signe = sens
  (positif du premier point vers le dernier). Pas de montée de schéma (règle du dépôt, docs/80).
- Rien d'autre n'est stocké : tout est reconstruit par `ductEntities` à chaque application du plan.

## 3. Ce que le plan construit (`src/content/duct-belt.ts`)

| Partie | Entité | Coût |
| --- | --- | --- |
| Chaque plat d'un côté | convoyeur fin (12 ou 16 mm), solide, sur le fond | 1 boîte + 1 quad de chevrons |
| Chaque pente | la rampe ou les marches du conduit deviennent le convoyeur (aucune entité de plus) | 1 quad |
| Chaque coin | les deux tapis couvrent le carré du coin (R-01 y est porté vers l'angle extérieur puis repart) ; leurs dessus diffèrent de 4 mm, les chevrons ne scintillent pas | — |
| Virage relevé | deux petites rampes (20 cm, +5 cm vers le mur) sur la **moitié extérieure** du coin : contre le mur d'en face et contre le mur extérieur | 2 rampes du kit par coin |

Le moteur ne change pas : convoyeurs et rampes existent déjà (PF-6, ES-5). Le relevé reste sur la
moitié extérieure pour que R-01, en haut d'une pente qui finit au coin, soit déjà sur le tapis plat
avant de toucher le relevé (sinon la hauteur du relevé le sortait de la fenêtre « porté » de la rampe).

## 4. Vérifié

- `tests/duct-belt.test.ts` : entités, sens inversé, R-01 replié porté **sans commande** au fond
  d'un conduit en L qui monte de 50 cm : il monte, prend le virage, file jusqu'au bout fermé ; et
  l'inverse le ramène à la bouche.
- `tests/e2e/conduit-tapis.spec.ts` : la fiche pose et retire le tapis dans le Lab.
- En jeu (capture `conduit-tapis/virage-releve-vue-robot.png`) : R-01 porté le long de l'angle
  extérieur, puis sur le côté suivant.

## 5. Limites et suites

- Depuis [docs/223](223-tapis-courbes-et-releves.md), « Virages du tapis » propose aussi des courbes, à plat ou relevées ; ce qui suit et précède décrit « à angle droit ».
- **TAPIS-37b** : R-01 pivote avec le tapis. Son cap suit le changement de sens du tapis qui le
  porte (`World.turnWithBelt`) : 45° puis 90° dans un coin, jamais un demi-tour (un tapis inversé
  ne le fait pas tourner). Vaut pour tous les tapis à coins, ceux des conduits et ceux de Plateformes.
- Complexe n'a pas de tapis en conduit : la carte est à 100 % du budget « PC modeste ». Pour tester :
  Complexe, Outils › Conduits, choisir « conduit-chute » (étage de ZIA, il monte de 40 cm) et mettre
  « Tapis roulant : vers l'arrivée » ; pour le virage, tracer un conduit à coin n'importe où.
- Un tapis par conduit ; pas d'entrée « marche/arrêt » proposée dans Orchestrer pour l'instant
  (les convoyeurs ont déjà l'entrée `on`, à exposer plus tard).
