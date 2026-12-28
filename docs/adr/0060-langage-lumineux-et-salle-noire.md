# ADR 0060 — Langage lumineux du niveau : veilleuse en salle sombre, clignotement des états temporaires

Date : 2026-12-03. Statut : **implémenté et testé** ; aspect à valider à l'œil, non qualifié sur matériel. Détail et mesures : [docs/engine/24](../engine/24-langage-lumineux.md). Applique le § 3 de l'[ADR 0045](0045-budget-lumiere-complet-et-lumieres-fixes.md) (lot LO-3 de l'[audit 38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-audit-eclairage-ombres.md)) et en précise la portée.

## Contexte

L'ADR 0045 § 3 décidait un langage lumineux par défaut, réglable par niveau : couleurs, motifs, intensité des veilleuses. Rien n'était implémenté. Mesuré dans une salle noire : le témoin éteint d'un interrupteur avait une luminance de 0,011, pour 0,013 autour de lui. En « Qualité », la même salle avait une luminance de 0,135 : l'environnement de reflets l'éclairait.

## Décision

- **Veilleuse.** Dans une salle sombre (pas de soleil, ambiance sous 0,4, lue dans les données), le témoin éteint d'une commande que le robot actionne garde un émissif de sa couleur : 0,12 par défaut, 0 à 0,3 par niveau. Ce qui ne s'actionne pas ne luit pas.
- **Salle éclairée : aucune veilleuse.** Appliquée partout, elle réduisait l'écart entre témoin allumé et éteint (rapport 2,2 → 1,7, relevé de développement en « Normal ») pour un repère inutile.
- **Clignotement.** Le témoin d'un état temporaire (bouton temporisé pendant son délai) clignote à 1 Hz sur une horloge commune lue dans le temps de simulation. La phase n'entre dans la signature d'image que pendant qu'un délai court. Désactivable par niveau ; fixe avec « animations réduites ».
- **Reflets par défaut.** Dans une salle sombre, les reflets par défaut du profil « Qualité » suivent l'ambiance (`0,3 × ambiance / 0,4`).
- **Données.** `settings.lightLanguage` (`nightGlow`, `blink`), facultatif. Schéma de salle v23, migration sans réécriture.
- **Vérification.** Deux avertissements : salle sombre sans veilleuse ni lampe du robot au départ ; ambiance sous 0,03.
- **Couleurs.** Quatre couleurs proposées dans le Studio, jamais imposées.

## Écarté

- **Couleurs réglables par niveau** (ADR 0045 § 3). Chaque entité porte sa couleur, prioritaire : un tableau par niveau n'aurait rien à quoi s'appliquer.
- **Clignotement rapide pour une erreur** (ADR 0045 § 3). Le monde n'a pas d'état d'erreur ; en créer un change la logique, hors de ce lot.
- **Témoins non tone-mappés** (D1). Mesuré : le témoin allumé a déjà la saturation de la couleur de l'entité (0,590 pour 0,600) ; gain possible de 5 % de luminance au plus.
- **Borner l'ambiance à un plancher.** La vérification avertit ; l'auteur garde sa valeur.
- **Veilleuse sur le corps des commandes sans témoin** (levier, clavier…). Il faudrait un matériau émissif par couleur de corps, ou redessiner ces modèles avec un témoin.

## Conséquences

- Dans une salle noire, une commande éteinte a 17 à 21 fois la luminance du reste de l'image ; allumée, elle reste 2,3 fois plus lumineuse qu'éteinte.
- L'image d'une salle éclairée ne change pas.
- La salle noire en « Qualité » passe de dix fois à 2,8 fois la luminance des autres profils, puis à 1,1 fois avec les reflets ciblés et sans lumière diffuse de l'environnement ([ADR 0061](0061-reflets-cibles.md)).
- Un bouton à crans a un appel de dessin de plus (témoin séparé du corps).
- Deux images par seconde au plus pendant qu'un bouton temporisé est actif.
- Un auteur qui veut faire chercher l'interrupteur à la lampe met la veilleuse à 0.
