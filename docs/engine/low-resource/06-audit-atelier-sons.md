# Atelier Sons — audit initial

Référence `6055c98a`. Le jeu et le Lab partagent `session.ts` et son `SoundPlayer`. La session reçoit les changements de signaux, résultats d’action, annonces, clés d’animation et réactions. `cues.ts` décide du son à partir du type de mécanisme. Les terminaux et les réactions parlent déjà en identifiants de cues. Les annonces doublent leurs notes et messages par des sous-titres. La préécoute d’Animer utilise également `SoundPlayer` avec son propre cycle de vie.

Le contexte audio est créé à la demande et fermé avec la session. Le moteur déduplique chaque cue pendant 120 ms et crée les nœuds sur événement. Chaque choc ou obturateur alloue et remplit un tampon. Les voix et les notes programmées n’ont pas de limite commune. L’arrêt du contexte est le seul mécanisme de libération explicite.

Le document [01b](01b-audit-audio-interfaces-animations.md) inventorie également les coûts statiques et les zones à mesurer.

## Points d’intégration

- **Ateliers.** `studio-shell.ts` porte la barre commune. `lab-editing.ts` charge les ateliers à la demande et ferme l’atelier concurrent lors du changement de mode. Animer dispose déjà d’une préécoute. Automatiser édite les réactions déclenchées par le moteur, qui ont déjà une action sonore. Le choix de l’objet et les commandes d’annulation appartiennent à l’éditeur de salle. Meshs prend la main sur l’historique de son document d’asset via `setHistoryOwner`, point de comparaison pour les futurs Sound Assets.
- **Plan.** `apps/plan/view.ts` convertit les coordonnées sol et écran. `apps/plan/render.ts` dessine la géométrie et les couches du plan. `floor-plan-dialog.ts` construit un plan par étage, applique sa géométrie via `commitPlan` et maintient l’édition structurelle dans son historique local. Les marqueurs du futur plan sonore se projettent avec les mêmes calculs.
- **Matériaux.** `physics-materials.ts` résout les surfaces et leurs contacts, tandis que `surface-materials.ts` porte les finitions de rendu. Une référence acoustique doit rester indépendante de ces propriétés et être consommée seulement à l’occasion d’un événement de contact.
- **Ressources et fichiers.** Le Resource Monitor exploite le recensement et les budgets de `content/resources/`. `room-migrations.ts` charge les documents anciens. `game-export.ts` retire les données d’édition, puis revalide et compacte le niveau. `game-package.ts` lit la version du document et vérifie le paquet au chargement. Les liens audio devront survivre à la reconstruction du plan et au cycle sauvegarde, réouverture et export, y compris les dépendances transitives et les données de licence des sons importés.

## Référence mesurée

Depuis le serveur Vite de développement, exécuter `AGI_R_CHROMIUM=/usr/bin/chromium node tools/audio/benchmark.mjs`. Le scénario soumet 120 fois un choc, un obturateur et une porte sans attendre le rendu audio. Chromium 156.0.8078.79 a créé 240 tampons totalisant 5 292 480 octets PCM, 240 sources de tampon et 120 oscillateurs. La programmation synchrone a pris 158,2 ms sur cette exécution. Le cumul PCM mesure les allocations et la durée mesure le temps mural de programmation. Il reste à mesurer la mémoire résidente, le coût de mixage et les scénarios en temps réel sur matériel cible.

## Intégration par lots

1. Extraire les recettes synthétiques de `SoundPlayer`, conserver les identifiants de cues et borner les ressources de lecture. Mesurer le même scénario après changement.
2. Intégrer le chargement à la demande dans `lab-editing.ts` et les boutons de `studio-shell.ts`. S’appuyer sur `floor-plan-dialog.ts` pour la projection, les étages et les interactions du plan. Le plan possède sa propre histoire locale avant validation. Les affectations sonores doivent passer par l’historique de l’éditeur de salle.
3. Développer les outils de préécoute et de création autour du même lecteur. Générer les formes d’onde à la demande et fermer les voix à la fermeture de l’atelier.
4. Brancher les profils et les liaisons là où la session traite déjà les signaux et actions. Garder les cues compatibles pour les salles anciennes et les indices accessibles.
5. Intégrer les données importées, les composites, les matériaux et les intégrations d’ateliers. Valider les références et cycles à l’import.
6. Raccorder le comptage au Resource Monitor, puis inclure la fermeture transitive des dépendances sonores dans l’export joueur. Vérifier la taille de l’entrée de jeu et l’absence de modules éditeur.
7. Qualifier les presets et la salle de démonstration. La future musique pourra utiliser un bus dédié et conserver sa propre logique de séquencement.

Points de vigilance pour les lots suivants : budget de démarrage joueur, voix retardées après un changement de salle, absence de spatialisation sur les annonces essentielles, et migration des données audio facultatives des anciens niveaux.

## Première comparaison du lecteur

| Mesure sur 360 déclenchements | Référence | Tampons partagés |
| --- | ---: | ---: |
| Tampons créés | 240 | 2 |
| Octets PCM alloués cumulés | 5 292 480 | 44 104 |
| Sources de tampon créées | 240 | 240 |
| Oscillateurs créés | 120 | 120 |

Les recettes existantes passent par un format de couches commun. Le gain mesuré porte sur les tampons, avec 120 fois moins d’allocations PCM pour ce scénario. La programmation a pris environ 111 puis 240 ms sur deux essais après modification. Elle a pris 158 ms sur la référence. La mesure murale varie avec la charge et ne permet pas de conclure à un gain CPU. Ce banc ne mesure ni le mixage en temps réel ni la mémoire résidente.
