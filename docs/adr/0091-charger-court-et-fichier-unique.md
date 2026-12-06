# ADR 0091 — « Charger » offre un choix court et trié ; un niveau tient en un seul fichier

Date : 2026-12-06. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.

## Contexte

La fenêtre « Charger » du Lab listait les 44 scènes du catalogue dans un seul menu, sans ordre lisible : démos jouables, salles de présentation, laboratoires de chaque lot, galeries, scènes ANIM. Un utilisateur s'y perdait. La même fenêtre demandait, à côté du fichier de salle, des champs de textures importées, de pack de textures GLB et de modèles importés ; l'export proposait « salle JSON » et « salle avec ses images » : partager un niveau demandait de savoir quel fichier envoyer.

## Décision

1. **Choix court** (`LAB_SHOWCASE`, `src/content/lab-catalog.ts`) : deux groupes de 5 à 10 entrées (vérifié par `tests/lab-showcase.test.ts`).
   - « Niveaux de démonstration » : Réveil, Bureaux, Laboratoire, Hangar, Hauteurs et passerelles, ANIM-07 Énigme temporelle (salles entières avec objectifs).
   - « Démos techniques » : une salle par famille de commandes et mécanismes — portes et commandes, mémoire et séquences, objets et console, plateformes et ascenseurs, lumières, rayons et miroirs, photo, terminaux, galerie des portes.
2. **Les autres scènes restent** : ouvrables par leur lien (`?scene=<clé>`, tests, bancs, documentation) ; une scène ouverte par lien apparaît seule sous « Ouverte par lien ». Le plan 2D (« Exemple ») les garde sous « Autres scènes (développement) », après les deux groupes.
3. **Un niveau = un fichier** : « Ouvrir un fichier de niveau » est le seul champ de l'ouverture. « Exporter le niveau » (et « Exporter pour le jeu ») écrit la salle seule quand elle n'utilise aucune ressource importée, sinon le paquet `agi-r-room-bundle` v2 avec ses textures et modèles (`levelFile`, `src/content/room-bundle.ts`). Les modèles fournis avec le jeu (ADR 0065) ne sont pas copiés ni comptés absents.
4. **Les ressources de construction** (textures importées, pack de textures, modèles importés) passent dans une fenêtre « Ressources », ouverte par « Textures et modèles importés… » en tête du catalogue : elles servent à construire, pas à ouvrir.

## Options écartées

- **Retirer les scènes non montrées** : liens publiés, tests et bancs en dépendent ; elles ne coûtent rien tant qu'elles ne sont pas chargées (un chunk par salle).
- **Toujours écrire un paquet** : une salle sans ressource resterait enveloppée sans raison et cesserait d'être lisible comme une salle JSON.
- **Un format binaire unique (GLB)** : la salle doit rester un JSON versionné, lisible et validé à la frontière.

## Conséquences

- Le bouton « Exporter la salle avec ses images » disparaît ; le fichier se nomme `<salle>.json` dans les deux cas.
- « Ressources » s’ouvre en tête du catalogue (édition seulement), pas dans l’en-tête : la barre du haut garde sa largeur (une ligne dès 1 024 px, `studio-header.spec.ts`).
- Prochain ADR libre : 0093 (0092 : export pour le jeu réduit à ce que le niveau utilise).
