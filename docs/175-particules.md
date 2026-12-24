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

`src/rendering/particles/`, chargé seulement par un niveau qui a des particules (`visuals.ts`). Une géométrie pour toute la pièce : un appel de dessin, deux avec des étincelles. Sans ombre, contour ni collision.

Astuces d'économie (PARTICULES-2, demande de greg du 2026-12-24) :

- **Une image au lieu d'une boule** : 2 triangles et 4 sommets, contre 20 et 12. L'image tourne vers la caméra.
- **Une image porte cinq boules** pour la vapeur et la fumée : 4 images font le nuage de 20 boules.
- **Une seule petite image pour toutes** (`picture.ts`) : 128 × 32, calculée au chargement, 16 ko, rien à télécharger. Son alpha est la distance au bord : le contour reste net de près.
- **Découpée, jamais transparente** : ni tri ni mélange, le fond caché n'est pas repeint.
- **Éclairée simplement** : lampes et pièces sombres comptent, sans reflets ni environnement.
- **160 au plus en l'air** dans une pièce ; au-delà, chaque jet en perd la même part.
- **Moins de loin** : au-delà de 6 m, un jet en a moins, un peu plus grosses. Rien au-delà de 25 m, ni sous un pixel et demi.
- **Rien hors de la vue** : un jet derrière la caméra ne coûte rien, et la scène se repose.
- **Trente images par seconde au plus**, même sur un écran rapide. Moitié moins de particules en Éco ou avec les animations réduites.

Dans le Lab, l'objet choisi montre toutes ses particules, de près comme de loin. En jeu, une particule en moins l'est dès sa naissance : aucune ne disparaît en route.

Mesures du 2026-12-24 : écrire le plus possible prend 0,13 ms de processeur (0,5 ms avant, pour 400) et dessine 320 triangles (8 000 avant). Des particules visibles demandent une image à chaque instant : une scène immobile ne se repose que lorsqu'elles sont hors de la vue.

## Limites

Elles ne sont ni un indice ni un obstacle. Le jet de la cabine de peinture reste une pièce de sa machine, car il suit ses buses. Dans un modèle publié, un jet qui suivait un objet du niveau sort toujours, puisque cet objet n'existe pas ailleurs.
