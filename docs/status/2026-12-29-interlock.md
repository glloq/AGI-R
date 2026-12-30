# INTERLOCK — 2026-12-29

Branche `proto/mosaique-mecanique`, base 69ea0823c0ae7769cb0a986e786bb3e8c8c06ff0. Intégration préparée à partir du prototype V3 validé par l'auteur.

## Lot
- Panneau de 9 × 7 cellules, 12 axes fixes et quarts de tour. Collision aux positions indexées : un mouvement qui sortirait du cadre ou occuperait déjà une cellule est refusé avec les axes responsables. Les dégagements sont permis hors de l'empreinte cible mais dans le cadre. Aucune simulation continue des trajectoires ; une variante 3D pourra soulever une plaque.
- Inscription G2 `interlock` dans le catalogue existant, icône, règles et commandes. Rendu Canvas par l'interface d'arcade commune, événementiel, avec deux sens sur clic ou boutons, sélection clavier, plan cible, annulation et indice. Succès par la sortie de victoire standard.
- Six tailles existantes : 8/14/20/28/32/44 rotations optimales, 58 départs certifiés et sélectionnés de façon déterministe par la graine. Aucune migration, aucune modification du moteur de physique ni de la fenêtre commune.
- Préservation de la version autonome que greg a validée dans `prototypes/mosaique-mecanique/AGI-R-INTERLOCK-V3.html`.

## Vérification de résolution
| Plateau | États accessibles | Solutions dans la composante | Départ validé : minimum |
|---|---:|---:|---:|
| Pressage | 1 352 | 1 | 28 |
| Dégagement | 6 808 | 1 | 32 |
| Interférence | 877 | 1 | 44 |

La recherche en largeur part de l'empreinte cible. Les 9 037 états accessibles, les 216 888 tentatives de rotation (64 600 rotations autorisées), les collisions par occupation indépendante, la réversibilité et l'absence de blocage irrécupérable ont été contrôlés. Le prédécesseur optimal d'un état réduit toujours sa distance d'une unité. L'invariant de victoire est la couverture exacte de l'empreinte, pas l'identité des plaques.
Interférence : 44/46 cellules couvertes au départ ; impossible d'atteindre la solution sans passer à 37/46 ou moins. Une solution avec couverture minimale 37 existe. Les 58 départs sélectionnables ont été rejoués jusqu'à la victoire via `game.step` et ses clics, sur les mêmes données et règles que le rendu.

## Tests exécutés
- 8 tests du fichier `tests/interlock.test.ts` exécutés localement via Node 24 (suppression des types, adaptateur local de Vitest et de la fabrique arcade : le jeu, ses contrôles, sa logique et les assertions restent ceux du fichier). 8/8 réussis. Parité exhaustive avec le prototype HTML inclus.
- Syntaxe TypeScript contrôlée par `node:module.stripTypeScriptTypes`. Six rendus de jeu, plan et indice contrôlés avec un contexte Canvas factice ; ce n'est pas un test de navigateur.
- Repris sur `main` le 2026-12-30 (branche `claude/project-thread-ljkgh3`) : typecheck, lint et toute la suite unitaire passés (7 356 tests). Dans un vrai navigateur, `interlock` est joué jusqu'à la victoire depuis la borne G2 (jeu, taille 7) et dans le Lab (fiche et essai), par les tests ARC-06 de `mini-jeux-fenetre.spec.ts` et `mini-jeux-fiche.spec.ts` ; le chemin de touches vient de `tests/interlock-path.ts`.
- Poids mesuré : 4,2 ko gz, chargés seulement à l'ouverture du jeu. Jeu initial 454,3 ko gz hors boot.
- Mesure ponctuelle Node 24 : construction 0,7–4,5 ms ; recherche exhaustive 12,6–133,2 ms, non qualifiés sur PC ancien. Modules TypeScript ensemble : 21,4 ko source / 6,9 ko gzip brut. Indice calculé seulement à la demande, pas de nouveau rendu continu.

## Essai reproductible
Dans le Lab : Interactions › Mini-jeux, poser une borne G2, sélectionner INTERLOCK, taille 7 (« Maître »), graine 0. Essayer dans sa fenêtre : la cible indique 44/46 et 44 coups minimum. Les clics refusés doivent signaler les obstacles sans incrémenter les coups. Résoudre, éventuellement via Indice : la fenêtre commune doit appeler sa victoire et le terminal donne son signal.
Le test de catalogue exporte et relit chaque jeu G2 via une vraie borne. Pas d'ajout à Complexe pour ce lot : le terminal et le mécanisme de borne sont déjà existants, et faute de test de placement / budget global local on évite de modifier sa disposition. Le plateau reste testable dans le Lab et dans le HTML autonome.
