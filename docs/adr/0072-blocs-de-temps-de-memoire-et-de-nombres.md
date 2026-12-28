# ADR 0072 — Blocs de temps, de mémoire et de nombres : étendre quatre types, en ajouter deux (schéma v31)

Date : 2026-12-04. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel) ; non qualifié matériel ; aucun auteur humain ne l'a encore essayé.

## Contexte

L'étude [docs/43](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/43-etude-blocs-et-palette.md) a compté ce qu'un auteur veut écrire entre une action et une réaction : vingt besoins, dont dix seulement tenaient en un bloc. Les manques étaient le temps (« pendant 5 s », « toutes les 2 s »), l'inversion à chaque déclenchement (huit blocs et douze fils pour un capteur), les nombres (aucune constante, aucun compteur, un seul calcul) et le branchement au niveau (début, objectifs). Le concepteur a validé le jeu de blocs proposé (§ 4.2) et l'ordre des lots AT-9, AT-10, AT-11, en laissant « au moins N parmi M » (AT-12) pour après un retour d'usage.

Chaque type ou réglage nouveau se paie à sept endroits (schéma, ports, évaluation, instantané, explication, inspecteur, guide). La question était donc : combien de types nouveaux, et où ranger leur état.

## Décision

1. **Un réglage plutôt qu'un type.** Quatre types existants reçoivent un réglage ou une entrée, dont la valeur par défaut est le comportement d'avant :
   - `signal-timer.mode` : `hold` (défaut, inchangé), `pulse` (actif `seconds` à chaque front montant), `repeat` (un cycle par `seconds`, allumé la première moitié) ;
   - `latch` : entrée `toggle`, qui inverse l'état à chaque front montant ; priorité `reset`, puis `set`, puis `toggle` ;
   - `sum.operation` : `add` (défaut), `subtract`, `multiply`, `min`, `max` ;
   - `to-number.low`, `to-number.high` : 0 et 1 par défaut. Sans fil sur l'entrée, le bloc est une constante (`low`).
2. **Deux types nouveaux, pas plus.**
   - `count` : entrées `up`, `down`, `reset` (booléens), sortie nombre ; `min`, `max`, `wrap`. C'est la seule mémoire de nombre du moteur.
   - `game-state` : aucune entrée, sortie booléenne ; `read` vaut `started`, `complete` ou `objective` (avec `step`, l'identifiant d'une étape des objectifs du niveau). La validation refuse une étape inconnue.
3. **Pas de hasard, pas de variable libre, pas de code.** Un bloc aléatoire casserait la répétabilité des essais et des enregistrements ; un bloc à expression libre est interdit par les règles du dépôt. Le compteur borné suffit aux besoins relevés.
4. **Les blocs à état sont évalués comme les minuteries** : échantillonnés une fois par pas de simulation, sur les signaux du pas précédent (`delayed: true` dans la table des ports). Ils peuvent donc fermer une boucle, et l'ordre d'évaluation du graphe ne change pas. Conséquence assumée : leur sortie suit leur entrée avec un pas de retard (1/30 s), et `game-state` lit les objectifs un pas plus tard.
5. **Les fronts montants sont un état du monde.** `pulse`, `toggle` et `count` réagissent au passage d'inactif à actif. Le monde garde, par bloc, les entrées vues au pas précédent (un octet de bits) ; cet état entre dans l'instantané (`edges`, facultatif) pour qu'une reprise ne recompte pas un signal resté actif. Les fronts sont amorcés sur l'état initial : un signal actif dès le premier pas n'est pas un déclenchement.
6. **Schéma v31, migration qui n'ajoute rien.** Les valeurs par défaut font qu'une salle v26 se relit à l'identique ; la migration ne change que le numéro de version, comme v20 → v21. Aucun type n'est retiré.
7. **La palette reste une présentation** ([ADR 0071](0071-atelier-automatiser.md), point 14). Onze entrées en cinq familles ; une entrée peut porter des variantes, qui sont soit des types voisins (« Combiner » : `and`, `or`, `xor`), soit des préréglages d'un même type (« Temps » : les trois modes ; « Ordre » : « Trois fois » = pas `a, a, a`). Un « Combiner » posé change de type sur place, fils conservés : ses trois types ont les mêmes ports.
8. **La phrase absorbe le temps et la valeur.** « depuis N s » et « pendant N s » posent un bloc `signal-timer` en coulisses ; une source oui/non vers une entrée nombre pose un bloc `to-number` avec les deux valeurs écrites dans la phrase. La règle se relit à travers ces blocs, comme à travers l'inverseur d'« est inactif ». Un bloc par règle : ils ne sont pas partagés, car deux règles n'ont pas forcément la même durée.

## Conséquences

- Dix-huit des vingt besoins de l'étude tiennent en zéro ou un bloc. Restent « au moins 2 parmi 3 » et le code à trois molettes (AT-12).
- Le moteur garde un seul mécanisme d'état pour toutes les mémoires : les blocs `delayed`. Aucune boucle, aucun minuteur du navigateur, aucun rendu supplémentaire : une comparaison et une addition par bloc et par pas.
- Les noms du catalogue suivent : `sum` s'appelle « Calcul », `to-number` « Valeur ». Les salles existantes gardent le nom qu'on leur a donné.
- « Délai d'un pas » et « Sélecteur de signal » reçoivent une pièce de catalogue. Ils n'en avaient pas : le menu d'avant AT-8 les passait sous silence, et la palette d'AT-8, qui les listait, aurait échoué au clic. Un test pose désormais chaque bloc de la palette.

## Limites

- `repeat` est à moitié allumé, sans réglage du rapport ; `pulse` repart à chaque nouveau front et ne s'allonge pas tant que l'entrée reste active.
- Le compteur est borné à ±999 et ne compte que par pas de 1.
- `game-state` pour une étape précise se règle par identifiant, dans l'inspecteur ; aucune liste des étapes n'est proposée.
- Coût mesuré sous Node seulement (environ 0,1 µs par bloc et par pas sur la scène de qualification, `?scene=automates`) ; voir [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md). Rien n'est mesuré sur un ancien PC.

## Vérification

`tests/logic-blocks.test.ts` (chaque bloc joué dans le moteur, instantané, migration v26 → v31, scène de qualification jouée), `tests/wiring-palette.test.ts`, `tests/wiring-rules.test.ts`, `tests/e2e/automation-editor.spec.ts` (durée et valeur dans la phrase, changement de « Combiner », blocs de temps et de comptage en jeu).
