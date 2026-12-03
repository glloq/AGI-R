# ADR 0061 — L'environnement de reflets n'est lu que par les matériaux lisses ou métalliques

Date : 2026-12-03. Statut : **implémenté et testé** ; gain mesuré en rendu logiciel seulement, aspect de « Qualité » à valider à l'œil. Détail et mesures : [docs/engine/25](../engine/25-reflets-cibles.md). Applique la proposition E2 de l'[audit 38](../38-audit-eclairage-ombres.md). Complète les ADR [0051](0051-environnement-de-reflets-par-visite.md) (environnement construit une fois par visite) et [0060](0060-langage-lumineux-et-salle-noire.md) (reflets d'une salle sombre).

## Contexte

En « Qualité », l'environnement était donné à toute la scène. Chaque matériau éclairé le lisait à chaque pixel, pour un reflet que seules les faces lisses ou métalliques montrent. Sur les autres, il n'ajoutait qu'une lumière diffuse, propre à ce profil : une salle sombre y était plus claire qu'ailleurs.

## Décision

- Un matériau lit l'environnement si sa rugosité est ≤ 0,45 ou sa métallicité ≥ 0,4. Les autres sont dessinés sans environnement.
- La vue applique la règle avant l'image suivante quand la salle, l'éclairage ou le profil change, ou quand un objet entre dans la scène. Rien par image.
- Les données ne changent pas : `lighting.reflections` garde son sens, la rugosité et la métallicité d'une face décident si elle reflète.

## Écarté

- **Garder l'environnement sur toute la scène.** C'est le coût mesuré : un tiers du temps de rendu de « Qualité ».
- **Remplacer la lumière diffuse perdue par plus d'ambiance en « Qualité ».** Le profil ne doit pas changer la lumière d'une salle ; l'auteur règle l'ambiance pour tous les profils.
- **Un drapeau par matériau dans les données.** La rugosité et la métallicité disent déjà si une face reflète.
- **Reflets dans « Normal ».** Non mesuré sur matériel ; hors de ce lot.

## Conséquences

- « Qualité » : +34 à +72 % d'images par seconde sur cinq scènes du Lab (rendu logiciel, deux passes alternées).
- « Qualité » est plus sombre : −7 % de luminance moyenne dans une salle éclairée, −32 à −49 % dans une salle peu éclairée, et se rapproche de « Normal ».
- 4 à 6 matériaux par scène lisent l'environnement.
- Un matériau qui gagne ou perd l'environnement est recompilé, au changement de profil ou de salle.
