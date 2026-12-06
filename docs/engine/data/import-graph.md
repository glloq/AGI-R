# Graphe réel des imports de `src/`

Produit par `node tools/engine-audit/import-graph.mjs` à partir des fichiers source (pas de la documentation). Ne pas modifier à la main.

- 410 modules TypeScript, 91322 lignes.
- Arêtes entre modules : 1186 statiques, 172 dynamiques (`import()`), 367 de types seuls (effacées au build).
- Cycles d’imports statiques : **0**.
- Frontières de couches franchies : **0**.

## Dossiers

```mermaid
flowchart LR
  racine["(racine)<br/>1 modules · 79 lignes"]
  apps["apps<br/>105 modules · 28586 lignes"]
  audio["audio<br/>2 modules · 202 lignes"]
  content["content<br/>145 modules · 24535 lignes"]
  core["core<br/>9 modules · 962 lignes"]
  loading["loading<br/>14 modules · 843 lignes"]
  rendering["rendering<br/>85 modules · 23984 lignes"]
  runtime["runtime<br/>49 modules · 12131 lignes"]
  racine -.->|6 dyn.| apps
  racine -->|2| loading
  apps -->|2| audio
  apps -->|253 · 10 dyn. · 65 types| content
  apps -->|9 · 1 types| core
  apps -->|9 · 27 dyn. · 2 types| loading
  apps -->|18 · 24 dyn. · 20 types| rendering
  apps -->|36 · 1 dyn. · 25 types| runtime
  audio -.-|1 types| content
  audio -->|1| runtime
  content -.-|1 types| core
  loading -->|9 · 1 types| content
  loading -.-|2 types| core
  rendering -->|42 · 58 types| content
  rendering -->|2| loading
  rendering -->|21 · 12 types| runtime
  runtime -->|38 · 1 dyn. · 39 types| content
  runtime -->|9 · 2 types| core
```

Flèche pleine : imports statiques ; pointillée : seulement dynamiques ou de types.

| De | Vers | Statiques | Dynamiques | Types |
|---|---|---|---|---|
| (racine) | apps | 0 | 6 | 0 |
| (racine) | loading | 2 | 0 | 0 |
| apps | audio | 2 | 0 | 0 |
| apps | content | 253 | 10 | 65 |
| apps | core | 9 | 0 | 1 |
| apps | loading | 9 | 27 | 2 |
| apps | rendering | 18 | 24 | 20 |
| apps | runtime | 36 | 1 | 25 |
| audio | content | 0 | 0 | 1 |
| audio | runtime | 1 | 0 | 0 |
| content | core | 0 | 0 | 1 |
| loading | content | 9 | 0 | 1 |
| loading | core | 0 | 0 | 2 |
| rendering | content | 42 | 0 | 58 |
| rendering | loading | 2 | 0 | 0 |
| rendering | runtime | 21 | 0 | 12 |
| runtime | content | 38 | 1 | 39 |
| runtime | core | 9 | 0 | 2 |

## Ce que chaque entrée atteint sans import dynamique

| Entrée | Fichier | Modules | Lignes | Atteint three |
|---|---|---|---|---|
| player | `apps/play.ts` | 189 | 47272 | oui |
| lab | `apps/lab.ts` | 196 | 47053 | oui |
| studio2d | `apps/studio.ts` | 91 | 27536 | oui |
| benchmark | `apps/benchmark.ts` | 180 | 45665 | oui |
| session | `apps/session.ts` | 175 | 44894 | oui |
| boot | `main.ts` | 4 | 371 | non |

## Modules les plus gros

| Fichier | Lignes | Imports sortants | Importé par |
|---|---|---|---|
| `rendering/kit/assets.ts` | 2690 | 29 | 1 |
| `runtime/world.ts` | 2542 | 47 | 6 |
| `rendering/view.ts` | 1690 | 45 | 1 |
| `content/room.ts` | 1613 | 16 | 87 |
| `apps/automation-editor/reactions-panel.ts` | 1549 | 20 | 1 |
| `apps/sandbox-editor.ts` | 1440 | 25 | 1 |
| `apps/animation-editor/index.ts` | 1416 | 23 | 1 |
| `apps/session.ts` | 1395 | 40 | 6 |
| `runtime/terminal-engine.ts` | 1194 | 3 | 2 |
| `apps/object-panel.ts` | 1191 | 21 | 1 |
| `apps/automation-editor/index.ts` | 1174 | 20 | 1 |
| `content/floor-plan.ts` | 975 | 4 | 12 |
| `runtime/animation/engine.ts` | 957 | 3 | 2 |
| `apps/floor-plan-dialog.ts` | 924 | 13 | 1 |
| `content/asset-kit.ts` | 910 | 0 | 23 |
| `content/terminals.ts` | 820 | 5 | 16 |
| `apps/level-dialog.ts` | 732 | 19 | 1 |
| `runtime/reactions.ts` | 729 | 2 | 3 |
| `rendering/kit/assets-decor-20.ts` | 721 | 2 | 1 |
| `content/animation/edit.ts` | 683 | 2 | 14 |
| `rendering/kit/assets-decor-18.ts` | 676 | 2 | 1 |
| `apps/terminal-editor/index.ts` | 658 | 14 | 1 |
| `rendering/kit/assets-decor-16.ts` | 652 | 2 | 2 |
| `apps/automation-editor/graph-view.ts` | 651 | 4 | 1 |
| `rendering/kit/assets-decor-19.ts` | 651 | 2 | 1 |

## Modules les plus importés

| Fichier | Importé par |
|---|---|
| `content/room.ts` | 87 |
| `content/room-builder.ts` | 36 |
| `rendering/kit/mesher.ts` | 29 |
| `rendering/kit/parts.ts` | 27 |
| `content/asset-kit.ts` | 23 |
| `apps/dom.ts` | 20 |
| `content/level-settings.ts` | 18 |
| `apps/icons.ts` | 17 |
| `content/reactions.ts` | 17 |
| `content/surface-materials.ts` | 17 |
| `content/animation/properties.ts` | 16 |
| `content/animation/schema.ts` | 16 |
| `content/room-edit.ts` | 16 |
| `content/terminals.ts` | 16 |
| `content/animation/edit.ts` | 14 |

## Cycles

Aucun.

## Frontières franchies

Aucune.

## Imports dynamiques (172)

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
- `apps/lab.ts ⇢ content/bundled-models.ts`
- `apps/lab.ts ⇢ content/bundled-models.ts`
- `apps/lab.ts ⇢ content/game-export.ts`
- `apps/lab.ts ⇢ content/level-container.ts`
- `apps/lab.ts ⇢ content/level-container.ts`
- `apps/lab.ts ⇢ content/room-bundle.ts`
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
- `apps/object-panel.ts ⇢ loading/pictures.ts`
- `apps/object-panel.ts ⇢ rendering/console/face-painter.ts`
- `apps/object-panel.ts ⇢ rendering/surfaces/artworks.ts`
- `apps/plan/kit-pictures.ts ⇢ rendering/thumbnails.ts`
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
- `content/lab-catalog.ts ⇢ content/capabilities-lab.ts`
- `content/lab-catalog.ts ⇢ content/combination-lab.ts`
- `content/lab-catalog.ts ⇢ content/demos/bureaux.ts`
- `content/lab-catalog.ts ⇢ content/demos/hangar.ts`
- `content/lab-catalog.ts ⇢ content/demos/optique.ts`
- `content/lab-catalog.ts ⇢ content/demos/reveil.ts`
- `content/lab-catalog.ts ⇢ content/door-gallery-2-lab.ts`
- `content/lab-catalog.ts ⇢ content/door-gallery-lab.ts`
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
- `loading/texture-store.ts ⇢ loading/webp-optimizer.ts`
- `loading/texture-store.ts ⇢ loading/webp-optimizer.ts`
- `main.ts ⇢ apps/benchmark.ts`
- `main.ts ⇢ apps/demo.ts`
- `main.ts ⇢ apps/lab.ts`
- `main.ts ⇢ apps/play.ts`
- `main.ts ⇢ apps/studio-test.ts`
- `main.ts ⇢ apps/studio.ts`
- `rendering/view.ts ⇢ rendering/debug-layers.ts`
- `runtime/world.ts ⇢ content/reactions.ts`
