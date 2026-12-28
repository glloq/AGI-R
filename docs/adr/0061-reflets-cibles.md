# ADR 0061 — L'environnement de reflets n'est lu que par les matériaux lisses ou métalliques

Date : 2026-12-03. Statut : **implémenté et testé** ; gain mesuré en rendu logiciel seulement, aspect de « Qualité » à valider à l'œil. Détail et mesures : [docs/engine/25](../engine/25-reflets-cibles.md). Applique la proposition E2 de l'[audit 38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-audit-eclairage-ombres.md). Complète les ADR [0051](0051-environnement-de-reflets-par-visite.md) (environnement construit une fois par visite) et [0060](0060-langage-lumineux-et-salle-noire.md) (reflets d'une salle sombre).

## Contexte

En « Qualité », l'environnement était donné à toute la scène. Chaque matériau éclairé le lisait à chaque pixel, pour un reflet que seules les faces lisses ou métalliques montrent. Sur les autres, il n'ajoutait qu'une lumière diffuse, propre à ce profil : une salle sombre y était plus claire qu'ailleurs.

## Décision

- Un matériau lit l'environnement si sa rugosité est ≤ 0,45 ou sa métallicité ≥ 0,4. Les autres sont dessinés sans environnement.
- La vue applique la règle avant l'image suivante quand la salle, l'éclairage ou le profil change, ou quand un objet entre dans la scène. Rien par image.
- **Complément du même jour** : un matériau réfléchissant ne reçoit de l'environnement que le reflet. La lumière diffuse de l'environnement est retirée du shader (`patchReflectionChunk`) : elle éclairait R‑01 et le métal d'une salle sombre comme une lampe qu'aucune salle n'a ([docs/engine/26 § 4](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/26-tri-des-propositions-d-eclairage.md)).
- Les données ne changent pas : `lighting.reflections` garde son sens, la rugosité et la métallicité d'une face décident si elle reflète.

## Écarté

- **Garder l'environnement sur toute la scène.** C'est le coût mesuré : un tiers du temps de rendu de « Qualité ».
- **Remplacer la lumière diffuse perdue par plus d'ambiance en « Qualité ».** Le profil ne doit pas changer la lumière d'une salle ; l'auteur règle l'ambiance pour tous les profils.
- **Un drapeau par matériau dans les données.** La rugosité et la métallicité disent déjà si une face reflète.
- **Reflets dans « Normal ».** Mesuré ensuite en rendu logiciel : −17 à −18 % d'images par seconde sur trois scènes sur cinq ([docs/engine/26 § 2.3](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/26-tri-des-propositions-d-eclairage.md)). Écarté.

## Conséquences

- « Qualité » : +34 à +72 % d'images par seconde sur cinq scènes du Lab (rendu logiciel, deux passes alternées).
- « Qualité » est plus sombre : −7 % de luminance moyenne dans une salle éclairée, −32 à −49 % dans une salle peu éclairée, et se rapproche de « Normal ».
- 4 à 6 matériaux par scène lisent l'environnement.
- Avec le complément : « Qualité » à 0,95–1,31 fois la luminance de « Normal » sur sept scènes (1,13–3,22 à l'origine) ; cadence inchangée (+1 à +6 %, non établi).
- Un matériau qui gagne ou perd l'environnement est recompilé, au changement de profil ou de salle.
