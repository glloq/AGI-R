# Architecture du moteur

## Stack et frontières
TypeScript strict, Three.js direct, WebGL 2, Vite, npm workspaces si utile (un seul lockfile), JSON Schema ou validateur typé unique, Vitest et Playwright. Pas de React Three Fiber, moteur complet concurrent, WebGPU obligatoire ou serveur requis. Rapier (WASM) optionnel et chargé à la demande si les collisions cinématiques ne suffisent pas. Versions exactes et Node LTS épinglés dans le code. UI HTML/CSS légère.

Organisation indicative, commencer simple et scinder selon responsabilité :
- apps/player, apps/studio, apps/lab, apps/benchmark : entrées et interfaces, chargées séparément.
- packages/core : lifecycle, registry, clock, events, entity state, contrats.
- packages/runtime : world/rooms, interaction, robot, camera, inventory, knowledge, terminal, progression, sauvegarde.
- packages/rendering : adaptateur Three.js, assets, shaders, éclairage, visibilité, LOD, diagnostics.
- packages/mechanisms : signaux typés, mouvements, contraintes, conditions, actions, extensions optiques.
- packages/physics : interface + backend cinématique, adaptateur dynamique futur.
- packages/schemas : schémas, IDs, validation, migrations ; pas de dépendance navigateur/Three.
- content/{campaigns,rooms,prefabs,models,textures,shaders,sounds}, tools/blender, tests, docs.

Core ne dépend ni de Three.js, ni du DOM, ni de contenus. Les ports métier utilisent des types simples (Vec3, Quaternion, EntityId). Les adaptateurs connaissent les implémentations ; les apps composent les modules via injection. Pas d'import circulaire ; éviter de multiplier les barrels. Entités et composants légers, pas de framework ECS imposé.

## Contrats à stabiliser
- EntityId stable (scope room/campaign/global explicite), ComponentDefinition avec type, version, validate, create, serialize, migrate et descripteur Studio. Instance lifecycle attach/activate/update/deactivate/dispose ; update seulement pour composants actifs.
- EventBus typé, abonnements libérables, événements mis en file et consommés dans un ordre déterministe ; limite de propagation et diagnostic.
- EngineClock injectée : temps fixe de simulation, temps de rendu et temps de jeu distincts, pause/reprise explicites ; RNG seedable si utilisé.
- WorldState sérialisable, sans objets Three, DOM ou fonctions ; rendu dérivé de l'état. CommandBus valide les actions joueur avant mutation ; événements décrivent les changements.
- PluginRegistry pour component/condition/action/material/interaction/physics backend ; extensions compilées de confiance, pas de JS chargé depuis JSON. API versionnée et tests de contrat.
- AssetManager : handle retain/release, annulation, déduplication des promesses de chargement, budget/cache LRU, ownership des ressources partagées, disposal GPU, gestion context lost/restored.
- RoomManager : prepare → activate → deactivate → dispose, rollback si chargement échoue. Token de transition annule résultats obsolètes. Une salle active, préchargement voisin limité, état des anciennes salles seul en mémoire.

## Cycle d'une frame
Entrées → commandes → ticks fixes (30 Hz physique et jusqu'à 60 Hz contrôleur si justifié) → signaux et événements → état logique → interpolation visuelle → rendu cadencé 20/30 Hz. Maximum 3 ticks de rattrapage (valeur initiale), abandon du surplus avec télémétrie, pause onglet caché sans rattrapage. Pas de mutation des règles depuis shader ou GPU. Évaluation sur changement, pas par polling global.

## Physique
Colliders simples (AABB/OBB/capsule/convexe), broadphase simple/spatial hash si nécessaire, sweep/slide ou sous-pas pour robot, caméra anti-traversée. Colliders statiques et cinématiques, contraintes et butées déterministes. Raycast d'interaction filtré par couche et distance, occlusion réelle. Physique dynamique optionnelle, sleep, limites de vitesse, reset des objets perdus ; ne jamais bloquer une énigme essentielle. Pas de simulation réaliste des chenilles : animation pilotée par déplacement.

## Tests
Unitaires sans WebGL pour clock, états, signaux, règles, sauvegarde, migrations ; tests adaptateurs et e2e pour rendu, transitions, manipulations. Test d'import de dépendances pour garantir séparation core/runtime/rendering/apps.
