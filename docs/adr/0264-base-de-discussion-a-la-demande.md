# ADR 0264 — Une base de discussion par IA, chargée à la demande

Date : 2026-12-25. Lot REPLIQUES-1 (docs/192).

## Décision

- Les répliques des IA vivent dans le moteur (`src/content/talk/`), une voix par fichier. Le niveau n'écrit que l'interrupteur et ce que l'auteur change (`ziaKeywords.talk`, facultatif, sans montée de schéma).
- Le moteur de la base est une famille à la demande (`talk`), chaque voix une autre (`talk_zia`, `talk_noir`…).
- Les mots-clés du niveau passent toujours avant la base.
- L'ancien bouton « + Personnalité de base » disparaît. Les mots-clés déjà copiés dans un niveau continuent de marcher.

## Pourquoi

- Copier les répliques dans chaque niveau les fige, remplit la limite de mots-clés et alourdit le fichier.
- Un joueur ne paie que les IA auxquelles il peut écrire : 3 à 6 ko gz chacune.
- Des règles communes (humeur, affection, bouderie) et des phrases séparées : ajouter un sujet demande une règle et cinq répliques, le typage signale celle qui manque.
