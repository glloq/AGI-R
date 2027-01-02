# Décisions (ADR)

Un ADR dit **pourquoi** un choix a été fait, à sa date. Il ne décrit pas l'état actuel : pour cela, voir les [pages de référence](../README.md). Un ADR ne se réécrit pas ; une décision contraire en crée un nouveau, et sa ligne passe dans le premier tableau.

## Dépassés, en tout ou partie

| ADR | Ce qui ne vaut plus | Remplacé par |
|---|---|---|
| [0011](0011-objets-transportes-et-carnet.md) | le carnet du robot | carnet retiré du jeu ; les objets transportés restent |
| [0016](0016-ombres-par-creneaux.md) | les budgets de lumière | [0045](0045-budget-lumiere-complet-et-lumieres-fixes.md), [0149](0149-normal-meme-image-que-qualite.md), [0242](0242-lampes-de-piece-douces.md) |
| [0039](0039-editeur-barre-de-reglages-et-outils.md) | la disposition de l’éditeur | [0138](0138-barre-d-ateliers-unifiee.md), [norme du Lab](../103-norme-du-lab.md) |
| [0040](0040-inspecteur-contextuel.md) | l’ordre de l’inspecteur | [norme du Lab](../103-norme-du-lab.md) |
| [0056](0056-lampes-fixes-au-sommet.md) | 8 lampes à la fois | [0242](0242-lampes-de-piece-douces.md) : dans tous les profils ; [0281](0281-lampes-rangees-par-piece.md) : sans limite |
| [0071](0071-atelier-automatiser.md) | le graphe comme vue du câblage | [0203](0203-orchestrer-sommaire-feuilles-et-quand-faire.md), [0246](0246-orchestrer-en-phrases.md) |
| [0073](0073-la-phrase-ecrit-des-blocs.md) | la phrase qui écrit des blocs | [0078](0078-les-reactions-sont-stockees-et-jouees.md), [0246](0246-orchestrer-en-phrases.md) |
| [0075](0075-retoucher-une-regle-c-est-modifier-le-bloc-lu.md) | la retouche d’une règle par son bloc | [0078](0078-les-reactions-sont-stockees-et-jouees.md), [0246](0246-orchestrer-en-phrases.md) |
| [0077](0077-une-suite-d-actions-est-une-sequence.md) | la suite d’actions écrite en séquence d’Animer | [0078](0078-les-reactions-sont-stockees-et-jouees.md) |
| [0086](0086-poussee-au-contact.md) | la caisse poussée droit seulement | [0151](0151-caisses-qui-pivotent.md) |
| [0089](0089-formulaires-terminaux-par-catalogue.md) | la page « Terminaux » | [0181](0181-onglet-zia-en-noeuds-par-ia.md) |
| [0091](0091-page-du-terminal-du-niveau.md) | la page du terminal du niveau | [0181](0181-onglet-zia-en-noeuds-par-ia.md) |
| [0127](0127-plafond-du-jeu-apres-fusion.md) | le plafond de poids | 500 ko, cible 450 ([coûts](../couts/README.md)) |
| [0128](0128-plafond-du-jeu-mode-bd.md) | le plafond de poids | idem |
| [0130](0130-plafond-du-jeu-apres-lignes-au-sol.md) | le plafond de poids | idem |
| [0133](0133-plafond-du-jeu-physique.md) | le plafond de poids | idem |
| [0139](0139-plafond-du-jeu-conduits.md) | le plafond de poids | idem |
| [0161](0161-feuilles-auteur-automatiser.md) | les feuilles de références | [0203](0203-orchestrer-sommaire-feuilles-et-quand-faire.md) |
| [0170](0170-distribution-des-ia.md) | les noms et rôles des IA | [0181](0181-onglet-zia-en-noeuds-par-ia.md) : cinq IA nommées par leur couleur |
| [0172](0172-dialogues-des-ia-en-noeuds.md) | les dialogues, encore mêlés aux échanges | [0181](0181-onglet-zia-en-noeuds-par-ia.md) |
| [0197](0197-orchestrer-sans-plan-ni-3d-au-centre.md) | la disposition d’Orchestrer | [0203](0203-orchestrer-sommaire-feuilles-et-quand-faire.md), [0246](0246-orchestrer-en-phrases.md) |

## Tous

| N° | Décision |
|---|---|
| [0001](0001-runtime-et-export.md) | Runtime partagé et séparation des données GLB |
| [0002](0002-demarrage-progressif.md) | Démarrage progressif de la session |
| [0003](0003-kit-low-poly.md) | Kit low poly, schéma de salle v2 et fusion statique |
| [0004](0004-navigation-verticale-corps-robot.md) | Navigation verticale, corps du robot et caméra de pièce fermée |
| [0005](0005-eclairage-piece-fermee.md) | Éclairage de pièce fermée, lampes commandables et ombres-indices |
| [0006](0006-sandbox-editable-surfaces-marquages.md) | Sandbox éditable : rotation, surfaces, textures et marquages |
| [0007](0007-projecteur-photo.md) | Projecteur photo à focale fixe |
| [0008](0008-console-agir.md) | Console AGI-R, visages paramétriques et disquettes |
| [0009](0009-lumiere-economique.md) | Lumière et ombres économes |
| [0010](0010-secrets-visuels-par-images.md) | Secrets visuels par images, sans trames codées |
| [0011](0011-objets-transportes-et-carnet.md) | Objets transportés entre salles et carnet du robot |
| [0012](0012-salles-de-presentation.md) | Salles de présentation fermées et regroupées par famille |
| [0013](0013-escaliers.md) | Escaliers : une primitive de terrain, sans physique |
| [0014](0014-salle-avec-images-et-blocs-portes.md) | Salle avec ses images en un fichier ; blocs qui tombent, s’empilent et montent en ascenseur |
| [0015](0015-sons-synthetises.md) | Sons synthétisés par type de mécanisme |
| [0016](0016-ombres-par-creneaux.md) | Ombres par créneaux : lampes ponctuelles, lampe du robot, éco à deux lumières |
| [0017](0017-suspension-chenilles-et-saut.md) | Chenilles suspendues et petit saut |
| [0018](0018-soleils-d-ambiance-en-sonde.md) | Soleils d’ambiance en sonde de lumière |
| [0019](0019-plan-d-etage.md) | Plan d’étage : structure générée, verrouillée dans l’éditeur 3D |
| [0020](0020-panneaux-d-interaction-focalises.md) | Panneaux d’interaction focalisés |
| [0021](0021-niveaux-et-ouvertures.md) | Niveaux, pièces composées et ouvertures typées dans le plan d’étage |
| [0022](0022-lampes-limitees-a-leur-piece.md) | Les lampes n’éclairent que leur pièce |
| [0023](0023-rotation-libre-par-tranches.md) | Rotation libre du décor, collisions en tranches |
| [0024](0024-lumieres-du-plan-qui-suivent-le-robot.md) | Les lumières générées par le plan suivent le robot |
| [0025](0025-visee-de-la-tete-dans-le-monde.md) | La visée de la tête fait partie de l’état du monde |
| [0026](0026-couche-optique-et-projecteur-dans-le-monde.md) | Couche optique commune et projecteur dans le monde |
| [0027](0027-disquette-photo-support-et-sauvegarde-binaire.md) | Disquette photo comme support, sauvegarde binaire des photos |
| [0028](0028-projections-par-miroirs-plans.md) | Projection photo par miroirs plans : images du projecteur |
| [0029](0029-lentilles-et-miroirs-courbes.md) | Lentilles minces et miroirs sphériques (paraxial) |
| [0030](0030-filtres-diaphragmes-matrice.md) | Filtres sur la photo, diaphragmes, matrice photosensible |
| [0031](0031-branches-separateur-et-prisme.md) | Branches de faisceau : séparateur et prisme |
| [0032](0032-banc-optique-montage-et-cardan.md) | Banc optique : chariot, cardan, pince étendue |
| [0033](0033-capacites-par-niveau-et-disquette.md) | Capacités du robot : dès le début, par disquette ou interdites |
| [0034](0034-ghost-protocol.md) | Ghost Protocol : anciens codes des terminaux, archives statiques |
| [0035](0035-ecran-de-chargement-peint-et-prechauffage-progressif.md) | Écran de chargement peint avant le travail lourd, préchauffage des shaders en tâche de fond |
| [0036](0036-moteur-de-rendu-partage-pour-la-visite.md) | Un moteur de rendu WebGL partagé pour toute la visite |
| [0037](0037-chargement-selon-les-besoins-du-niveau.md) | Chargement et préparation selon les besoins du niveau |
| [0038](0038-reglages-niveau-en-modal.md) | « Réglages niveau » : un modal à onglets, écran de chargement et Browser Protocol par niveau |
| [0039](0039-editeur-barre-de-reglages-et-outils.md) | Éditeur du Lab : bloc fichier, barre de réglages, outils de vue et retrait du panneau Tests |
| [0040](0040-inspecteur-contextuel.md) | Inspecteur contextuel : squelette unique, connexions de l’objet, application immédiate |
| [0041](0041-texte-des-affichages-v15.md) | Texte des affichages : plusieurs lignes et style (schéma v15) |
| [0042](0042-signaux-crans-et-nombres.md) | Signaux en crans et en nombres, positions portées par les pièces (schéma v16) |
| [0043](0043-humeurs-du-robot.md) | Humeurs de R‑01 : petites animations de présentation |
| [0044](0044-modeles-importes.md) | Modèles importés : visuel seul, manifeste validé, mécanisme articulé déterministe |
| [0045](0045-budget-lumiere-complet-et-lumieres-fixes.md) | Budget de lumière complet, ombre du robot dans le noir, langage lumineux par niveau, lumières fixes déduites |
| [0046](0046-ombres-une-lecture-et-reglages-moteur.md) | Ombres à une lecture commutées par uniforme, réglages moteur du niveau (schéma v20) |
| [0047](0047-compilateur-de-niveau.md) | Compilateur de niveau : un manifeste recalculé, jamais stocké |
| [0048](0048-resolution-adaptative.md) | Résolution adaptative facultative, régulateur à essais espacés |
| [0049](0049-lumieres-sans-effet-mesure.md) | Saut des lumières sans effet dans le shader : mesuré, non retenu |
| [0050](0050-diagnostic-pourquoi.md) | Diagnostic « Pourquoi ? » : le graphe de signaux relu à l'envers, sans second moteur |
| [0051](0051-environnement-de-reflets-par-visite.md) | Environnement de reflets : une fois par visite, propriété du moteur de rendu |
| [0052](0052-sommeil-de-la-boucle-au-repos.md) | Boucle de session : dormir entre deux passes au repos |
| [0053](0053-objectifs-de-niveau-dans-les-donnees.md) | Objectifs de niveau dans les données de la salle (schéma v21) |
| [0054](0054-projecteur-a-disquette.md) | Projecteur indépendant à disquette (schéma v22) |
| [0055](0055-profil-graphique-initial.md) | Profil graphique d'un premier lancement |
| [0056](0056-lampes-fixes-au-sommet.md) | Lampes sans ombre éclairées au sommet |
| [0057](0057-parite-lumiere-logique-image.md) | La forme visuelle d'une lampe est dérivée de sa forme logique |
| [0058](0058-faces-cachees-du-kit.md) | Kit : faces cachées retirées à la construction, détails à plat |
| [0059](0059-retrait-du-r01-detaille.md) | Retrait du R‑01 détaillé, la file de chargement reste |
| [0060](0060-langage-lumineux-et-salle-noire.md) | Langage lumineux du niveau : veilleuse en salle sombre, clignotement des états temporaires |
| [0061](0061-reflets-cibles.md) | L'environnement de reflets n'est lu que par les matériaux lisses ou métalliques |
| [0062](0062-atelier-animation.md) | Atelier d'animation : un moteur de lecture dans la simulation, des liaisons visuelles dans la vue |
| [0063](0063-blocs-logiques-en-coulisses.md) | Blocs logiques en coulisses : calculés, jamais dessinés en jeu |
| [0064](0064-portes-animees.md) | Portes animées : logique instantanée, mouvement dessiné, vantail battant en deux boîtes |
| [0065](0065-modeles-fournis.md) | Modèles fournis avec le jeu : GLB du dépôt, manifeste écrit dans le code |
| [0066](0066-charnieres-horizontales.md) | Charnières horizontales : le quart de tour sur les trois axes (schéma v28) |
| [0067](0067-camera-imprimante.md) | Caméra de surveillance et imprimante (schéma v29) |
| [0068](0068-haut-parleur.md) | Haut-parleur et interphone : annonces sous-titrées (schéma v30) |
| [0069](0069-catalogue-compact.md) | Catalogue compact : rangement en données, modèles fonctionnels, choix du modèle |
| [0070](0070-espace-de-travail-animer.md) | Mode « Animer » : un espace de travail dans le Lab, des usages déduits |
| [0071](0071-atelier-automatiser.md) | Atelier « Automatiser » : le graphe est une vue du câblage |
| [0072](0072-blocs-de-temps-de-memoire-et-de-nombres.md) | Blocs de temps, de mémoire et de nombres : étendre quatre types, en ajouter deux (schéma v31) |
| [0073](0073-la-phrase-ecrit-des-blocs.md) | La phrase écrit des blocs, le Studio relit le câblage : « Scratch » comme façon d'écrire, pas comme moteur |
| [0074](0074-portes-larges-et-comparaison-de-deux-nombres.md) | Des portes de deux à quatre entrées, « au moins N », et un comparateur à deux nombres (schéma v32) |
| [0075](0075-retoucher-une-regle-c-est-modifier-le-bloc-lu.md) | Retoucher une règle depuis sa phrase, c'est modifier le bloc qu'elle lit |
| [0076](0076-ombres-de-contact-a-l-empreinte.md) | Ombres de contact à l'empreinte de l'objet |
| [0077](0077-une-suite-d-actions-est-une-sequence.md) | Une suite d'actions est une séquence d'« Animer », écrite depuis la phrase |
| [0078](0078-les-reactions-sont-stockees-et-jouees.md) | Les réactions sont stockées telles qu'écrites et jouées par un exécuteur |
| [0079](0079-config-mesh.md) | Config Mesh : un type de mesh, des registres par sous-système, des collisions cuites en boîtes |
| [0080](0080-demos-joueur-outils-du-lab.md) | Les démos joueur sont des niveaux construits avec les outils du Lab |
| [0081](0081-mouvements-stockes-et-cles-posees-dans-la-vue.md) | Les mouvements d'une réaction sont stockés tels qu'écrits et se créent en posant des clés dans la vue ; « Mettre en scène » est reporté |
| [0082](0082-mouvements-des-reactions-mise-en-oeuvre.md) | Mouvements des réactions : clips refaits depuis la salle, chronologie en DOM, clés posées sans bouger la salle, ambiance par un contrôleur en coulisses |
| [0083](0083-murs-interieurs-piliers-et-ouvertures-exterieures.md) | Murs intérieurs, formes de pilier et ouvertures sur l'extérieur dans le plan d'étage |
| [0084](0084-portes-du-plan-en-images.md) | Types et aspects des portes du plan, choisis en images |
| [0085](0085-lampes-du-plan-en-images.md) | Lampes au plafond du plan, posées une à une et choisies en images |
| [0086](0086-poussee-au-contact.md) | Poussée au contact, pas de E de 2 à 10 cm, et économies de la simulation |
| [0087](0087-hud-des-capacites.md) | HUD des capacités du robot et états dynamiques des capacités |
| [0088](0088-terminaux-programmables.md) | Les terminaux sont des programmes de données qui envoient des intentions |
| [0089](0089-formulaires-terminaux-par-catalogue.md) | Les formulaires de la page « Terminaux » sont tirés d'un catalogue de données |
| [0090](0090-cadrage-et-ecran-du-terminal.md) | La session de terminal est cadrée par un calcul, le robot regarde l'écran, le texte est un écran stylisé |
| [0091](0091-page-du-terminal-du-niveau.md) | La page du terminal du niveau : sections en phrases, aperçu à côté de la salle, création par rôle, recettes qui écrivent des réactions d'Automatiser |
| [0092](0092-modes-du-robot.md) | Modes du robot : tank compact, tank debout, humanoïde |
| [0093](0093-fils-de-discussion-et-blocs-logiques.md) | Fils de discussion et blocs logiques du terminal du niveau |
| [0094](0094-terminal-en-messagerie.md) | Le terminal en messagerie cartoon |
| [0095](0095-resource-monitor-budgets-de-conception.md) | Resource Monitor et budgets de conception |
| [0096](0096-charger-court-et-fichier-unique.md) | « Charger » offre un choix court et trié ; un niveau tient en un seul fichier |
| [0097](0097-export-jeu-minimal.md) | « Exporter pour le jeu » n'écrit que ce que le niveau utilise |
| [0098](0098-export-jeu-deuxieme-passe.md) | Export pour le jeu, deuxième passe : noms jamais vus, plan réduit, logique qui ne tourne jamais |
| [0099](0099-textures-webp-sans-perte-et-taille-jeu.md) | Textures importées en WebP sans perte, taille maximale dans le fichier pour le jeu |
| [0100](0100-fichier-de-niveau-binaire-agir.md) | Fichier de niveau binaire `.agir` : images et modèles sans base64 |
| [0101](0101-produit-final-jeu-autonome.md) | Produit final : un jeu autonome, nourri par les exports du Studio |
| [0102](0102-chargeur-de-niveau-et-lecteurs-de-salle.md) | Un chargeur de niveau, deux lecteurs de salle, migrations hors du jeu |
| [0103](0103-entree-du-jeu-et-paquet-de-jeu.md) | Entrée du jeu séparée et paquet de jeu |
| [0104](0104-assembler-le-jeu-dans-le-studio.md) | Assembler le jeu dans le Studio |
| [0105](0105-sauvegarde-liee-a-la-campagne.md) | Sauvegarde liée à la campagne |
| [0106](0106-kit-a-la-demande-dans-le-jeu.md) | Le décor du kit et son catalogue hors du premier téléchargement du jeu |
| [0107](0107-atelier-meshs.md) | Atelier « Meshs » : géométrie éditable, assets publiés comme modèles importés, renderer prêté |
| [0108](0108-outils-de-vue-partages.md) | Outils de vue partagés entre l'éditeur de salle et l'atelier Meshs |
| [0109](0109-selection-par-aretes.md) | Sélection Point / Arête / Face et outils d'arête dans l'atelier Meshs |
| [0110](0110-palette-du-niveau.md) | Palette du niveau et outils de peinture de l'atelier Meshs |
| [0111](0111-pieces-mobiles-des-assets.md) | Pièces mobiles et pivots des assets de l'atelier Meshs |
| [0112](0112-gestes-de-r01.md) | Gestes de R‑01 faits par l’auteur |
| [0113](0113-boites-de-collision-des-assets.md) | Boîtes de collision des assets de l'atelier Meshs |
| [0114](0114-clips-des-assets.md) | Clips d'animation des assets de l'atelier Meshs |
| [0115](0115-arrivee-des-cles-de-clips.md) | Arrivée des clés des clips d'asset |
| [0116](0116-brouillon-de-secours-meshs.md) | Brouillon de secours de l'atelier Meshs |
| [0117](0117-brouillon-de-secours-des-salles.md) | Brouillon de secours des salles du Lab |
| [0118](0118-gestes-gardes-et-fichier-animations-v2.md) | Gestes de R‑01 gardés par les modifications, fichier d'animations v2 |
| [0119](0119-palette-fixee-du-niveau.md) | Palette fixée du niveau, gardée avec la salle (v52) |
| [0120](0120-mes-gestes.md) | « Mes gestes » : bibliothèque de gestes dans le navigateur |
| [0121](0121-booleens-bsp-et-resultat-ferme.md) | Booléens de l'atelier Meshs : BSP écrit dans le dépôt, résultat fermé ou refusé |
| [0122](0122-palette-tenue-et-indices-proteges.md) | Palette fixée tenue partout ; les couleurs des objets à mécanisme ne sont jamais ramenées d'office |
| [0123](0123-trajet-barre-ligne-droite-et-detour-grille.md) | Trajet barré : la ligne droite du jeu vérifiée dans l'éditeur, le détour cherché sur une grille |
| [0124](0124-trajet-enregistre-temps-d-attente.md) | Trajet enregistré en pilotant : lu dans la simulation, réduit, chronométré par les attentes |
| [0125](0125-depart-suppose-par-animation.md) | Départ supposé de R‑01 par animation : une hypothèse d'atelier, jamais lue par le jeu |
| [0126](0126-tester-depuis-le-depart-suppose.md) | Tester depuis le départ supposé : R‑01 posé par la session avant l'instantané initial |
| [0127](0127-plafond-du-jeu-apres-fusion.md) | Plafond du jeu porté de 394 à 401 ko gz à la fusion des gestes et humeurs de R‑01 |
| [0128](0128-plafond-du-jeu-mode-bd.md) | Plafond du jeu porté de 401 à 404 ko gz pour le mode BD |
| [0129](0129-traces-et-lignes-au-sol.md) | Tracés et lignes au sol : chemin calculé dans le Studio, rubans dans le jeu |
| [0130](0130-plafond-du-jeu-apres-lignes-au-sol.md) | Plafond du jeu porté de 401 à 402 ko gz à la fusion des lignes au sol |
| [0131](0131-cables-et-tuyaux.md) | Câbles et tuyaux : tubes générés, un appel de dessin, validation à la demande |
| [0132](0132-physique-du-deplacement.md) | Physique du déplacement : sol, équilibre et blocs, sans moteur physique |
| [0133](0133-plafond-du-jeu-physique.md) | Plafond du jeu porté de 405 à 411 ko gz pour la physique du déplacement |
| [0134](0134-cartes-d-ombre-creees-par-le-moteur.md) | Cartes d'ombre créées par le moteur, sans image de couleur lourde |
| [0135](0135-style-bd-nettete-ombres-aplats.md) | Style BD : résolution adaptative par défaut, ombres franches, cartes de 512, aplats sur murs et sols |
| [0136](0136-aplats-lus-dans-le-flottant.md) | Aplats lus dans le flottant ; éclairage mat écarté |
| [0137](0137-lumiere-sans-soleil-lampes-traces.md) | Lumière sans soleil par défaut, lampes « traces », pièce sombre et halo de la lampe du robot |
| [0138](0138-barre-d-ateliers-unifiee.md) | Une barre d'ateliers, un Annuler / Rétablir, « Sélection » par défaut |
| [0139](0139-plafond-du-jeu-conduits.md) | Plafond du jeu porté de 411 à 412 ko gz pour les conduits de ventilation |
| [0140](0140-raccords-de-tuyaux-dans-le-jeu.md) | Raccords en té des tuyaux dans le jeu (+0,2 ko, sous le plafond de l'ADR 0139) |
| [0141](0141-teleportation-cachee-entre-conduits.md) | Téléportation cachée entre deux conduits : mécanisme `teleport`, endroit choisi par le plan |
| [0142](0142-onglets-de-l-atelier-meshs.md) | Onglets de l'atelier Meshs : un éditeur, des documents mis de côté |
| [0143](0143-panneaux-image-ou-texte-des-assets.md) | Panneaux image ou texte des assets Meshs |
| [0144](0144-formes-parametriques-dans-la-salle.md) | Formes paramétriques posées dans la salle, construites à la demande |
| [0145](0145-eclairage-par-piece-du-plan.md) | Éclairage par pièce du plan |
| [0148](0148-capsule-de-depart-de-r01.md) | Capsule atelier de R-01 : mécanisme `capsule`, départ, recharge et lumière |
| [0149](0149-normal-meme-image-que-qualite.md) | Normal dessine la même image que Qualité, à 20 images par seconde |
| [0150](0150-tete-repliee-du-tank-compact.md) | Tête repliée du tank compact, sortie de la capsule façade en vue robot |
| [0151](0151-caisses-qui-pivotent.md) | Poussée en biais : les caisses suivent l'angle du tank et pivotent |
| [0155](0155-visage-anime-de-la-console.md) | Visage animé de la console, déterministe et chargé à la demande |
| [0156](0156-lecture-audio-evenementielle.md) | Recettes et ressources de lecture audio |
| [0157](0157-neural-boot-v77.md) | Neural Boot V77 : écran de démarrage et de passage de salle du jeu |
| [0158](0158-import-sons-opus.md) | Sons importés : Opus en Ogg, traités et encodés dans le Lab |
| [0159](0159-architecture-audio-v2.md) | Architecture audio v2 : profils, priorités, banque, cache, compilation |
| [0160](0160-apercus-de-branche-et-suite-sur-pr.md) | Aperçus jouables par branche, publication dès le build, suite complète sur la PR |
| [0161](0161-feuilles-auteur-automatiser.md) | Feuilles de références dans Automatiser |
| [0170](0170-distribution-des-ia.md) | Distribution des IA et peintre de visage à la demande |
| [0172](0172-dialogues-des-ia-en-noeuds.md) | Dialogues des IA en nœuds, lancés par Automatiser |
| [0178](0178-liaisons-min-max-des-pieces-mobiles.md) | Liaisons : min/max des pièces mobiles, publiés au repos du min |
| [0179](0179-meshs-volet-gauche-a-onglets.md) | Meshs : volet gauche à onglets et outils du mode dans le volet |
| [0181](0181-onglet-zia-en-noeuds-par-ia.md) | Onglet ZIA : une seule logique en nœuds, une IA à la fois |
| [0182](0182-voix-des-ia-par-phonemes.md) | Voix des IA : phonèmes ZzFX rendus à la demande, réglés par niveau |
| [0183](0183-lexique-et-humeur-des-voix.md) | Voix des IA : lexique du niveau et voix selon l'humeur |
| [0186](0186-tests-e2e-par-reperes.md) | Les tests e2e visent les contrôles par des repères data-*, les mots sont vérifiés une fois |
| [0187](0187-niveaux-des-mini-jeux-de-2-a-7.md) | Mini-jeux : six niveaux (taille 2 à 7), niveau interne de −1 à 4 |
| [0188](0188-assets-prets-pour-le-jeu.md) | Assets du kit prêts pour le jeu : boîtes mesurées, En jeu repris du kit |
| [0189](0189-entites-cisaillees.md) | Entités cisaillées pour les conduits en pente |
| [0191](0191-jeu-premier-ecran-seulement.md) | le jeu ne charge d'avance que ce que demande la première image |
| [0192](0192-jambes-de-r01-resolues-a-chaque-image.md) | Jambes de R-01 résolues à chaque image, suspension relative au robot |
| [0193](0193-reference-neural-boot-modifiee-pour-la-zone.md) | La référence V77 du Neural Boot évolue avec le jeu (zone d'envoi) |
| [0194](0194-conduit-a-tapis.md) | Conduit à tapis : des convoyeurs existants, virage relevé en rampes |
| [0195](0195-camisole-amovible-par-une-action-de-r01.md) | La camisole du stagiaire s'ôte par une action de R-01 |
| [0196](0196-humeur-de-chaque-ia-dans-orchestrer.md) | Orchestrer lit et attend l'humeur de chaque IA |
| [0197](0197-orchestrer-sans-plan-ni-3d-au-centre.md) | Orchestrer : le graphe au centre, la 3D dans l'inspecteur, bandes par pièce |
| [0200](0200-formes-reglees-dans-une-fenetre-sur-la-vue.md) | Meshs : formes posées au clic et réglées dans une fenêtre sur la vue |
| [0202](0202-ascenseur-ferme.md) | Ascenseur fermé : portes et voyants pilotés par la cabine, parois portées par la plateforme |
| [0203](0203-orchestrer-sommaire-feuilles-et-quand-faire.md) | Orchestrer : sommaire, feuilles en nœuds et fenêtre Quand / Faire |
| [0204](0204-convoyeurs-traces-par-points.md) | Convoyeurs tracés par points : une donnée d'édition, des convoyeurs ordinaires |
| [0205](0205-robots-mobiles-sur-trajet.md) | Robots mobiles : le trajet des plateformes, joué à leur façon |
| [0206](0206-meubles-parametriques-formes.md) | Meubles paramétriques : des formes, une garniture qui suit leurs réglages |
| [0207](0207-projecteurs-image-posee.md) | Projecteurs : une image posée sur la surface visée |
| [0208](0208-musique-partition-et-echantillons.md) | Musique : une partition compacte jouée sur des échantillons fabriqués par ZzFX |
| [0209](0209-conduits-tirer-une-face.md) | Conduits : tirer une face plutôt qu'un outil de plus |
| [0213](0213-pieces-articulees-dessinees-ensemble.md) | Les pièces articulées d'un modèle sont dessinées ensemble |
| [0214](0214-actions-posees-sur-les-objets.md) | Les actions sont des boutons posés sur les objets |
| [0216](0216-camera-de-cinematique-reglee-a-chaque-cle.md) | La caméra d'une cinématique est réglée à chaque clé |
| [0219](0219-slime-declencheur-qui-nomme-l-objet.md) | Le slime est un objet qui se nomme lui-même dans Orchestrer |
| [0220](0220-sons-prets-copies-a-l-usage.md) | Les sons prêts sont proposés partout et copiés dans le niveau à l'usage |
| [0221](0221-usure-au-sol.md) | L'usure au sol est un style de ligne au sol, dessinée en opacité noire |
| [0225](0225-demarrage-en-quatre-fichiers.md) | le démarrage du jeu tient en quatre fichiers |
| [0226](0226-fenetre-de-chargement-du-lab.md) | Une seule fenêtre de chargement pour le Lab, montrée selon la durée mesurée |
| [0229](0229-export-selon-la-portee-du-joueur.md) | L'export du jeu laisse ce que le joueur ne peut ni atteindre, ni voir, ni entendre |
| [0231](0231-places-partagees-de-la-ci.md) | Places partagées pour les tests navigateur, publication prioritaire |
| [0233](0233-ligne-de-production.md) | Une ligne de production faite de mécanismes simples |
| [0234](0234-pieces-en-vue.md) | Ne dessiner que les pièces en vue |
| [0235](0235-logique-des-machines-calculee.md) | La logique des machines est calculée, jamais recopiée |
| [0236](0236-table-a-composants.md) | la table à composants est un terminal avec son propre champ |
| [0237](0237-tir-laser-un-seul-rayon-pour-tous.md) | Un seul système de tir laser, dont l'effet s'écrit dans Orchestrer |
| [0238](0238-noeuds-de-logique-des-dialogues.md) | Boucles et réponses multiples dans les dialogues des IA |
| [0242](0242-lampes-de-piece-douces.md) | Lampes de pièce douces, calculées aux sommets |
| [0244](0244-options-dans-le-mesh-des-machines.md) | Options dessinées dans le mesh des machines, à des points connus |
| [0245](0245-logique-modulaire-des-reactions.md) | Une logique modulaire dans les réactions, toujours sans formule |
| [0246](0246-orchestrer-en-phrases.md) | Orchestrer s'ouvre sur des phrases, et tout se règle au centre |
| [0247](0247-particules-sur-tout-objet.md) | Les particules sont un réglage de l'objet posé |
| [0249](0249-appel-de-piece-par-le-verin.md) | L'appel de pièce est porté par le vérin |
| [0250](0250-complexe-ce-qui-reste-a-juger.md) | Complexe ne garde que ce que greg n'a pas validé |
| [0251](0251-mains-famille-et-etat-du-jeu.md) | Les mains de R-01 : une famille à la demande, une main décidée par le jeu |
| [0252](0252-repere-d-un-niveau.md) | Un repère de quatre nombres, calé sur un niveau qui tient sa cadence |
| [0253](0253-couture-lue-dans-les-uv.md) | Une couture se lit dans les UV |
| [0254](0254-ranger-par-fonction.md) | Ranger par fonction ce qui marche, par pièce le décor |
| [0255](0255-mode-a-debloquer-et-bloc-remis-en-place.md) | Mode à débloquer, bloc remis en place, message en fête |
| [0256](0256-jeu-pret-a-heberger.md) | Le jeu exporté emporte son moteur, en adresses relatives |
| [0257](0257-musiques-pretes-lues-du-catalogue.md) | Les musiques prêtes sont lues du catalogue MIDI, une par une |
| [0259](0259-une-conversation-par-ia.md) | Une conversation par IA, déduite des messages |
| [0260](0260-la-fenetre-porte-la-carte-du-jeu.md) | La fenêtre porte la carte du jeu, pas le plateau |
| [0261](0261-camisole-tiree-par-des-nombres-communs.md) | La camisole et la pince suivent les mêmes nombres |
| [0263](0263-un-point-deplace-ne-cree-pas-de-point.md) | Un point déplacé ne crée pas de point |
| [0264](0264-base-de-discussion-a-la-demande.md) | Une base de discussion par IA, chargée à la demande |
| [0265](0265-un-reglage-pour-porter-trainer-pousser.md) | Un seul réglage pour porter, traîner et pousser |
| [0266](0266-tables-d-enigme-une-fenetre-une-table-a-la-demande.md) | Tables d'énigme : une fenêtre commune, une table chargée à la demande |
| [0267](0267-plateforme-a-verins-une-surface-qui-penche.md) | Plateforme à vérins : une surface qui penche, pas un moteur physique |
| [0269](0269-clerk-un-guichet-qui-ouvre-par-des-fils.md) | CLERK : un guichet qui ouvre par des fils |
| [0270](0270-photo-agrandie-et-sequence-qui-commence-plus-loin.md) | photo agrandie sans projecteur, séquence qui commence plus loin |
| [0271](0271-z-pet-un-jouet-du-kit.md) | Z-PET : un jouet du kit, sa voix calculée |
| [0273](0273-robot-chien-gestes-et-reactions.md) | Le robot chien : des gestes demandés par des réactions |
| [0274](0274-bras-et-jambes-un-ajout-facultatif-a-la-pose.md) | Bras et jambes d'un geste : un ajout facultatif à la pose de R-01 |
| [0275](0275-tester-agit-sur-le-monde-joue-jamais-sur-le-niveau.md) | Tester agit sur le monde joué, jamais sur le niveau |
| [0276](0276-niveau-3-en-code-et-barres-groupees.md) | le niveau 3 en code, ses barres groupées |
| [0277](0277-piece-haute-une-seule-piece-parties-calculees.md) | Une pièce haute reste une seule pièce, une pièce surélevée a sa hauteur de pose |
| [0281](0281-lampes-rangees-par-piece.md) | Les lampes sans ombre dans une table rangée par pièce, sans limite de nombre |
| [0284](0284-conduit-du-batiment-hauteurs-reelles.md) | Un conduit traverse le bâtiment à sa hauteur réelle |
| [0285](0285-zones-de-reseau-dans-leur-piece.md) | Les zones de réseau appartiennent à leur pièce |
| [0286](0286-valeur-dans-un-texte-par-identifiant.md) | La valeur d'une mémoire dans un texte, gardée par identifiant entre accolades |
| [0287](0287-groupes-objets-liste-gardee.md) | Une action donnée à un groupe garde la liste de ses objets |
| [0288](0288-blocs-une-copie-par-appel.md) | Un bloc à paramètres est copié pour chaque appel différent, à l'ouverture |
| [0289](0289-robots-detour-hors-du-trajet.md) | Un robot qui contourne quitte son trajet, dont le temps s'arrête, puis le reprend plus loin |
| [0295](0295-tapis-courbe-quart-d-anneau.md) | Un tapis courbe est un convoyeur en quart d'anneau, relevé en option |
| [0296](0296-obstacle-tourne-boite-exacte-et-cellules.md) | L'obstacle qui tourne : une boîte exacte, couverte de cellules droites |
| [0297](0297-images-d-un-glb-dans-les-images-du-lab.md) | Les images d'un GLB ouvert dans Meshs rejoignent celles du Lab |
| [0299](0299-courbe-dessinee-par-points.md) | Une courbe de mouvement dessinée est une liste de points, sans dépassement entre deux |
| [0301](0301-robots-conduits-et-caisse-portee.md) | Un robot qui suit ou porte est conduit hors de son trajet ; la caisse reste une caisse |
| [0303](0303-textes-du-niveau-lus-jamais-recopies.md) | Les textes du niveau sont lus dans le document, jamais recopiés |
| [0304](0304-robots-et-ascenseurs.md) | Un robot prend l'ascenseur comme R-01, sans réglage |
| [0307](0307-fiche-du-niveau-dans-le-fichier.md) | La fiche du niveau (auteurs, version, date, changement) est écrite à l'export, dans le fichier |
| [0302](0302-parcours-lu-par-etapes.md) | Le parcours du joueur se lit par étapes, avec les calculs de l'export et d'« À vérifier » |
| [0306](0306-notes-d-auteur-dans-le-fichier-du-niveau.md) | Les notes d'auteur sont dans le fichier du niveau, jamais dans le jeu |
| [0310](0310-personnages-sans-copie.md) | L'atelier Personnages règle les données existantes, sans copie ni moteur à lui |
| [0311](0311-orchestrer-en-cartes.md) | Orchestrer arrive en cartes, groupées par le Lab |
| [0318](0318-robots-sur-les-pentes.md) | Un robot mobile suit les pentes comme une ligne, sans réglage ni hauteur écrite |
| [0315](0315-musique-par-couches.md) | La musique évolue par pistes qui entrent et sortent selon un seul nombre |
| [0320](0320-musique-a-la-mesure.md) | Les pistes changent au début d'une mesure, et la musique peut suivre toute la partie |
| [0313](0313-meubler-sans-trace.md) | Meubler une pièce écrit des objets ordinaires : ni thème ni tirage gardés dans le niveau |
| [0319](0319-solide-qui-penche-porte-et-pousse.md) | Un solide qui penche porte R-01, un solide qui tourne pousse les caisses |
| [0321](0321-squelette-garde-a-cote-de-la-forme.md) | Le squelette d'un GLB est gardé à côté de la forme, reliée à la publication |
| [0317](0317-humeurs-debout-ecrites-en-gestes.md) | Les humeurs de R-01 debout sont écrites comme des gestes |
| [0324](0324-aide-du-lab-en-visite.md) | L'aide du Lab est une visite sur le vrai Lab, une seule liste d'étapes |
| [0325](0325-etapes-lues-dans-les-cles.md) | Les étapes d'une animation sont lues dans ses clés, pas enregistrées |
| [0327](0327-tuile-en-main-puis-posee.md) | Une tuile cliquée est en main, puis posée d'un clic |
| [0329](0329-tapis-qui-suit-r01.md) | Une seule voie de tapis dans une cage, dans le sens où R-01 arrive |
| [0335](0335-epaves-dans-le-kit.md) | Les épaves de R-01 sont des objets du kit |
| [0336](0336-fenetre-ouverture-avec-allege.md) | Une fenêtre est une ouverture du plan avec une allège ; sans pièce derrière, elle montre une vue peinte |
