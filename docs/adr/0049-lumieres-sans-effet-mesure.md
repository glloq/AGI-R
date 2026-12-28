# ADR 0049 — Saut des lumières sans effet dans le shader : mesuré, non retenu

Date : 2026-12-02. Statut : **écarté sur mesure** (rendu logiciel). À remesurer sur matériel avant toute reprise. Concerne la proposition B3 de l'[audit 38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-audit-eclairage-ombres.md).

## Contexte

Three.js r187 exécute la réponse complète de la surface pour chaque lumière d'un matériau, sur chaque pixel, même quand la lumière ne lui donne rien : éteinte (intensité 0, gardée dans le programme pour qu'un interrupteur ne recompile rien), hors de portée, hors du cône d'un spot, dans une autre pièce (masque), ou entièrement dans l'ombre. L'audit 38 estimait le gain « élevé dans les salles à plusieurs lampes ».

## Ce qui a été essayé

Un correctif de `lights_fragment_begin`, dans les quatre boucles (ponctuelles, spots, soleil, directionnelles) :

```glsl
if ( directLight.color != vec3( 0.0 ) ) RE_Direct( directLight, … );
```

- L'image est identique : la réponse d'une lumière noire vaut exactement zéro.
- Aucun uniforme, aucune variante, aucun programme en plus.
- Sans accolades, pour ne pas couper le dérouleur de boucles de Three.js.

## Mesure

Deux paquets construits depuis le même arbre, avec et sans le correctif, joués en alternance (sans, avec, sans, avec), machine au repos. Protocole court, 1280 × 720, Chromium sans tête en rendu logiciel : **NON QUALIFIÉ**. Données : [`render-bench-saut-lumieres-ab.json`](../engine/data/render-bench-saut-lumieres-ab.json).

| Scénario | Profil | Sans (2 passes) | Avec (2 passes) | Écart des moyennes |
|---|---|---|---|---:|
| B01 kit | Normal | 16,00 · 18,20 | 17,56 · 17,77 | +3 % |
| B02 lumières et ombres | Normal | 14,60 · 15,13 | 16,90 · 16,70 | **+13 %** |
| B04 optique | Normal | 12,86 · 12,72 | 13,27 · 12,36 | 0 % |
| B06 salle mixte | Normal | 14,00 · 14,80 | 13,47 · 13,78 | −5 % |
| B01 kit | Qualité | 7,15 · 7,60 | 7,40 · 7,27 | −1 % |
| B02 lumières et ombres | Qualité | 7,48 · 7,14 | 7,27 · 7,36 | 0 % |
| B04 optique | Qualité | 6,10 · 6,24 | 5,91 · 6,11 | −3 % |
| B06 salle mixte | Qualité | 7,70 · 7,71 | 7,05 · 6,82 | **−10 %** |

Deux passes du même paquet s'écartent jusqu'à 13 % (B01 Normal, sans le correctif). Seuls deux écarts dépassent ce bruit de façon répétée, et ils sont de sens contraire : la salle à plafonniers gagne, la salle où toutes les lampes éclairent presque tout perd (le test coûte sans rien éviter).

## Décision

- Le correctif **n'est pas gardé** : pas de gain net mesurable, une perte dans la salle la plus chargée. La règle du chantier interdit de garder une optimisation sans gain mesuré.
- Le code et son test sont retirés. Le correctif tient en une ligne (ci-dessus) et peut être rejoué.
- Un rendu logiciel paie un branchement par pixel plus cher qu'un processeur graphique. La mesure ne dit donc pas ce que donnerait une Intel HD 4400 : **NON MESURÉ**. La proposition B3 reste ouverte pour la campagne sur matériel.

## Conséquences

- Les lumières éteintes par le joueur gardent leur coût par pixel.
- Leçon de méthode : le bruit entre deux passes atteint 13 % dans ce conteneur. Un écart inférieur à 15 % n'est établi que par des passes alternées ([docs/engine/11 § 5](../engine/11-benchmarks.md)).
