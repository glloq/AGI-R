# Graphe réel des imports de `src/`

Produit par `node tools/engine-audit/import-graph.mjs` à partir des fichiers source (pas de la documentation). Ne pas modifier à la main.

- 459 modules TypeScript, 99848 lignes.
- Arêtes entre modules : 1332 statiques, 209 dynamiques (`import()`), 455 de types seuls (effacées au build).
- Cycles d’imports statiques : **0**.
- Frontières de couches franchies : **0**.

## Dossiers

```mermaid
flowchart LR
  racine["(racine)<br/>2 modules · 86 lignes"]
  apps["apps<br/>118 modules · 31900 lignes"]
  audio["audio<br/>2 modules · 202 lignes"]
  content["content<br/>168 modules · 28380 lignes"]
  core["core<br/>10 modules · 1002 lignes"]
  loading["loading<br/>18 modules · 931 lignes"]
  rendering["rendering<br/>91 modules · 24877 lignes"]
  runtime["runtime<br/>50 modules · 12470 lignes"]
  racine -->|1 · 7 dyn.| apps
  racine -->|4 · 1 dyn.| loading
  apps -->|2| audio
  apps -->|294 · 12 dyn. · 79 types| content
  apps -->|12 · 1 types| core
  apps -->|9 · 30 dyn. · 2 types| loading
  apps -->|25 · 24 dyn. · 22 types| rendering
  apps -->|42 · 1 dyn. · 25 types| runtime
  audio -.-|1 types| content
  audio -->|1| runtime
  content -->|2 · 2 types| core
  loading -->|12 · 1 types| content
  loading -.-|2 types| core
  rendering -->|44 · 63 types| content
  rendering -.-|1 types| core
  rendering -->|2| loading
  rendering -->|21 · 13 types| runtime
  runtime -->|41 · 1 dyn. · 41 types| content
  runtime -->|10 · 2 types| core
```

Flèche pleine : imports statiques ; pointillée : seulement dynamiques ou de types.

| De | Vers | Statiques | Dynamiques | Types |
|---|---|---|---|---|
| (racine) | apps | 1 | 7 | 0 |
| (racine) | loading | 4 | 1 | 0 |
| apps | audio | 2 | 0 | 0 |
| apps | content | 294 | 12 | 79 |
| apps | core | 12 | 0 | 1 |
| apps | loading | 9 | 30 | 2 |
| apps | rendering | 25 | 24 | 22 |
| apps | runtime | 42 | 1 | 25 |
| audio | content | 0 | 0 | 1 |
| audio | runtime | 1 | 0 | 0 |
| content | core | 2 | 0 | 2 |
| loading | content | 12 | 0 | 1 |
| loading | core | 0 | 0 | 2 |
| rendering | content | 44 | 0 | 63 |
| rendering | core | 0 | 0 | 1 |
| rendering | loading | 2 | 0 | 0 |
| rendering | runtime | 21 | 0 | 13 |
| runtime | content | 41 | 1 | 41 |
| runtime | core | 10 | 0 | 2 |

## Ce que chaque entrée atteint sans import dynamique

| Entrée | Fichier | Modules | Lignes | Atteint three |
|---|---|---|---|---|
| game | `game.ts` | 176 | 35766 | oui |
| player | `apps/play.ts` | 175 | 36503 | oui |
| lab | `apps/lab.ts` | 182 | 37989 | oui |
| studio2d | `apps/studio.ts` | 73 | 17273 | oui |
| benchmark | `apps/benchmark.ts` | 161 | 34593 | oui |
| session | `apps/session.ts` | 156 | 33818 | oui |
| boot | `main.ts` | 6 | 407 | non |

## Modules les plus gros

| Fichier | Lignes | Imports sortants | Importé par |
|---|---|---|---|
| `rendering/kit/assets.ts` | 2645 | 5 | 2 |
| `runtime/world.ts` | 2590 | 48 | 6 |
| `rendering/view.ts` | 1775 | 46 | 1 |
| `apps/automation-editor/reactions-panel.ts` | 1550 | 20 | 1 |
| `apps/sandbox-editor.ts` | 1502 | 29 | 1 |
| `apps/session.ts` | 1444 | 44 | 6 |
| `apps/animation-editor/index.ts` | 1420 | 23 | 1 |
| `runtime/terminal-engine.ts` | 1334 | 3 | 2 |
| `content/room.ts` | 1274 | 17 | 53 |
| `apps/object-panel.ts` | 1258 | 23 | 1 |
| `apps/automation-editor/index.ts` | 1182 | 20 | 1 |
| `content/floor-plan.ts` | 975 | 4 | 15 |
| `runtime/animation/engine.ts` | 957 | 3 | 2 |
| `content/terminals.ts` | 934 | 5 | 21 |
| `apps/floor-plan-dialog.ts` | 924 | 13 | 1 |
| `content/asset-kit.ts` | 923 | 0 | 25 |
| `apps/terminal-editor/index.ts` | 809 | 18 | 1 |
| `apps/level-dialog.ts` | 782 | 20 | 1 |
| `runtime/reactions.ts` | 729 | 2 | 3 |
| `rendering/kit/assets-decor-20.ts` | 721 | 2 | 1 |
| `content/animation/edit.ts` | 683 | 2 | 14 |
| `rendering/kit/assets-decor-18.ts` | 676 | 2 | 1 |
| `rendering/kit/assets-decor-16.ts` | 652 | 2 | 2 |
| `apps/automation-editor/graph-view.ts` | 651 | 4 | 1 |
| `rendering/kit/assets-decor-19.ts` | 651 | 2 | 1 |

## Modules les plus importés

| Fichier | Importé par |
|---|---|
| `content/room.ts` | 53 |
| `content/room-migrations.ts` | 43 |
| `content/room-builder.ts` | 37 |
| `rendering/kit/mesher.ts` | 29 |
| `rendering/kit/parts.ts` | 27 |
| `apps/dom.ts` | 25 |
| `content/asset-kit.ts` | 25 |
| `content/terminals.ts` | 21 |
| `apps/icons.ts` | 20 |
| `content/level-settings.ts` | 19 |
| `content/reactions.ts` | 18 |
| `content/surface-materials.ts` | 17 |
| `content/animation/properties.ts` | 16 |
| `content/animation/schema.ts` | 16 |
| `content/room-edit.ts` | 16 |

## Cycles

Aucun.

## Frontières franchies

Aucune.

## Imports dynamiques (209)

- `apps/active-kit.ts ⇢ rendering/kit/pack.ts`
- `apps/active-kit.ts ⇢ rendering/kit/pack.ts`
- `apps/active-models.ts ⇢ loading/bundled-models.ts`
- `apps/active-models.ts ⇢ rendering/imported-model.ts`
- `apps/author-sources.ts ⇢ loading/model-store.ts`
- `apps/automation-editor/index.ts ⇢ apps/why-dialog.ts`
- `apps/campaign-dialog.ts ⇢ loading/game-images.ts`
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
- `apps/lab.ts ⇢ apps/campaign-dialog.ts`
- `apps/lab.ts ⇢ apps/lab-editing.ts`
- `apps/lab.ts ⇢ apps/resource-monitor/index.ts`
- `apps/lab.ts ⇢ apps/studio-draft.ts`
- `apps/lab.ts ⇢ apps/why-dialog.ts`
- `apps/lab.ts ⇢ content/bundled-models.ts`
- `apps/lab.ts ⇢ content/bundled-models.ts`
- `apps/lab.ts ⇢ content/bundled-models.ts`
- `apps/lab.ts ⇢ content/game-export.ts`
- `apps/lab.ts ⇢ content/level-container.ts`
- `apps/lab.ts ⇢ content/level-loader.ts`
- `apps/lab.ts ⇢ content/room-bundle.ts`
- `apps/lab.ts ⇢ content/texture-import.ts`
- `apps/lab.ts ⇢ loading/game-images.ts`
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
- `apps/object-panel.ts ⇢ content/terminal-edit.ts`
- `apps/object-panel.ts ⇢ content/terminal-roles.ts`
- `apps/object-panel.ts ⇢ loading/author-pictures.ts`
- `apps/object-panel.ts ⇢ rendering/console/face-painter.ts`
- `apps/object-panel.ts ⇢ rendering/surfaces/artworks.ts`
- `apps/plan/kit-pictures.ts ⇢ rendering/thumbnails.ts`
- `apps/resource-monitor/monitor.ts ⇢ loading/model-store.ts`
- `apps/resource-monitor/monitor.ts ⇢ loading/texture-store.ts`
- `apps/sandbox-editor.ts ⇢ apps/why-dialog.ts`
- `apps/sandbox-editor.ts ⇢ loading/author-pictures.ts`
- `apps/sandbox-editor.ts ⇢ loading/author-pictures.ts`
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
- `content/lab-catalog.ts ⇢ content/capabilities-lab.ts`
- `content/lab-catalog.ts ⇢ content/combination-lab.ts`
- `content/lab-catalog.ts ⇢ content/demos/bureaux.ts`
- `content/lab-catalog.ts ⇢ content/demos/hangar.ts`
- `content/lab-catalog.ts ⇢ content/demos/optique.ts`
- `content/lab-catalog.ts ⇢ content/demos/reveil.ts`
- `content/lab-catalog.ts ⇢ content/door-gallery-2-lab.ts`
- `content/lab-catalog.ts ⇢ content/door-gallery-lab.ts`
- `content/lab-catalog.ts ⇢ content/floor-lines-lab.ts`
- `content/lab-catalog.ts ⇢ content/focus-lab.ts`
- `content/lab-catalog.ts ⇢ content/heights-room.ts`
- `content/lab-catalog.ts ⇢ content/interior-plan-lab.ts`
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
- `content/lab-catalog.ts ⇢ content/push-lab.ts`
- `content/lab-catalog.ts ⇢ content/reactions-lab.ts`
- `content/lab-catalog.ts ⇢ content/robot-arm-lab.ts`
- `content/lab-catalog.ts ⇢ content/robot-modes-lab.ts`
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
- `loading/author-pictures.ts ⇢ loading/texture-store.ts`
- `loading/texture-store.ts ⇢ loading/webp-optimizer.ts`
- `loading/texture-store.ts ⇢ loading/webp-optimizer.ts`
- `main.ts ⇢ apps/benchmark.ts`
- `main.ts ⇢ apps/demo.ts`
- `main.ts ⇢ apps/lab.ts`
- `main.ts ⇢ apps/play.ts`
- `main.ts ⇢ apps/studio-decor.ts`
- `main.ts ⇢ apps/studio-test.ts`
- `main.ts ⇢ apps/studio.ts`
- `main.ts ⇢ loading/texture-store.ts`
- `rendering/floor-lines-loader.ts ⇢ rendering/floor-lines.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-10.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-11.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-12.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-13.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-14.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-15.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-16.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-17.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-18.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-19.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-20.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-21.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-22.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-23.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-24.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-25.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-26.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-27.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-3.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-4.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-5.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-6.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-7.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-8.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-9.ts`
- `rendering/view.ts ⇢ rendering/debug-layers.ts`
- `runtime/journey.ts ⇢ runtime/checkpoint-legacy.ts`
- `runtime/world.ts ⇢ content/reactions.ts`
