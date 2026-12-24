# 175 — Des particules sur n'importe quel objet

Demande de greg (2026-12-24) : les grosses particules des machines n'étaient réglées nulle part, et ce réglage doit être possible « sur tout et n'importe quoi dans le monde, pas que sur un asset ». Décision : [ADR 0247](adr/0247-particules-sur-tout-objet.md).

## Où ça se règle

| Atelier | Ce qu'on y fait |
| --- | --- |
| Construire, volet « Particules » | Sur l'objet choisi, mur et sol compris : sorte, endroit, sens, quantité, taille, couleur, moment |
| Meshs, « Mouvement » | Le même réglage sur l'asset : chaque objet posé depuis lui part avec |
| Animer, « Débit des particules » | La part qui sort au fil d'un clip, de 0 à 1 |
| Orchestrer | Une phrase par moment, y compris pour les particules d'origine des machines |

La vue de Construire joue les particules de l'objet choisi, quel que soit leur moment.

## Données

Champ facultatif `particles` d'une entité (`src/content/particles.ts`), de 0 à 4 jets. Aucune montée de schéma. `at` est une fraction de la boîte de l'objet : l'endroit suit une taille ou un quart de tour. `when` : absent (toujours), `work` (l'objet marche, `during` pour une part du travail d'un poste), `signal` avec `on` (un autre objet est actif), `clip` (une animation le demande).

Sans ce champ, onze machines ont leurs particules d'origine (`MACHINE_PARTICLES`, `src/content/particle-looks.ts`). Une liste vide les coupe. Une nouvelle machine qui en veut ajoute sa ligne à cette table et son nom à `PARTICLE_MACHINES`.

## Dessin et coût

`src/rendering/particles/`, chargé seulement par un niveau qui a des particules (`visuals.ts`). Une géométrie pour toute la pièce : un appel de dessin, deux avec des étincelles. Billes opaques, sans ombre, contour ni collision. 400 au plus en l'air ; au-delà, chaque jet en perd la même part. Rien au-delà de 25 m ni dans une pièce hors de vue ; moitié moins en Éco ou avec les animations réduites.

Mesures du 2026-12-24 : écrire 400 particules prend 0,5 ms de processeur ; l'Usine en marche en montre 22 en moyenne (40 au plus), pour 0,06 ms ; le jeu grossit de 1,8 ko. Des particules visibles demandent une image à chaque instant : une scène immobile ne se repose plus tant qu'elles sortent.

## Limites

Elles ne sont ni un indice ni un obstacle. Le jet de la cabine de peinture reste une pièce de sa machine, car il suit ses buses. Dans un modèle publié, un jet qui suivait un objet du niveau sort toujours, puisque cet objet n'existe pas ailleurs.
