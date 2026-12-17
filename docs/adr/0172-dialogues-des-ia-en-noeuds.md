# 0172 — Dialogues des IA en nœuds, lancés par Automatiser

Décision du 17 décembre 2026 (lot DG-1, docs/98 ; réponses de greg 940-945).

L'onglet ZIA ne décide plus « quand » une IA parle : il décrit seulement ce qu'elle dit et comment la conversation suit. Un niveau porte un champ optionnel `dialogues` (`src/content/dialogues.ts`) : chaque dialogue est un graphe de nœuds (départ, message sur un canal, question à choix, question texte, attente, humeur, visage, fin), avec des sorties `next` et `send`. Le déclenchement reste dans Automatiser : l'étape `{ do: 'dialogue', dialogue }` lance un dialogue, et les `send` des sorties reviennent à la logique comme n'importe quel message. `dialogueLinks(room)` donne à Automatiser ce qu'il faut pour dessiner un nœud « Dialogue ».

Pourquoi des données à part plutôt que des réactions cachées : une conversation se lit et s'édite comme un graphe, et la logique du niveau n'y voit que ses entrées et sorties (aucune logique cachée, principe de greg du 14 décembre). Le runtime (`src/runtime/dialogues.ts`) est déterministe, sauvé avec le monde, et passe chaque message par `Zia.post` : le réseau, les haut-parleurs, l'humeur par IA et l'historique restent ceux de ZIA. Sans réseau, le téléphone attend ; une notification flotte près d'un haut-parleur proche, sinon attend (réponse 942).

Champ optionnel : pas de montée de version du schéma. Revenir en arrière : retirer `dialogues` et l'étape « Lancer le dialogue ». Preuves : `tests/dialogues.test.ts`.
