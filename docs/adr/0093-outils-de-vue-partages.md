# ADR 0093 — Outils de vue partagés entre l'éditeur de salle et l'atelier Meshs

Date : 2026-12-06. Statut : accepté. Implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Détail : [docs/49 § 5.4–5.5](../49-atelier-meshs.md).

## Contexte

L'atelier Meshs (ADR 0092) avait ses propres commandes de caméra (liste de vues, bouton Cadrer) et ne connaissait que le glisser au sol et le pousser/tirer. L'éditeur de salle a déjà un cube de navigation avec zoom et hauteur, une palette Vue / Sélection / Déplacer / Tourner / Échelle, un gizmo et une barre d'outils au-dessus de la vue. La demande : les mêmes outils dans l'atelier, et une barre qui propose les outils adaptés au travail en cours et à la taille de la fenêtre.

## Décision

1. **Extraire, pas recopier.** Le gizmo quitte `rendering/view.ts` pour `rendering/transform-gizmo.ts` (`TransformGizmo`), utilisé par la vue des salles et par la scène Meshs. Les tests de poignée restent ceux de `runtime/editor-pick.ts`.
2. **Le widget de caméra devient générique** : `mountCameraBar(stage, port)` pilote toute caméra orbitale (yaw, pitch, distance, point visé). `mountEditorCameraBar` devient un adaptateur de la session de salle, avec le même DOM et le même comportement. L'atelier fournit son propre port (faces Dessus/Face/Droite/Arrière/Gauche/Dessous, zoom et hauteur à l'échelle de l'asset).
3. **Transformations dans le monde, dans le modèle pur** : `rotateNodes`, `scaleNodes`, `toNodeSpace` et `worldAxesOf` (`content/mesh-asset-edit.ts`), ainsi que `moveSelection`, `rotateSelection`, `scaleSelection` et `transformCenter` (`MeshEditorModel`). Ils agissent sur les éléments ou sur les faces et sommets. La rotation est exacte, car les matrices sont recomposées dans l'espace du parent. L'échelle est exacte aux quarts de tour. Un glisser fait une étape d'historique (clé de geste).
4. **Barre contextuelle à priorités** (`apps/mesh-editor/topbar.ts`) : chaque entrée porte une priorité de 1 à 3. Les entrées sans objet pour la sélection ne sont pas montrées. Le repli dans « ⋯ » se fait selon la largeur réelle, mesurée seulement quand le mode, le type de sélection ou la largeur changent.
5. **Validation sans copie** : la validation d'une commande vérifie le schéma sans renvoyer la copie de zod. Le partage structurel promis par l'historique (ADR 0092) devient réel, et la vue garde ses tampons et ses matériaux.

## Options écartées

- **Copier le gizmo dans la scène Meshs** : deux implémentations à maintenir, des couleurs et des tailles qui divergent.
- **`TransformControls` de three.js** : une dépendance d'exemple de plus, et un comportement et un aspect différents de ceux des salles.
- **Une barre qui défile** (comme celle des salles) : à 1024 px, les outils principaux sortiraient de l'écran. Le repli par priorité garde les verbes du mode visibles.
- **Recloner (`structuredClone`) après validation** : même coût que la copie de zod.

## Conséquences

- `rendering/view.ts` perd environ 40 lignes. `apps/editor-camera-bar.ts` garde ses exports. Les tests navigateur des salles (`agir-studio`, `animation-editor`, `imported-models`, `robot-view` : 58 tests) passent sans modification.
- Le test de déplacement d'un enfant de groupe tourné, jusque-là une limite documentée de l'ADR 0092, est désormais exact (`toNodeSpace`).
- Prochain ADR libre : 0094.
