# Graphe réel des imports de `src/`

Produit par `node tools/engine-audit/import-graph.mjs` à partir des fichiers source (pas de la documentation). Ne pas modifier à la main.

- 578 modules TypeScript, 140155 lignes.
- Arêtes entre modules : 1826 statiques, 168 dynamiques (`import()`), 595 de types seuls (effacées au build).
- Cycles d’imports statiques : **0**.
- Frontières de couches franchies : **0**.

## Dossiers

```mermaid
flowchart LR
  racine["(racine)<br/>2 modules · 89 lignes"]
  apps["apps<br/>167 modules · 50876 lignes"]
  audio["audio<br/>6 modules · 382 lignes"]
  content["content<br/>181 modules · 36657 lignes"]
  core["core<br/>11 modules · 1186 lignes"]
  geometry["geometry<br/>14 modules · 4073 lignes"]
  loading["loading<br/>20 modules · 1102 lignes"]
  rendering["rendering<br/>112 modules · 29934 lignes"]
  runtime["runtime<br/>65 modules · 15856 lignes"]
  racine -->|1 · 7 dyn.| apps
  racine -->|4 · 1 dyn.| loading
  apps -->|11 · 1 types| audio
  apps -->|436 · 14 dyn. · 115 types| content
  apps -->|13 · 1 types| core
  apps -->|16 · 3 types| geometry
  apps -->|13 · 36 dyn. · 6 types| loading
  apps -->|33 · 35 dyn. · 29 types| rendering
  apps -->|68 · 1 dyn. · 30 types| runtime
  audio -->|2 · 3 types| content
  audio -->|2| runtime
  content -->|3 · 1 types| core
  content -->|16 · 2 types| geometry
  loading -->|14 · 1 dyn. · 2 types| content
  loading -.-|2 types| core
  rendering -->|65 · 75 types| content
  rendering -->|3| core
  rendering -->|10 · 1 types| geometry
  rendering -->|2| loading
  rendering -->|26 · 14 types| runtime
  runtime -->|57 · 1 dyn. · 52 types| content
  runtime -->|10 · 2 types| core
```

Flèche pleine : imports statiques ; pointillée : seulement dynamiques ou de types.

| De | Vers | Statiques | Dynamiques | Types |
|---|---|---|---|---|
| (racine) | apps | 1 | 7 | 0 |
| (racine) | loading | 4 | 1 | 0 |
| apps | audio | 11 | 0 | 1 |
| apps | content | 436 | 14 | 115 |
| apps | core | 13 | 0 | 1 |
| apps | geometry | 16 | 0 | 3 |
| apps | loading | 13 | 36 | 6 |
| apps | rendering | 33 | 35 | 29 |
| apps | runtime | 68 | 1 | 30 |
| audio | content | 2 | 0 | 3 |
| audio | runtime | 2 | 0 | 0 |
| content | core | 3 | 0 | 1 |
| content | geometry | 16 | 0 | 2 |
| loading | content | 14 | 1 | 2 |
| loading | core | 0 | 0 | 2 |
| rendering | content | 65 | 0 | 75 |
| rendering | core | 3 | 0 | 0 |
| rendering | geometry | 10 | 0 | 1 |
| rendering | loading | 2 | 0 | 0 |
| rendering | runtime | 26 | 0 | 14 |
| runtime | content | 57 | 1 | 52 |
| runtime | core | 10 | 0 | 2 |

## Ce que chaque entrée atteint sans import dynamique

| Entrée | Fichier | Modules | Lignes | Atteint three |
|---|---|---|---|---|
| game | `game.ts` | 200 | 37587 | oui |
| player | `apps/play.ts` | 204 | 41131 | oui |
| lab | `apps/lab.ts` | 215 | 43568 | oui |
| studio2d | `apps/studio.ts` | 88 | 18534 | oui |
| benchmark | `apps/benchmark.ts` | 184 | 36204 | oui |
| session | `apps/session.ts` | 180 | 35615 | oui |
| boot | `main.ts` | 6 | 408 | non |

## Modules les plus gros

| Fichier | Lignes | Imports sortants | Importé par |
|---|---|---|---|
| `runtime/world.ts` | 3367 | 53 | 6 |
| `apps/mesh-editor/model.ts` | 2436 | 17 | 3 |
| `rendering/view.ts` | 2145 | 56 | 1 |
| `apps/sandbox-editor.ts` | 1913 | 38 | 1 |
| `apps/session.ts` | 1895 | 53 | 6 |
| `apps/floor-plan-dialog.ts` | 1809 | 19 | 1 |
| `apps/automation-editor/reactions-panel.ts` | 1667 | 24 | 1 |
| `apps/object-panel.ts` | 1612 | 31 | 1 |
| `apps/animation-editor/index.ts` | 1596 | 32 | 1 |
| `content/room.ts` | 1578 | 22 | 55 |
| `content/floor-plan.ts` | 1504 | 7 | 17 |
| `runtime/terminal-engine.ts` | 1361 | 3 | 2 |
| `content/floor-plan-ducts.ts` | 1276 | 2 | 7 |
| `apps/automation-editor/index.ts` | 1234 | 23 | 1 |
| `apps/mesh-editor/viewport.ts` | 1195 | 12 | 1 |
| `rendering/kit/assets.ts` | 1157 | 6 | 3 |
| `apps/sound-editor/index.ts` | 1135 | 21 | 1 |
| `runtime/animation/engine.ts` | 1000 | 3 | 3 |
| `content/terminals.ts` | 957 | 6 | 21 |
| `apps/tube-tool.ts` | 943 | 9 | 1 |
| `content/asset-kit.ts` | 928 | 0 | 29 |
| `apps/mesh-editor/inspector.ts` | 901 | 10 | 1 |
| `content/room-migrations.ts` | 886 | 4 | 17 |
| `apps/animation-editor/gesture-pane.ts` | 877 | 18 | 1 |
| `apps/mesh-editor/index.ts` | 865 | 25 | 1 |

## Modules les plus importés

| Fichier | Importé par |
|---|---|
| `content/room.ts` | 55 |
| `apps/dom.ts` | 35 |
| `rendering/kit/mesher.ts` | 33 |
| `rendering/kit/parts.ts` | 30 |
| `apps/icons.ts` | 29 |
| `content/asset-kit.ts` | 29 |
| `content/reactions.ts` | 24 |
| `content/surface-materials.ts` | 21 |
| `content/terminals.ts` | 21 |
| `geometry/mesh.ts` | 20 |
| `content/level-settings.ts` | 19 |
| `apps/layout.ts` | 18 |
| `content/model-manifest.ts` | 18 |
| `content/room-edit.ts` | 18 |
| `content/validation-messages.ts` | 18 |

## Cycles

Aucun.

## Frontières franchies

Aucune.

## Imports dynamiques (168)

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
- `apps/equipment-side.ts ⇢ content/poster-library.ts`
- `apps/focus-panels.ts ⇢ loading/pictures.ts`
- `apps/interaction-focus.ts ⇢ apps/focus-panels.ts`
- `apps/interaction-focus.ts ⇢ apps/focus-panels.ts`
- `apps/lab-editing.ts ⇢ apps/animation-editor/index.ts`
- `apps/lab-editing.ts ⇢ apps/automation-editor/index.ts`
- `apps/lab-editing.ts ⇢ apps/level-dialog.ts`
- `apps/lab-editing.ts ⇢ apps/mesh-editor/index.ts`
- `apps/lab-editing.ts ⇢ apps/sound-editor/index.ts`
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
- `apps/robot-view-hud.ts ⇢ apps/robot-view-controls.ts`
- `apps/sandbox-editor.ts ⇢ apps/why-dialog.ts`
- `apps/sandbox-editor.ts ⇢ loading/author-pictures.ts`
- `apps/sandbox-editor.ts ⇢ loading/author-pictures.ts`
- `apps/sandbox-editor.ts ⇢ runtime/world.ts`
- `apps/session.ts ⇢ apps/browser-protocol.ts`
- `apps/session.ts ⇢ apps/key-hints-hud.ts`
- `apps/session.ts ⇢ apps/terminal-ui.ts`
- `apps/session.ts ⇢ apps/zia-box.ts`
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
- `apps/terminal-editor/face-preview.ts ⇢ rendering/console/face-painter.ts`
- `apps/terminal-editor/face-preview.ts ⇢ rendering/console/motion.ts`
- `apps/terminal-editor/face-preview.ts ⇢ rendering/console/paint.ts`
- `content/asset-gallery-specs.ts ⇢ content/kit-gallery.ts`
- `content/asset-gallery-specs.ts ⇢ content/puzzle-basics-lab.ts`
- `content/asset-gallery-specs.ts ⇢ content/speaker-lab.ts`
- `content/asset-gallery-specs.ts ⇢ content/surveillance-lab.ts`
- `content/lab-catalog.ts ⇢ content/maps/complexe.ts`
- `content/lab-catalog.ts ⇢ content/maps/noir.ts`
- `content/lab-catalog.ts ⇢ content/sandbox-objectives.ts`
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
- `rendering/capsule-loader.ts ⇢ rendering/capsule-visual.ts`
- `rendering/console/screen.ts ⇢ rendering/console/motion.ts`
- `rendering/floor-lines-loader.ts ⇢ rendering/floor-lines.ts`
- `rendering/imported-model.ts ⇢ rendering/form-models.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-1.ts`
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
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-2.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-20.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-21.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-22.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-23.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-24.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-25.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-26.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-27.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-29.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-3.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-4.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-5.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-6.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-7.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-8.ts`
- `rendering/kit/decor-lots.ts ⇢ rendering/kit/assets-decor-9.ts`
- `rendering/view.ts ⇢ rendering/debug-layers.ts`
- `runtime/families.ts ⇢ runtime/animation/engine.ts`
- `runtime/families.ts ⇢ runtime/push-blocks.ts`
- `runtime/families.ts ⇢ runtime/terminals.ts`
- `runtime/journey.ts ⇢ runtime/checkpoint-legacy.ts`
- `runtime/world.ts ⇢ content/reactions.ts`
