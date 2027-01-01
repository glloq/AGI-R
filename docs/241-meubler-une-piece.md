# Meubler une pièce par thème

30 décembre 2026. Demande de l'auteur : remplir une pièce avec les objets d'un thème, sans jamais obtenir deux fois la même. Thèmes : Bureau, Salle de pause, Réserve, Vestiaire, Atelier, Salle technique, Salle de réunion, Laboratoire, Robotique, Infirmerie, Archives, Sanitaires.

## Gestes

Outils › Pièces, choisir une pièce, partie « Meubler » de l'inspecteur.

- Un thème remplit la pièce ; un autre thème prend la place du premier. **Autre tirage** la dispose autrement. **Retirer ces meubles** la vide. Chaque clic s'annule d'un Ctrl+Z.
- « Sol, murs et nom assortis », coché au départ : le thème donne aussi à la pièce un sol, des murs et un plafond, un de ses habillages au hasard, et son nom. Un nom écrit par l'auteur reste ; seuls « Pièce 2 » ou le nom d'un autre thème changent. Décoché : les meubles seulement.
- Un autre tirage ne touche ni au sol, ni aux murs, ni au nom ; le retrait non plus.
- Les meubles sont des objets ordinaires : déplacer, garnir, remplacer, supprimer un par un.
- Un autre tirage, ou le retrait, garde ce que l'auteur a déplacé ou changé, et ce que la logique utilise.
- Une pièce déjà occupée est complétée autour de ce qui s'y trouve : ses bureaux et rangements comptent dans la quantité.

## Règles de placement

- Un meuble s'adosse à un mur plein, du tour de la pièce ou intérieur (ses deux faces), sur toute sa largeur et jusqu'à 2 m de haut : jamais devant une porte, un passage ou une bouche de conduit.
- 1,10 m restent libres devant chaque ouverture, au pied et en haut d'un escalier et au bout d'un conduit, 60 cm autour de ce qui fonctionne (bouton, terminal, trappe), 1 m autour du départ de R-01, et le trajet des robots et plateformes.
- Un passage de 80 cm (jusqu'à 1 m quand R-01 est agrandi) relie toujours les ouvertures, le départ, ce qui fonctionne et l'avant de chaque meuble principal.
- Deux endroits reliés seulement par un passage plus étroit (une ouverture de 70 cm) restent reliés à la largeur de R-01.
- Une palette (bois, métal, sièges) est tirée pour toute la pièce, pour que les meubles aillent ensemble.
- Au plus 100 objets par tirage, petits objets compris.

## Code

`src/content/furnish-room.ts` (calcul pur : même niveau et même graine, même résultat), `src/content/furnish/` (un fichier par thème, des données seulement ; `unit.ts` : les pièces communes), `src/content/furnish-themes.ts` (leur liste), `src/content/furnish-dress.ts` (sol, murs et nom), `src/apps/furnish-fields.ts`, `src/apps/furnish-marks.ts` (empreintes des meubles posés et dernier thème de la pièce, gardées par le navigateur). Tests : `tests/furnish-room.test.ts`, `tests/furnish-hard-rooms.test.ts` (couloirs, pièce en L, huit portes, murs intérieurs, étage, conduit), `tests/e2e/construire-meubler.spec.ts`. Le jeu n'en charge rien.

Ajouter un thème : un fichier dans `furnish/` et sa ligne dans `FURNISH_THEMES`, avec ses groupes de meubles, leur nombre selon la surface, ses palettes et ses habillages.

## Limites

- Les tirages sont retenus par le navigateur : un rechargement du Lab les reconnaît, un niveau ouvert sur un autre ordinateur non. Les meubles y restent, à retirer à la main.
- Les murets sont contournés ; aucun meuble ne s'y adosse.
- Un niveau sans plan de pièces doit d'abord recevoir ses pièces (outil Pièces).
