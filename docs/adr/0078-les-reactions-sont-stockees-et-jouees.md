# ADR 0078 — Les réactions sont stockées telles qu'écrites et jouées par un exécuteur

Date : 2026-12-05. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Aucun auteur humain ne l'a encore essayé. Revient sur le « rien n'est stocké » des ADR [0073](0073-la-phrase-ecrit-des-blocs.md), [0075](0075-retoucher-une-regle-c-est-modifier-le-bloc-lu.md) et [0077](0077-une-suite-d-actions-est-une-sequence.md) pour ce qui arrive dans le temps.

## Contexte

L'audit de l'atelier « Automatiser » ([docs/45](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/45-audit-et-refonte-automatiser.md)) conclut que le choix technique des réglages d'actions est la cause de son manque d'intuition. Une phrase, une suite ou une règle y sont compilées en fils et en blocs cachés, puis relues depuis ce circuit. L'auteur doit donc apprendre environ vingt-cinq notions du circuit (bascule, minuterie d'impulsion, porte OU, contrôleur, bloc de lecture…) pour dire « quand on appuie, ouvrir, attendre, fermer ». Et ce qu'il a écrit n'existe nulle part tel qu'il l'a écrit.

Le circuit (un niveau par signal, réévalué à chaque pas) dit bien ce qui **dure** (« ouvert tant que la plaque est pressée »). Il dit mal ce qui **arrive** (« quand… faire ceci, puis cela »). Le § 7 de docs/45 compare cinq options et recommande l'option C : stocker des réactions et les faire jouer par un petit exécuteur déterministe.

## Décision

1. **Format v33, additif.** La salle gagne deux listes facultatives :
   - `reactions` : « Quand » un instant (jusqu'à 4 déclencheurs, l'un ou l'autre), « Seulement si » des états (toutes, au moins une, au moins N), « Faire » une liste d'actions. Les actions s'emboîtent dans « Répéter » et « Si… sinon » (3 niveaux au plus).
   - `memories` : drapeau, compteur borné, étapes nommées.

   Ce sont des listes fermées, sans expression ni code ; les identifiants sont stables et validés à la frontière (`src/content/reactions.ts`). La migration v32 → v33 est l'identité.
2. **Un exécuteur** (`src/runtime/reactions.ts`) joue les réactions dans le pas fixe du monde, après les animations.
   - Chaque réaction est compilée une fois en une liste d'opérations plate (sauts, compteurs) ; une instance en cours n'est qu'un pointeur, une attente et des compteurs.
   - Les événements naissent de la comparaison des valeurs surveillées d'un pas à l'autre. « Est actionné » vient des actions du joueur.
   - Les messages sont reçus au pas suivant : pas de récursion.
   - Une réaction en cours fait au plus 256 actions par pas. Au-delà (« Répéter sans fin » sans attente), elle s'arrête, et le journal le dit.
   - Tout l'état est dans l'instantané du monde : une partie sauvegardée au milieu d'une attente reprend à l'identique.
3. **Une entrée, un seul maître.** Une entrée commandée par des réactions reçoit un **lien virtuel** depuis une source `~objet/entrée`, tenue dans les sorties du monde. Ces sources sont absentes de la salle, de l'instantané et du plafond de 150 objets. La validation refuse une réaction qui commande une entrée déjà reliée par un fil. La mémoire sert de pont quand on veut les deux.
4. **Les mémoires sont des signaux.** Une étape d'objectif peut en observer une.
5. **Rien n'est payé sans réactions.** Une salle sans réaction ni mémoire n'instancie pas d'exécuteur. Le monde construit exactement le même graphe qu'avant : mêmes empreintes d'état au banc de simulation, salle par salle.
6. **L'atelier s'ouvre sur « Réactions »**, une liste groupée par énigme et la fiche « Quand / Seulement si / Faire » :
   - chaque changement de la fiche est une modification ordinaire de la salle, validée avant d'être enregistrée, soit une étape d'annulation ;
   - la phrase en tête est générée depuis ce qui est stocké ;
   - la désignation d'un objet se fait depuis la vue 3D ou l'arborescence ;
   - les modèles écrivent de vraies réactions ;
   - pendant l'essai : réaction et action en cours, valeurs des mémoires, journal, « Lancer maintenant ».

   Le graphe, la phrase et la palette restent derrière « Câblage avancé ». Une salle qui n'a que des fils s'ouvre sur lui tant que l'auteur n'a pas choisi.

## Conséquences

- « Ouvrir, attendre, fermer », « basculer », « trois appuis », « une seule fois », « répéter 5 fois au milieu », « afficher un message », « quand le niveau commence » s'écrivent sans bloc caché. La scène `?scene=reactions` en joue quatre jusqu'à ses objectifs.
- Le joueur ne paie rien dans les salles existantes, et l'exécuteur coûte peu là où il sert : mesures dans [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md).
- Deux écritures cohabitent : les réactions (stockées) et le câblage (fils, blocs, suites de l'ADR 0077). Le maître unique évite les conflits sur une entrée.
- Supprimer dans « Construire » un objet nommé par une réaction est refusé, comme pour un fil ou un objectif.

## Limites

- **Pas de migration des suites d'actions en réactions** (RX-7 de docs/45). Le panneau de suite du câblage avancé écrit toujours des séquences ; les convertir au chargement casserait l'aller-retour qu'il garantit. Une conversion sur demande reste à faire.
- **Pas de liens d'état dans la fiche** (RX-6) : ce qui dure s'écrit encore par fils, dans le câblage avancé.
- « Pourquoi ce nœud ? » ne suit pas les liens virtuels. La duplication d'objets ne copie pas les réactions qui les nomment. Un fil ne lit pas une mémoire.
- Pas d'« ordre attendu » parmi les mémoires. Pas de section « Réactions » dans l'inspecteur de « Construire ».
- **Aucun essai par un auteur** (RX-0 de docs/45) : la fiche est testée par des scénarios automatiques, pas par une personne.

## Vérification

`tests/reactions.test.ts` et `tests/reaction-words.test.ts` (unitaires) ; `tests/e2e/reactions.spec.ts` (navigateur, 1440 × 900 et 1024 × 600) ; `npm run bench:sim` avant / après et `npm run bench:reactions` ; commandes et résultats dans [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md).
