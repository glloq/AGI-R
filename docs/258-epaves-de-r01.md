# Épaves de R-01

Lot EPAVES-1 (2027-01-02, demande de greg). Les vieux robots du décor sont maintenant des R-01 hors service, tirés des modèles de greg ([tools/r01-epaves](../tools/r01-epaves/README.md)). Décision : [ADR 0335](adr/0335-epaves-dans-le-kit.md).

## Où les trouver

Catalogue › Décor › Robotique, en deux objets à variantes. « épave », « vieux robot » ou « cassé » les trouvent aussi.

| Objet | Identifiant | Triangles |
| --- | --- | --- |
| Carcasse décapitée | `wreck-headless` | 1995 |
| Carcasse éventrée | `old-robot` (remplace l'ancienne carcasse) | 1999 |
| Carcasse renversée | `wreck-tipped` | 1987 |
| Carcasse écrasée | `wreck-crushed` | 1990 |
| Carcasse retournée sur le dos | `wreck-overturned` | 1991 |
| Carcasse sans chenille | `wreck-trackless` | 1999 |
| Carcasse calcinée | `wreck-burnt` | 1992 |
| Carcasse rouillée | `wreck-rusted` | 1985 |
| Carcasse coupée en deux | `wreck-halved` | 1992 |
| Carcasse au vérin bloqué | `wreck-raised` | 1984 |
| Carcasse au capot ouvert | `wreck-opened` | 2000 |
| Carcasse au flanc défoncé | `wreck-side-hit` | 1990 |
| Carcasse à l’avant écrasé | `wreck-front-hit` | 1991 |
| Tas de rebut | `wreck-heap` | 2398 |
| R-01 en morceaux | `wreck-scattered` | 1983 |
| Tête cassée | `robot-head` (remplace l'ancienne tête) | 600 |
| Chenille arrachée | `spare-track` (remplace l'ancienne chenille) | 426 |
| Bras arraché | `wreck-arm` | 387 |
| Châssis dépouillé | `wreck-chassis` | 899 |
| Cellules de batterie | `wreck-battery` | 72 |

Les carcasses, le châssis et la batterie gardent la taille réelle de R-01.

## Règles

- **Anciens niveaux** : les trois identifiants déjà posés changent de modèle sans migration. Dans une boîte d'autres proportions, l'épave garde les siennes (un côté ne s'étire pas plus de 1,25 fois les autres) et reste posée au fond de sa boîte. Les anciennes couleurs (`#8a7f6a` pour la carcasse, `#b9c2c7` pour la tête) sont dessinées en jaune R-01.
- **Couleur** : elle peint la tôle jaune. Le métal, les câbles et la suie ne changent pas.
- **Collisions** : la caisse et les gros morceaux bloquent, les petits débris au sol non (`shapedColliders`, `src/content/kit-colliders.ts`).
- **Meubles garnis et « Meubler »** : l'établi et le casier garnis portent la tête et la chenille de R-01 ; le thème Robotique pose des carcasses.
- **Poids** : 1 à 22 ko compressés par modèle, téléchargés seulement si le niveau en contient. Une épave fixe rejoint le décor de sa pièce, sans appel de dessin de plus.

Le R-01 du joueur et les personnages (CLERK, Z-PET, robots mobiles) ne changent pas.

## Refaire la conversion

`node tools/r01-epaves/convert.mjs` réécrit (30 secondes) `src/rendering/kit/wrecks/`. L'outil tourne l'avant vers +Z, retire les faces jamais vues, double les tôles vues des deux côtés (à 0,8 mm l'une de l'autre, sinon la simplification les déchire) et ramène chaque modèle à son budget. Ajouter une épave : son GLB, une ligne dans `MODELS`, puis un identifiant dans `assets-decor-44.ts`, `decor-index.ts`, `asset-kit.ts` et `kit-catalog.ts`.
