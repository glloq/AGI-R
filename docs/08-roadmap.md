# Roadmap exécutable — moteur d'abord

Chaque lot livre code, tests, exemple, documentation et rapport dans STATUS.md. Ne pas créer le donjon final avant le laboratoire. L’état ci-dessous date du 2026-12-01 ; le détail est dans le [suivi d’avancement](17-suivi-avancement.md).

**Légende.** ✅ fait et testé · 🟡 partiel · ⬜ spécifié, non commencé · 🔬 qualification matérielle à faire.

| Lot | État | Travail | Critère de sortie |
|---|---|---|---|
| P0 | ✅ | Bootstrap TS/Vite, modules, CI, schémas v1, Core, clock, event/command/registry | build et tests verts ; clock 20/30 simulée ; aucun couplage renderer/core ; pages accessibles en local |
| P1 | 🟡 🔬 | Renderer WebGL2, diagnostics, assets, salle simple, budgets, ombres invalidables | B01/B02 fonctionnels, rendu capé et métriques réelles, échec WebGL explicite, dispose testé |
| P2 | ✅ 🔬 | Robot, caméra, collisions cinématiques, interaction, zoom | B03, parcours clavier, murs/portes, caméra sans traversée, comportement équivalent à 20/30 FPS |
| P3 | 🟡 | Blender GLB import/export, metadata, prefab et remplacement ; modèles importés P3a–P3d ([docs/37](37-modeles-importes.md)) | fixture machine, réimport préserve IDs et règles, colliders/anchors/pivots, test Blender documenté |
| P4 | ✅ | Composants et ports, règles/conditions/actions, signaux | manivelle→miroir, bouton→lampe, socket→porte, cycle refusé, états sauvegardables |
| P5 | 🟡 🔬 | Optique fonctionnelle | B04, rayons/reflets, ombres, moiré, filtres, zoom et variantes graphiques sans perte de résolution d'énigme |
| P6 | ✅ | RoomManager, portes, inventaire, carnet, terminal, IndexedDB | 2–3 salles, item différé, retour/chargement/reset, sauvegarde reload, hints et réponse locale |
| P7 | 🟡 | Studio MVP et Lab | créer/importer/configurer salle et règle sans code, export/import, undo/redo, Jouer ici ; lab par primitive |
| P8 | 🟡 🔬 | Benchmarks complets, packaging GitHub Pages, durcissement | B01–B06, 50 transitions, tests e2e, aucune qualification matérielle sans mesures, build Pages validé |
| P9 | 🟡 | Contenu prototype six salles | énigmes individuelles et composée, playtests, pas de blocage |
| BOOT-V5 | ✅ 🔬 | Écran de démarrage V5 (branche `feat/loading-animation-v5`), carte compacte aux rechargements internes, fond limité au démarrage | e2e du démarrage, mesure boot avant/après ; [proposition](29-proposition-studio-chargement-ghost.md) |
| LS | 🟡 | Réglages de niveau (panneau « Niveau ») et capacités du robot dès le début ou par disquette | LS-1 à LS-4 de [30-parametres-niveau.md](30-parametres-niveau.md) |
| GP | ✅ | Ghost Protocol : codes leurres sur terminal, archives statiques | GP-1 à GP-4 de [31-ghost-protocol.md](31-ghost-protocol.md), après LS-1/LS-2 |
| AN | ✅ 🔬 | Atelier d'animation, de séquences et de cinématiques : schéma v25, moteur de lecture au tick, liaisons visuelles, convoyeur, mode « Animer » du Studio, sept scènes de référence | AN-00 à AN-16 de [39-atelier-animation.md](39-atelier-animation.md) : tests unitaires, d'intégration et de navigateur verts, mesures en rendu logiciel ; qualification matérielle à faire |

**Extension optique et photographique (lots O0–O7) : ✅ implémentés et testés, 🔬 qualification matérielle B04 à faire.** Le lot P5 se poursuit par les lots O0 à O7 : socle commun, support photo, miroirs plans, lentilles, filtres et capteurs, branches, banc optique, qualification. Faisabilité, écarts et critères : [moteur optique](27-moteur-optique-faisabilite.md). Guide auteur : [énigmes optiques](28-guide-enigmes-optiques.md).

## Dépendances et parallélisme
P0 puis P1/P2 (contrats communs stabilisés), P3 et P4 peuvent avancer en parallèle après API entité/assets stable ; P5 dépend rendu et mécanismes ; P6 dépend état et interactions ; P7 consomme APIs existantes, ne les duplique pas. Benchmark et tests commencent P0, pas seulement P8. Ne pas lancer plusieurs branches modifiant mêmes contrats sans coordination ; intégrer en petites PR, rebase selon besoin. Prioriser tranche verticale plutôt qu'une multitude de stubs.

## Definition of Done commune
- Code réellement exécutable, TypeScript strict, validation inputs, erreurs explicites, ressources libérées.
- Tests unitaires et e2e pertinents, pas de tests neutralisés, build statique correct.
- Ajout du mécanisme par données démontré ; pas de conditions hardcodées par ID de salle.
- Aucune régression des indices, aucune boucle à 60 FPS ; mesure/export si graphique.
- STATUS.md exact avec preuves/commandes, tâches non faites et décisions ADR. Qualification matérielle et playtest distincts de la CI.

## Gate MVP
Un robot importé ou prefab provisoire contrôlable dans laboratoire, machine GLB manipulable (porte/rotation/bouton), signal/règle générique, ombre ou projection fonctionnelle et zoom, objet collectable, terminal avec réponse/indice, deuxième salle et retour, sauvegarde locale, édition/import/export et test direct, benchmark et build Pages. Pas de campagne, multiplayer, backend, ray tracing ou simulation générale de fluides. Les extensions futures ont des contrats, pas obligation d'implémenter chaque composant dès MVP.
