# CONSTRUIRE-1 — saisie au clavier, quart de tour, coller à la surface, axes du cube (2026-12-17)

Notes de greg 7, 8 et 9 du plan global (q. 841 : R = tourner façon Blender, quart de tour sur Maj+R).

## Ce qui change
- **Saisie façon Blender** (`src/content/transform-command.ts`, `sandbox-editor.ts`) : avec une sélection, `G` (déplacer), `R` (tourner) ou `S` (étirer), puis l'axe (`x`, `y`, `z`) et une valeur. Le bandeau montre la commande lue (`data-typed-transform`, « Déplacer de 10 cm sur X »). Entrée applique (Ctrl+Z revient), Échap annule, Retour arrière efface.
  - Déplacer : centimètres, axe obligatoire. Tourner : degrés, autour de Y par défaut ; X/Z seulement par quarts de tour. Étirer : facteur > 0, sans axe = les trois axes.
- **Maj+R** = quart de tour (l'ancien `R`).
- **Coller à la surface** (`src/content/stick-to-surface.ts`, bouton `data-edit-stick` « ⤓▕ ») : pose la sélection sur ce qu'il y a dessous (dessus d'objet, sinon sol), puis la plaque contre le mur le plus proche à moins de 60 cm. Un mur = `structure: 'wall'` ou un solide haut et mince (anciennes salles sans `structure`).
- **Cube de vue** (`editor-camera-bar.ts`) : lettres X (rouge), Y (vert), Z (bleu).

## Compromis
- `S` avec une sélection lance l'étirement au lieu de glisser la vue (ZQSD). Sans sélection, `S` glisse la vue comme avant.

## Tests
- `tests/transform-command.test.ts`, `tests/stick-to-surface.test.ts` (Node).
- `tests/e2e/construire-saisie.spec.ts` ; Maj+R dans sandbox, agir-studio, construire-plan.
