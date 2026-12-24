# ADR 0254 — Ranger par fonction ce qui marche, par pièce le décor

Date : 2026-12-24. Statut : accepté. Complète [ADR 0069](0069-catalogue-compact.md). Détail : [docs/182](../182-ranger-les-objets.md).

**Contexte.** Le Catalogue rangeait des objets fonctionnels (slime, machines, lampes, projecteurs) avec le
décor de la pièce où on les imagine, alors qu'Outils les range par usage.

**Décision.** Un objet qui marche ou bouge dès la pose est rangé par fonction, avec les mots d'Outils ; le
décor reste par pièce. Une entrée n'apparaît qu'une fois ; la recherche connaît les autres mots.

**Conséquences.** Un test refuse un nouveau modèle fonctionnel rangé dans « Décor ». La bibliothèque de
Meshs, qui lit les mêmes familles, suit sans code. Les identifiants des entrées ne changent pas.
