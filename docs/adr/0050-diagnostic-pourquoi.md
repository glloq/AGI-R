# ADR 0050 — Diagnostic « Pourquoi ? » : le graphe de signaux relu à l'envers, sans second moteur

Date : 2026-12-02. Statut : accepté, **implémenté et testé**.

## Contexte

Le graphe de signaux est le seul système de validation des énigmes ([docs/engine/08 § 5](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/08-audit-mecanismes-physique.md)). Il était éditable et tracé, mais rien ne disait à l'auteur pourquoi une porte restait fermée : il fallait suivre les liaisons à la main. Seuls les lasers gardaient la raison de fin de leur trajet.

## Décision

- `explain(room, value, id, wanted, ends)` (`src/runtime/explain.ts`) renvoie un **arbre typé** : pour chaque nœud, sa valeur, ce que le nœud du dessus en attend, s'il bloque, s'il est une cause, et ses entrées.
- La fonction est **pure** et **ne réévalue rien** : elle lit les valeurs du monde par `World.signalValue`. Elle ne tourne jamais dans le tick.
- Les règles « qu'attend ce nœud de ses entrées » sont une table par type de mécanisme, à côté de la table des opérateurs. Un mécanisme sans règle transmet l'attente à son entrée `in`.
- Le runtime ne produit **aucune phrase** : `src/apps/why.ts` écrit les lignes, `src/apps/why-dialog.ts` les affiche. Le Lab les charge à la demande ; le Player ne les contient pas.
- Les raisons physiques viennent des tests que la simulation applique déjà : fin des trajets laser (`OpticalResult.ends`) et test d'éclairement des capteurs (`illumination`, dont `illuminates` n'est plus que la réponse oui/non). Aucun second calcul n'est ajouté pour produire une raison.

## Conséquences

- Deux entrées dans le Lab : bouton « Pourquoi ? » pendant l'essai (monde en cours), bloc de l'inspecteur (monde au départ). Détail : [docs/engine/18](../engine/18-diagnostic-pourquoi.md).
- Coût en jeu : nul. Rien n'est calculé tant que l'auteur ne demande rien.
- Restent à faire : raisons des lecteurs photo, des matrices et des plaques de poids ; lampe du robot et projections pour les capteurs de lumière ; objectifs de niveau dans les données ; pas attendu d'une séquence.
- Écarté : un langage d'expression pour les objectifs, et un simulateur qui chercherait une solution. Le premier est interdit par AGENTS.md ; le second serait un second moteur.
