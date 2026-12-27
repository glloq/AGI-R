# Niveau 03 « Relève de nuit »

Carte de greg (V13, 27 décembre 2026), reprise en pièces de code le même jour. En ligne : [/AGI-R/niveau-3/](https://glloq.github.io/AGI-R/niveau-3/) (jeu exporté, Neural Boot au début). Dans le Lab : [Lab/niveau-3](https://glloq.github.io/AGI-R/Lab/niveau-3). Décisions : [ADR 0276](adr/0276-niveau-3-en-code-et-barres-groupees.md).

R-01, toujours stagiaire, remplace seul une équipe de nuit de cinq robots. Il remet un hangar noir en marche, étape par étape, puis le regarde d'un conduit à deux mètres du sol.

## Parcours

| Étape | Ligne au sol | Ce qu'il faut faire | Ce qui s'allume |
|---|---|---|---|
| Capsules | bleue | Sortir ; ZIA présente la relève | |
| 01 Transformateur | bleue | Remettre le courant ; Bleu se réveille | Circuit A, lampes de bureau |
| 02 CLERK | orange | Commande T puis CLERK, qui ouvre le conduit C1 ; lire et retenir la fiche H03, juste à côté | Circuit B |
| 03 Disjoncteurs | jaune | Comme sur la fiche : tout couper, Q2 puis Q1 | Circuit C |
| 04 Serveurs | verte | Redémarrer les serveurs | Circuit D, hangar, réception |
| Conduit C2 | rouge | Traverser le hangar replié ; trois fenêtres | |
| Sortie | blanche | CLERK ouvre C3 ; le tapis termine le niveau | |

Ni projecteur ni mémoire photo dans ce niveau (greg, 27 décembre : « on ne doit pas encore utiliser ça ici ») : ils sont coupés et rien n'en parle. L'appareil photo du niveau 2 reste, sans être demandé.

La salle de repos (au nord de la réception) est facultative : rien à y faire, tout à y voir.

Le mot du niveau est écrit par les réglettes suspendues du hangar. Il ne se lit que de la fenêtre du milieu de C2, replié, les quatre circuits allumés. L'écran de fin dit seulement où regarder.

## Code

`src/content/maps/niveau-3/`, un fichier par pièce, assemblés par `niveau-3.ts`.

- `commun.ts` : plan, pièces, conduits, couleurs des étapes, point de vue du mot (`VIEWPOINT`).
- `fragments.ts` : balises, réglettes et leurs supports. Chaque chiffre est calculé depuis le point de vue : déplacer une réglette ou la fenêtre casse le mot.
- `34-lumieres.ts` : les quatre circuits et les fenêtres. `openedDuct` retire la paroi nord de C2 entre −5 et 5 m, `windows` la remet avec trois ouvertures ; une erreur au chargement signale un plan changé.

Après toute modification : `npm run game:package`.

## Limites à respecter

- Vue du hangar : 190 objets sur 250. Les tiges et les réflecteurs sont groupés par douze (`bars`).
- Seize lampes au plus dans tout le niveau : au-delà, le moteur laisse les dernières éteintes (testé). C'est ce qui rendait trois pièces noires.

## Tests

`tests/niveau-3.test.ts` joue la partie jusqu'à la sortie, puis vérifie les limites, la ligne de vue du mot, l'absence de projecteur et de mémoire photo, les disjoncteurs dans le mauvais ordre, le départ et la salle de repos. `tests/e2e/niveaux-en-ligne.spec.ts` ouvre le jeu en ligne.
