# 0039 — Éditeur du Lab : bloc fichier, barre de réglages, outils de vue et retrait du panneau Tests

Date : 2026-12-02.

## Contexte

L’éditeur 3D du Lab mélangeait la gestion du fichier de salle, les outils de test et les réglages d’édition. Les pas de grille et de rotation étaient deux curseurs verticaux collés aux outils ; les actions sur la sélection étaient cachées dans un menu « ⋯ » qui ouvrait une fenêtre ; annuler et rétablir étaient dans la colonne d’outils ; le cube de navigation portait six boutons redondants ; un onglet « Tests » sous la vue ouvrait un panneau (simulation pas à pas, rejeu, couches de débogage, trace, signaux, fichiers, matrice de validation) qui réduisait la hauteur de la vue. Le retour des auteurs : la navigation et l’édition doivent être plus directes, et le fichier doit être séparé du reste.

## Décision

- **En-tête** : « AGI-R Lab », puis un **bloc fichier** encadré : nom de la scène ouverte avec Annuler / Rétablir (en édition), Charger, Exporter, Nouvelle scène, et une ligne de statut. Le bouton « Réinitialiser la scène » est retiré (recharger la page relance la scène). Les autres boutons (Plan, Éditer / Tester, Niveau, Éclairage, Aide, Réglages) restent à droite, inchangés.
- **Fenêtres de fichier** : « Charger » reçoit l’ouverture d’une salle JSON, « Plan 2D et fichiers » et les textures importées ; « Exporter » reçoit la salle JSON, la salle avec ses images et les échanges Blender (GLB de la salle, pack de kit).
- **Barre de réglages** (fine, en haut de la vue, en édition) : Grille (5 cm par défaut), Rotation (10° par défaut), puis les actions sur la sélection, grisées sans sélection : Copier (Ctrl+C), Coller (Ctrl+V), Supprimer (Suppr) | Lier (K), Libérer (Maj+K) | Cacher (Ctrl+H), Tout montrer (Alt+H), Bloquer le déplacement (propre à l’éditeur, jamais enregistré). La copie est pure et testée (`copyEntities` dans `content/room-edit.ts`). L’alignement, « Coucher ¼ X/Z », « Centrer la vue » (touche F), « Isoler » (touche I) et le menu « ⋯ » quittent la barre pour qu’elle reste courte ; `arrange()` reste dans le moteur et ses tests unitaires.
- **Outils de vue** (en haut à droite, de haut en bas) : Vue (main, par défaut), Sélection, Déplacer, Tourner, **Échelle**, puis « Garder les proportions ». L’échelle a ses poignées (cubes) dans le gizmo ; le calcul est pur et testé (`scaleBoxes`, `scaleFactor` dans `runtime/editor-pick.ts`) : la face opposée à la poignée reste en place, le dessous reste au sol en hauteur, au pas de la grille, jamais sous 1 cm. Pendant le glissé seuls le contour et un fantôme bougent (pas de reconstruction du maillage) ; la salle change au relâchement, en une étape annulable. « Garder les proportions » presse les trois axes de l’inspecteur, qui suit la même règle.
- **Rotation au pas fin** : un mécanisme, une rampe ou un objet couché, qui ne tourne que par quarts de tour, tourne d’un quart de tour (au lieu d’un refus) et l’éditeur le dit.
- **Navigation** : le cube garde ses faces et son glissé ; le zoom est un curseur vertical à sa gauche (en haut : le plus proche), la hauteur de la caméra un curseur vertical à sa droite. Les six boutons sous le cube sont retirés.
- **Panneau Tests retiré** avec son code (`sandbox-checks.ts`, pause et pas à pas, rejeu, couches de débogage, signaux en direct, lien direct). La vue occupe toute la hauteur sous l’en-tête. Le moteur garde `setDebug`, `setPaused`, `step`, `recording`, `runtime/replay.ts` et `core/sandbox-check.ts`, testés en unitaire. La trace des signaux reste dans la page, masquée (`[data-trace]`), comme les attributs `data-*` du canvas : c’est le canal d’observation des tests e2e.

## Conséquences

- Plus de commande dans le Lab pour les couches de débogage (dont la couche optique du guide [docs/28](../28-guide-enigmes-optiques.md)), le rejeu, le pas à pas ni la matrice de validation SB (docs/15, docs/16). Si un de ces outils redevient nécessaire, il reviendra dans la barre de réglages ou les Réglages, pas sous la vue.
- Les e2e qui les utilisaient sont retirés (rejeu, couches, matrice de validation, pas à pas) ou réécrits sur la trace masquée et l’URL.
- Aucun effet sur le runtime, les schémas ni le rendu en jeu ; le gizmo gagne trois poignées (6 maillages partagés, visibles seulement avec l’outil Échelle).
