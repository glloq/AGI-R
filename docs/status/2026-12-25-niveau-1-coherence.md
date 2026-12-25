# Niveau 1 : trois formes, portes de décor, cohérence des pièces (2026-12-25)

Demandes de greg, 25 décembre 2026.

- **Le rond ne tombait pas** : poussée, une pièce tourne (ADR 0151). Sa boîte devenait plus large que le trou et elle
  était renvoyée d'un bord à l'autre sans fin. Une pièce dont le centre est au-dessus du vide et que plusieurs bords retiennent se
  recentre et se redresse maintenant (`PushBlocks.settle`) ; sur un seul bord, elle bascule comme avant. `tests/shape-sorter.test.ts`
  pousse les trois formes, décalées jusqu'à 18 cm et tournées ; sans la correction, le rond et le triangle y échouent.
- **Table** : guides retirés, petits trous à égale distance du carré, collerette du triangle centrée (elle l'était par sa boîte,
  soit 16 cm à côté). Toboggan encastré dans la table : on peut le remonter après être tombé.
- **Objets qui se traversaient** : sept paires séparées (tabouret et vitrine de Rouge, fauteuil et bureau, banquettes…) ;
  `tests/niveau-1-pieces.test.ts` les refuse désormais.
- **Portes de décor** : douze. Étoiles, boulier, anneaux et tapis chiffrés du test 1 retirés (sans rapport avec le tri).
- Limite : fluidité non mesurée sur une vraie carte graphique.

## Mémoire graphique au changement de salle

L'essai « endurance » de la CI trouvait 42 formes au lieu de 34 sur une machine lente. Reproduit en ralentissant le processeur 4 à 8 fois ; deux causes dans `src/rendering/view.ts` :

- le R-01 low poly, dessiné quand le modèle importé tarde, n'était pas libéré à son remplacement (`LowPolyRobot.freeShapes`) ;
- une préparation des shaders relancée pendant le chargement du faisceau de la lampe se terminait sans lui (`loadBeam` : un seul chargement, attendu par tous).

L'essai attend aussi le modèle importé avant de mesurer : la préparation repart à son arrivée.
