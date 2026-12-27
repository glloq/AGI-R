# ADR 0267 — Plateforme à vérins : une surface qui penche, pas un moteur physique

Date : 2026-12-25. Lot VERINS-1 (docs/195).

## Décision

- `entity.jacks` est un champ facultatif de la plateforme carrée volante : sans montée de schéma ni migration.
- Le plateau est une boîte de collision fixe, du sol à sa hauteur de travail, dont le dessus est un plan vivant (`decks`, `runtime/terrain.ts`) : hauteur, pente en x, pente en z. Les tests de sol lisent ce plan ; rien n'est recopié à chaque pas.
- Le mouvement est une fonction du temps et du mouvement choisi (secousses comprises) : le même niveau rejoué donne la même chose, une partie reprise continue au même point.
- L'équilibre de R-01 est un seuil par forme sur la pente et sa vitesse. Il réutilise la perte de contrôle du boost (toupie, trébuchement) et le glissement en pente existants.
- L'image de R-01 est couchée sur le plateau (`placeholder`), pas son repère : sa lampe, son œil et la caméra restent de niveau.
- Logique (`runtime/jacks.ts`) et dessin (`rendering/jacks/lot.ts`) sont des familles à la demande.
- `settings.deckBalance: false` coupe les réactions, pas la plateforme.

## Pourquoi

- Un moteur physique aurait coûté des dizaines de ko et changé la conduite de R-01 partout ; ici le reste du jeu ne voit qu'une pente de plus.
- greg veut voir la réaction à l'angle et au changement d'angle : les deux entrent dans le même seuil.

## Limites

- Les objets libres posés dessus ne sont pas portés.
- Plateau carré seulement.
