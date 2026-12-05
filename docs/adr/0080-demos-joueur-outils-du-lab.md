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
   | Démo 4 · Hangar | `hangar` | Modèle « Hall à piliers ». Escalier, mezzanine, ascenseur, passage bas, lattes et dévers, console AGI-R, module de saut, seuil à sauter. |

2. **Construites comme un auteur les construit.** Chaque démo part d'un plan d'étage : un modèle du plan 2D ou un plan écrit. Elle est générée par `floorPlanRoom`, puis reçoit :
   - des pièces de la palette (`createPiece`, mêmes valeurs par défaut que l'éditeur, quarts de tour par `rotateEntity`) ;
   - ses réactions et ses mémoires (les portes du plan s'ouvrent par une réaction, pas par un fil) ;
   - ses réglages : capacités, attente du robot, écran de chargement, batterie ;
   - ses objectifs.

   Chaque démo a aussi une porte condamnée sur un mur extérieur. Le résultat est un document de salle ordinaire, validé par le schéma et modifiable dans le Lab. Aucune logique propre à une démo n'entre dans le runtime.

3. **Le code de construction n'est pas une logique de jeu.** Les fonctions de `src/content/demos/` ne tournent qu'au chargement, comme les autres salles du catalogue. Elles sont chargées à la demande, un morceau par démo.

4. **Collision « Mesh précis » écrite, puis vérifiée.** La table de réunion garde les boîtes que l'éditeur cuit en « Mesh précis » (`MEETING_TABLE_PRECISE`). Un test vérifie qu'elles égalent toujours la cuisson. Le module de cuisson, qui lit les maillages, n'est pas chargé en jeu.

5. **Page joueur.** Sans clé, `?page=jouer` ouvre la démo 1. Le README liste la campagne et les quatre démos.

## Conséquences

- Tests :
  - `tests/demos.test.ts` joue chaque démo de bout en bout dans `World`, jusqu'à la sortie ouverte et aux objectifs complets. Il vérifie aussi l'ascenseur, la porte condamnée, les capacités, la batterie et la collision cuite ;
  - `tests/e2e/demos.spec.ts` ouvre les quatre démos sur la page joueur et joue le début de la démo 1 au clavier (réaction, lampe, code révélé).
- Deux tests généraux ont été précisés :
  - `presentation.test.ts` ne prend plus un battant de porte du plan pour un mur à mi-hauteur, puisqu'il est sous son linteau ;
  - `sandbox-check.test.ts` compare les signaux et l'ordre des objectifs, pas leurs libellés, qu'une démo écrit elle-même.
- Le tri se fait en deux temps : d'abord les démos, ensuite la suppression des anciennes salles couvertes, après validation de la liste par l'utilisateur, avec leurs tests déplacés sur les démos.
- Limites :
  - la photo est vérifiée en test par son contenu (le code de la plaque), comme pour les autres scènes photo, pas par une prise de vue rendue ;
  - le saut et la descente de la mezzanine sont joués dans `World`, pas au clavier dans le navigateur.
