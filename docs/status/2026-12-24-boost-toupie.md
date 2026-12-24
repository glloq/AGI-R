# ROBOT : la perte de contrôle au boost tourne dans le sens du virage (2026-12-24)

Demande de greg : « on part toujours vers l'extérieur, il faudrait plutôt partir en rotation dans le sens du virage avec l'effet centrifuge ».

- **Cause** : la toupie du tank était lancée du côté où il glisse, donc à l'envers du virage. R-01 se redressait et filait tout droit vers l'extérieur.
- **Toupie** (compact et tank levé) : elle part dans le sens du virage, environ un demi-tour en 0,9 s (5 rad/s au départ, `WHIRL` ; 3,2 par les yeux de R-01, pour ne pas donner le tournis). La vitesse le jette toujours vers l'extérieur, mais le trajet suit la courbe (`WHIRL_CARRY`) au lieu de filer droit. Les chenilles ne raccrochent qu'à la fin.
- **Touches** : garder le virage laisse la toupie se faire, contre-braquer la freine à fond.
- **Coque** : elle penche vers l'extérieur du virage, deux fois plus pendant la toupie. Avant, le dérapage annulait cette inclinaison.
- Inchangés : seuils de perte de contrôle, 1,2 s sans nouvelle toupie, tournis sur place, humanoïde qui trébuche, sol sans boost.
- **Où tester dans Complexe** : Maj + avancer en tank levé, puis tourner à fond une seconde (béton) ; plus vite sur le sol huileux de la pièce sombre.
- Aucun champ de schéma, aucun champ d'instantané.

## Tests
- Typecheck, lint, unitaires complets : 5 812 verts, 1 échec rejoué seul après correction. Ce test de contre-braquage braquait en fait dans le sens de la toupie ; il contre-braque maintenant vraiment.
- Nouveaux : sens de la toupie des deux côtés, trajet qui suit la courbe, toupie plus lente par les yeux de R-01, coque penchée vers l'extérieur.
- Navigateur : suite de la CI sur la PR prête.
