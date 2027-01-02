# Documentation d'AGI-R

Cette page dit où lire quoi. Les pages de **référence** décrivent le Lab et le moteur tels qu'ils sont. Si l'une se trompe, le code fait foi : la corriger dans la même PR.

## Commencer ici

| Vous êtes | Lisez, dans l'ordre |
|---|---|
| **auteur de niveaux** | [Capacités](reference/capacites.md), [Le Lab](reference/lab.md), [La logique](reference/logique.md) |
| **développeur** | [Vision](01-vision.md), [Architecture](02-architecture.md), [Performances](03-performance.md), [AGENTS.md](../AGENTS.md) |
| **une IA qui prend un chantier** | [AGENTS.md](../AGENTS.md), [Capacités](reference/capacites.md), [Directions et pistes fermées](reference/decisions.md), puis la page du sujet |

## Référence

| Page | Contenu |
|---|---|
| [Capacités](reference/capacites.md) | « je veux… » et l'outil qui le fait, les limites, ce qui n'existe pas |
| [Le Lab](reference/lab.md) | les sept ateliers, tester, exporter |
| [La logique](reference/logique.md) | déclencheurs, conditions, actions, mémoires, nœuds de conversation |
| [Les mécanismes](10-mecanismes.md) | chaque type, ses entrées, sa sortie |
| [R-01](reference/robot.md) | formes, capacités, forces |
| [Directions en vigueur](reference/decisions.md) | ce que veut l'auteur, ce qui a été retiré ou écarté |
| [Architecture](02-architecture.md) | couches, entrées, données, ajouter un mécanisme |
| [Performances](03-performance.md) | le contrat : cadence, budgets, mesure |
| [Norme du Lab](103-norme-du-lab.md) | où va un réglage, ordre de l'inspecteur, vocabulaire |

## Détail par sujet

Ces documents racontent un lot : la demande, le choix, le code, les limites. Leur début date du lot. Une limite citée a pu être levée depuis.

| Sujet | Documents |
|---|---|
| Lieu et tracés | [54](54-lignes-au-sol.md) lignes, [55](55-cables-et-tuyaux.md) câbles et tuyaux, [61](61-formes-parametriques.md) formes, [74](74-escaliers-compacts.md) escaliers, [78](78-presets-sol-murs-plafond.md) surfaces, [117](117-conduits-en-pente.md), [122](122-conduit-a-tapis-virage-releve.md), [137](137-conduits-extruder.md), [212](212-conduits-hauts.md) conduits, [118](118-ascenseur-a-etages.md), [130](130-ascenseur-ferme.md) ascenseurs, [252](252-cages-comme-un-ascenseur.md) cages d'escalier, [256](256-hauteurs-et-escaliers.md) hauteurs et escaliers, [255](255-placard-sous-un-escalier.md) placard sous un escalier, [129](129-portes-en-onglets.md) portes, [149](149-usure-au-sol.md) usure, [191](191-points-3d-memes-gestes.md) points 3D, [205](205-pieces-hautes-et-surelevees.md) pièces, [253](253-fiche-du-mur.md) murs des pièces, [219](219-niveau-d-essai-complet.md) niveau d'essai et portes sous un étage, [206](206-objets-des-niveaux-1-et-2.md) murs, sols et lumières |
| Objets | [116](116-assets-3d-prets-pour-le-jeu.md) assets, [134](134-meubles-parametriques.md) meubles, [175](175-particules.md) particules, [177](177-equipements-industriels.md) équipements, [182](182-ranger-les-objets.md) rangement, [193](193-porter-trainer-pousser.md) porter et pousser, [233](233-ranger-et-remplacer.md) choisir au cadre, ranger et remplacer, [241](241-meubler-une-piece.md) meubler une pièce par thème, [250](250-poser-en-deux-clics.md) poser en deux clics, [208](208-dessiner-les-boites-de-collision.md) collisions, [224](224-obstacles-qui-tournent.md) obstacles qui tournent, [258](258-epaves-de-r01.md) épaves de R-01 |
| Mouvement, usine | [132](132-convoyeurs-par-points.md) convoyeurs, [223](223-tapis-courbes-et-releves.md) virages courbes et relevés, [133](133-robots-mobiles.md) robots, [217](217-robots-qui-contournent.md) détours, [229](229-robots-qui-suivent-et-portent.md) suivre et porter, [232](232-robots-qui-changent-d-etage.md) étages, [168](168-plateformes-tapis-robots.md) plateformes, [195](195-plateforme-a-verins.md) vérins, [161](161-usine-automatisee.md), [162](162-base-industrielle-et-limites.md), [163](163-logique-visible-des-machines.md), [169](169-machines-dans-meshs.md), [172](172-options-des-machines.md) usine |
| Énigmes, jeux | [28](28-guide-enigmes-optiques.md) optique, [86](86-mini-jeux-fenetre-commune.md), [94](94-borne-arcade-parametrique.md), [115](115-fiche-des-mini-jeux.md), [188](188-interface-des-jeux-d-arcade.md) mini-jeux, [93](93-onglet-actionneurs.md) actionneurs, [164](164-table-a-composants.md), [194](194-tables-d-enigme.md) tables, [165](165-tir-laser.md) laser |
| Affichage | [77](77-textes-et-affiches.md) affiches, [135](135-projecteurs.md) projecteurs |
| Animer | [39](39-atelier-animation.md) référence, [105](105-liaisons-des-assemblages.md) articulations, [127](127-animer-ux.md), [144](144-camera-de-cinematique.md) caméra, [227](227-sons-et-courbes-dans-animer.md) sons et courbes, [248](248-animer-par-etapes.md) par étapes |
| Orchestrer | [131](131-orchestrer-graphe.md), [173](173-orchestrer-modulaire.md), [214](214-valeur-dans-un-texte.md) valeurs dans un texte, [215](215-groupes-objets.md) groupes d'objets, [216](216-blocs-parametres.md) blocs à paramètres, [174](174-orchestrer-clair.md), [239](239-orchestrer-en-cartes.md) cartes, [124](124-orchestrer-plusieurs-ia.md) IA, [140](140-coherence-du-lab.md) cohérence, [230](230-parcours-du-joueur.md) parcours du joueur, [240](240-objets-indispensables-perdus.md) objets perdus |
| IA et voix | [108](108-onglet-zia-en-noeuds-par-ia.md), [126](126-onglet-zia-ux.md), [166](166-noeuds-de-logique-zia.md), [226](226-chercher-et-choisir-des-noeuds.md) chercher et choisir des nœuds, [187](187-telephone-une-conversation-par-ia.md), [192](192-base-de-discussion-des-ia.md), [213](213-reseau-et-haut-parleurs.md) réseau et haut-parleurs, [109](109-voix-des-ia.md), [112](112-prononciation-et-humeur-des-ia.md) voix, [47](47-terminaux-programmables.md), [71](71-visage-anime-du-terminal.md) terminaux |
| Meshs | [53](53-atelier-meshs.md) référence, [37](37-modeles-importes.md) Blender, [106](106-meshs-par-type-de-travail.md), [128](128-bibliotheque-meshs-en-images.md), [181](181-uv-coutures-et-depliage.md), [225](225-textures-des-modeles-blender.md) images de Blender |
| Sons | [89](89-audio-v2.md) moteur, [136](136-musique-midi.md), [148](148-sons-bibliotheque-et-robot.md), [185](185-musiques-pretes.md), [243](243-musique-qui-evolue.md) musique qui évolue, [228](228-bruit-des-objets-pousses.md) objets poussés, [237](237-sons-de-r-01.md) roulement, plan et carte de test |
| R-01 | [26](26-vue-robot.md) vue et tête, [36](36-animations-robot.md), [120](120-rigging-robot-r01.md), [202](202-bras-mains-jambes-dans-les-gestes.md) gestes, [245](245-humanoide-anime.md) humanoïde animé, [56](56-physique-du-deplacement.md) physique, [66](66-capsule-de-depart.md) capsule, [79](79-hud-joueur-et-lampe-boost.md), [142](142-commandes-sur-les-objets-et-tactile.md) écran et tactile |
| Personnages | [238](238-atelier-personnages.md) atelier, [CLERK](CLERK.md), [197](197-clerk.md), [199](199-z-pet.md) Z-PET, [201](201-robot-chien-anime.md) chien, slimes : [147](147-etude-slime.md), [préparation](slime-monochenille.md), [réactions](slime-reactions.md) |
| Niveaux | [183](183-niveau-01-recrutement.md), [198](198-niveau-02-qualification.md), [204](204-niveau-3-releve-de-nuit.md), [189](189-retrait-de-la-camisole.md), [200](200-lab-refaire-les-niveaux.md), [30](30-parametres-niveau.md) réglages, [231](231-textes-du-niveau.md) textes |
| Rendu | [170](170-lumieres-par-piece.md) lumières, [209](209-lampes-sans-limite.md) lampes sans limite, [141](141-dessiner-ensemble.md), [244](244-ombre-de-ce-qui-bouge.md) ombre de ce qui bouge, [171](171-astuces-shader-a-faible-cout.md) shaders, [257](257-graphisme-joueur.md) pistes sans coût, [259](259-fenetres.md) fenêtres, [moteur](engine/README.md) |
| Chargement, export | [153](153-demarrage-en-peu-de-fichiers.md), [119](119-jeu-sous-450-ko.md), [154](154-chargement-du-lab.md), [196](196-demarrage-lab-et-niveaux.md), [157](157-export-selon-la-portee.md), [184](184-jeu-pret-a-heberger.md), [235](235-fiche-d-identite-du-niveau.md) fiche du niveau, [236](236-passe-optimisation-jeu-et-lab.md) passe d'optimisation, Neural Boot : [intégration](neural-boot-v77-integration.md), [121](121-neural-boot-plus-fluide-et-zone-d-envoi.md) |
| Mesurer, tester | [51](51-resource-monitor.md), [180](180-limites-d-un-niveau.md) budgets, [coûts](couts/README.md), [114](114-tests-par-reperes-stables.md) tests, [178](178-complexe-a-juger.md) Complexe, [190](190-finition-des-onglets.md) finition des onglets, [246](246-inspecteur-une-chose-une-fois.md) inspecteur, [247](247-aide-du-lab.md) aide du Lab, [203](203-controles-du-test-des-niveaux.md), [234](234-notes-d-auteur.md) notes des auteurs |
| Dépôt | [80](80-depot-modulaire-sans-conflits.md), [90](90-conflits-et-temps-de-test.md), [159](159-publication-rapide.md) |

Le [bras robotique](asset-bras-robotique.md) a sa propre fiche.

## Le passé

- [Décisions (ADR)](adr/README.md) : pourquoi on a choisi. Un ADR ne se réécrit pas, il se remplace.
- [Comptes rendus](status/README.md) : ce qui a changé ces derniers jours.
- [Documents retirés](HISTORIQUE.md) : où trouver un numéro cité dans le code et absent d'ici.

## Tenir la doc à jour

1. Une PR qui change ce que l'auteur voit ou ce que le moteur sait faire corrige la page de référence.
2. Un document de lot reste court : demande, choix, code, limites. Pas de journal, pas de question en attente.
3. Un document remplacé est **supprimé** et ajouté à HISTORIQUE, pas gardé avec un avertissement.
4. Un compte rendu de plus de sept jours peut être supprimé.
5. `tests/doc-reference.test.ts` vérifie les liens, les numéros cités dans le code et les inventaires.
