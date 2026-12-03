# ADR 0052 — Boucle de session : dormir entre deux passes au repos

Date : 2026-12-03. Statut : **implémenté et testé**, mesuré dans un conteneur sans tête, non qualifié sur matériel. Complète le contrat de l'ordonnanceur ([docs/engine/13](../engine/13-contrat-ordonnanceur.md)).

## Contexte

La boucle de session se réarmait à chaque rafraîchissement de l'écran (60 par seconde), alors que les passes de rendu sont à 20 ou 30 par seconde et que, au repos, aucune ne dessine. Deux réveils sur trois ne faisaient que constater que l'échéance n'était pas arrivée ; chacun coûte au navigateur une préparation d'image. Mesure de référence (docs/engine/11 § 9) : 10,1 à 12,0 ms de script et 14,0 à 16,9 ms de travail natif par seconde de repos.

## Décision

Quand la dernière passe n'a rien dessiné, qu'aucune entrée n'est arrivée depuis et que la session n'est pas en rendu continu, la boucle arme un minuteur jusqu'à l'échéance de la passe suivante, puis demande une image. Une entrée (touche, clic, molette, mouvement de souris) annule le minuteur et demande l'image aussitôt. Tant que des images sont dessinées, rien ne change : un réveil par rafraîchissement.

L'horloge n'est pas modifiée : elle expose seulement le temps restant avant l'échéance (`FrameClock.untilRender`). La simulation garde son pas fixe et son rattrapage ; la cadence de l'image et son plafond (20 / 30) sont inchangés.

Dans le même lot, la boucle ne relit ni ne recalcule ce qui n'a pas changé (attributs de diagnostic, textes de nombres, état du HUD, estimation des textures, cibles d'interaction du monde).

## Conséquences

- Réveils d'image au repos : 60 → 23 à 36 par seconde en essai (au-delà de 20, ce sont les animations d'humeur de R-01, qui dessinent). Script 6,5 à 7,7 ms/s (−32 à −36 %), travail natif 9,7 à 10,7 ms/s (−33 à −39 %).
- Le premier rafraîchissement après une entrée arrive au plus tôt comme avant : l'entrée réveille la boucle ; `tests/e2e/rest.spec.ts` le vérifie (molette au repos).
- La ligne d'état n'est plus réécrite à chaque passe : un message posé directement par le Player (salle impossible à ouvrir) reste jusqu'au prochain changement de la ligne.
- Dépendance nouvelle à `setTimeout` : si un navigateur bride les minuteurs, la passe au repos est retardée, jamais une image en cours de dessin.
- Écarté : arrêter complètement la boucle au repos. La simulation doit continuer (minuteries, portes, humeurs) et les outils lisent `data-simulation-ticks`.
