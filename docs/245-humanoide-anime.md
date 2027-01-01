# 245 · L'humanoïde aussi vivant que le tank tête levée

**Demande** (greg, 2026-12-30) : « il va falloir mieux développer les animations pour le mode humanoïde afin d'avoir autant que pour le mode tête levée ».

## Ce qui n'allait pas

Les 38 humeurs de R-01 (oui, victoire, peur, choc, sommeil…) étaient écrites pour le tank. Debout, l'inclinaison du corps était coupée : il ne restait que la tête, une petite variation de hauteur et les chenilles. Aucune n'utilisait les bras ni les genoux.

## Ce que fait R-01 debout

- **Chaque humeur** a sa version de tout le corps : buste, bras, mains, genoux, pieds.
- **Cinq façons de plus de passer le temps**, à l'humanoïde seul : il s'étire, regarde ses mains, se gratte la tête, fait des flexions, se dégourdit les jambes. Avec « Soupire » et « Tape de la chenille », sept au total, jamais deux fois la même de suite. Elles viennent plus tôt que celles du tank : après 40 s environ sans rien toucher, au délai d’origine.
- **Les bras** : rangés, ils sortent d'eux-mêmes pour les humeurs qui en ont besoin (victoire, peur, erreur…), pas pour les petites. Une main qui tient, la camisole, un niveau sans pince : le corps joue, les bras non. Sur un escalier, sa marche garde la main.
- Un choc par derrière le jette vers l'avant. Changer de forme en pleine humeur ne fait pas de saut.

## Le régler

**Personnages**, R-01, « Ses formes » :

- **Humanoïde** : la vue le montre debout, la liste donne ses mouvements à lui. « Modifier ce mouvement » ouvre ses étapes (corps, bras, genoux, pieds). La version écrite ne vaut que pour l'humanoïde.
- **Toutes**, ou un tank : une version vaut pour toutes ses formes, sauf là où l'humanoïde a la sienne. La fiche le dit.
- Cinq gestes tout prêts de plus : danse, révérence, hausse les épaules, montre devant lui, coup de pied.

**Le côté** : plusieurs mouvements se jouent à gauche ou à droite (un regard, une tête penchée, la main levée). « Côté », dans la fiche du mouvement, dit lequel : **au hasard** (d'origine), **toujours à l'endroit**, **toujours en miroir**. Le réglage suit « Ses formes » comme le reste, et n'apparaît que si le miroir change quelque chose. ▶ et le jeu le suivent. Un mouvement modifié se joue comme ses étapes, sauf si on choisit « en miroir » ou « au hasard » ; il part du côté qui était réglé. Les étapes se montrent toujours telles qu'elles sont écrites.

Les curseurs « Coque : cabrer » et « Coque : pencher » d'un geste agissent maintenant aussi debout.

## Données et code

- `settings.robotMoodsStanding` : quel geste du niveau remplace quel mouvement, debout. Facultatif, à côté de `settings.robotMoods`. L'ordre : version de l'humanoïde, version de toutes les formes, mouvement d'origine ([ADR 0317](adr/0317-humeurs-debout-ecrites-en-gestes.md)).
- `settings.robotMoodSides` et `settings.robotMoodSidesStanding` (facultatifs) : le côté, pour toutes les formes et pour l'humanoïde seul. Lus par `moodSide` (`content/robot-moods.ts`), en jeu comme dans l'aperçu.
- `runtime/standing-moods.ts` : la table, écrite dans les canaux et les limites des gestes de l'auteur ([202](202-bras-mains-jambes-dans-les-gestes.md)). Chargée seulement si le niveau permet l'humanoïde (`rendering/visuals.ts`).
- `runtime/robot-mood.ts` : `MoodPose.standing`, l'inclinaison du corps debout.

## Limites

- Les mains ne se rejoignent pas et ne touchent pas la tête ni les hanches : il en fait le mouvement.
- Le modèle low poly de secours garde les humeurs du tank.
- Le côté de quelques mouvements que Personnages ne liste pas (écoute, vertige, effort debout) reste tiré au hasard.
- Au bord du vide pendant la conduite, le tank bascule ; debout, R-01 ne vacille qu'à l'arrêt.
