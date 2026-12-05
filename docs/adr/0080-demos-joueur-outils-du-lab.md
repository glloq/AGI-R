# ADR 0080 — Les démos joueur sont des niveaux construits avec les outils du Lab

Date : 2026-12-05. Statut : accepté. Les quatre démos sont implémentées et testées (unitaire, navigateur en rendu logiciel). Non qualifiées sur matériel. Le tri des anciennes salles se fait en deux temps (voir Conséquences).

## Contexte

Les « niveaux de démo » listés dans le README étaient des salles de présentation et des bancs du Lab. Ils avaient été écrits avant le plan 2D, les réactions, les réglages du niveau, les objectifs et Config Mesh :
- leurs murs étaient posés à la main ;
- leurs portes étaient câblées par des fils ;
- aucun n'utilisait de plan d'étage ;
- un seul utilisait des réactions.

Ils montraient une mécanique par station, mais pas un niveau tel qu'un auteur le fait aujourd'hui. Le choix retenu avec l'utilisateur est de refaire un petit jeu de démos, de remplacer la liste du README et de supprimer ensuite les anciennes salles que les démos couvrent.

## Décision

1. **Quatre démos courtes, chacune un vrai niveau** (`src/content/demos/`) :

   | Démo | Clé | Contenu |
   |---|---|---|
   | Démo 1 · Réveil | `reveil` | Atelier, réserve sombre, sas. Interrupteur, caisse sur plaque de poids, code au sol révélé par la lampe, terminal, sortie verrouillée. |
   | Démo 2 · Bureaux | `bureaux` | Modèle « Étage de bureau » à taille humaine, batterie limitée. Clé sous un bureau, serrure, post-it sous la table de réunion, terminal. |
   | Démo 3 · Laboratoire | `laboratoire` | Modèle « Laboratoire », ombres des lumières générées. Manivelle et miroir, faisceau et détecteur, photo projetée sur un lecteur. |
   | Démo 4 · Hangar | `hangar` | Modèle « Hall à piliers ». Escalier, mezzanine, ascenseur, passage bas, lattes et dévers, lampe et saut par disquette à la console AGI-R, appareil photo interdit, capteur de lumière, seuil à sauter. |

2. **Construites comme un auteur les construit.** Chaque démo part d'un plan d'étage : un modèle du plan 2D ou un plan écrit. Elle est générée par `floorPlanRoom`, puis reçoit :
   - des pièces de la palette (`createPiece`, mêmes valeurs par défaut que l'éditeur, quarts de tour par `rotateEntity`) ;
   - ses réactions et ses mémoires (les portes du plan s'ouvrent par une réaction, pas par un fil) ;
   - ses réglages : capacités, attente du robot, écran de chargement, batterie ;
   - ses objectifs.

   Chaque démo a aussi une porte condamnée sur un mur extérieur. Le résultat est un document de salle ordinaire, validé par le schéma et modifiable dans le Lab. Aucune logique propre à une démo n'entre dans le runtime.

3. **Le code de construction n'est pas une logique de jeu.** Les fonctions de `src/content/demos/` ne tournent qu'au chargement, comme les autres salles du catalogue. Elles sont chargées à la demande, un morceau par démo.

4. **Collision « Mesh précis » écrite, puis vérifiée.** La table de réunion garde les boîtes que l'éditeur cuit en « Mesh précis » (`MEETING_TABLE_PRECISE`). Un test vérifie qu'elles égalent toujours la cuisson. Le module de cuisson, qui lit les maillages, n'est pas chargé en jeu.

5. **Page joueur.** Sans clé, `?page=jouer` ouvre la démo 1. Le README liste la campagne et les quatre démos.

6. **Campagne migrée sur le plan 2D.** Les sept salles de la campagne gardent leurs ids, leurs objets, leurs sorties et leurs positions : le manifeste, les routes et les sauvegardes restent valides. Seule la structure change :
   - chaque salle part d'un plan (`src/content/campaign/rooms.ts`) : une pièce de 6 × 6 m coupée en deux (la salle où R-01 arrive, le fond où est la suite), ou une pièce seule pour l'annexe et le puits des niveaux ;
   - les murs, les sols, les plafonds, les lumières et le linteau sont générés ; `closeRoom`, qui fermait les anciennes salles ouvertes, est retiré ;
   - la porte du plan (`plan-door-gate`) suit son signal par un fil, et une réaction l'annonce une fois au joueur.

   La porte reste sur un fil, pas sur une réaction : une sauvegarde rend les signaux, pas l'historique des réactions. Une réaction n'agit que sur un changement : après la reprise d'une partie, ou d'une sauvegarde v1 qui ne garde que les interrupteurs, la porte resterait fermée. Le contenu de chaque salle est un fichier JSON (`atelier.json`… `core.json`) écrit au format courant. Les anciennes salles complètes restent dans `tests/fixtures/campaign-v1/` : elles servent de référence au test d'équivalence des signaux.

7. **Galeries d'assets fusionnées.** Les quatre galeries (kit low poly, objets d'énigme de base, surveillance et impression, haut-parleurs et interphone) comptent ensemble environ 186 objets sans leurs coques : au-delà de 150, elles forment deux salles. « Galerie du kit : décor et objets d'énigme » (`galerie-kit`) et « Galerie du kit : surveillance et voix » (`galerie-voix`) sont chacune un plan 2D de deux pièces côte à côte, reliées par un passage.
   - Chaque ancienne galerie devient une aile. Son contenu est déplacé tel quel : seule la coque fermée est remplacée par le plan.
   - Chaque aile est une station portant l'ancienne clé (`kit`, `objets-base`, `surveillance`, `haut-parleurs`). La station place le robot au départ de son aile, avec ses objectifs, et les anciens liens restent valides.
   - Les constructeurs des anciennes salles restent : ce sont les ailes. Leurs tests, et la référence d'équivalence des signaux, continuent de les jouer seuls.
   - La description des galeries (`asset-gallery-specs.ts`) est légère et va dans le catalogue ; le plan n'est chargé qu'à l'ouverture.

## Conséquences

- Tests :
  - `tests/demos.test.ts` joue chaque démo de bout en bout dans `World`, jusqu'à la sortie ouverte et aux objectifs complets. Il vérifie aussi l'ascenseur, la porte condamnée, les capacités, la batterie et la collision cuite ;
  - `tests/e2e/demos.spec.ts` ouvre les quatre démos sur la page joueur et joue le début de la démo 1 au clavier (réaction, lampe, code révélé).
- Deux tests généraux ont été précisés :
  - `presentation.test.ts` ne prend plus un battant de porte du plan pour un mur à mi-hauteur, puisqu'il est sous son linteau ;
  - `sandbox-check.test.ts` compare les signaux et l'ordre des objectifs, pas leurs libellés, qu'une démo écrit elle-même.
- Le tri s'est fait en deux temps : d'abord les démos, ensuite, la liste validée par l'utilisateur, la suppression de cinq anciennes salles couvertes, leurs tests déplacés sur les démos :

  | Salle retirée | Clé | Reprise par | Tests déplacés |
  |---|---|---|---|
  | Vitrine | `showcase` | Démo 1 (première scène du catalogue, ouverture du Lab) | `level-needs`, `room-styles`, B06, préchauffage, reflets, textures résidentes |
  | Bureau à taille humaine | `demo` | Démo 2 · Bureaux (planche jusqu'à l'interrupteur, sous les bureaux) | `explain` (montage écrit dans le test), cache des cibles, B03, éditeur (caméra, panneau droit, outils, arborescence), planche au clavier |
  | Batterie limitée | `battery` | Démo 2 · Bureaux | `robot-body` (batterie vidée à errer) |
  | Modules du robot | `modules` | Démo 4 · Hangar (lampe et saut par disquette, capteur de lumière) | `capabilities` (unitaire et e2e), clic droit de la page joueur |
  | Terrain accidenté | `accidente` | Démo 4 · Hangar (lattes, dévers, escalier, seuil de 12 cm) | `rough-terrain`, `suspension-rig`, dévers et saut au clavier |

  Les anciennes clés restent des liens valides : `resolveLabScene` les renvoie vers la démo qui les reprend. La référence d'équivalence des signaux (`signal-equivalence-v15.json`) perd l'entrée de la vitrine (34 salles au lieu de 35). Les relevés historiques (docs/32, docs/39, docs/engine) qui citent la vitrine ou B03/B06 sur l'ancienne salle restent tels quels : ce sont des mesures datées.
- Galeries : `tests/asset-galleries.test.ts` vérifie que chaque aile reprend son ancienne galerie entière (positions et mécanismes), le passage d'une aile à l'autre, les stations et leurs objectifs, et l'accueil du haut-parleur dans son aile. `tests/lab-scenes.ts` ouvre une aile comme la galerie à sa station.
- Campagne : les tests lisent la porte du plan (`plan-door-gate`) ; `roomShell` (styles de salle) lit la structure nommée par le plan, toutes pièces et cloisons comprises ; le test des salles fermées vérifie que chaque salle de la campagne a un plan, un plafond et aucun mur à mi-hauteur.
- Limites :
  - la photo est vérifiée en test par son contenu (le code de la plaque), comme pour les autres scènes photo, pas par une prise de vue rendue ;
  - le saut sur le seuil du bureau et la descente de la mezzanine sont joués dans `World` ; au clavier, le navigateur joue le dévers du Hangar et un saut à la barre d'espace (capacité installée par « Réglages niveau »).
