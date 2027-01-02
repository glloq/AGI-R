# Niveau 03 « Relève de nuit »

Carte de greg (V13, 27 décembre 2026), reprise en pièces de code le même jour. En ligne : [/AGI-R/niveau-3/](https://glloq.github.io/AGI-R/niveau-3/) (jeu exporté, Neural Boot au début). Dans le Lab : [Lab/niveau-3](https://glloq.github.io/AGI-R/Lab/niveau-3). Décisions : [ADR 0276](adr/0276-niveau-3-en-code-et-barres-groupees.md).

R-01, toujours stagiaire, remplace seul une équipe de nuit de cinq robots. Il remet un hangar noir en marche, étape par étape, puis le regarde d'un conduit à deux mètres du sol. Refait le 28 décembre d'après les retours de greg : de vraies pièces pour le transformateur, l'aération et les serveurs, une toute petite pièce pour CLERK, un hangar plein.

## Parcours

| Étape | Ligne au sol | Ce qu'il faut faire | Ce qui s'allume |
|---|---|---|---|
| Capsules | bleue | Sortir ; ZIA présente la relève | |
| Hangar | flèches bleues | Traverser quatre rangées de rayonnages, un passage par rangée | |
| 01 Local transformateur | bleue | Armoire et groupe diesel (voir plus bas) ; Bleu se réveille | Hangar, guichet, serveurs, un départ chacun ; circuit A |
| 02 CLERK | orange | Présenter le dossier (E) : C1 s'ouvre, CLERK le montre | Circuit B |
| 03 Aération | jaune | Lancer la ventilation, qui ouvre la porte des serveurs | Circuit C |
| 04 Serveurs | verte | Rallumer réseau, stockage, puis IA, chacun une fois le précédent au vert | Circuit D, hangar, réception |
| Conduit C2, rouge | rouge | Partir de l'aération, replié, et traverser le hangar ; trois fenêtres | |
| Sortie | rouge puis blanche | Allée est (portillon ouvert par le réseau), CLERK ouvre et montre C3 | |

Ni projecteur ni mémoire photo dans ce niveau (greg, 27 décembre : « on ne doit pas encore utiliser ça ici ») : ils sont coupés et rien n'en parle. L'appareil photo du niveau 2 reste, sans être demandé. La salle de repos est facultative.

## Armoire de secours et groupe diesel (GROUPE-1)

Groupe `diesel-cabinet` du Catalogue (Assemblages › Énigmes de porte), `src/content/diesel-cabinet-prefab.ts`. La façade est le schéma : le réseau (en panne) et le groupe arrivent sur la même barre, trois départs en partent. L'ordre se déduit de trois règles affichées.

1. Q1 coupe le réseau.
2. Le bouton vert démarre le groupe ; le voyant orange dit qu'il chauffe (5 s).
3. Voyant vert : la tension est stable.
4. Q2 couple le groupe à la barre.
5. Les trois départs, dans l'ordre voulu : une zone chacun.

Toute erreur fait disjoncter : groupe, barre et départs retombent, Q1 garde sa position. Une fois tout alimenté, plus rien ne disjoncte. Signaux à relier dans Orchestrer : `on`, `feeder-1` à `feeder-3`, `voltage`, `fault`, et une erreur par règle (`bad-start`, `bad-couple`, `bad-feeder`, `bad-mains`) : dans le niveau, ZIA dit laquelle.

## Baies de serveurs à relancer (BAIES-1)

Groupe `server-row`, `src/content/server-row-prefab.ts`. Ventilation, puis trois baies : 4 s d'orange à vert. Trop tôt, la baie est en défaut et celle qui démarrait repart de zéro ; une baie au vert y reste. Signaux : `on`, `rack-1` à `rack-3`, `cooling`, `fault`. Dans le niveau, le coffret de ventilation est posé dans l'aération.

Durées, noms, places et fils se changent dans le Lab : tout est fait de blocs ordinaires, montrés dans Orchestrer.

## Le mot du niveau

Chaque rangée de rayonnages porte un bandeau de voyants d'emplacement. Depuis la fenêtre du milieu de C2, replié, les quatre bandeaux s'empilent et leurs voyants écrivent le mot, une tranche par rangée. Des deux autres fenêtres, les tranches glissent de plus de deux lettres. D'autres voyants, pareils, n'écrivent rien. L'écran de fin dit seulement où regarder.

## Code

`src/content/maps/niveau-3/`, un fichier par pièce, assemblés par `niveau-3.ts`.

- `commun.ts` : plan, pièces, conduits, couleurs des étapes, point de vue du mot (`VIEWPOINT`), pose d'un assemblage du Lab (`assembly`), barres groupées (`bars`).
- `rayonnages.ts` : rangées, passages, bandeaux et lettres. Tout est calculé depuis le point de vue : déplacer une rangée recalcule le mot ; déplacer la fenêtre demande de changer `VIEWPOINT`.
- `36-lumieres.ts` : les quatre circuits et les fenêtres. `openedDuct` retire la paroi nord de C2 entre −5 et 5 m, `windows` la remet avec trois ouvertures ; une erreur au chargement signale un plan changé.

Après toute modification : `npm run game:package`.

## La nuit (greg, 2 janvier 2027 : « vraiment sombre »)

- Sans courant, presque rien ne se voit hors de la lampe de R-01 : lumière ambiante à 0,05, et trois pièces déclarées noires (`light: 'dark'`). Restent une lueur verte au départ, une lampe sur batterie au-dessus de l'armoire, la veilleuse de CLERK, les écrans, les voyants et les panneaux lumineux.
- Le courant rallume des îlots de lumière (portée de 2,2 à 4 m), pas des pièces entières : la lampe sert jusqu'à la sortie. Elle coûte peu : 0,03 par seconde sur 600 au départ.
- Les voyants des rayonnages brillent par eux-mêmes : le mot ressort mieux dans le noir.

## Le bruit du groupe diesel

`diesel-sons.ts` : un vrai petit groupe diesel, [enregistré par jameswrowles](https://freesound.org/s/516759/) (CC0), en Opus (38 ko). Le départ et l'arrêt sont ralentis de 14 %, la marche de 45 % : un gros moteur lent, dont on distingue les 14 coups par seconde. Départ et marche choisis par greg à l'oreille (2 janvier, version B). Il tousse et prend (`armoire-engine-lamp`), tourne en boucle après 2,9 s (`groupe-tourne`), puis s'éteint en râlant. La version d'avant, un bruit blanc modulé, s'entendait comme une fuite d'air.

## Limites à respecter

- Vue du hangar : 250 objets au plus (vérifié par le test). La marchandise, les bandeaux et les gaines sont groupés par douze.
- Les lampes ne sont plus limitées à seize par niveau depuis [docs/209](209-lampes-sans-limite.md).
- Un bouton pour R-01 debout : 50 cm du sol au plus.

## Tests

`tests/niveau-3.test.ts` joue la partie jusqu'à la sortie, puis vérifie les limites, la ligne de vue du mot, les erreurs à l'armoire et aux baies, l'allée est fermée au premier passage, le départ et la salle de repos. `tests/power-prefabs.test.ts` joue les deux assemblages seuls. `tests/e2e/niveaux-en-ligne.spec.ts` ouvre le jeu en ligne.
