# 212 · Conduits jusqu'à 20 m, d'un étage à l'autre (CONDUITS-15)

Suite de la demande de greg du 2026-12-27 (pièces de deux ou trois étages, pièces posées en hauteur, [docs/205](205-pieces-hautes-et-surelevees.md)) : un conduit s'arrêtait à 2 m et ne rejoignait ni une pièce d'étage ni une pièce posée plus haut.

## Ce qui change pour l'auteur

Outil **Conduits**, dans la vue 3D. Les gestes restent les mêmes : un clic par point, Entrée pour finir.

| Geste | Effet |
|---|---|
| Cliquer le sol d'une pièce, puis le sol d'une pièce plus haute ou plus basse | Le conduit monte (ou descend) jusqu'à ce sol. Il traverse le mur à plat : le palier est posé tout seul, et la montée se répartit sur les côtés du tracé. |
| **Hauteur du point suivant** | La liste nomme les sols du bâtiment (« 3,16 m · sol « Étage 1 » »). En choisir un le montre dans la vue s'il était caché avec les plafonds : le clic suivant se pose dessus. |
| **Hauteur** d'un point, Page↑, Page↓, flèche verte | De 0 à 20 m, sans dépasser le haut du bâtiment dans la vue. |
| « Descente seulement » pendant le tracé | La pente se pose, R-01 ne la remonte pas ; dit la longueur qu'il faut pour pouvoir monter. |

- Un étage courant (3,16 m) demande environ 6 m de tracé, coins compris. Le conduit peut tourner, et passer au-dessus de lui-même ou d'un autre conduit.
- « À vérifier » sait qu'une pièce d'étage est reliée quand un conduit y débouche. Une pièce seulement survolée ne compte pas comme reliée.

## Ce que le moteur fait

- Les murs sont percés à la hauteur où le conduit les rencontre, à tous les étages et dans les bandes entre deux étages.
- Un conduit ne traverse jamais un plancher ni un plafond : le refus nomme la pièce (« traverse le sol de « Chambre » », « touche le plafond de « Réserve » »).
- Deux conduits, une porte et les marches d'une ouverture ne se gênent que s'ils se touchent vraiment en hauteur. Un mètre reste libre au-dessus d'une porte ou de marches.
- Un conduit appartient à l'étage de son point le plus bas ; ses hauteurs se comptent depuis le sol de cet étage.

Schéma : `ducts[].elevation` et `ducts[].levels` acceptent jusqu'à 20 m (2 m avant). Aucun champ nouveau, aucune montée de version.

Code : `src/content/duct-floors.ts` (sols visés, montée répartie, hauteurs nommées), `src/content/floor-plan-ducts.ts` (murs et planchers en hauteur), `src/content/floor-plan.ts` (tout le bâtiment à la fois), `src/content/floor-plan-ops.ts`, `src/apps/duct-tool.ts`.

## Dans Complexe

*Validé par greg le 2027-01-01 et sorti de Complexe ([docs/178](178-complexe-a-juger.md)) : ce qui suit décrit la carte de test `complexe-valides-accueil`.*

Grand hall : le conduit part du sol, côté ouest, fait deux coins et débouche à l'étage de ZIA. `tests/complexe-grand-hall.test.ts` y fait monter R-01 replié.

## Limites

- Un embranchement relie deux conduits du même étage de départ.
- La pente se monte jusqu'à 31° ; au-delà, jusqu'à 72°, elle se descend seulement (docs/117 § 18). Tout droit vers le haut ou vers le bas : la gaine (docs/117 § 19), aussi à travers les étages (§ 20).
- Avec « Masquer les plafonds », le sol d'un étage est caché : il faut le choisir par son nom avant de le cliquer.
