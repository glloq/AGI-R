# Ce qui reste à faire avant la bêta

Liste établie le 2026-12-01 à partir de la [roadmap](08-roadmap.md), du [suivi d’avancement](17-suivi-avancement.md), du [guide du Studio](20-agir-studio.md) et de [STATUS](STATUS.md). La pré-bêta est livrée : voir le [guide de la pré-bêta](11-beta.md). Tout ce qui suit manque encore pour annoncer une bêta selon les critères des lots P0–P9.

**Légende.** 🧑 demande une personne ou du matériel réel · 🛠 réalisable dans le dépôt · ⚖ décision à prendre.

## 1. Bloquant pour la bêta

| # | Travail | Type | Lot | Ce qui existe | Ce qui manque |
|---|---|---|---|---|---|
| 1 | Scénarios de benchmark B01–B06 | 🛠 | P1, P2, P5, P8 | B07 (chargement) avec export JSON/CSV ; compteurs de rendu, estimation de la mémoire des textures, endurance de 50 changements de salle en e2e | Six scénarios déterministes dans Benchmark : B01 géométrie et matériaux, B02 lumières et ombres, B03 robot et collisions, B04 optique, B05 transitions et fuites, B06 salle mixte et boucle complète. Pour chacun : graine, caméra et trajectoire fixes, 10 s d’échauffement, 120 s de mesure, 3 passes, temps GPU quand l’extension existe, export JSON et CSV ([contrat](03-performance.md)) |
| 2 | Qualification sur anciens PC | 🧑 | P8, SB-10 | Rien de mesuré sur matériel : toutes les mesures viennent du rendu logiciel | Lancer B01–B06 sur 2 ou 3 machines cibles (4–8 Go de RAM, GPU intégré ancien), vérifier 20 FPS en normal et les budgets, puis ajuster les profils par ADR |
| 3 | Playtests humains de la campagne | 🧑 | P6, P9 | Campagne de six salles terminée au clavier en e2e ; guide de la pré-bêta avec la marche à suivre pour signaler un problème | 3 à 5 joueurs : durée, blocages, lisibilité des indices, difficulté. Corrections qui en découlent |
| 4 | Contenu de la campagne | 🛠 | P9 | Six salles centrées sur les portes, les modules, l’optique et la console | Une ou deux salles qui utilisent ce que le moteur sait faire depuis : escaliers et mezzanines, ascenseurs, blocs qui tombent ou montent en ascenseur, lumières et marquages révélés, batterie, secrets visuels. Énigme composée sur plusieurs salles |
| 5 | Lisibilité des indices mesurée | 🛠 | P5, E5 | Les indices ne sont jamais fusionnés ni retirés par le profil économique ; e2e de révélation en économique | Test de contraste sur capture (indice comparé à son fond) en économique et en normal, comme l’exigent les règles du dépôt |

## 2. Studio : finir l’éditeur pour les créateurs de la bêta

| # | Travail | Type | Ce qui manque |
|---|---|---|---|
| 6 | Plan 2D dans le Studio (S3) | 🛠 | Le plan 2D reste un outil séparé (`?page=atelier`). Le ramener dans le Studio en vue du dessus, puis retirer l’outil séparé. Tout le reste du panneau Fichiers est livré |
| 7 | Référentiel local et pivots (S2) | 🛠 | Déplacer et tourner un objet selon ses propres axes ; pivot réglable pour les assemblages |
| 8 | Composants ajoutables (S5) | 🛠 | Ajouter « saisissable », « poussable », « déclencheur »… à une entité, avec contrôle de compatibilité, au lieu de choisir un type de mécanisme fixe |
| 9 | Collisions orientées puis rotation libre (S6) | 🛠 | Boîtes orientées (OBB) testées dans les collisions, les rayons et l’édition. Rotation libre ensuite (aujourd’hui : quarts de tour) |
| 10 | Éléments manquants du catalogue | 🛠 ⚖ | Pistons, relais et connecteurs autonomes, lentilles, verre transparent, lumière directionnelle par salle, zones de déclenchement libres, trajectoires libres d’animation, **audio** (aucun son à ce jour). Choisir ceux qui sont nécessaires pour la bêta |

## 3. Moteur

| # | Travail | Type | Lot | Ce qui manque |
|---|---|---|---|---|
| 11 | Règles d’actions générales | 🛠 | P4 | Les mécanismes se composent par signaux ; il manque des règles « quand… alors… » génériques et sauvegardables (roadmap P4) |
| 12 | Blender : proxys de collision, ancres, pivots, animations | 🛠 | P3 | Les GLB de salle et de kit font l’aller-retour (vérifié avec Blender 5.3). Les collisions, ancres, pivots et animations restent définis dans le JSON |
| 13 | Objets portés et préhension | 🛠 | SB-05, SB-07 | Les blocs poussés tombent, s’empilent et montent en ascenseur. Il reste l’empilement des objets portés et les ancres de prise, avec des objets saisissables plus variés |
| 14 | Résolution des surfaces par profil | 🛠 | P1, E3 | Textures procédurales à 256 px dans tous les profils (cible : 512/1 024/2 048 selon le profil, sans perte d’indice). Décalage du motif non exposé |
| 15 | Reflets hors profil fluide | 🛠 ⚖ | P1 | Reflets par défaut seulement en fluide (coût mesuré en rendu logiciel). À revoir après les mesures sur matériel réel (#2) |
| 16 | Rayons et rampes | 🛠 | P5 | Les rampes ne bloquent pas les rayons |
| 17 | Calage d’écrans au sol ou au plafond | 🛠 | SB-04 | Le calcul accepte les faces horizontales ; aucune scène ni aucun test ne le vérifie encore |

## 4. Dette technique

| # | Travail | Ce qui manque |
|---|---|---|
| 18 | Découper `session.ts` | La ligne d’état, les mesures et la photo en sont sorties. Il reste la caméra et les entrées (568 lignes) |
| 19 | Escaliers tournants, caméra entre étages | Un escalier tourne par quarts de tour, sans palier intermédiaire. La caméra évite les dalles, mais n’a pas de réglage dédié entre étages |
| 20 | Teinte du kit par style de salle | Un style de salle (E6) change l’enveloppe et la lumière, pas la teinte du décor du kit |

## Ordre recommandé

1. **#1 scénarios B01–B06**, pour que **#2** puisse se faire dès qu’une machine est disponible.
2. **#4 contenu** et **#5 lisibilité**, puis **#3 playtests** sur la campagne complétée.
3. **#6 plan 2D dans le Studio** et **#11 règles d’actions**, si la bêta est ouverte aux créateurs.
4. Le reste selon les retours des playtests et les mesures sur matériel.

Le moteur et le Studio sont **implémentés et testés en CI** ; rien n’est **qualifié sur matériel** tant que #2 n’est pas fait.
