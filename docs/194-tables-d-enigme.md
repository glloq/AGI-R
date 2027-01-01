# 194 · Les tables d’énigme (TABLES-1)

Date : 2026-12-25. Demande de greg : « beaucoup plus de jeux dans le même style que la table avec les portes logiques », puis « concevoir tous les mini-jeux listés sur une branche », en réutilisant ce qui existe dans le moteur (dont le générateur d'engrenages) et en gardant le peu de ressources comme premier objectif.

Décision structurante : ADR 0266. Intégration à main : COMPLEXE les montre toutes les onze (§ 9).

## 1. La recette, reprise de la table à composants (docs/164)

Onze tables de plus, sur le même meuble et dans la même fenêtre. Chacune a :

- un **tiroir** de pièces, avec au moins une pièce de trop (le théâtre d'ombres compte ses cubes à partir de « Moyen ») ;
- une **plaque** avec ses emplacements ;
- le panneau **« Résultat à obtenir »** : ce qui est voulu et ce que la plaque donne, ligne par ligne ;
- **six niveaux**, de Découverte à Maître, tirés par une graine. Chaque tirage a une solution, vérifiée au tirage, et chaque pièce de cette solution sert (sans elle, le résultat change) ;
- **gagné** dès que toutes les lignes sont justes, quel que soit le montage : la table active son signal.

Gestes, les mêmes pour toutes : glisser, ou cliquer la pièce puis sa place. Une pièce reposée sur sa propre place tourne (miroir, plaque). Au clavier : flèches, Entrée, R pour tourner, Suppr pour retirer, Échap pour reposer. Le montage est gardé quand la fenêtre se ferme, et la table 3D montre alors les pièces posées.

## 2. Les onze tables

| Table | Tiroir | Résultat voulu | Repris du moteur |
|---|---|---|---|
| **Table optique** | miroirs, séparateurs, filtres, prisme | la couleur de chaque capteur du bord | règles de l'optique des salles (docs/28) : canaux rouge, vert, bleu, capteur à la couleur exacte, 8 branches au plus |
| **Boîte à miroirs** | miroirs | la sortie de chaque rayon tiré dans la boîte fermée | même tracé de rayons que la table optique |
| **Théâtre d'ombres** | cubes | les deux silhouettes, mur du fond et mur de côté | — |
| **Table des couleurs** | filtres, mélangeurs | la couleur au bout de chaque ligne | mêmes canaux de couleur ; un filtre est un ET, un mélangeur un OU |
| **Table lumineuse** | plaques perforées, à tourner | le motif de lumière | la superposition d'images des salles (la lumière se multiplie) |
| **Table électrique** | lampes, interrupteurs, fils | l'éclat de chaque lampe (éteinte, faible, forte) pour chaque état des interrupteurs | — |
| **Table à relais** | contacts de A, B, du relais K, de la tempo T, de la sortie Q | le chronogramme de la sortie | les mots et comportements de la logique des niveaux : mémoire, minuterie, auto-maintien (docs/10) |
| **Table Grafcet** | actions (A+, A−…) et conditions (dcy, a1, a0, t…) | le diagramme des vérins sur un cycle | — |
| **Table de programmation** | ordres (avancer, tourner, foncer) et répétitions × 2, × 3 | le petit robot sur le but | plateaux, ordres et exécution de Microcode (`content/microcode.ts`) |
| **Table à engrenages** | roues de 8 à 32 dents | la vitesse et le sens de l'axe de sortie | le générateur d'engrenages du kit (`gearOutline`, `geometry/primitives.ts`) : mêmes dents, même contour |
| **Table neuronale** | poids (+1, −1, +2, −2) et seuils | la table de vérité de la sortie | lignes et noms d'entrées de la table à composants ; le OU « au moins N » du moteur est déjà un neurone à seuil |

Ce qui grandit avec le niveau :

| Table | Découverte | Maître |
|---|---|---|
| Optique | plaque 4 × 3, 1 miroir, 1 capteur | 6 × 5, prisme, séparateur, filtre, 2 miroirs, 3 blocs, 3 capteurs |
| Boîte à miroirs | 3 × 3, 1 miroir caché | 6 × 5, 6 miroirs |
| Ombres | sol 2 × 2, piles de 2 | 5 × 4, piles de 4, 4 cases condamnées, cubes comptés |
| Couleurs | 2 lignes, 1 filtre | 4 lignes, 6 pièces, une ligne sans capteur |
| Lumineuse | 1 plaque à choisir et tourner (3 × 3 trous) | 4 plaques parmi 6 (5 × 5) |
| Électrique | 1 lampe, 1 interrupteur en série | 2 dérivations à la suite, 3 interrupteurs |
| Relais | 1 ligne, pas de mémoire | 3 lignes : relais, tempo, sortie |
| Grafcet | 1 vérin, 2 étapes | 3 vérins, 7 étapes, une attente, 4 pièces de trop |
| Programmation | plateau 4 × 4, 3 ordres | 7 × 7, 10 ordres, « foncer » obligatoire |
| Engrenages | 2 axes | 5 axes, roues devant et derrière, 2 roues de trop |
| Neuronale | 1 neurone, 2 entrées | 3 neurones, 3 entrées, résultat qu'un seul neurone ne peut pas donner |

Détails utiles :

- **Boîte à miroirs** : une lettre du bord tire un rayon ; sa ligne s'ajoute au résultat. Tout montage qui se comporte comme la boîte gagne, même différent. Les rayons sont gratuits.
- **Ombres** : le nombre de cubes est le plus petit possible (une colonne et une rangée de même hauteur partagent une pile quand leur case est libre). Vérifié au tirage et par les tests.
- **Électrique** : lampes de même résistance, fils et interrupteurs fermés sans résistance. Un chemin sans lampe entre les bornes fait sauter le fusible : la ligne est fausse.
- **Relais** : chaque ligne est « deux contacts côte à côte, puis un en série, puis la bobine ». Les lignes sont lues de haut en bas à chaque instant, comme un automate. À partir de « Facile », la sortie dépend du passé (mêmes entrées, autre sortie).
- **Grafcet** : une transition qui ne devient jamais vraie bloque le cycle, et la table dit à quelle étape.
- **Engrenages** : deux roues engrènent quand leurs dents font juste l'écart entre leurs axes (écrit sur la plaque). Trop grande, une roue est refusée. Deux paires qui demandent deux vitesses au même axe : bloqué.

## 3. Ce que règle l'auteur

Outils › Mini-jeux › **« Table d'énigme »** : une seule carte, comme pour une borne (MJ-12). Dans l'inspecteur :

- **Table** (les onze), **Difficulté**, **Autre tirage** ;
- l'aperçu de la table, **Voir une solution**, **Essayer dans sa fenêtre** ;
- la règle en une phrase, le titre affiché (il suit la table tant que l'auteur ne l'a pas réécrit) ;
- avancé : graine, repartir de zéro à chaque ouverture, le monde continue.

La récompense se relie comme pour toute énigme (voyant, porte, réaction).

## 4. Dans le code

- Schéma : champ facultatif `terminal.table` (`kind`, `level`, `seed`, `reset`, `live`). Pas de montée de version.
- `src/content/tables/` : `kinds.ts` (ce que lisent le schéma et la table 3D), `bench.ts` (le modèle commun : tuiles, emplacements, poser, échanger, tourner), `light.ts` (couleurs et miroirs), puis **un fichier de règles pures par table**. `labels.ts` pour la fenêtre du jeu, `words.ts` pour le Lab.
- `src/apps/tables/bench-game.ts` : la fenêtre commune (plaque, résultat, tiroir, gestes, clavier). Un fichier de dessin par table, chargé avec la première table de ce genre ouverte (`views.ts`).
- `src/apps/table-sheet.ts` : la fiche du Lab.
- Table 3D : le modèle `logic-table` ; son dessin est dans `src/rendering/kit/puzzle-tables.ts` depuis TABLES-3 (§ 11).
- Tests : `tests/tables.test.ts`, `tests/tables-board.test.ts`, `tests/complexe-tables-enigme.test.ts`, `tests/e2e/tables-enigme.spec.ts`.

## 5. Coût mesuré

Mesures sur le conteneur de travail (Node 22, build du dépôt), main f79a268 puis la branche.

| | main | branche |
|---|---|---|
| JavaScript initial du jeu, gzip, sans le Neural Boot | 413,1 ko | 413,4 ko |
| Fenêtre commune des tables (`bench-game`) | — | 5,1 ko gz |
| Une table (règles et dessin) | — | 1,7 à 2,9 ko gz |
| Modèle commun et aiguillage (`views`) | — | 1,1 ko gz |

- Un niveau sans table ne charge rien de plus. Un niveau avec une table charge, à sa première ouverture, la fenêtre commune et le fichier de cette table seulement : 8 à 9 ko gz.
- **Aucune image dessinée tant que rien ne change** : ni boucle, ni minuterie. Le temps (relais, Grafcet, programme) est calculé d'un coup et dessiné en chronogramme.
- Tirer une table : 0,02 à 9 ms en moyenne selon la table et le niveau, 47 ms au pire mesuré (neuronale, Maître), une fois à l'ouverture. Les tirages sont gardés.
- Table 3D : même objet, géométrie refaite à la fermeture de la fenêtre, au plus 16 pièces posées et 8 dans le bac, sous les 600 triangles du kit (test).

## 6. Ce qui existait déjà

Cinq jeux des bornes d'arcade portent sur des thèmes proches : Faisceaux (miroirs à retourner), Black Box (règle logique à identifier), Banc de relais (polarité de contacts), Microcode (programmer le robot), Classifier (règle de tri). Ils restent tels quels. Les tables ne les remplacent pas : ici le joueur **construit** avec des pièces comptées. La table de programmation reprend directement les plateaux et l'exécution de Microcode ; les autres ont leurs propres règles, parce que celles des bornes sont faites pour un plateau fixe de 6 × 5 ou un relevé à lire.

## 7. Limites

- **Un signal oui/non.** La table Grafcet démarre une vraie machine (§ 10), qui joue alors son propre cycle ; un montage faux se voit dans la fenêtre, pas sur la machine, qui reste arrêtée. La table de programmation n'anime qu'un petit robot dessiné : pas encore de robot mobile.
- Pas de résultat écrit par l'auteur (l'équivalent de CIRCUIT-2) : tirage seulement.
- Programmation : avancer, tourner, foncer, répéter. Pas de « saisir ».
- Table lumineuse : l'ordre des plaques ne compte pas (la lumière passe ou ne passe pas), seuls le choix et le sens comptent.
- Table 3D : pas de rayon ni de fils sur la plaque. Partie reprise d'une sauvegarde : la table 3D ne montre que son tiroir jusqu'à la prochaine ouverture, comme la table à composants.
- Aux niveaux bas, peu de tirages différents (3 à 25 selon la table en Découverte) : les plaques sont petites.
- Quand aucun tirage ne passe les contrôles, la table joue un classique du niveau (relais : moins de 1 % des graines essayées) ou un tirage du niveau d'en dessous (optique Maître : 7 % des graines essayées).
- Vérifié dans Chromium, à la souris et au clavier. Pas sur un vrai téléphone, pas sur le vieux PC.

## 8. Suite possible

1. Entrées et sorties réelles : la table de programmation commande un robot mobile, la table optique un vrai rayon (la table Grafcet commande une machine depuis TABLES-2, § 10).
2. Résultat écrit par l'auteur, table par table, avec un solveur comme `logic-solver.ts`.
3. Pièces à ramasser dans le niveau pour remplir le tiroir (comme CIRCUIT-4).

## 9. Où les essayer

*Validé par greg le 2027-01-01 et sorti de Complexe ([docs/178](178-complexe-a-juger.md)) : ce qui suit décrit la carte de test `complexe-valides-accueil`.*

Dans Complexe, toutes en « Facile », graine 4127 (`parties/62-tables-enigme.ts`) :

- **salle rouge**, en tournant depuis la porte : optique, boîte à miroirs, couleurs (mur nord) ; lumineuse, électrique (mur est) ; engrenages, Grafcet, programmation (mur sud) ;
- **accueil**, mur sud, derrière les chaises : ombres, relais, neuronale.

Une table validée par greg part dans `tests/fixtures/maps/complexe-valides/` comme le reste (docs/178). Ce niveau de test ne garde pas les tables de Complexe : elles y occuperaient la place de la caisse et de la table à composants, validées.

## 10. La table Grafcet démarre une vraie machine (TABLES-2)

La table demande le **cycle de la machine elle-même**, et la met en marche quand il est juste.

| Machine | A | B | C | Cycle |
|---|---|---|---|---|
| Perceuse | mâchoires | foret | | A+ B+ B− A− |
| Marqueuse de dés | tampons de côté | tampon du dessus | | A+ B+ B− A− |
| Presse à injecter | moule | vis | | A+ B+ B− A− |
| Mise en carton | tête | rabats | | A+ B+ B− A− |
| Presse à cubes | barrières | mâchoires | pilon | A+ B+ C+ C− B− A− |

- **Poser** : fiche de la machine › Ajouter à cette machine › « + Table Grafcet ». La table se place devant, à côté du passage, là où R-01 peut se tenir ; un second clic la retire. Une étape d'annulation.
- **Régler** : fiche de la table › « Cycle demandé » (une machine, ou « Tiré au sort » comme avant). La difficulté ajoute une temporisation au travail et des pièces de trop ; l'ordre reste celui de la machine.
- **Rien de caché** : un lien ordinaire de la table vers « marche » de la machine, lu et changé dans « Orchestrer ». Si autre chose commande déjà la machine (arrêt de la ligne, tapis de sécurité), les deux sont demandés par une porte ET.
- **Ce qu’elle commande** : dans « Liens », « Commander… » propose aussi une machine, une arrivée ou un bras de la ligne (docs/246).
- Dans le code : champ facultatif `terminal.table.cycle`, `content/tables/machine-cycles.ts` (les cycles), `content/line-table.ts` (la pose). `tests/table-machine.test.ts` compare chaque cycle aux mouvements du modèle 3D : une animation changée sans son cycle fait échouer le test.
- Dans Complexe : étage de ZIA, côté ouest (`parties/63-table-machine.ts`). *(Sorti de Complexe, validé : [docs/178](178-complexe-a-juger.md).)*

## 11. Une silhouette par table (TABLES-3)

Demandes de greg (2026-12-25) : « reprendre apparence tables sur monde 3d en premier », puis « séparer les tables d'énigme dans les outils, une table = un jeu logique ».

- **Même établi, onze appareils.** Derrière la plaque se dresse l'appareil du jeu, dans la couleur de la table : lampe, prisme et rayons (optique), boîte ouverte et rayon qui rebondit (miroirs), murs blancs, ombres et cubes (ombres), trois lumières qui font du blanc (couleurs), vitre éclairée (lumineuse), ampoules et pile (électrique), relais et chronogramme (relais), vérin et étapes (Grafcet), labyrinthe et robot (programmation), train de roues et cadran (engrenages), réseau (neuronale).
- **Plaque plus basse**, pour bien la voir derrière R-01 ; les emplacements y sont marqués en creux, ceux du tirage en cours après une première ouverture.
- **Pièces posées en forme** : miroirs debout dans leur sens, roues dentées sur leur axe et à leur taille, lampes et boutons ronds, plaques percées, cubes empilés. `TableView.form` et `TableView.stand` le disent, table par table.
- **Réussie** : le voyant de l'appareil et un liseré le long du bac s'allument.
- **Outils et catalogue** : une carte par table (`prefab:table-optics`…), avec son image, dans « Tables d'énigme ». `prefab:table-puzzle` reste lu pour les niveaux déjà faits. La fiche garde le choix de la table, pour en changer sans la reposer.
- **Coût** : toujours un corps et un voyant par table, 238 à 460 triangles au repos (144 à 164 avant), moins de 600 avec toutes les pièces posées, à tous les niveaux (test). Rien ne bouge, rien n'est calculé de plus en jeu. Les tables posées avant ce lot prennent la nouvelle apparence sans rien changer.

## 12. La fenêtre des tables, reprise (TABLES-4)

Même jeu, mêmes gestes, mêmes règles : seul le dessin change.

- **Matière commune** (`src/apps/tables/art.ts`) : plaque laquée avec son cadre et ses vis, emplacements en creux, pièces en relief, tiroir à cases. Tout est tracé dans le canvas, aucune image à charger.
- **Optique et couleurs** : lampes avec leur boîtier, rayons lumineux, verres teintés, miroirs sur pied, capteurs qui brillent quand leur couleur est la bonne.
- **Boîte à miroirs** : une vraie boîte, ses entrées sur le cadre.
- **Table lumineuse** : motif voulu et lumière obtenue côte à côte, à la même taille ; les plaques empilées en dessous, plus grandes.
- **Théâtre d'ombres** : sol plus grand, murs éclairés, projecteurs ; le contour voulu reste en pointillé sur l'ombre.
- **Électrique** : ampoules à filament, fils de cuivre, pile ; les fils de la pile s'allument quand le courant passe.
- **Engrenages** : roues à voile ajouré.
- **Coût** : dessin seulement quand quelque chose change, comme avant ; aucune boucle.
