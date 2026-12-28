# Chocs du robot plus sobres (2026-12-28)

Demande de greg : retirer les bruitages de R-01 aux chocs, garder seulement le bruit contre les matériaux du monde, et quelques bruitages pour les chutes et les chocs très vifs. Remplace le comportement du 2026-12-15 (`2026-12-15-chocs-gags.md`).

## Fait
- Choc ordinaire (marche, pleine vitesse, saut simple ou chargé) : seul le choc de la matière touchée s'entend, ou le son choisi par le niveau. Plus de tôle ni de gag.
- Tôle et gag (boing, boulons, bonk, sifflet, à tour de rôle) restent dans deux cas :
  - vraie chute : arrivée au sol à 3,2 m/s ou plus (`FALL_GAG_SPEED`, environ 52 cm ; le plus haut saut, 45 cm, arrive à 3 m/s) ;
  - choc très vif : vitesse perdue d'un coup au-dessus de 1,1 fois la vitesse normale (`World.bumpFierce`), donc au boost ou en dérapage.
- Un objet réglé sur « Aucun son » ne fait plus entendre le choc de sa matière quand R-01 le heurte (il le faisait par erreur).
- Sons › Robot : l'écoute de « choc » donne la matière seule, celle de « atterrissage » une vraie chute ; aide de l'inspecteur mise à jour. Les gags restent dans la Bibliothèque.
- Inchangé : les oiseaux de l'étourdissement (R-01 qui tourne longtemps sur place), les chocs des caisses.

## Tests
Typecheck, lint, build et tests unitaires : tous verts en local (le seul nouveau test rouge a été corrigé et rejoué seul). Pas jugé à l'oreille. La suite navigateur complète passe dans la CI de la PR.
