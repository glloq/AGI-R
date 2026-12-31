# 147 — Étude du slime (PNJ qui poursuit R-01)

Étude demandée par greg le 2026-12-22 à partir de `feat/slime-monochenille`. **SLIME-1 est réalisé**
(voir § 6) ; les § 2 et 3 gardent les mesures de l'essai. Complète [slime-monochenille.md](slime-monochenille.md)
et [slime-reactions.md](slime-reactions.md).

## 1. Verdict

Faisable, pour un coût faible. Le mesh, le suivi et l'ordonnanceur de la branche ont été repris tels
quels ; l'essai les raccorde au vrai monde (`src/runtime/slimes.ts`), à la vue, à l'inspecteur et à
Orchestrer. Terrain d'essai des tests : `tests/essai-slime.ts`.
En jeu : la pièce sombre de Complexe (`99-slime.ts`).

## 2. Ce que l'essai montre

| Situation (`World`, sans rendu) | Résultat |
|---|---|
| Ligne droite, chasseur | touche R-01, sans entrer dedans |
| Curieux | s'arrête à 0,8 m et regarde |
| Mur ou caisse haute entre les deux | ne voit pas, ne bouge pas |
| Passage de 0,75, 0,9 et 1,2 m, de face ou décalé | passe |
| Rampe de 0,6 m sur 2 m, seuil de 6 cm | monte |
| R-01 passe une porte puis tourne derrière le mur | s'arrête dans la porte et se rendort |
| Marche de 15 cm | reste en bas |
| Trou contournable de 1 × 2,2 m | s'arrête au bord, ne trouve pas le tour |
| Deux chasseurs, R-01 dans un coin | R-01 est enfermé, sans issue |
| Fuite de 5 s en ligne droite | R-01 (1,3 m/s) distance le slime (1,15 m/s) |

## 3. Coût mesuré

Conteneur de développement, pas le PC cible : les durées ne valent que comme ordre de grandeur.

- **Calcul** : un slime qui se déplace dans Complexe (environ 180 corps solides) coûte 0,05 ms par pas de
  1/30 s (99ᵉ centile 0,15 ms), à comparer aux 0,16 à 0,30 ms du monde entier. Endormi, presque rien
  (0,003 ms). Le coût suit le nombre de slimes en mouvement et le nombre de corps de la salle.
  Huit slimes en mouvement simultané dans Complexe n'ont pas été mesurés (par proportion : 0,4 ms).
- **Dessin** : 168 triangles (80 de loin), doublés par le contour ; 2 appels de dessin pour tous les
  slimes d'un même niveau de détail, 4 au plus. Vérifié dans Chromium sur le banc (1 à 128 slimes).
- **Poids** : +6,3 ko gz dans le jeu (446,1 → 452,4) quand l'essai chargeait tout au départ. Avec
  SLIME-1, chargé à la demande : 447 ko, sous la cible de 450.
- **Non mesuré** : images par seconde sur le vieux PC.

## 4. Limites (avant SLIME-3 ; voir § 9 pour ce qui a changé)

1. Pas de recherche de chemin : il va droit, essaie ±45° et ±90°, puis attend.
2. Il oublie vite : à la dernière position vue, il se rendort sans chercher.
3. Avec les réglages de la branche (arrêt à 0,8 m), il ne touche jamais R-01 : d'où le tempérament
   « chasseur », qui s'arrête sur la boîte de R-01.
4. R-01 ne peut ni le pousser ni le repousser. SLIME-1 fait reculer le
   slime une seconde après un contact, puis il souffle une seconde.
5. Les sauts ne sont pas raccordés : dessinés sur la branche, sans collision vérifiée.
6. Non faits : tapis roulants, ascenseurs, caisses poussées, portes battantes.

## 5. Intégration proposée

**Écart avec le plan de la branche.** Elle proposait deux nœuds logiques cachés par slime
(`slime-control`, `slime-state`). Le moteur a déjà un modèle plus simple avec la capsule : un
déclencheur qui nomme l'objet. L'essai le suit : « Quand *Slime* voit / perd de vue / touche R-01 ».
Aucun objet auxiliaire, et le comportement apparaît seul dans Orchestrer (`builtin-logic.ts`).

- **Construire** : une carte « Slime » ; dans l'inspecteur, Curieux ou Chasseur, « Voit jusqu'à », « Vitesse ».
- **Orchestrer, quand** : voit R-01, le perd de vue, le touche (fait).
- **Orchestrer, faire** : réveiller, endormir, renvoyer chez lui (SLIME-2) ; sauter (à faire).
- **Conséquence du contact** : au choix de l'auteur, avec les actions existantes (« Faire perdre la partie »).

## 6. Lots proposés

| Lot | Contenu |
|---|---|
| SLIME-1 (fait) | Chargement à la demande, sauvegarde, carte de catalogue, tempéraments, recul après contact |
| SLIME-2 (fait) | Actions d'Orchestrer (réveiller, endormir, rentrer), patrouille, sons |
| SLIME-3 (fait) | Recherche après perte de vue, contournement, petit et grand sauts (§ 9) |
| SLIME-4 (fait) | Canons laser sur les côtés de la boule, option « ultra hard core » (§ 10) |

SLIME-1 suffit pour un premier niveau. Reste à mesurer sur le vieux PC de greg.

## 7. SLIME-2

- **Ordres** (`do: 'slime'`) : `sleep` l'endort jusqu'à nouvel ordre, `wake` le réveille, `home` le renvoie
  à sa place sans regarder R-01 ; il guette de nouveau en arrivant. Endormi ou en chemin, il ne « touche » pas.
- **« Est rentré chez lui »** : quatrième déclencheur. S'il n'avance plus pendant 5 s, il renonce et guette
  sur place, sans ce déclencheur.
- **Patrouille** (`slime.patrol`) : 1 à 12 points au sol, aller-retour ou en boucle, à 60 % de sa vitesse. Il
  la quitte dès qu'il voit R-01, la reprend quand il l'a perdu, et saute un point qu'il n'atteint pas en 5 s.
- **Au début** (`slime.asleep`) : endormi tant qu'une réaction ne le réveille pas.
- **Sons** : il voit R-01, il le touche, il est rentré ; trois sons d'origine, entendus de l'endroit où il est
  et remplaçables dans Sons.
- La marche emploie le même pilotage que la poursuite : mêmes limites (§ 4), pas de recherche de chemin.

## 8. Taille

Un slime neuf a la taille d'un ballon de basket (24 cm, demande de greg du 2026-12-22 ; 70 cm avant). Les
mesures des § 2 et 3 ont été prises à 70 cm. « Place et taille » l'agrandit ; un slime déjà posé garde la sienne.

## 9. SLIME-3 : chercher, contourner, sauter

- **Contourner** (`runtime/slime-paths.ts`) : quand le pas droit est barré, une recherche de chemin sur des cases
  de 20 cm, 6,4 m autour de lui, évite murs, caisses, trous et bords. Une recherche par pas au plus pour
  tous les slimes, une par seconde pour chacun. Sans passage, il va au plus près et attend.
- **Chercher** : R-01 perdu de vue, il va où il l'a vu, regarde dans la direction prise puis des deux côtés, dix
  secondes au plus. Ensuite il reprend sa patrouille, ou attend sur place. « Perd R-01 de vue » part au début.
- **Sauter** (`slime.jump`) : `low` 17 cm, `high` 85 cm, `random` l'un ou l'autre, deux petits pour un grand. Toutes
  les 1,5 à 4,5 s de marche, et par-dessus un obstacle quand le saut le rapproche. Chaque saut est
  simulé avant : jamais dans un trou ni plus de 1 m plus bas. Retombé sur R-01, il rebondit et l'a touché.
  Le hasard dépend du slime et de l'instant : une sauvegarde rejoue la même suite.
- **Outils › Interactions › Ennemis** : le slime y est rangé, avec la liste de ceux de la salle (avant : Déco › Industrie).
- **Orchestrer** : actions « Petit saut » et « Grand saut » (sur place, même endormi), déclencheur « saute ».
- **Sons** : un quatrième son, le saut.
- Un slime posé avant ce lot ne saute pas ; un slime neuf est réglé sur « Au hasard ».
- **Coût** : une recherche prend 0,2 à 0,5 ms dans Complexe (médiane, conteneur de développement).
- **Limites** : un seul niveau à la fois (il ne cherche pas l'entrée d'une rampe) ; à 24 cm, il ne voit pas
  par-dessus une caisse ; il ne prend ni ascenseur ni téléporteur et n'ouvre pas les portes.

## 10. SLIME-4 : les canons laser

Demande de greg du 2026-12-23. Option de la fiche (`slime.laser`), absente par défaut.

- **« Sonne R-01 »** (`stun`) : touché, R-01 perd le contrôle une seconde, comme dans un tête-à-queue. Un second tir
  ne l'enchaîne pas. **« Ultra hard core »** (`deadly`) : la même chose, en plus fort.
- **La batterie est la barre de vie** (greg, 2026-12-31) : chaque tir reçu retire une part d'une batterie pleine, la même
  dans toutes les formes, 10 % pour « Sonne R-01 », 25 % pour « Ultra hard core », réglable de 0 à 100 % dans la fiche
  (`slime.damage`). Les deux canons comptent pour un seul tir. Vide, c'est la fin de partie habituelle ; la capsule la
  recharge. Sans batterie dans le niveau, un tir sonne seulement.
  Un **chasseur** qui touche R-01 lui en retire aussi, 40 % de ce que retire son tir (4 % sans canons ou avec « Sonne R-01 », 10 % en « Ultra hard core »), réglable de 0 à 50 % (`slime.grab`), sans le sonner.
- **Déroulé** : R-01 en vue, un panneau se lève sur chaque flanc et un canon sort (0,3 s). Le slime s'arrête et
  vise 1,2 s ; le bout des canons rougit. Les 0,3 dernières secondes, la visée ne bouge plus : c'est le
  moment d'esquiver. Il tire deux rayons, puis attend 2,5 à 4 s. Hors de vue, il renonce et referme.
- **Le rayon** est celui de R-01 (`World.shootLaser`, docs/165) : mêmes murs, miroirs et récepteurs. À moins de 70 cm,
  il ne tire pas.
- **Orchestrer** : « vise R-01 », « tire au laser », « touche R-01 au laser », proposés seulement s'il a ses canons.
- **Sons** : la visée et le tir, à changer dans l'onglet Sons.
- **Dessin** (`rendering/slime/cannons.ts`) : deux appels pour les canons de tous les slimes, aucun sans l'option.
- **Limites** : il tire vers la boîte de R-01, un peu plus large que son dessin ; il n'anticipe pas les trajets.
