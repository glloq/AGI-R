# Actionneurs et portes : le principe

Un seul outil « Actionneurs » réunit tout ce que R-01 peut utiliser pour agir, et tout ce qui peut servir de variable au niveau. Les énigmes se montent ensuite dans Orchestrer. Parties de décembre retirées (audit, lots, tests) : voir [HISTORIQUE](HISTORIQUE.md). Les numéros de section n'ont pas changé.

## 2. Le principe retenu

- **Outils → « Actionneurs »** remplace « Énigmes » et « Objets et socles » : des **pièces seules**
  (un bouton, un digicode, une zone, une caisse à pousser, une disquette…), choisies par
  **icônes** avec le nom au survol (principe de greg pour les sélections). Ce qui les relie se fait
  dans Automatiser/Logique et, pour le mouvement, dans Animer. La fiche de chaque pièce garde son
  bouton « Que fait-il ? » vers Automatiser.
- **Portes** : un outil à part dans Outils (groupe « Parcours »), parce qu'elles vivent dans le
  plan (murs) et que greg veut les poser **en 3D** dans Construire.
- Deux tailles, deux mécaniques :
  - **Humaine** (porte, porte coulissante) : **automatique par défaut** (zone d'approche), ou sur
    signal ;
  - **Robot** (passage bas, accès aux conduits) : ouvertures propres au robot (ouvert, grille,
    trappe coulissante 4 sens, trappe à pousser).
- **Le mouvement est une catégorie liée au visuel** : chaque aspect dit quels mouvements il permet
  et lequel il prend par défaut. Une porte de grange coulisse, un rideau métallique monte, une
  porte en bois bat ; plus de porte de grange qui monte.

### Catégories de mouvement (portes humaines)

| Mouvement | Icône | Aspects qui le permettent (défaut en gras) |
|---|---|---|
| Monte | flèche haut | **Rideau métallique**, **Industrielle**, Grille, Sas, panneau lisse |
| Descend dans le sol | flèche bas | Grille, Industrielle, panneau lisse |
| Coulisse (1 vantail) | flèche côté | **Grange**, **Grille**, Vitrée, Sas, Chambre froide, panneau lisse |
| Coulisse (2 vantaux) | 2 flèches | **Vitrée**, **Ascenseur**, **Sas**, Industrielle, panneau lisse |
| Bat (1 battant) | quart de cercle | **Bois**, **Bureau**, **Coupe-feu**, **Étanche à volant**, Chambre froide, Vitrée, panneau lisse |
| Bat (2 battants) | 2 quarts | Bureau, Vitrée, Bois, Coupe-feu, panneau lisse |
| Battante à ressort (R-01 pousse) | quart + ressort | Bureau, Vitrée, Bois, panneau lisse — **AC-6** |
| Pont-levis, trappe haute/basse, coffre | — | **AC-7** |

Une porte sans mouvement écrit garde son comportement d'avant : une porte (`door`) monte et une
coulissante (`sliding`) coulisse, **sauf** si son aspect ne le permet pas : elle prend alors le
mouvement par défaut de l'aspect (la grange coulisse). Le champ `motion` est **optionnel** : aucune
montée de schéma (règle MD-4).
