# 2026-12-28 · POUSSEE-SON · Le bruit d'un objet poussé suit le sol

Branche `claude/project-thread-vnah5m`, [docs/228](../228-bruit-des-objets-pousses.md).

## Ce qui change

- En jeu : un frottement discret quand R-01 pousse ou traîne un objet, ou quand il glisse ; sept sons selon le sol. Avant, pousser en roulant ne faisait aucun bruit propre.
- Le roulement de R-01 change aussi sur une zone de sol (tapis, tôle).
- Lab, Sons › Robot : « Objet poussé ou traîné selon le sol », avec « Aucun son » par sol.

## Où regarder dans Complexe

Accueil, les trois cônes : celui de gauche est sur la moquette, les deux autres sur une tôle posée au sol (une zone de sol de plus).

## Schéma

`settings.materialSounds[famille].push`, facultatif ; pas de changement de version.

## Mesures

- Volume (rendu hors ligne du vrai lecteur, à 0,45 m/s) : moteurs de R-01 -34 dB ; frottement seul entre -32 dB (bois) et -36,5 dB (grille). Pas d'écoute humaine avant la livraison.
- Jeu : 444,2 ko sans le boot, contre 443,8 avant.
- Complexe : un objet de plus (la tôle). Cinq tests gardaient l'ancien plafond de 250 objets ; ils suivent le plafond de 260 fixé par la PR 624.

## Tests

- Typecheck, lint. Suite unitaire entière : 7 023 réussis, 5 échecs dus à ce plafond, rejoués seuls après correction. Nouveau : `tests/poussee-son.test.ts`.
- Navigateur, ciblé : `poussee-son` (nouveau), `sons-matieres`, `sons-bruits-robot`, `sons-zzfx`, `sounds-editor`, `roulement`, `contact-push`, `zones-de-sol`, `resource-monitor`. La suite complète est laissée au groupe de PR.
