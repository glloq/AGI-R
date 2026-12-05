# Graphe réel des imports de `src/`

Produit par `node tools/engine-audit/import-graph.mjs` à partir des fichiers source (pas de la documentation). Ne pas modifier à la main.

- 391 modules TypeScript, 88098 lignes.
- Arêtes entre modules : 1133 statiques, 161 dynamiques (`import()`), 357 de types seuls (effacées au build).
- Cycles d’imports statiques : **0**.
- Frontières de couches franchies : **0**.

## Dossiers

```mermaid
flowchart LR
  racine["(racine)<br/>1 modules · 79 lignes"]
  apps["apps<br/>100 modules · 27532 lignes"]
  audio["audio<br/>2 modules · 202 lignes"]
  content["content<br/>138 modules · 23166 lignes"]
  core["core<br/>9 modules · 962 lignes"]
  loading["loading<br/>11 modules · 650 lignes"]
  rendering["rendering<br/>82 modules · 23786 lignes"]
  runtime["runtime<br/>48 modules · 11721 lignes"]
  racine -.->|6 dyn.| apps
  racine -->|2| loading
  apps -->|2| audio
  apps -->|244 · 5 dyn. · 64 types| content
  apps -->|9 · 1 types| core
  apps -->|9 · 27 dyn. · 2 types| loading
  apps -->|18 · 23 dyn. · 20 types| rendering
  apps -->|35 · 1 dyn. · 24 types| runtime
  audio -.-|1 types| content
  audio -->|1| runtime
  content -.-|1 types| core
  loading -->|6| content
  loading -.-|2 types| core
  rendering -->|42 · 56 types| content
  rendering -->|2| loading
  rendering -->|21 · 12 types| runtime
  runtime -->|37 · 1 dyn. · 37 types| content
  runtime -->|8 · 2 types| core
```

Flèche pleine : imports statiques ; pointillée : seulement dynamiques ou de types.

| De | Vers | Statiques | Dynamiques | Types |
|---|---|---|---|---|
| (racine) | apps | 0 | 6 | 0 |
| (racine) | loading | 2 | 0 | 0 |
| apps | audio | 2 | 0 | 0 |
| apps | content | 244 | 5 | 64 |
| apps | core | 9 | 0 | 1 |
| apps | loading | 9 | 27 | 2 |
| apps | rendering | 18 | 23 | 20 |
| apps | runtime | 35 | 1 | 24 |
| audio | content | 0 | 0 | 1 |
| audio | runtime | 1 | 0 | 0 |
| content | core | 0 | 0 | 1 |
| loading | content | 6 | 0 | 0 |
| loading | core | 0 | 0 | 2 |
| rendering | content | 42 | 0 | 56 |
| rendering | loading | 2 | 0 | 0 |
| rendering | runtime | 21 | 0 | 12 |
| runtime | content | 37 | 1 | 37 |
| runtime | core | 8 | 0 | 2 |

## Ce que chaque entrée atteint sans import dynamique

| Entrée | Fichier | Modules | Lignes | Atteint three |
|---|---|---|---|---|
| player | `apps/play.ts` | 182 | 45831 | oui |
| lab | `apps/lab.ts` | 188 | 45709 | oui |
| studio2d | `apps/studio.ts` | 88 | 27051 | oui |
| benchmark | `apps/benchmark.ts` | 173 | 44481 | oui |
| session | `apps/session.ts` | 168 | 43758 | oui |
| boot | `main.ts` | 4 | 371 | non |

## Modules les plus gros

| Fichier | Lignes | Imports sortants | Importé par |
|---|---|---|---|
| `rendering/kit/assets.ts` | 2687 | 27 | 1 |
| `runtime/world.ts` | 2436 | 47 | 6 |
| `rendering/view.ts` | 1677 | 44 | 1 |
| `apps/automation-editor/reactions-panel.ts` | 1538 | 18 | 1 |
| `content/room.ts` | 1519 | 16 | 84 |
| `apps/sandbox-editor.ts` | 1438 | 25 | 1 |
| `apps/animation-editor/index.ts` | 1416 | 23 | 1 |
| `apps/session.ts` | 1359 | 39 | 6 |
| `runtime/terminal-engine.ts` | 1194 | 3 | 2 |
| `apps/automation-editor/index.ts` | 1174 | 20 | 1 |
| `apps/object-panel.ts` | 1103 | 17 | 1 |
| `runtime/animation/engine.ts` | 957 | 3 | 2 |
| `content/asset-kit.ts` | 898 | 0 | 22 |
| `content/terminals.ts` | 820 | 5 | 16 |
| `runtime/reactions.ts` | 725 | 2 | 3 |
| `rendering/kit/assets-decor-20.ts` | 721 | 2 | 1 |
| `apps/floor-plan-dialog.ts` | 719 | 10 | 1 |
| `apps/level-dialog.ts` | 693 | 17 | 1 |
| `content/animation/edit.ts` | 683 | 2 | 14 |
| `rendering/kit/assets-decor-18.ts` | 676 | 2 | 1 |
| `content/floor-plan.ts` | 670 | 3 | 11 |
| `apps/terminal-editor/index.ts` | 658 | 14 | 1 |
| `rendering/kit/assets-decor-16.ts` | 652 | 2 | 2 |
| `apps/automation-editor/graph-view.ts` | 651 | 4 | 1 |
| `rendering/kit/assets-decor-19.ts` | 651 | 2 | 1 |

## Modules les plus importés

| Fichier | Importé par |
|---|---|
| `content/room.ts` | 84 |
| `content/room-builder.ts` | 34 |
| `rendering/kit/mesher.ts` | 28 |
| `rendering/kit/parts.ts` | 25 |
| `content/asset-kit.ts` | 22 |
| `apps/dom.ts` | 20 |
| `content/animation/properties.ts` | 16 |
| `content/animation/schema.ts` | 16 |
| `content/reactions.ts` | 16 |
| `content/room-edit.ts` | 16 |
| `content/surface-materials.ts` | 16 |
| `content/terminals.ts` | 16 |
| `apps/icons.ts` | 15 |
| `content/animation/edit.ts` | 14 |
| `content/validation-messages.ts` | 14 |

## Cycles

Aucun.

## Frontières franchies

Aucune.

## Imports dynamiques (161)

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
- `content/asset-galleries.ts ⇢ content/sandbox-objectives.ts`
- `content/asset-gallery-specs.ts ⇢ content/kit-gallery.ts`
- `content/asset-gallery-specs.ts ⇢ content/puzzle-basics-lab.ts`
- `content/asset-gallery-specs.ts ⇢ content/speaker-lab.ts`
- `content/asset-gallery-specs.ts ⇢ content/surveillance-lab.ts`
- `content/lab-catalog.ts ⇢ content/animation-scenes.ts`
- `content/lab-catalog.ts ⇢ content/animation-scenes.ts`
- `content/lab-catalog.ts ⇢ content/animation-scenes.ts`
- `content/lab-catalog.ts ⇢ content/animation-scenes.ts`
- `content/lab-catalog.ts ⇢ content/animation-scenes.ts`
- `content/lab-catalog.ts ⇢ content/animation-scenes.ts`
- `content/lab-catalog.ts ⇢ content/animation-stress.ts`
- `content/lab-catalog.ts ⇢ content/archives-lab.ts`
- `content/lab-catalog.ts ⇢ content/archives-lab.ts`
- `content/lab-catalog.ts ⇢ content/asset-galleries.ts`
- `content/lab-catalog.ts ⇢ content/asset-galleries.ts`
- `content/lab-catalog.ts ⇢ content/automation-blocks-lab.ts`
- `content/lab-catalog.ts ⇢ content/combination-lab.ts`
- `content/lab-catalog.ts ⇢ content/demos/bureaux.ts`
- `content/lab-catalog.ts ⇢ content/demos/hangar.ts`
- `content/lab-catalog.ts ⇢ content/demos/optique.ts`
- `content/lab-catalog.ts ⇢ content/demos/reveil.ts`
- `content/lab-catalog.ts ⇢ content/door-gallery-2-lab.ts`
- `content/lab-catalog.ts ⇢ content/door-gallery-lab.ts`
- `content/lab-catalog.ts ⇢ content/focus-lab.ts`
- `content/lab-catalog.ts ⇢ content/heights-room.ts`
- `content/lab-catalog.ts ⇢ content/mesh-config-lab.ts`
- `content/lab-catalog.ts ⇢ content/mood-lab.ts`
- `content/lab-catalog.ts ⇢ content/motions-lab.ts`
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
- `content/lab-catalog.ts ⇢ content/reactions-lab.ts`
- `content/lab-catalog.ts ⇢ content/robot-arm-lab.ts`
- `content/lab-catalog.ts ⇢ content/sandbox-objectives.ts`
- `content/lab-catalog.ts ⇢ content/single-lamp-room.ts`
- `content/lab-catalog.ts ⇢ content/stack-lab.ts`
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
