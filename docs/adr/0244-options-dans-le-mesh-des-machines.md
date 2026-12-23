# ADR 0244 — Options dessinées dans le mesh des machines, à des points connus

Date : 2026-12-23. Statut : accepté. Testé, **non qualifié matériel**. Détail : [docs/172](../172-options-des-machines.md).

## Décision

1. Une option de machine (armoire, point de branchement) est une donnée de l'objet, dessinée dans sa propre géométrie, pas un objet de plus.
2. La place d'un point est calculée par une fonction pure à partir de la boîte de la machine. Un branchement est un tracé ordinaire entre deux points.
3. Un branchement ne transporte rien : aucune énergie ni aucun fluide n'est simulé.
4. Un capteur de pièces est une zone de détection qui regarde les pièces, pas un nouveau mécanisme.

## Pourquoi

Un objet par accessoire aurait coûté un à trois appels de dessin chacun, des places à régler à la main et des liens d'attache à tenir. Des points calculés se branchent en un clic et suivent la machine. Une simulation aurait caché de la logique que l'auteur règle déjà par des fils.

## Conséquences

Une nouvelle machine de la ligne a ses options sans code. Une option ne se sélectionne pas seule. L'intérieur de l'armoire, quand il sera fait, devra être un objet à part, chargé à l'ouverture.

## Retour arrière

Retirer `fittings`, `part` et `partColor` du schéma : les tracés déjà posés restent des câbles et des tuyaux valides.
