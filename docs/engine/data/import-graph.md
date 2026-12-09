# Graphe réel des imports de `src/`

Produit par `node tools/engine-audit/import-graph.mjs` à partir des fichiers source (pas de la documentation). Ne pas modifier à la main.

- 562 modules TypeScript, 128841 lignes.
- Arêtes entre modules : 1704 statiques, 237 dynamiques (`import()`), 560 de types seuls (effacées au build).
- Cycles d’imports statiques : **0**.
- Frontières de couches franchies : **2**.

## Dossiers

```mermaid
flowchart LR
  racine["(racine)<br/>2 modules · 91 lignes"]
  apps["apps<br/>150 modules · 45377 lignes"]
  audio["audio<br/>2 modules · 209 lignes"]
  content["content<br/>205 modules · 35403 lignes"]
  core["core<br/>11 modules · 1158 lignes"]
  geometry["geometry<br/>13 modules · 3834 lignes"]
  loading["loading<br/>20 modules · 1102 lignes"]
  rendering["rendering<br/>102 modules · 27322 lignes"]
  runtime["runtime<br/>57 modules · 14345 lignes"]
  racine -->|1 · 7 dyn.| apps
  racine -->|4 · 1 dyn.| loading
  racine -->|1 · 1 dyn.| runtime
  apps -->|3| audio
  apps -->|386 · 13 dyn. · 102 types| content
  apps -->|13 · 1 types| core
  apps -->|15 · 3 types| geometry
  apps -->|13 · 36 dyn. · 6 types| loading
  apps -->|31 · 32 dyn. · 26 types| rendering
  apps -->|59 · 1 dyn. · 27 types| runtime
  audio -.-|1 types| content
  audio -->|1| runtime
  content -->|3 · 1 types| core
  content -->|13 · 2 types| geometry
  loading -->|14 · 1 dyn. · 2 types| content
  loading -.-|2 types| core
  rendering -->|56 · 68 types| content
  rendering -->|2 · 1 types| core
  rendering -->|7 · 1 types| geometry
  rendering -->|2| loading
  rendering -->|22 · 13 types| runtime
  runtime -->|46 · 1 dyn. · 46 types| content
  runtime -->|10 · 2 types| core
```

Flèche pleine : imports statiques ; pointillée : seulement dynamiques ou de types.

| De | Vers | Statiques | Dynamiques | Types |
|---|---|---|---|---|
| (racine) | apps | 1 | 7 | 0 |
| (racine) | loading | 4 | 1 | 0 |
| (racine) | runtime | 1 | 1 | 0 |
| apps | audio | 3 | 0 | 0 |
| apps | content | 386 | 13 | 102 |
| apps | core | 13 | 0 | 1 |
| apps | geometry | 15 | 0 | 3 |
| apps | loading | 13 | 36 | 6 |
| apps | rendering | 31 | 32 | 26 |
| apps | runtime | 59 | 1 | 27 |
| audio | content | 0 | 0 | 1 |
| audio | runtime | 1 | 0 | 0 |
| content | core | 3 | 0 | 1 |
| content | geometry | 13 | 0 | 2 |
| loading | content | 14 | 1 | 2 |
| loading | core | 0 | 0 | 2 |
| rendering | content | 56 | 0 | 68 |
| rendering | core | 2 | 0 | 1 |
| rendering | geometry | 7 | 0 | 1 |
| rendering | loading | 2 | 0 | 0 |
| rendering | runtime | 22 | 0 | 13 |
| runtime | content | 46 | 1 | 46 |
| runtime | core | 10 | 0 | 2 |

## Ce que chaque entrée atteint sans import dynamique

| Entrée | Fichier | Modules | Lignes | Atteint three |
|---|---|---|---|---|
| game | `game.ts` | 186 | 37427 | oui |
| player | `apps/play.ts` | 187 | 39173 | oui |
| lab | `apps/lab.ts` | 197 | 41355 | oui |
| studio2d | `apps/studio.ts` | 78 | 18127 | oui |
| benchmark | `apps/benchmark.ts` | 171 | 36264 | oui |
| session | `apps/session.ts` | 166 | 35475 | oui |
| boot | `main.ts` | 6 | 409 | non |

## Modules les plus gros

| Fichier | Lignes | Imports sortants | Importé par |
|---|---|---|---|
| `runtime/world.ts` | 3017 | 51 | 6 |
| `rendering/kit/assets.ts` | 2645 | 5 | 2 |
| `apps/mesh-editor/model.ts` | 2436 | 17 | 3 |
| `rendering/view.ts` | 1873 | 49 | 1 |
| `apps/session.ts` | 1658 | 46 | 6 |
| `apps/sandbox-editor.ts` | 1643 | 34 | 1 |
| `apps/animation-editor/index.ts` | 1596 | 32 | 1 |
| `apps/automation-editor/reactions-panel.ts` | 1550 | 20 | 1 |
| `apps/object-panel.ts` | 1517 | 28 | 1 |
| `runtime/terminal-engine.ts` | 1334 | 3 | 2 |
| `content/room.ts` | 1330 | 18 | 55 |
| `content/floor-plan.ts` | 1223 | 5 | 16 |
| `apps/floor-plan-dialog.ts` | 1192 | 16 | 1 |
| `apps/mesh-editor/viewport.ts` | 1192 | 12 | 1 |
| `apps/automation-editor/index.ts` | 1186 | 21 | 1 |
| `runtime/animation/engine.ts` | 980 | 3 | 2 |
| `content/terminals.ts` | 934 | 5 | 21 |
| `content/asset-kit.ts` | 923 | 0 | 30 |
| `apps/mesh-editor/inspector.ts` | 901 | 10 | 1 |
| `apps/animation-editor/gesture-pane.ts` | 877 | 18 | 1 |
| `apps/mesh-editor/index.ts` | 865 | 25 | 1 |
| `apps/terminal-editor/index.ts` | 808 | 18 | 1 |
| `apps/level-dialog.ts` | 792 | 21 | 1 |
| `apps/tube-tool.ts` | 787 | 7 | 1 |
| `geometry/operations.ts` | 778 | 1 | 11 |

## Modules les plus importés

| Fichier | Importé par |
|---|---|
| `content/room.ts` | 55 |
| `content/room-migrations.ts` | 45 |
| `content/room-builder.ts` | 38 |
| `content/asset-kit.ts` | 30 |
| `rendering/kit/mesher.ts` | 29 |
| `apps/dom.ts` | 28 |
| `rendering/kit/parts.ts` | 27 |
| `apps/icons.ts` | 26 |
| `content/terminals.ts` | 21 |
| `content/reactions.ts` | 20 |
| `content/surface-materials.ts` | 20 |
| `content/level-settings.ts` | 19 |
| `content/animation/schema.ts` | 18 |
| `content/model-manifest.ts` | 18 |
| `content/validation-messages.ts` | 18 |

## Cycles

Aucun.

## Frontières franchies

- game.ts → runtime/families.ts (static)
- main.ts → runtime/families.ts (dynamic)

## Imports dynamiques (237)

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
- `apps/lab-editing.ts ⇢ apps/mesh-editor/index.ts`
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
- `apps/mesh-editor/index.ts ⇢ apps/mesh-editor/picture-picker.ts`
- `apps/mesh-editor/index.ts ⇢ loading/mesh-asset-store.ts`
- `apps/mesh-editor/index.ts ⇢ loading/model-store.ts`
- `apps/mesh-editor/index.ts ⇢ rendering/kit/decor-lots.ts`
- `apps/mesh-editor/index.ts ⇢ rendering/mesh-asset/kit-source.ts`
- `apps/mesh-editor/inspector.ts ⇢ apps/mesh-editor/picture-picker.ts`
- `apps/mesh-editor/library.ts ⇢ loading/model-store.ts`
- `apps/mesh-editor/library.ts ⇢ rendering/kit/decor-lots.ts`
- `apps/mesh-editor/library.ts ⇢ rendering/mesh-asset/kit-source.ts`
- `apps/mesh-editor/persistence.ts ⇢ loading/mesh-asset-store.ts`
- `apps/mesh-editor/persistence.ts ⇢ loading/model-store.ts`
- `apps/mesh-editor/persistence.ts ⇢ rendering/imported-model.ts`
- `apps/mesh-editor/persistence.ts ⇢ rendering/mesh-asset/glb.ts`
- `apps/mesh-editor/persistence.ts ⇢ rendering/mesh-asset/glb.ts`
- `apps/mesh-editor/persistence.ts ⇢ rendering/mesh-asset/glb.ts`
- `apps/mesh-editor/picture-picker.ts ⇢ content/poster-library.ts`
- `apps/mesh-editor/pictures.ts ⇢ loading/pictures.ts`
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
- `content/lab-catalog.ts ⇢ content/duct-plan-lab.ts`
- `content/lab-catalog.ts ⇢ content/floor-lines-lab.ts`
- `content/lab-catalog.ts ⇢ content/focus-lab.ts`
- `content/lab-catalog.ts ⇢ content/heights-room.ts`
- `content/lab-catalog.ts ⇢ content/interior-plan-lab.ts`
- `content/lab-catalog.ts ⇢ content/mesh-config-lab.ts`
- `content/lab-catalog.ts ⇢ content/mood-lab.ts`
- `content/lab-catalog.ts ⇢ content/motions-lab.ts`
- `content/lab-catalog.ts ⇢ content/number-controls-lab.ts`
- `content/lab-catalog.ts ⇢ content/outside-duct-lab.ts`
- `content/lab-catalog.ts ⇢ content/physics-lab.ts`
- `content/lab-catalog.ts ⇢ content/portal-plan-lab.ts`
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
- `content/lab-catalog.ts ⇢ content/raised-duct-lab.ts`
- `content/lab-catalog.ts ⇢ content/raised-floor-lab.ts`
- `content/lab-catalog.ts ⇢ content/reactions-lab.ts`
- `content/lab-catalog.ts ⇢ content/robot-arm-lab.ts`
- `content/lab-catalog.ts ⇢ content/robot-modes-lab.ts`
- `content/lab-catalog.ts ⇢ content/sandbox-objectives.ts`
- `content/lab-catalog.ts ⇢ content/single-lamp-room.ts`
- `content/lab-catalog.ts ⇢ content/stack-lab.ts`
- `content/lab-catalog.ts ⇢ content/terminals-lab.ts`
- `content/lab-catalog.ts ⇢ content/tubes-lab.ts`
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
- `loading/author-pictures.ts ⇢ content/poster-library.ts`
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
- `main.ts ⇢ runtime/families.ts`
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
- `runtime/families.ts ⇢ runtime/terminals.ts`
- `runtime/journey.ts ⇢ runtime/checkpoint-legacy.ts`
- `runtime/world.ts ⇢ content/reactions.ts`
