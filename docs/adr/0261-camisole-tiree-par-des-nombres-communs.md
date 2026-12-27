# ADR 0261 — La camisole et la pince suivent les mêmes nombres

Date : 2026-12-27. Lot SORTIE-4 (docs/189).

## Décision

- Le mouvement de l'essai raté est une fonction du contenu (`tugPull`, `src/content/jacket.ts`). Le dessin de la camisole la lit, et la carte en tire les clés du bras.
- Les clés du bras sont calculées par la carte à partir de la place voulue des mâchoires, puis écrites comme des clés ordinaires d'Animer. Le moteur n'a pas de cinématique inverse de plus.
- La camisole tenue, balancée ou jetée reste de l'image : le monde sait seulement si elle est portée.
- La camisole a son module, chargé avec son modèle quand le niveau a un stagiaire.
- Dans un clip, les actions d'un même instant sont écartées d'un millionième de seconde à la compilation, dans leur ordre.

- SORTIE-5 : la traction à fond (`haulPull`) et le vol jusqu'à la poubelle (`tossFlight`) suivent la même règle ; la carte en tire l'instant de la chute (son, choc de la poubelle). Le vol est calculé vers sa cible : il ne dépend ni de la cadence d'images ni de l'élan exact du bras, donc le panier est toujours réussi.

## Pourquoi

- Une pince et un tissu réglés chacun de leur côté se traversent : c'était le défaut de SORTIE-3.
- Le moteur traite chaque action une fois, d'après son instant : la seconde action d'un même instant était perdue.

## Limites

- La pince est faite pour cette camisole ; un autre objet demande une autre ouverture.
- Une partie enregistrée pendant le vol de la camisole reprend sans elle.
