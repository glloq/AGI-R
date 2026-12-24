# ADR 0253 — Une couture se lit dans les UV

Date : 2026-12-24. Statut : accepté. Demande de greg. Détail : [docs/181](../181-uv-coutures-et-depliage.md).

## Décision

Une couture n'est pas enregistrée : c'est une arête où les UV des deux faces diffèrent. Couper ou recoller une arête remet aussitôt à plat les faces autour. Les coupes faites à la main restent en mémoire avec le mesh, le temps de la visite.

## Pourquoi

Les arêtes n'ont pas d'identifiant stable : une liste de coutures serait fausse dès qu'on modèle, et chaque opération devrait la tenir à jour. Les UV par coin, eux, suivent déjà toutes les opérations. La couture montrée est donc toujours celle que l'image subit.

## Conséquences

Aucune montée de schéma. Une fente qui ne change rien à la mise à plat est oubliée au rechargement.

## Retour arrière

Retirer `geometry/unwrap.ts` et la fenêtre : les UV déjà faites restent valides.
