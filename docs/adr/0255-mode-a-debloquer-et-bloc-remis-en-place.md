# ADR 0255 — Mode à débloquer, bloc remis en place, message en fête

Date : 2026-12-24. Statut : accepté. Niveau 01 de greg. Détail : [docs/183](../183-niveau-01-recrutement.md).

## Décision

- Un mode du robot autorisé peut commencer verrouillé (`robotModes.locked`). L'action « Mode du robot » le débloque ou le verrouille.
- L'action « Remettre à sa place » pose un bloc poussable à son départ, ou sur un objet repère. Si la place est occupée, elle attend qu'elle se libère.
- « Afficher un message » a un style de plus, « en fête » : le titre, et des confettis en papier devant la caméra.

## Pourquoi

Le niveau 01 donne la tête relevée comme amélioration, et sa machine livre trois pièces plusieurs fois. Le dossier demande des confettis 2D devant la caméra. Les capacités existantes ne couvraient pas les modes, et aucune action ne déplaçait un bloc.

## Conséquences

Champs facultatifs, aucune montée de schéma. La sauvegarde garde les modes verrouillés et les blocs en attente. Les confettis sont des éléments de page animés en CSS : aucun coût pour la vue 3D, et rien si le joueur a demandé moins d'animations.

## Retour arrière

Sans `locked`, tous les modes autorisés sont ouverts, comme avant.
