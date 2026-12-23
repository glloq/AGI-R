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

## 4. Limites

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
| SLIME-3 | Recherche après perte de vue, contournement des trous et des caisses |
| SLIME-4 | Petit saut sur une marche, avec collisions vérifiées |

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
