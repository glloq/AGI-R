# ADR 0236 : la table à composants est un terminal avec son propre champ

- **Date** : 2026-12-23 (lot LOGIQUE-1, docs/164)
- **Contexte** : greg veut un jeu de portes logiques à câbler, sous forme de table. Les mini-jeux simples ne vivent plus que sur les bornes d'arcade G0 à G3.
- **Décision** : la table est un objet du kit (`logic-table`) dont le mécanisme `terminal` porte un champ facultatif `circuit`. Réussie, elle donne la réponse du terminal, comme une borne : récompense, Logique et réactions marchent sans rien de neuf. Son jeu s'ouvre dans la fenêtre commune mais n'entre pas dans le catalogue d'arcade. Le résultat est tiré d'une graine, avec une solution connue.
- **Conséquences** : pas de montée de schéma ; `grid` et `circuit` ne vont pas ensemble (`grid` l'emporte). Les portes de la table sont celles du moteur, mais elles sont calculées dans la fenêtre : elles ne deviennent pas des mécanismes du niveau.
