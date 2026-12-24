# 2026-12-24 · RIG-18 (correctif) · Le bas de la descente à reculons

Demande de greg (2026-12-24) : la seule correction du bas de la descente, sans le plafond de vitesse de la branche
d'aperçu `claude/escalier-marche-proto`. Pas de nouveau numéro de lot : c'est un correctif de RIG-18.

## Ce qui change
- En humanoïde, à reculons, en quittant la dernière marche d'une volée humaine, R-01 n'est plus dessiné en l'air :
  ses pieds restent au sol pendant que le jeu finit de le laisser tomber de la première marche.
- Avant : le pas finissait 1,5 cm avant que le jeu ne commence cette chute de 17 cm (0,19 s). Pendant une ou deux
  images, les chenilles étaient dessinées jusqu'à 6,5 cm au-dessus du sol.
- Dessin seulement : vitesse, règles, schéma et sauvegardes inchangés.

## Technique
- `World.stairsUnder()` (toujours en lecture seule) dit encore la volée pendant cette chute, plus loin qu'une
  profondeur de marche devant la première contremarche : seulement en chute, et pas plus loin que le rayon du robot
  plus une demi-seconde de sa vitesse (échelles 0,5 à 2, turbo compris).
- `BetaRobot.climb()` : quand le pas vient de finir et que le jeu tient encore le robot au-dessus du pied de la
  volée, la pose de sol plat est tenue, abaissée de cette hauteur.

## Où regarder dans Complexe
Étage de ZIA, les trois marches humaines contre le mur sud (RIG-18) : touche 3, monter jusqu'au palier, puis
redescendre à reculons jusqu'au sol.

## Mesures
Volée de 8 marches, 48 descentes à reculons (20, 30 et 60 images par seconde, pleine et demi-commande, 8 phases),
passé le dernier pas :
- chenille la plus basse au-dessus du sol : 64,9 mm avant, 0,4 mm après ;
- plus grand saut de la caisse entre deux images : 79,3 mm avant, 21,0 mm après.

Poids : 429,8 ko gz au démarrage, inchangé à l'arrondi (+21 octets gz dans le moteur) ; modèle bêta à la demande,
+64 octets gz au plus. Sous le seuil de 1,5 ko : pas de note de budget, `docs/couts/robot.md` inchangé.

## Limites connues
- À l'arrivée au sol, la suspension marque encore l'atterrissage, comme pour toute chute de 17 cm : les chenilles
  passent jusqu'à 3 cm sous leur repos pendant deux images. C'est ce qui reste du saut de caisse ci-dessus.
- Les autres limites de RIG-18 sont inchangées (descente de face en glisse, premier pas rapide, saut sans pose).

## Tests
- `robot-stairs.test.ts`, deux vérifications ajoutées, qui échouent sans le correctif : la volée est dite jusqu'à
  l'atterrissage aux échelles 0,5, 1 et 2, avec et sans turbo ; dans la séquence de la vue, le pas tient tant que le
  jeu tient le robot entre le palier et le sol.
- En entier : typecheck, lint, tests unitaires (616 fichiers, 5 873 verts, 2 sautés), build, budget.
- Navigateur, ciblé en local parce que seuls le modèle du robot et la lecture de la volée changent : `robot-modes`,
  `robot-gestures`, `floor-plan-storeys`, `escaliers-cages` (21 verts). Suite complète sur la PR.
