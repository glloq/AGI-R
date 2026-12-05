# Console interactive AGI-R — direction artistique et game design

> Spécification issue de la branche `design/agi-r-interactive-terminal` (numérotée 17 à l’origine, renumérotée 19 car le 17 est le suivi d’avancement). Disposition de façade confirmée : **caméra rouge à gauche, lecteur de disquette au centre, bouton marche/arrêt à droite**.

## État d’implémentation (2026-11-30)

> **2026-12-05 — terminaux programmables** : modes DIALOGUE (dialogues à nœuds, choix, saisie), commandes, aide, indices, réactions à la salle, visage et bouche animés pendant le texte, écran partagé côté joueur et page « Terminaux » du Lab : voir [docs/47](47-terminaux-programmables.md) et [ADR 0088](adr/0088-terminaux-programmables.md). Restent à faire ici : GALLERY, SCAN, audio.

- **Fait** : modèle low poly procédural `ai-console` du kit (couronne d’engrenage, cadre crème, oreilles 2 × 3 trous, socle caméra/lecteur/bouton), exporté avec le pack de kit GLB pour Blender ; disquette (`floppy`, objet `item` avec `disk`) ; mécanisme `ai-console` (marche, insertion, éjection, arrêt, atomiques, sortie booléenne, instantané) ; écran CRT dynamique (éteint, logo, visage, lecture de disquette) redessiné seulement au changement ; bibliothèque de 42 visages en paramètres de courbes, limitée par salle (`faces`) ; scène Sandbox « Console AGI-R et disquettes ».
- **À faire** : modes INFO/DIALOGUE paginés, IMAGE/GALLERY (photo du robot sur disquette), SCAN avec caméra point/ligne, capacités installées, audio, éditeur Studio dédié (le JSON et la palette suffisent aujourd’hui), animation physique d’insertion. Voir [ADR 0008](adr/0008-console-agir.md).


Statut : spécification de conception, pas une implémentation. Direction artistique validée avec une dernière correction : inversion caméra / bouton ON/OFF. Les références sont des concept arts générés, non des plans cotés ni des rendus d'un GLB réel.

Mode IMAGE (2026-11-30) : `disk.image` (une œuvre procédurale du jeu : plan, carte, photo, schéma…) et `disk.colour`. L’écran montre l’image sous l’étiquette de la disquette, en vert phosphore par luminance ou en couleurs d’origine sans scanlines. Galerie (suite d’images), zoom, mode SCAN et audio restent à faire.

## Références et décision visuelle

La console est le visage de l'IA (distincte du robot mobile R-01). Elle peut servir au menu, à l'écran de chargement et comme terminal physique dans une salle. L'IA pense et communique ; le R-01 agit. Conserver cette séparation.

- Châssis vert olive, couronne en forme d'engrenage à dents larges, chanfreins simples, encadrement crème, low-poly industriel rétro années 90/2000.
- CRT bombé vert phosphore sur fond noir/vert sombre ; logo AGI au-dessus du grand R, typographie bitmap angulaire, motif orbital et étoile. Scanlines fines, reflet discret ; pas de halo extérieur.
- Deux oreilles symétriques, rectangulaires étroites, six trous noirs (2 × 3), sans rivets ni ornements.
- Socle rectangulaire peu profond, de largeur voisine du cadre écran, pas de bandes jaunes/noires.
- **Vue de face finale : caméra rouge à gauche, lecteur de disquette vide au centre, bouton marche/arrêt à droite.** La planche de référence antérieure montre les deux commandes inversées : cette spécification prévaut. Ne pas inverser par miroir global, qui inverserait aussi le logo.
- Aucun disque visible au repos ; disque séparé et animé lors de l'insertion/éjection. Pas de gros connecteur robot apparent ni de voyants à côté de la fente imposés.
- Dos simple ventilé ; profondeur, fixations arrière et dimensions métriques à valider lors de la modélisation. Les vues générées ne garantissent pas une géométrie parfaitement cohérente.

## Rôle et cycle d'interaction

1. Approcher ou sélectionner un terminal via Interactable, portée et occlusion validées par le World.
2. Activer le bouton : écran noir → démarrage CRT → logo → état prêt. Les animations restent courtes et annulables selon le contexte. Le chargement réel ne dépend pas de leur durée.
3. Consulter une information, dialoguer, demander un indice facultatif, consulter une image ou utiliser une disquette.
4. Lire/écrire/installer ou activer la caméra selon les fonctions autorisées du terminal et de la salle.
5. Quitter sans bloquer le robot ; rendre le focus à la conduite. La mise en veille n'efface ni données ni progression.

Deux présentations partagent un même modèle d'état : terminal physique 3D (UV écran, touches et slot interactifs), et interface UI du menu/chargement/dialogue. Le terminal n'est pas un second moteur, ni une obligation dans chaque salle. Aucun backend/LLM requis. Pas de recharge du robot.

## Écran CRT dynamique et expressivité

Le verre, le contenu, le logo et les effets CRT doivent être distincts. Ne jamais cuire le logo dans la texture du verre ou dans le GLB. L'écran doit afficher des états et contenus pilotés par données :

| Mode | Utilisation |
|---|---|
| OFF / BOOT / IDLE | Éteint, démarrage, logo AGI / R |
| FACE | Deux yeux géométriques simples, regard, clignement, attention, attente, erreur ; bouche facultative |
| INFO / DIALOGUE / HINT | Texte paginé, messages de l'IA, indices facultatifs, réponses si nécessaire |
| IMAGE / GALLERY | Photo du robot, image d'une disquette, plan, suite d'images ordonnée, précédent/suivant, zoom si nécessaire |
| SCAN | Cadre de visée, progression, image ou résultat d'analyse |
| DISK / INSTALL | Détection, contenu, lecture/écriture, mise à jour, résultat/erreur |
| ERROR / STANDBY | Erreur explicite récupérable, veille sans perte |

Animations légères : apparition CRT, balayage au démarrage, yeux (clignement, orientation, réaction), indicateur de parole et brèves transitions entre images. Pas de vidéo lourde ni de post-traitement obligatoire. Les yeux sont une représentation de l'IA, non une caméra réelle. Ne pas animer en permanence une console invisible.

Palette verte monochrome pour l'identité ; images d'énigmes pouvant être rendues en couleurs originales ou en mode CRT selon configuration explicite. Préserver les indices de couleur, contraste, résolution et proportions ; un mode de lecture nette désactive les scanlines/filtre quand ils masquent l'information. Texte lisible et sous-titres pour toute information audio indispensable. Typographie bitmap originale ou libre avec licence documentée ; le logo peut être un SVG/atlas dédié.

## Disquettes : objet physique et contenu numérique

Les disquettes sont collectables et peuvent être déposées dans le slot par le R-01 si ses capacités le permettent. Une insertion UI est possible selon le contexte. La même instance est transférée atomiquement entre monde, inventaire, pince et lecteur ; un seul disque par lecteur, pas de duplication. Ne pas inventer une obligation de transport physique dans chaque énigme.

| Famille | Contenu / effet |
|---|---|
| Mémoire | Photo, plan, texte, indices, série d'images |
| Capacité | Programme déverrouillant une fonction déjà prévue par le moteur (zoom, analyse, projection, manipulation...) |
| Système | Mise à jour fictive du firmware, protocole ou module autorisé |
| Accès | Autorisation, clé numérique, données de porte ou mécanisme |
| Vierge | Enregistrement explicite de photos/données collectées |
| Corrompue | Données partiellement lisibles ; réparation/décodage par une énigme |

Couleurs des disques : suggestion non définitive, ne pas coder les types uniquement par couleur. Identifiant d'instance stable, label, icône, contenu référencé par ID, format/version, droit de lecture/écriture, capacité de stockage logique, prérequis, effet déclaré. Un disque peut être éjecté et réutilisé. Préciser dans les données si l'installation consomme ou conserve le disque ; conserver par défaut. Les programmes sont des données de jeu validées, jamais du JavaScript ou du code arbitraire exécutable.

États du lecteur : EMPTY → INSERTING → INSERTED → READING/WRITING/INSTALLING → READY ou ERROR → EJECTING → EMPTY. Verrouiller les opérations concurrentes. Annulation/coupure : opération atomique validée ou retour à l'état précédent, disque récupérable. Les récompenses/capacités sont idempotentes, notamment après rechargement. La sauvegarde campagne IndexedDB est indépendante des disquettes diégétiques ; ne pas perdre la progression si un disque est éjecté. Items critiques récupérables.

Exemple : photographier un symbole avec le R-01, sauvegarder la photo sur une disquette vierge, insérer celle-ci dans un terminal, afficher la photo ou une séquence, croiser des indices, puis utiliser le projecteur du robot ailleurs. Réutiliser la photo existante par ID ; ne pas recopier des textures GPU dans chaque disque.

## Caméra rouge et laser

Module optique à gauche du socle, lentille rouge, fonctionnement fictif en jeu. Le point rouge peut signaler la veille/activité. Le terminal peut viser un point, tracer un balayage en ligne ou analyser une zone autorisée de la scène. Trois modes proposés : CAMERA (observation/capture), POINT (visée/détecteur), LINE_SCAN (balayage). L'orientation et les limites sont paramétrables ; pivot interne suggéré, géométrie finale à valider. Le terminal fixe ne reçoit pas automatiquement toutes les capacités du R-01.

Le World calcule impacts, occlusions, portée, surface et critères d'alignement ; View ne fait que dessiner le rayon et l'affichage. Réutiliser le raycast et l'optique du moteur ; ne pas traverser les obstacles ni valider une énigme via lecture approximative de pixels. Une ligne de scan est un ensemble borné de rayons ou une intersection géométrique selon le mécanisme, pas une lumière réelle coûteuse. Les résultats peuvent être des coordonnées, objets détectés, image de référence ou événement configuré, sans révéler automatiquement une solution. Pas de caméra système du navigateur, ni accès webcam/micro requis.

## Haut-parleurs

Deux grilles symétriques. AudioEmitter pour bip, démarrage, lecture disque, erreur, éjection, voix de l'IA et messages configurés. Contrôle du volume/mute ; audio démarré après interaction utilisateur. Sous-titres, texte et signaux visuels équivalents pour les indices nécessaires. Voix synthétique ou fichiers audio optionnels ; aucune synthèse réseau obligatoire.

## Architecture proposée (à adapter au code réel)

Références : [mécanismes](04-mechanisms.md), [pipeline Blender](05-blender.md), [contenu](06-content.md), [chargement adaptatif](14-adaptive-loading.md), [sandbox](15-sandbox-objectives.md).

Le README confirme Three.js/WebGL2, TypeScript strict, IndexedDB, Player/Studio/Lab partagés, et photo/projection R-01 existantes. Réutiliser src/runtime/optics.ts, signals.ts, photo-sight.ts, src/rendering/robot-photo.ts, src/rendering/view.ts et les registres de contenu existants après audit de HEAD. Ne pas présumer que chaque composant proposé est déjà implémenté.

- Prefab terminal composé de Display, Terminal/Dialogue, Interactable, Switch/Button, Socket/Container, AudioEmitter, Camera/Beam et StateMachine/Persistent selon disponibilité réelle. Colliders et volumes d'interaction distincts.
- Modèle GLB : racine et noms/agirId stables ; châssis, écran/verre, surface UV écran, bouton/pivot, lentille/pivot, slot/ancre insertion, grilles, ancre son et disque séparés. Proportions/échelle définies en mètres par la salle ; export/import Blender compatible pipeline existant.
- Contenu d'écran : texture Canvas 2D réutilisée, SVG ou atlas pour logo/yeux ; mise à jour sur changement, séquences bornées ; matériau émissif simple. Recyclage des textures, aucun renderer ou scheduler parallèle. Résolution indicative 512 × 384, adaptable après mesures et tests de lisibilité.
- Schéma déclaratif validé/versionné : terminalId, allowedModes, contentRefs, diskPolicies, scannerConfig, audioRefs, persistencePolicy. Types d'événements et ports à intégrer au registre existant (exemples : power, diskOccupied, diskRead, scanHit, capabilityInstalled, error). Aucun script de salle arbitraire.
- Persistance : ID des disques et contenu, état durable du terminal et capacités dans SaveEnvelope/IndexedDB ; migration explicite. États transitoires d'animation non autoritaires ; restauration stable et transactionnelle.
- Studio : prefab et propriétés, affectation contenus/indices/images, configuration slot/caméra/ports, validation des références, prévisualisation sans renderer concurrent, export GLB + JSON. Sandbox : scènes de qualification paramétrées, pas de moteur divergent.

## Performance et accessibilité

Respecter 20 FPS nominal, 30 FPS maximum, DPR ≤1, une seule salle active, simulation indépendante du rendu et PC 4–8 Go. Limiter la géométrie, utiliser matériaux partagés, atlas, collision proxy, effets émissifs plutôt que bloom obligatoire. Arrêter animations et uploads GPU hors écran ; ne mettre à jour que les contenus modifiés. Réduire les effets CRT et animations en profil éco sans réduire l'information utile. Chargement du menu/console sans dépendance à une grosse scène 3D ; version UI légère partageant états et événements. Mesurer avant de fixer les budgets définitifs.

## Plan d'implémentation et critères d'acceptation

1. Valider géométrie front/profil/dos, positions finales des commandes, UV et modèle GLB ; afficher logo et écran vide de manière indépendante.
2. Implémenter modèle d'état + interaction ON/OFF + modes logo/face/info/image, séquences et contrôle focus. Tester veille, navigation et reprise.
3. Ajouter disquette physique, insertion/éjection, inventaire et opérations atomiques ; tester deux disques, sauvegarde, annulation et reset.
4. Ajouter caméra point/ligne, occlusion, cibles et signaux ; tester surface bloquée, alignement correct, absence de faux succès et limites.
5. Ajouter audio, expressions, capacités/mises à jour idempotentes, scénarios Studio/Lab, documentation des schémas.
6. Qualification : lint/typecheck/tests/build/e2e, round-trip JSON/GLB, sauvegarde/rechargement, mode éco, comparaison logique entre Player/Studio/Sandbox, métriques 20/30 FPS sur matériel cible.

Aucun modèle 3D, changement de code ou test de gameplay n'est livré par cette spécification. Les références graphiques sont un guide de modélisation, pas une preuve d'implémentation.
