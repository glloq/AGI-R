# 06 — Rapport de synthèse (étude Low Resource, 2026-12-07)

Livrable 12.6. Détails : [01](01-audit-existant.md) audit, [02](02-bibliotheque-techniques.md) et [02b](02b-bibliotheque-techniques-moteur.md) fiches, [03](03-matrice-comparative.md) matrice, [04](04-architecture-cible.md) architecture, [05](05-backlog-experimentation.md) backlog, [07](07-mesures.md) mesures.

## En bref

AGI-R n'a pas de problème de calcul : il a un prix par pixel, quelques salles qui ne dorment jamais, un mouvement saccadé par construction et un chargement qui refait ce qu'il vient de faire. La logique entière d'un tick coûte au plus 32 µs, un millième de son budget ; aucune structure de données ne rendra le jeu plus rapide. Ce qui peut le rendre meilleur à ressources égales tient en quatre gestes : **cuire la lumière des lampes fixes**, **ne redessiner que lorsqu'une chose visible change**, **interpoler la pose entre deux ticks**, **ne pas reconstruire à chaque salle**.

Rien dans cette étude n'est qualifié sur un ancien PC, ni mesuré sur Firefox. Tous les chiffres viennent de Node et d'un Chromium qui dessine sur le processeur : ils classent les techniques, ils ne promettent aucune cadence.

## 1. Où part le temps

| Poste | Mesure | Conséquence |
|---|---|---|
| Pixels | 42 % des pixels → 43 à 49 % du temps d'image ; une lampe au pixel ≈ 6 à 7 ms à 1280×720 en rendu logiciel | seul poste qui décide de la cadence |
| JavaScript d'une image | 1,1 à 1,5 ms en médiane, B01 à B06 | marge faible à gagner |
| Tick de simulation | médiane 1,4 µs, maximum 32 µs sur 104 salles | aucun gain utile possible |
| Requêtes spatiales au tick | au plus 162 tests de boîte, ≈ 5 µs | aucun index justifié |
| Graphe de signaux | jamais réévalué au repos dans 100 salles sur 104 | rien à compiler |
| Repos | révision incrémentée à chaque tick dans 3 salles, robot immobile | 20 images complètes par seconde pour une caméra qui balaie |
| Ombres | 8,3 passes par seconde dans B02 (plateforme en mouvement) | invalidation trop large |
| Entrée de salle | faces cachées 7 à 29 ms, textures repeintes, décor construit deux fois en Qualité | travail refait à chaque salle |

## 2. Immédiatement exploitable

Petits lots, sans risque d'image, sans dépendance :

1. **Pose interpolée entre ticks** (T-41, LX-02). Le robot et la caméra avancent de 87 puis 43 mm d'une image à l'autre à 20 img/s : tout l'écran saccade. L'interpolation donne un pas constant de 65 mm, sans coût GPU. À départager avec l'extrapolation, qui n'ajoute pas de retard.
2. **Révisions par domaine** (T-44, T-05, LX-03). Séparer « la logique a changé », « une pose a changé » et « une ambiance tourne » ; ne pas redessiner pour une ambiance hors champ.
3. **Caches du kit et des surfaces portés par la visite, profil connu à la construction** (T-51, LX-06).
4. **Hygiène du repos** (T-45, T-31, LX-04) : écouteur du terminal jamais retiré (fuite d'une session par salle à terminal), instantané de campagne sérialisé toutes les 500 ms, journal de rejeu sans lecteur, `commitOutput` qui alloue pour ne rien changer.
5. **`checkShaderErrors` coupé hors diagnostic, test de garde sur les textes de shader corrigés** (T-43, LX-09).
6. **Corrections de documentation** : docs/03 annonce des ombres de 2048² en Qualité (le code plafonne à 1024) ; docs/engine/06 décrit 106 objets sans retrait des faces cachées (515 objets, ADR 0058 et 0106).

## 3. À prototyper puis mesurer

1. **Lumière fixe cuite par sommet, à styles commutables, avec l'occlusion de la logique** (T-11, LX-01). Idée reprise des styles de lumière de Quake : chaque sommet du décor porte la contribution de quelques groupes de lampes, et l'exécution n'écrit qu'un poids par groupe. Mesuré ici, hors moteur : garder le matériau actuel et une lampe mobile au pixel coûte 0,72 à 0,79 du budget Normal et 0,56 à 0,60 du budget Qualité ; quatre groupes commutables ne coûtent rien de plus qu'une couleur de sommet. Trois bénéfices qui ne sont pas de la vitesse : l'image montre enfin l'ombre que le capteur « voit », les lampes fixes projettent une ombre douce sans carte d'ombre, le nombre de programmes ne dépend plus des lampes allumées. Restent à prouver : la cuisson (≈ 0,1 s estimé dans la plus grande salle, grâce à la grille de T-21), l'absence de fuite de lumière à travers les cloisons fines, l'absence de bandes dans le sombre, et le nombre de salles qui dépassent quatre groupes.
2. **Ombres invalidées par lampe touchée** (T-16, LX-05).
3. **Ordre de dessin** (T-02, LX-11) : coque de la salle après le mobilier. Gratuit à essayer, gain inconnu.
4. **Matériau mat simplifié** (T-17, LX-12) : résultats contradictoires en rendu logiciel ; à trancher sur matériel seulement.
5. **Salles chargées à l'approche** (T-50, LX-10), après que le jeu lit les ressources de son paquet (T-53, LX-07).

## 4. À écarter

| Technique | Raison |
|---|---|
| Index spatial, hiérarchie de boîtes, cohérence temporelle **au tick** | ≈ 5 µs en jeu dans le pire cas livré ; risque pour le rejeu |
| Tableaux denses, bitsets, graphe compilé, tables de sinus, virgule fixe | rapports réels (×7 à ×24) sur des microsecondes ; refonte de 2 589 lignes |
| Portails, PVS, LOD, imposteurs, double niveau | une salle dessinée, 80 appels, pas de lointain |
| Lightmaps en texture, sondes par pièce | déjà rejetées (ADR 0056) ; la version par sommet donne la même information sur un décor découpé à 0,5 m |
| KTX2, atlas, palettes | textures générées par le code ; une lecture de plus par pixel pour les palettes |
| `BatchedMesh`, pari sur la compilation parallèle | extensions absentes de Firefox |
| Décor fusionné ou couleurs cuites **livrés dans l'export** | plus lourds à transporter qu'à refaire |
| ECS, ordonnanceur global, second moteur de rendu | aucun sous-système ne manque de temps ; l'ordre du tick est un contrat |

La grille spatiale est la seule technique rejetée pour le jeu et retenue ailleurs : elle rend la cuisson sept à huit fois plus rapide, ce qui la fait tenir à l'entrée de salle.

## 5. Goulots, dans l'ordre

1. **Le remplissage.** Résolution d'abord (acquis, échelle 0,65 en Éco), nombre de lampes au pixel ensuite (T-11).
2. **Les images inutiles.** Trois salles redessinent en continu au repos ; d'autres à chaque clip en boucle.
3. **La régularité perçue.** Deux ticks, un tick, deux ticks : visible avant toute baisse de cadence.
4. **L'entrée de salle et le démarrage.** Tout est refait par salle, toutes les salles sont chargées au départ.
5. **Les variantes de shaders sur Firefox**, où la compilation ne peut pas être étalée.

## 6. Limites de l'étude

- **Aucune qualification matérielle, aucun essai sur Firefox.** Les rapports du banc d'éclairage peuvent s'inverser sur une puce bornée par son débit mémoire.
- Le banc d'éclairage est une scène synthétique sans ombres ni masque de pièce : dans le moteur, le gain relatif de T-11 sera plus faible que mesuré.
- La cuisson n'existe pas : seuls le coût d'un rayon et celui d'un pixel sont mesurés ; sa durée est une extrapolation.
- La référence B01 à B06 est une passe courte ; en Éco elle bute sur le plafond de 20 images par seconde et ne peut montrer aucun gain.
- Latence d'entrée, boucle au repos du jeu, pic mémoire des transitions, fuite du terminal : constatés ou calculés, non mesurés.
- Les textures procédurales, les chanfreins, le métal, le verre et l'écran cathodique du cahier de conception (LR5, LR7) n'ont pas été étudiés.
- La branche Meshs a été lue, pas exécutée dans ce travail ; ses chiffres sont les siens.

## 7. Enrichir le jeu à ressources constantes

Ce que les techniques retenues **permettent**, au-delà d'économiser :

- **Plus de lampes dans une salle.** Une lampe fixe cuite ne coûte plus rien par image ; le plafond devient le nombre de **groupes** commutés ensemble, pas le nombre de lampes.
- **Des lampes vivantes.** Clignotement, pulsation, néon défaillant, montée progressive : un nombre par groupe (T-59). Des énigmes de lumière plus lisibles (la zone éclairée est exactement celle que le capteur voit).
- **Des ombres portées par les lampes fixes** dans tous les profils, Éco compris, sans carte d'ombre.
- **Une occlusion ambiante** qui ancre les meubles au sol, gratuite à l'image (T-12).
- **Des salles animées qui ne coûtent rien quand on ne les regarde pas** : tapis, caméras, machines en boucle (T-44).
- **Un mouvement fluide à 20 img/s** (T-41), qui vaut à l'œil davantage qu'un passage à 30.
- **Des salles plus nombreuses** sans démarrage plus long (T-50).

## 8. Les dix prochains chantiers

| # | Chantier | Lot | Pourquoi maintenant | Taille |
|---|---|---|---|---|
| 1 | Pose interpolée ou extrapolée, mesure de latence | LX-02 | premier défaut perçu, aucun risque d'image | petite |
| 2 | Révisions par domaine, redessin sensible à la visibilité | LX-03 | salles qui ne dorment jamais | petite à moyenne |
| 3 | Prototype de lumière cuite à styles dans le Lab, derrière une option | LX-01 | plus gros gain par pixel, corrige la parité lumière | grande |
| 4 | Qualification sur deux anciens PC, Chrome et Firefox | LX-08 | sans elle, rien ne s'active ; la page de banc est prête | moyenne (matériel requis) |
| 5 | Caches par visite, profil à la construction | LX-06 | entrée de salle | petite à moyenne |
| 6 | Repos du jeu : fuite du terminal, sauvegarde et interface sur changement | LX-04 | une fuite constatée | petite |
| 7 | Garde-fous de version de Three.js, `checkShaderErrors` | LX-09 | cinq correctifs dépendent du texte des shaders | petite |
| 8 | Ombres invalidées par lampe touchée | LX-05 | partage un test avec le chantier 3 | moyenne |
| 9 | Le jeu lit les ressources de son paquet, puis modèles sans source | LX-07 | prérequis de toute optimisation de ressources ; après la fusion de la branche Meshs | moyenne |
| 10 | Salles chargées à l'approche, transition mesurée | LX-10 | démarrage indépendant du nombre de salles | grande |

Hors liste, à faire en passant : ordre de dessin (LX-11), corrections de documentation, tampons réutilisés dans la vue.

## 9. Décisions demandées à l'auteur

1. **Plafond de groupes de lampes commutables** par salle ou par pièce (4 proposé, extensible à 8 au prix de 12 octets par sommet et par groupe).
2. **Interpolation ou extrapolation** de la pose (retard de 17 ms en moyenne contre dépassement d'au plus 43 mm pendant une image au contact d'un mur).
3. **Accès à du matériel de qualification** : sans mesure sur un ancien PC, les chantiers 3 et 8 restent des prototypes.
4. **Ordre de fusion** avec `claude/friendly-turing-fypf7f` : pendant l'étude, cette branche a fusionné `main` et renuméroté ses décisions (ADR jusqu'à 0127, salle v54). Les lots qui touchent `view.ts`, `kit/` ou le schéma gagneront à partir d'elle, ou de `main` après sa fusion.
