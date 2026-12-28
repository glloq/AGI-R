# 0059 — Retrait du R‑01 détaillé, la file de chargement reste

Date : 2026-12-03. Décision du concepteur à la revue des modèles ([compte rendu](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/reviews/2026-12-03-modeles-3d.json)).


> Numéro : cette décision portait le numéro 0046 sur la ligne principale ; elle a été renumérotée à la fusion avec la branche du moteur, qui avait déjà une ADR 0046 (ombres à une lecture et réglages moteur).

## Contexte

Le R‑01 détaillé (GLB de 256 Ko, 4 777 triangles, 64 maillages) était une option désactivée par défaut depuis que le R‑01 low poly est le robot du jeu. Les animations et les humeurs n’existent que pour le low poly ([docs/36](../36-animations-robot.md)). La revue du 3 décembre 2026 l’a marqué « à retirer ».

Ce GLB était aussi le seul asset du jeu à passer par la file de chargement de l’[ADR 0002](0002-demarrage-progressif.md) : téléchargement borné, annulable, partagé entre scènes.

## Décision

- **Le modèle est retiré.** Sont supprimés : `public/models/robot/r01-v4-1.glb`, son `rig.json`, le manifeste `src/content/robot-assets.json`, `src/rendering/robot-loading.ts`, `src/rendering/robot-visual.ts`, le réglage « Modèle du robot à la prochaine scène » et sa clé `agi-r-robot-detail-v1`.
- **La file reste dans le code**, sans utilisateur en jeu : `src/core/load-queue.ts`, `src/loading/bounded-fetch.ts` et `loadingSlot`, avec leurs tests unitaires (`tests/load-queue.test.ts`). Le contrat de [docs/14](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/14-adaptive-loading.md) prévoit des assets téléchargés ; la file servira au premier.
- **Le visualiseur autonome reste** (`public/robot/r01-v4-1-preview.html`) : il ne dépend pas du GLB et sert de référence de forme au low poly.

## Conséquences

- `data-robot-model` sur le canvas vaut `loading` puis `lowpoly` (avant : `fallback` ou `r01-v4-1`).
- Les mesures de la session n’ont plus les champs de la file (`pending`, `active`, `peakReservedBytes`, `bytesRead`, `fetchMs`, `decodeMs`) ni `robotVariant` ; le Benchmark B07 n’a plus les trois champs de transfert du GLB. Le premier rendu jouable, les retards de boucle et les tâches longues restent mesurés.
- Trois tests navigateur disparaissent avec leur objet : le GLB réutilisé entre Player et Lab, le GLB indisponible, le téléchargement annulé au changement de scène. Trois autres sont gardés sans le GLB : démarrage avant le moteur en chargement économique, reprise après perte du contexte WebGL, signaux optiques sans téléchargement de modèle.
- **Plus rien ne vérifie en navigateur un téléchargement lent, annulé ou en échec.** Ces cas ne sont plus couverts que par les tests unitaires de la file. Le premier asset téléchargé devra ramener des tests de bout en bout.
- `tools/benchmark-loading.mjs` attend le R‑01 low poly et le premier rendu jouable.
- Pour retrouver le modèle : `git show 7cd9bfa:public/models/robot/r01-v4-1.glb`.
