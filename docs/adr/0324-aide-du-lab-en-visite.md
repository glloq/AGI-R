# ADR 0324 — L'aide du Lab est une visite sur le vrai Lab

Date : 2026-12-31. Statut : accepté. Demande de greg. Détail : [docs/247](../247-aide-du-lab.md).

## Décision

Une seule liste d'étapes (`src/content/lab-guide.ts`) sert à « Aide » dans chaque onglet et au tuto complet. Chaque étape éclaire une vraie zone du Lab, désignée par un repère `data-*`.

## Pourquoi

Une page d'aide ou des captures vieillissent sans que rien ne le dise. Ici, une zone supprimée fait échouer un test qui nomme l'étape. Deux textes séparés, l'un pour l'aide et l'autre pour le tuto, auraient fini par se contredire.

## Conséquences

Un lot qui déplace un outil ou change un geste relit son chapitre. Le test trouve les zones perdues, pas un texte devenu faux.

## Retour arrière

Rebrancher `[data-open-help]` sur sa fenêtre dans `studio-shell.ts`.
