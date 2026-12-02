# Graphe réel des imports de `src/`

Produit par `node tools/engine-audit/import-graph.mjs` à partir des fichiers source (pas de la documentation). Ne pas modifier à la main.

- 214 modules TypeScript, 36743 lignes.
- Arêtes entre modules : 504 statiques, 125 dynamiques (`import()`), 162 de types seuls (effacées au build).
- Cycles d’imports statiques : **0**.
- Frontières de couches franchies : **1**.

## Dossiers

```mermaid
flowchart LR
  racine["(racine)<br/>1 modules · 77 lignes"]
  apps["apps<br/>48 modules · 11921 lignes"]
  audio["audio<br/>2 modules · 179 lignes"]
  content["content<br/>69 modules · 8662 lignes"]
  core["core<br/>7 modules · 480 lignes"]
  loading["loading<br/>10 modules · 650 lignes"]
  rendering["rendering<br/>42 modules · 8777 lignes"]
  runtime["runtime<br/>35 modules · 5997 lignes"]
  racine -.->|5 dyn.| apps
  racine -->|2| loading
  apps -->|2| audio
  apps -->|88 · 5 dyn. · 21 types| content
  apps -->|3| core
  apps -->|8 · 25 dyn. · 2 types| loading
  apps -->|16 · 23 dyn. · 17 types| rendering
  apps -->|27 · 10 types| runtime
  audio -.-|1 types| content
  content -.-|1 types| core
  content -->|1| runtime
  loading -->|5| content
  loading -.-|2 types| core
  rendering -->|24 · 24 types| content
  rendering -->|1| core
  rendering -->|4| loading
  rendering -->|20 · 9 types| runtime
  runtime -->|15 · 21 types| content
  runtime -->|6| core
```

Flèche pleine : imports statiques ; pointillée : seulement dynamiques ou de types.

| De | Vers | Statiques | Dynamiques | Types |
|---|---|---|---|---|
| (racine) | apps | 0 | 5 | 0 |
| (racine) | loading | 2 | 0 | 0 |
| apps | audio | 2 | 0 | 0 |
| apps | content | 88 | 5 | 21 |
| apps | core | 3 | 0 | 0 |
| apps | loading | 8 | 25 | 2 |
| apps | rendering | 16 | 23 | 17 |
| apps | runtime | 27 | 0 | 10 |
| audio | content | 0 | 0 | 1 |
| content | core | 0 | 0 | 1 |
| content | runtime | 1 | 0 | 0 |
| loading | content | 5 | 0 | 0 |
| loading | core | 0 | 0 | 2 |
| rendering | content | 24 | 0 | 24 |
| rendering | core | 1 | 0 | 0 |
| rendering | loading | 4 | 0 | 0 |
| rendering | runtime | 20 | 0 | 9 |
| runtime | content | 15 | 0 | 21 |
| runtime | core | 6 | 0 | 0 |

## Ce que chaque entrée atteint sans import dynamique

| Entrée | Fichier | Modules | Lignes | Atteint three |
|---|---|---|---|---|
| player | `apps/play.ts` | 112 | 19436 | oui |
| lab | `apps/lab.ts` | 116 | 19901 | oui |
| studio2d | `apps/studio.ts` | 34 | 6213 | non |
| benchmark | `apps/benchmark.ts` | 103 | 18795 | oui |
| session | `apps/session.ts` | 99 | 18198 | oui |
| boot | `main.ts` | 4 | 383 | non |

## Modules les plus gros

| Fichier | Lignes | Imports sortants | Importé par |
|---|---|---|---|
| `rendering/kit/assets.ts` | 1461 | 2 | 1 |
| `runtime/world.ts` | 1439 | 31 | 4 |
| `rendering/view.ts` | 1327 | 28 | 1 |
| `apps/sandbox-editor.ts` | 1167 | 18 | 1 |
| `apps/object-panel.ts` | 1054 | 14 | 1 |
| `apps/session.ts` | 1053 | 35 | 5 |
| `content/room.ts` | 1041 | 8 | 48 |
| `apps/floor-plan-dialog.ts` | 719 | 9 | 1 |
| `apps/level-dialog.ts` | 655 | 12 | 1 |
| `content/floor-plan.ts` | 644 | 3 | 7 |
| `rendering/robot-photo.ts` | 588 | 5 | 3 |
| `runtime/robot-mood.ts` | 487 | 0 | 2 |
| `runtime/optics/photo-path.ts` | 469 | 4 | 3 |
| `apps/model-dialog.ts` | 448 | 8 | 1 |
| `rendering/imported-model.ts` | 440 | 3 | 3 |
| `apps/entity-fields.ts` | 428 | 13 | 3 |
| `apps/lab.ts` | 405 | 24 | 1 |
| `rendering/kit/scene.ts` | 401 | 8 | 4 |
| `rendering/surfaces/procedural.ts` | 395 | 0 | 2 |
| `rendering/surfaces/artworks.ts` | 394 | 0 | 5 |
| `apps/focus-panels.ts` | 375 | 6 | 2 |
| `rendering/robot-lowpoly.ts` | 354 | 3 | 1 |
| `apps/scene-tree.ts` | 329 | 5 | 1 |
| `runtime/journey.ts` | 309 | 4 | 1 |
| `content/room-edit.ts` | 303 | 1 | 11 |

## Modules les plus importés

| Fichier | Importé par |
|---|---|
| `content/room.ts` | 48 |
| `content/room-builder.ts` | 24 |
| `content/presentation-maps.ts` | 13 |
| `content/surface-materials.ts` | 13 |
| `content/validation-messages.ts` | 12 |
| `apps/layout.ts` | 11 |
| `content/asset-kit.ts` | 11 |
| `content/room-edit.ts` | 11 |
| `loading/pictures.ts` | 11 |
| `content/lens-scenes.ts` | 9 |
| `content/level-settings.ts` | 9 |
| `loading/browser.ts` | 9 |
| `content/model-manifest.ts` | 8 |
| `content/positions.ts` | 8 |
| `content/prefabs.ts` | 8 |

## Cycles

Aucun.

## Frontières franchies

- content/hierarchy.ts → runtime/collision-bodies.ts (static)

## Imports dynamiques (125)

- `apps/active-kit.ts ⇢ rendering/kit/pack.ts`
- `apps/active-kit.ts ⇢ rendering/kit/pack.ts`
- `apps/active-models.ts ⇢ loading/model-store.ts`
- `apps/active-models.ts ⇢ rendering/imported-model.ts`
- `apps/entity-fields.ts ⇢ loading/pictures.ts`
- `apps/entity-fields.ts ⇢ loading/pictures.ts`
- `apps/entity-fields.ts ⇢ loading/pictures.ts`
- `apps/focus-panels.ts ⇢ loading/pictures.ts`
- `apps/interaction-focus.ts ⇢ apps/focus-panels.ts`
- `apps/interaction-focus.ts ⇢ apps/focus-panels.ts`
- `apps/lab-editing.ts ⇢ apps/level-dialog.ts`
- `apps/lab-editing.ts ⇢ rendering/thumbnails.ts`
- `apps/lab.ts ⇢ apps/lab-editing.ts`
- `apps/lab.ts ⇢ apps/studio-draft.ts`
- `apps/lab.ts ⇢ content/room-bundle.ts`
- `apps/lab.ts ⇢ content/room-bundle.ts`
- `apps/lab.ts ⇢ content/texture-import.ts`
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
- `apps/sandbox-editor.ts ⇢ loading/pictures.ts`
- `apps/sandbox-editor.ts ⇢ loading/pictures.ts`
- `apps/session.ts ⇢ apps/browser-protocol.ts`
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
- `content/lab-catalog.ts ⇢ content/archives-lab.ts`
- `content/lab-catalog.ts ⇢ content/archives-lab.ts`
- `content/lab-catalog.ts ⇢ content/battery-lab.ts`
- `content/lab-catalog.ts ⇢ content/demo-room.ts`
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
- `content/lab-catalog.ts ⇢ content/rough-terrain-room.ts`
- `content/lab-catalog.ts ⇢ content/showcase-room.ts`
- `content/lab-catalog.ts ⇢ content/single-lamp-room.ts`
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
- `content/presentation-maps.ts ⇢ content/terrain-lab.ts`
- `loading/pictures.ts ⇢ loading/texture-store.ts`
- `loading/pictures.ts ⇢ loading/texture-store.ts`
- `main.ts ⇢ apps/benchmark.ts`
- `main.ts ⇢ apps/lab.ts`
- `main.ts ⇢ apps/play.ts`
- `main.ts ⇢ apps/studio-test.ts`
- `main.ts ⇢ apps/studio.ts`
- `rendering/view.ts ⇢ rendering/debug-layers.ts`
- `rendering/view.ts ⇢ rendering/robot-visual.ts`
