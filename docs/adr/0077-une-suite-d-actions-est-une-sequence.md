# ADR 0077 — Une suite d'actions est une séquence d'« Animer », écrite depuis la phrase

Date : 2026-12-04. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel) ; non qualifié matériel ; aucun auteur humain ne l'a encore essayé.

## Contexte

La critique de l'atelier « Automatiser » ([docs/44](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/44-critique-automatiser.md)) laissait une étude ouverte, A13 : la « pile d'actions » de Scratch — « alors A, attendre 2 s, B, répéter 3 fois ». C'était le seul des quatorze cas de base (§ 5, ligne 14) que la phrase ne savait pas écrire : il fallait quitter l'atelier, créer une séquence dans « Animer », lui donner une piste de signal par objet commandé, poser un bloc de lecture par piste, le relier, puis revenir écrire la règle qui lance la séquence. Le § 11, point 5, demandait à l'étude de dire si les deux ateliers gardent chacun leur écriture.

Trois voies :

1. **Stocker la pile** dans la salle (une liste d'étapes par règle) et la faire jouer par un nouvel interprète du moteur. C'est un second moteur du temps à côté des animations, un changement de format avec migration, et deux endroits où une même chose peut être écrite sans que l'un sache relire l'autre.
2. **Dérouler la pile en blocs** (une minuterie par attente, une mémoire par étape). Le moteur ne change pas, mais sept étapes posent une dizaine de blocs, « attendre la fin d'une animation » et « répéter » demandent des boucles de fils, et la relecture en phrase devient fragile.
3. **Compiler la pile en séquence d'« Animer »**, que le moteur sait déjà jouer, et la relire depuis cette séquence. C'est le principe des ADR [0073](0073-la-phrase-ecrit-des-blocs.md) et [0075](0075-retoucher-une-regle-c-est-modifier-le-bloc-lu.md) — la phrase est une façon d'écrire, pas un moteur — appliqué au temps.

## Décision

1. **Une suite d'actions n'est pas stockée.** Elle s'écrit en une animation ordinaire (une séquence) et des blocs ordinaires, posés en coulisses :
   - une piste de **signal oui/non** par entrée commandée (« sortie 1 », « sortie 2 »…), dont les clés sont les instants où la suite allume ou relâche cette entrée ;
   - une piste d'**événements** pour ce qui n'est pas une entrée tenue : attendre un signal, attendre la fin d'une animation, lancer ou arrêter une animation, jouer un son ;
   - un **bloc de lecture** (`animation-state`, lecture d'un canal) par piste de signal, relié à l'entrée commandée ;
   - le **contrôleur** de la séquence, que la règle « Quand… alors » démarre, comme pour n'importe quelle animation.
2. **Le format des salles ne change pas** (schéma v32) et **le moteur de jeu n'est pas touché** : aucun type de piste, d'événement ni de bloc n'est ajouté. Une salle qui contient des suites est une salle v32 ordinaire : pour le moteur, ce sont des séquences.
3. **La relecture recompile.** `readStack` (`src/content/wiring-stack.ts`) relit les étapes depuis les clés et les événements de la séquence, les recompile (`stackTimeline`) et compare : si le résultat est la séquence telle qu'elle est, c'est une suite, et l'atelier la montre en étapes. Sinon — une clé déplacée à la main dans « Animer », une piste de mouvement ajoutée, une vitesse changée — c'est une séquence ordinaire, qui se règle dans « Animer ». Rien n'est marqué dans la salle : la forme seule décide.
4. **« Répéter » est la boucle de la séquence** (`loop` et `repeat`), pas un déroulement : trois tours ne triplent ni les clés ni les blocs.
5. **Une action ne prend pas de temps, une attente en prend.** Une entrée tenue (allumer, ouvrir) reste tenue jusqu'à l'étape qui la relâche, ou jusqu'à l'arrêt de la suite ; une impulsion (compter +1, mémoriser) dure 0,2 s, et deux impulsions sur la même entrée sont espacées de 0,1 s pour que le bloc les voie toutes les deux.
6. **Une entrée déjà commandée n'est pas volée** : la suite s'y ajoute par une porte « OU » posée en coulisses, et l'atelier le dit. Supprimer la suite remet le fil d'origine.
7. **Les deux ateliers gardent chacun leur écriture** (réponse à la question 5 de docs/44 § 11). « Animer » écrit les mouvements, les caméras, les courbes ; « Automatiser » écrit les conditions et, maintenant, les enchaînements d'actions sur des objets. La suite est le pont : elle se lit des deux côtés, elle ne s'écrit en étapes que d'un seul.
8. **Dans l'atelier**, « alors **une suite d'actions…** » ouvre un panneau d'étapes à côté du graphe ; « Relier » écrit la séquence, ses blocs et la règle en **une** étape d'annulation. La vue « Règles » redit la suite dans la phrase qui la lance et la rouvre (« Modifier la suite… », aussi au menu du contrôleur).

## Conséquences

- Le quatorzième cas de base (« faire A, attendre 2 s, faire B ») s'écrit sans quitter l'atelier.
- Une suite coûte, dans la salle, une animation, un contrôleur et **un bloc de lecture et un fil par entrée commandée** (plus une porte quand l'entrée était déjà commandée) — pris sur les plafonds ordinaires de 150 objets et 150 fils. L'atelier refuse avant d'écrire si la salle déborde.
- Tout ce qui existe pour une séquence vaut pour une suite sans code de plus : le diagnostic d'« Animer », « Pourquoi ce nœud ? », les fils allumés pendant l'essai, l'export d'une animation, l'instantané du monde.
- Une suite apparaît dans la bibliothèque d'« Animer » parmi les séquences, et ses blocs de lecture dans le graphe : l'auteur voit ce que la phrase a posé, comme pour les blocs de l'ADR 0073.
- `automation-editor` grossit de 19,7 ko (chargé seulement à l'ouverture de l'atelier) et la relecture en phrases de 6,9 ko ; mesures dans [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md).

## Limites

- **Oui/non seulement.** Une étape allume, relâche ou donne une impulsion ; elle ne règle pas un nombre (« régler la vitesse à 0,8 »). La phrase ordinaire le fait, hors suite.
- **« Répéter » vaut pour toute la suite**, pas pour une partie, et chaque tour repart du début : une entrée que le premier pas ne commande pas est relâchée entre deux tours. L'atelier l'écrit quand c'est le cas.
- **Relancée pendant qu'elle joue, une suite repart de sa première étape** ; arrêtée, elle relâche tout ce qu'elle tenait. Ce sont les règles d'un contrôleur d'animation « déclenché par des impulsions ».
- **Des étapes au même instant sont relues dans un ordre canonique** (les objets dans l'ordre où la suite les nomme, puis sons et animations, puis l'attente) : « compter, éteindre » peut se relire « éteindre, compter ». Le jeu est le même ; pour garder un ordre, séparez par une attente.
- **Pas de branche** (« si… sinon » au milieu d'une suite), pas de variable, pas de suite dans une suite autrement que par « lancer » une autre suite.
- **24 étapes, 600 s, 64 événements, 31 entrées** par suite — les trois derniers sont les plafonds du format d'animation.
- Un objet supprimé dans « Construire » laisse son bloc de lecture sans fil : la séquence n'est plus relue comme une suite (elle joue toujours le reste), et « À vérifier » signale le bloc qui ne commande plus rien.
- **Aucun essai par un auteur** : que « une suite d'actions… » soit trouvée et comprise n'est pas établi.

## Vérification

`tests/wiring-stack.test.ts` (écriture, jeu dans le moteur, allers-retours écriture/relecture de six suites, impulsions comptées, attente d'un signal et d'une animation, entrée déjà commandée, réécriture, suppression, refus, scène de référence identique à ce que l'écriture produit), `tests/e2e/automation-editor.spec.ts` (parcours « suite d'actions (A13) »), scène `?scene=suites` (`src/content/stack-lab.ts`). Résultats et mesures datés : [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md). Mode d'emploi : [guide](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/42-guide-automatiser.md#enchaîner-des-actions--une-suite-dactions).
