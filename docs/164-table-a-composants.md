# 164 — La table à composants (lots LOGIQUE-1, puis CIRCUIT)

Date : 2026-12-23. Demande de greg : un mini-jeu logique avec les portes logiques du kit, « sous forme de table à brancher et placer les composants pour atteindre un résultat à la sortie ». ADR 0236.

## 1. D'où viennent les symboles

Les puces à six pattes vues dans la carte Usine sont le modèle `logic-unit` du kit : cinq portes OU et une mémoire, posées « en coulisses » (l'éditeur les montre, le jeu les calcule sans les dessiner). Elles font marcher le vrai niveau. La table reprend leur forme et leurs quatre opérations de base, avec les mots d'Orchestrer : ce que le joueur apprend sur la table est ce que l'auteur utilise.

## 2. Ce que fait le joueur (LOGIQUE-1)

E sur la table ouvre sa plaque dans la fenêtre commune des mini-jeux (docs/86).

- **Tiroir** : des composants ET, OU, OU EX (exclusif) et NON, dont un de trop.
- **Plaque** : les entrées A à D à gauche, des emplacements au milieu, la sortie à droite.
- **Fils** : d'une sortie vers une entrée. Une sortie peut nourrir plusieurs entrées, une entrée lit un seul fil. Une boucle est refusée, avec sa raison.
- **Résultat à obtenir** : une ligne par état des entrées, « voulu » et « obtenu ». Un clic sur une ligne, ou sur l'interrupteur d'une entrée, montre le signal dans les fils (jaune = 1, bleu = 0, pointillé = rien).
- **Gagné** dès que toutes les lignes sont justes, quel que soit le circuit : la table active son signal (porte, lumière, réaction).

Tout se fait en glissant ou en deux clics (prendre, poser), au doigt comme à la souris. Au clavier : flèches, Entrée, Suppr, Échap pour reposer. Le circuit en cours est gardé quand la fenêtre se ferme.

**La table 3D montre le montage** (CIRCUIT-3) : les composants attendent dans le bac, à l'avant de la plaque ; quand le joueur ferme la fenêtre, ceux qu'il a posés sont sur leur emplacement, avec leurs fils. La table change aussi avec les réglages de l'auteur (entrées, emplacements, tiroir).

## 3. Ce que règle l'auteur

Outils › Mini-jeux › « Table à composants » (à part des quatre bornes d'arcade), puis dans l'inspecteur :

- **Difficulté**, six niveaux :

| Niveau | Entrées | Composants nécessaires | Emplacements |
|---|---|---|---|
| Découverte | 2 | 1 | 1 |
| Facile | 2 | 2 | 2 |
| Moyen | 3 | 2 | 3 |
| Difficile | 3 | 3 | 4 |
| Expert | 3 | 4 | 6 |
| Maître | 4 | 5 | 6 |

- **Autre circuit** (tirage), l'aperçu de la table, **Voir la solution** (dessinée et en mots), **Essayer dans sa fenêtre**.
- **Résultat à obtenir** (CIRCUIT-2) : « Tiré au sort » (la difficulté ci-dessus) ou « Écrit par moi », qui part du tirage affiché :
  - **Entrées** : 2, 3 ou 4. En ajouter une ne change pas le résultat, l'enlever le rend.
  - **Sortie voulue** : une ligne par état des entrées, un clic la passe de 0 à 1.
  - **Composants du tiroir** : − et + pour ET, OU, OU EX et NON, sept au plus. La plaque a autant d'emplacements que de composants, six au plus.
  - Le Lab dit aussitôt si c'est **possible** et avec combien de composants, **trop simple** (un fil suffit) ou **impossible**. « Composer le tiroir » met alors les composants du plus court circuit.
  - Une table impossible est signalée dans « À vérifier ».
- **Récompense**, comme toute énigme. Avancé : graine, repartir de zéro, le monde continue.

Chaque tirage a une solution, et aucun circuit plus court ne marche avec les composants du tiroir (vérifié au tirage).

## 4. Dans le code

- `src/content/logic-table.ts` : règles pures (tirage, pose, fils, valeurs, solution).
- `src/content/logic-solver.ts` (CIRCUIT-2) : le plus court circuit d'un résultat écrit. Recherche exacte à deux et trois entrées (tout résultat y a un tiroir). À quatre, elle s'arrête après 600 000 essais (0,3 s au pire) : le Lab dit alors qu'il n'a pas pu tout essayer.
- `src/apps/logic-table-game.ts` : le jeu ; `src/apps/logic-table-sheet.ts` : la fiche du Lab.
- `terminal.circuit.own` : `result` (la colonne « voulu », de haut en bas) et `drawer`. Absent, la table est tirée.
- `terminal.circuit` : champ facultatif du mécanisme `terminal`, sans montée de schéma.
- `logic-table` : modèle du kit, lot de décor 38.
- La fenêtre des mini-jeux accepte un jeu hors catalogue d'arcade (`OwnGame`) : une autre famille (électrique, optique, docs/86 § 11) s'y branchera de la même façon.

## 5. Coût

- Départ du jeu : 443,9 → 444,1 ko gzip. Le jeu (environ 6 ko gzip) et le modèle ne se chargent que dans un niveau qui a une table.
- Le montage en 3D (CIRCUIT-3) refait la géométrie de la table à la fermeture de la fenêtre : même objet, même matériau, aucun dessin de plus (16 avant et après dans la salle de test), 600 triangles au plus. Départ du jeu : +0,3 ko gzip.
- Aucune image dessinée tant que rien ne change : ni boucle, ni minuterie.

## 6. Suite possible

1. **CIRCUIT-5** : les entrées de la table peuvent être de vrais signaux du niveau (interrupteurs, capteurs).
2. **CIRCUIT-4** : composants à ramasser dans le niveau pour remplir le tiroir ; mémoire et minuterie.
