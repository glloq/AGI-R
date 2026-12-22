# 153 — Le démarrage du jeu en peu de fichiers (OPTIM-3)

Étude et lot du 22 décembre 2026. Rien ne change à l'écran ni en jeu. ADR 0225, code dans `tools/game-chunks.ts`.

## Mesure de départ

Main e8cf50e : **449,6 ko** gzip hors Neural Boot, en 34 fichiers. Les neuf PR ouvertes ce jour-là (430, 432, 436, 438, 440 à 444) ajoutent ensemble 4,6 ko. Gains mesurés en remplaçant des modules par un bouchon dans un vrai build (un vrai lot gagne un peu moins) :

| Piste | Gain | Suite |
|---|---|---|
| Regrouper les fichiers du démarrage | 10,6 ko en deux blocs | fait, en quatre blocs |
| Three.js sans la gestion des casques | 3,4 ko | fait |
| Affiches et marquages à la demande | jusqu'à 7,5 ko | en réserve |
| Répliques toutes faites des IA à la demande | jusqu'à 4,4 ko | en réserve |
| Contrôles croisés de `room.ts` hors du jeu | jusqu'à 14,9 ko | non : un niveau abîmé ne serait plus détecté |

Écarté : vider les shaders de Three.js qui semblent inutilisés (1,6 ko, casse les reflets, qui s'en servent) ; raccourcir les noms privés (1,4 ko) ; compacter le GLSL (0,7 ko).

## Fait

1. **Quatre fichiers** au lieu d'une trentaine : `boot` (Neural Boot), `three`, `content` (schémas, catalogues, zod), `engine` (le reste). La liste des modules se déduit des imports statiques de `src/game.ts` et `src/game-runtime.ts` : rien à tenir à jour. Ce qui est chargé à la demande n'y entre pas.
2. **Three.js sans casque** : la classe `WebXRManager` est remplacée au build par une version qui répond « pas de casque ». Une mise à jour de Three.js qui la change fait échouer le build.

Résultat : **449,6 → 438,1 ko**, Neural Boot 25,6 → 25,2 ko.

## Premier affichage et cache

- Neural Boot : son fichier n’importe pas le moteur ; il se met en place 0,35 s après l’ouverture, comme avant (même réseau bridé que ci-dessous).
- Menu du jeu, réseau bridé à 4 Mbit/s et 80 ms, trois visites sans cache : 1,56 → 1,48 s.
- Entre deux publications (les six dernières de main), un joueur qui revient retélécharge 230 ko si le contenu n'a pas changé (228 à 229 avant), 322 à 324 sinon (252 à 306 avant). Trois blocs, sans `content` à part, gagneraient 1,5 ko de plus mais feraient retélécharger 320 ko à chaque fois. Three.js reste en cache dans tous les cas.
