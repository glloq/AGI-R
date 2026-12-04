# ADR 0065 — Modèles fournis avec le jeu : GLB du dépôt, manifeste écrit dans le code

Date : 2026-12-04. Statut : accepté, implémenté et testé (rendu logiciel) ; non qualifié matériel. Premier modèle : le bras robotique ([docs/asset-bras-robotique.md](../asset-bras-robotique.md)).

## Contexte

Les modèles importés (docs/37, ADR 0044) n’existaient que dans le navigateur de l’auteur (IndexedDB) : une salle livrée ne pouvait pas en nommer un. Le bras robotique `public/robot/agi-r-bras.glb` est un modèle articulé fait pour le jeu, qu’il faut pouvoir poser dans une salle du Lab, du Studio et du Player.

## Décision

1. **Un registre `bundledModels`** (`src/content/bundled-models.ts`) : identifiant, nom, chemin du GLB sous `public/`, et **manifeste écrit dans le code**, validé par `modelManifestSchema`. L’identifiant suit la règle des modèles importés (`mdl-` + 16 premiers chiffres hexadécimaux du SHA-256 du fichier) : il désigne exactement ces octets.
2. **Même chemin que les modèles de l’auteur** : `readBundledModel` lit le fichier, puis le magasin local ; `modelCache` (Player, Lab, essai du Studio) les charge comme les autres. Dans le catalogue du Studio, ils arrivent par leurs prefabs (`robot-arm-cell`) : la famille « Mes modèles » reste celle des modèles de l’auteur. Aucune règle de rendu ni de logique propre aux modèles fournis.
3. **Le manifeste est vérifié par les tests** : empreinte des octets, analyse par l’importeur sans erreur, bornes mesurées égales aux bornes déclarées, nœud trouvé pour chaque pièce.
4. **Les poses sont des tables de positions** (`positions.table`) pilotées par l’entrée `value` : un sélecteur choisit une pose, chaque articulation y va en `seconds` du temps de la simulation. La logique lit le sélecteur, jamais la pose dessinée.
5. **Correction de l’importeur** : les primitives qu’un maillage à plusieurs matériaux devient (`pivot_epaule_1`…) ne sont plus proposées comme pièces mobiles.

## Écarté

- **Animation du prototype** (boucle `requestAnimationFrame` libre de la page de validation) : hors du temps de la simulation, rejouable nulle part ; remplacée par les poses.
- **Clips glTF** : le fichier n’en a pas, et une pose choisie par un nombre se décrit mieux par une table d’angles que par un clip par transition.
- **Manifeste embarqué dans le GLB** : il faudrait réécrire le fichier (et changer son identifiant) à chaque réglage.
- **Copie dans IndexedDB au premier lancement** : état caché, divergences entre navigateurs.

## Conséquences

- Une salle versionnée peut nommer `mdl-0791f799eb73d81c` ; le fichier est téléchargé seulement si la salle le nomme (83 Ko).
- Comme tout modèle importé, le bras ne bouge que dans le dessin : sa collision est sa boîte au repos (docs/37 § 10). La cellule de barreaux l’enferme dans toutes ses poses (test).
- Changer le GLB change l’identifiant : un nouveau modèle, jamais une mise à jour silencieuse.
