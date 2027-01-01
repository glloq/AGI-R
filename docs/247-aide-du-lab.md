# 247 · L'aide du Lab, onglet par onglet

**Demande** (greg, 2026-12-31) : un tuto à la première ouverture (les sept onglets et leur rôle, puis chaque onglet ouvert l'un après l'autre, avec Suivant, Précédent, Passer le tuto), et les mêmes étapes rejouées par « Aide » dans chaque onglet. Maquette validée le même jour ; lot 1 demandé : le bouton Aide.

## Ce qui n'allait pas

« Aide » montrait le même long texte dans les sept onglets, sur Construire seul. Il disait que R tourne d'un pas : R commence une rotation au clavier, Maj + R fait le quart de tour.

## Ce que fait « Aide »

- **En édition** : la visite de l'onglet ouvert. La zone expliquée reste éclairée, le reste est assombri, une carte la commente. Suivant, Précédent, ← →, Échap.
- **Dernière page** : les raccourcis de l'onglet, puis « Tout le tuto » (les neuf chapitres, en ouvrant les onglets) et « Commandes de R-01 ».
- **Pendant un test** : les commandes de R-01, comme avant.
- La visite n'appuie que sur des onglets, des tuiles d'outils et les boutons de repli des volets, et les remet en place. Le niveau ne change pas.

## Pour l'écrire

Tout est dans `src/content/lab-guide.ts` : 9 chapitres, 46 étapes. Une étape a un titre, un texte de 330 caractères au plus, les repères `data-*` à éclairer (`show`) et, au besoin, l'onglet à ouvrir avant (`open`) ou l'outil de Construire à montrer ouvert (`tool`). Une zone absente laisse la carte seule au milieu. Un repère peut en nommer deux, séparés par une virgule, quand l'onglet a deux présentations : Animer s'ouvre par étapes ou sur sa timeline ([docs/248](248-animer-par-etapes.md)). `src/apps/lab-guide.ts` joue la liste ; il est chargé au premier clic, jamais par le jeu.

`tests/e2e/aide-du-lab.spec.ts` joue les 46 étapes dans la pièce vide et dans Complexe, et nomme celles dont la zone a disparu. `tests/lab-paths.test.ts` vérifie les chemins cités.

## Suite

1. Proposer « Tout le tuto » à la première ouverture. Rien ne s'ouvre seul pour l'instant.
2. Illustrations dans les cartes, si les zones éclairées ne suffisent pas.
