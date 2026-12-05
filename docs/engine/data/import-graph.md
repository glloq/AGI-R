# Graphe réel des imports de `src/`

Produit par `node tools/engine-audit/import-graph.mjs` à partir des fichiers source (pas de la documentation). Ne pas modifier à la main.

- 363 modules TypeScript, 81689 lignes.
- Arêtes entre modules : 1001 statiques, 157 dynamiques (`import()`), 325 de types seuls (effacées au build).
- Cycles d’imports statiques : **0**.
- Frontières de couches franchies : **0**.

## Dossiers

```mermaid
flowchart LR
  racine["(racine)<br/>1 modules · 79 lignes"]
  apps["apps<br/>88 modules · 24428 lignes"]
  audio["audio<br/>2 modules · 202 lignes"]
  content["content<br/>125 modules · 20493 lignes"]
  core["core<br/>9 modules · 962 lignes"]
  loading["loading<br/>11 modules · 650 lignes"]
  rendering["rendering<br/>81 modules · 23629 lignes"]
  runtime["runtime<br/>46 modules · 11246 lignes"]
  racine -.->|6 dyn.| apps
  racine -->|2| loading
  apps -->|2| audio
  apps -->|195 · 5 dyn. · 54 types| content
  apps -->|9 · 1 types| core
  apps -->|9 · 27 dyn. · 2 types| loading
  apps -->|16 · 23 dyn. · 20 types| rendering
  apps -->|33 · 1 dyn. · 22 types| runtime
  audio -.-|1 types| content
  audio -->|1| runtime
  content -.-|1 types| core
  loading -->|6| content
  loading -.-|2 types| core
  rendering -->|41 · 56 types| content
  rendering -->|2| loading
  rendering -->|20 · 12 types| runtime
  runtime -->|33 · 1 dyn. · 35 types| content
  runtime -->|8 · 2 types| core
```

Flèche pleine : imports statiques ; pointillée : seulement dynamiques ou de types.

| De | Vers | Statiques | Dynamiques | Types |
|---|---|---|---|---|
| (racine) | apps | 0 | 6 | 0 |
| (racine) | loading | 2 | 0 | 0 |
| apps | audio | 2 | 0 | 0 |
| apps | content | 195 | 5 | 54 |
| apps | core | 9 | 0 | 1 |
| apps | loading | 9 | 27 | 2 |
| apps | rendering | 16 | 23 | 20 |
| apps | runtime | 33 | 1 | 22 |
| audio | content | 0 | 0 | 1 |
| audio | runtime | 1 | 0 | 0 |
| content | core | 0 | 0 | 1 |
| loading | content | 6 | 0 | 0 |
| loading | core | 0 | 0 | 2 |
| rendering | content | 41 | 0 | 56 |
| rendering | loading | 2 | 0 | 0 |
| rendering | runtime | 20 | 0 | 12 |
| runtime | content | 33 | 1 | 35 |
| runtime | core | 8 | 0 | 2 |

## Ce que chaque entrée atteint sans import dynamique

| Entrée | Fichier | Modules | Lignes | Atteint three |
|---|---|---|---|---|
| player | `apps/play.ts` | 176 | 43799 | oui |
| lab | `apps/lab.ts` | 181 | 44354 | oui |
| studio2d | `apps/studio.ts` | 52 | 11248 | non |
| benchmark | `apps/benchmark.ts` | 167 | 43157 | oui |
| session | `apps/session.ts` | 163 | 42511 | oui |
| boot | `main.ts` | 4 | 371 | non |

## Modules les plus gros

| Fichier | Lignes | Imports sortants | Importé par |
|---|---|---|---|
| `rendering/kit/assets.ts` | 2691 | 27 | 1 |
| `runtime/world.ts` | 2396 | 44 | 6 |
| `rendering/view.ts` | 1642 | 42 | 1 |
| `content/room.ts` | 1457 | 14 | 83 |
| `apps/animation-editor/index.ts` | 1416 | 23 | 1 |
| `apps/sandbox-editor.ts` | 1345 | 23 | 1 |
| `apps/session.ts` | 1315 | 39 | 6 |
| `apps/automation-editor/reactions-panel.ts` | 1313 | 8 | 1 |
| `runtime/terminal-engine.ts` | 1194 | 3 | 2 |
| `apps/automation-editor/index.ts` | 1166 | 20 | 1 |
| `apps/object-panel.ts` | 1115 | 17 | 1 |
| `runtime/animation/engine.ts` | 957 | 3 | 2 |
| `content/asset-kit.ts` | 898 | 0 | 21 |
| `content/terminals.ts` | 801 | 5 | 10 |
| `rendering/kit/assets-decor-20.ts` | 721 | 2 | 1 |
| `apps/floor-plan-dialog.ts` | 715 | 10 | 1 |
| `apps/level-dialog.ts` | 693 | 17 | 1 |
| `content/animation/edit.ts` | 683 | 2 | 13 |
| `rendering/kit/assets-decor-18.ts` | 676 | 2 | 1 |
| `rendering/kit/assets-decor-16.ts` | 652 | 2 | 2 |
| `apps/automation-editor/graph-view.ts` | 651 | 4 | 1 |
| `rendering/kit/assets-decor-19.ts` | 651 | 2 | 1 |
| `content/floor-plan.ts` | 644 | 3 | 7 |
| `apps/terminal-editor/index.ts` | 640 | 7 | 1 |
| `rendering/kit/assets-decor-15.ts` | 618 | 2 | 1 |

## Modules les plus importés

| Fichier | Importé par |
|---|---|
| `content/room.ts` | 83 |
| `content/room-builder.ts` | 37 |
| `rendering/kit/mesher.ts` | 28 |
| `rendering/kit/parts.ts` | 25 |
| `content/asset-kit.ts` | 21 |
| `apps/dom.ts` | 19 |
| `content/animation/schema.ts` | 14 |
| `content/prefabs.ts` | 14 |
| `content/room-edit.ts` | 14 |
| `content/surface-materials.ts` | 14 |
| `content/validation-messages.ts` | 14 |
| `apps/icons.ts` | 13 |
| `apps/layout.ts` | 13 |
| `content/animation/edit.ts` | 13 |
| `content/presentation-maps.ts` | 13 |

## Cycles

Aucun.

## Frontières franchies

Aucune.

## Imports dynamiques (157)

- `apps/active-kit.ts ⇢ rendering/kit/pack.ts`
- `apps/active-kit.ts ⇢ rendering/kit/pack.ts`
- `apps/active-models.ts ⇢ loading/bundled-models.ts`
- `apps/active-models.ts ⇢ loading/model-store.ts`
- `apps/active-models.ts ⇢ rendering/imported-model.ts`
- `apps/automation-editor/index.ts ⇢ apps/why-dialog.ts`
- `apps/entity-fields.ts ⇢ loading/pictures.ts`
- `apps/entity-fields.ts ⇢ loading/pictures.ts`
- `apps/entity-fields.ts ⇢ loading/pictures.ts`
- `apps/focus-panels.ts ⇢ loading/pictures.ts`
- `apps/interaction-focus.ts ⇢ apps/focus-panels.ts`
- `apps/interaction-focus.ts ⇢ apps/focus-panels.ts`
- `apps/lab-editing.ts ⇢ apps/animation-editor/index.ts`
- `apps/lab-editing.ts ⇢ apps/automation-editor/index.ts`
- `apps/lab-editing.ts ⇢ apps/level-dialog.ts`
- `apps/lab-editing.ts ⇢ apps/terminal-editor/index.ts`
- `apps/lab-editing.ts ⇢ rendering/thumbnails.ts`
- `apps/lab.ts ⇢ apps/lab-editing.ts`
- `apps/lab.ts ⇢ apps/studio-draft.ts`
- `apps/lab.ts ⇢ apps/why-dialog.ts`
- `apps/lab.ts ⇢ content/room-bundle.ts`
- `apps/lab.ts ⇢ content/room-bundle.ts`
- `apps/lab.ts ⇢ content/texture-import.ts`
- `apps/lab.ts ⇢ loading/bundled-models.ts`
- `apps/lab.ts ⇢ loading/model-store.ts`
- `apps/lab.ts ⇢ loading/model-store.ts`
- `apps/lab.ts ⇢ loading/texture-store.ts`
- `apps/lab.ts ⇢ loading/texture-store.ts`
- `apps/lab.ts ⇢ rendering/glb.ts`
- `apps/model-dialog.ts ⇢ content/model-manifest.ts`
- `apps/model-dialog.ts ⇢ loading/model-store.ts`
- `apps/model-dialog.ts ⇢ rendering/imported-model.ts`
- `apps/model-dialog.ts ⇢ rendering/imported-model.ts`
- `apps/model-dialog.ts ⇢ rendering/model-preview.ts`
- `apps/object-panel.ts ⇢ apps/focus-widgets.ts`
- `apps/object-panel.ts ⇢ content/image-library.ts`
- `apps/object-panel.ts ⇢ loading/pictures.ts`
- `apps/object-panel.ts ⇢ rendering/console/face-painter.ts`
- `apps/object-panel.ts ⇢ rendering/surfaces/artworks.ts`
- `apps/sandbox-editor.ts ⇢ apps/why-dialog.ts`
- `apps/sandbox-editor.ts ⇢ loading/pictures.ts`
- `apps/sandbox-editor.ts ⇢ loading/pictures.ts`
- `apps/sandbox-editor.ts ⇢ runtime/world.ts`
- `apps/session.ts ⇢ apps/browser-protocol.ts`
- `apps/session.ts ⇢ apps/terminal-ui.ts`
- `apps/session.ts ⇢ loading/pictures.ts`
- `apps/session.ts ⇢ loading/pictures.ts`
- `apps/studio-catalog.ts ⇢ rendering/thumbnails.ts`
- `apps/studio-kit.ts ⇢ loading/kit-store.ts`
- `apps/studio-kit.ts ⇢ loading/kit-store.ts`
- `apps/studio-kit.ts ⇢ loading/kit-store.ts`
- `apps/studio-kit.ts ⇢ loading/pictures.ts`
- `apps/studio-kit.ts ⇢ rendering/glb-export.ts`
- `apps/studio-kit.ts ⇢ rendering/glb-export.ts`
- `apps/studio-kit.ts ⇢ rendering/kit/pack.ts`
- `apps/studio-models.ts ⇢ apps/model-dialog.ts`
- `apps/studio-models.ts ⇢ loading/model-store.ts`
- `apps/studio-models.ts ⇢ rendering/model-export.ts`
- `apps/studio-test.ts ⇢ rendering/kit/pack.ts`
- `apps/studio-textures.ts ⇢ loading/texture-store.ts`
- `apps/studio-textures.ts ⇢ rendering/surfaces/texture-pack.ts`
- `apps/studio-textures.ts ⇢ rendering/surfaces/texture-pack.ts`
- `apps/studio.ts ⇢ apps/room-json-schema.ts`
- `apps/studio.ts ⇢ loading/kit-store.ts`
- `apps/studio.ts ⇢ loading/kit-store.ts`
- `apps/studio.ts ⇢ loading/kit-store.ts`
- `apps/studio.ts ⇢ loading/pictures.ts`
- `apps/studio.ts ⇢ rendering/glb-export.ts`
- `apps/studio.ts ⇢ rendering/glb-export.ts`
- `apps/studio.ts ⇢ rendering/glb.ts`
- `apps/studio.ts ⇢ rendering/glb.ts`
- `apps/studio.ts ⇢ rendering/kit/pack.ts`
- `content/lab-catalog.ts ⇢ content/animation-scenes.ts`
- `content/lab-catalog.ts ⇢ content/animation-scenes.ts`
- `content/lab-catalog.ts ⇢ content/animation-scenes.ts`
- `content/lab-catalog.ts ⇢ content/animation-scenes.ts`
- `content/lab-catalog.ts ⇢ content/animation-scenes.ts`
- `content/lab-catalog.ts ⇢ content/animation-scenes.ts`
- `content/lab-catalog.ts ⇢ content/animation-stress.ts`
- `content/lab-catalog.ts ⇢ content/archives-lab.ts`
- `content/lab-catalog.ts ⇢ content/archives-lab.ts`
- `content/lab-catalog.ts ⇢ content/automation-blocks-lab.ts`
- `content/lab-catalog.ts ⇢ content/battery-lab.ts`
- `content/lab-catalog.ts ⇢ content/combination-lab.ts`
- `content/lab-catalog.ts ⇢ content/demo-room.ts`
- `content/lab-catalog.ts ⇢ content/door-gallery-2-lab.ts`
- `content/lab-catalog.ts ⇢ content/door-gallery-lab.ts`
- `content/lab-catalog.ts ⇢ content/focus-lab.ts`
- `content/lab-catalog.ts ⇢ content/heights-room.ts`
- `content/lab-catalog.ts ⇢ content/kit-gallery.ts`
- `content/lab-catalog.ts ⇢ content/modules-lab.ts`
- `content/lab-catalog.ts ⇢ content/mood-lab.ts`
- `content/lab-catalog.ts ⇢ content/number-controls-lab.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/presentation-maps.ts`
- `content/lab-catalog.ts ⇢ content/puzzle-basics-lab.ts`
- `content/lab-catalog.ts ⇢ content/reactions-lab.ts`
- `content/lab-catalog.ts ⇢ content/robot-arm-lab.ts`
- `content/lab-catalog.ts ⇢ content/rough-terrain-room.ts`
- `content/lab-catalog.ts ⇢ content/sandbox-objectives.ts`
- `content/lab-catalog.ts ⇢ content/showcase-room.ts`
- `content/lab-catalog.ts ⇢ content/single-lamp-room.ts`
- `content/lab-catalog.ts ⇢ content/speaker-lab.ts`
- `content/lab-catalog.ts ⇢ content/stack-lab.ts`
- `content/lab-catalog.ts ⇢ content/surveillance-lab.ts`
- `content/lab-catalog.ts ⇢ content/terminals-lab.ts`
- `content/presentation-maps.ts ⇢ content/console-lab.ts`
- `content/presentation-maps.ts ⇢ content/elevator-lab.ts`
- `content/presentation-maps.ts ⇢ content/lab-prefab-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lab-prefab-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lab-prefab-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lab-prefab-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lab-prefab-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lab-prefab-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lens-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lens-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lens-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lens-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lens-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lens-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lens-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lens-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lens-scenes.ts`
- `content/presentation-maps.ts ⇢ content/lighting-lab.ts`
- `content/presentation-maps.ts ⇢ content/mask-scenes.ts`
- `content/presentation-maps.ts ⇢ content/mask-scenes.ts`
- `content/presentation-maps.ts ⇢ content/mask-scenes.ts`
- `content/presentation-maps.ts ⇢ content/materials-lab.ts`
- `content/presentation-maps.ts ⇢ content/photo-optics-scenes.ts`
- `content/presentation-maps.ts ⇢ content/photo-optics-scenes.ts`
- `content/presentation-maps.ts ⇢ content/photo-optics-scenes.ts`
- `content/presentation-maps.ts ⇢ content/photo-optics-scenes.ts`
- `content/presentation-maps.ts ⇢ content/photo-optics-scenes.ts`
- `content/presentation-maps.ts ⇢ content/photo-optics-scenes.ts`
- `content/presentation-maps.ts ⇢ content/sandbox-objectives.ts`
- `content/presentation-maps.ts ⇢ content/terrain-lab.ts`
- `loading/pictures.ts ⇢ loading/texture-store.ts`
- `loading/pictures.ts ⇢ loading/texture-store.ts`
- `main.ts ⇢ apps/benchmark.ts`
- `main.ts ⇢ apps/demo.ts`
- `main.ts ⇢ apps/lab.ts`
- `main.ts ⇢ apps/play.ts`
- `main.ts ⇢ apps/studio-test.ts`
- `main.ts ⇢ apps/studio.ts`
- `rendering/view.ts ⇢ rendering/debug-layers.ts`
- `runtime/world.ts ⇢ content/reactions.ts`
