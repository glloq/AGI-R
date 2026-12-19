# 2026-12-18 — Lot AR-6 : outils du mode Mouvement, accroches, pivot d'un clic

Retour de greg (22 h 46) en créant un assemblage animé depuis zéro dans Meshs. Détails : docs/105 § 9.

## Fait
- `attachTo` / `wrapInJoint` (src/content/mesh-asset-edit.ts) : n'importe quel élément peut en porter un autre ; un mesh reçoit une liaison (groupe) autour de lui, sa pièce mobile passe à la liaison.
- Modèle : `attach`, `jointOf`, `pivotAt`, `restAll` (src/apps/mesh-editor/model.ts).
- Vue : en Mouvement un clic choisit la liaison (Alt : l'élément) ; outil Pivot : clic = pivot au coin proche (Alt : point exact) ; `AssetViewportScene.toNodeSpace`.
- Volet gauche › Outils › Mouvement (topbar.ts) : Rendre mobile Tourne/Glisse, Axe X/Y/Z, Accrochée à, Pivot (côté + Placer, D'un clic), Tout au repos, Origine. `view-tools.onTool` accepte plusieurs écouteurs.
- Inspecteur : « Accrochée à » liste toutes les pièces mobiles.

## Tests
- typecheck, lint : verts. vitest complet : 444 fichiers, 4493 tests verts (2 ignorés).
- Navigateur ciblé (build + vite preview) : meshs-mouvement-outils (nouveau), meshs-parts, meshs-view-tools, meshs-liaisons, meshs-assemblages-animes : 18/18 verts. Suite complète : CI de la PR.

## Limites
- Pas de tracé à la souris de la course d'une translation.
- Complexe non modifiée : un modèle publié vit dans le stockage du Lab.
