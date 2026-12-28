# ADR 0284 · Un conduit traverse le bâtiment à sa hauteur réelle

Date : 2026-12-28. Lot CONDUITS-15, docs/212.

## Contexte

Un conduit appartenait à un étage et ses règles se lisaient à plat : tout mur, porte ou conduit croisé sur le plan comptait, quelle que soit la hauteur. Cela tenait avec 2 m de montée au plus. Avec des pièces hautes et posées en hauteur, un conduit doit passer au-dessus d'une porte, percer le mur d'un autre étage et déboucher sur un autre sol.

## Décision

1. Le conduit garde son étage (celui de son point le plus bas) et ses hauteurs mesurées depuis le sol de cet étage. Aucun champ nouveau : les niveaux existants ne changent pas.
2. Ses vérifications et ses percements se font sur le bâtiment entier, à la hauteur où il se trouve. Le découpage par étage du reste du plan est conservé.
3. Un plancher ou un plafond n'est jamais percé par un conduit : il est refusé, avec le nom de la pièce.
4. L'outil monte vers le sol visé et pose lui-même le palier avant le mur. L'auteur ne règle ni pente ni point intermédiaire.

## Écarté

- Un étage par point : chaque lecture d'un conduit aurait dû être réécrite, et les anciens niveaux convertis.
- Percer les planchers : R-01 ne monte pas à la verticale ; la trémie et l'ascenseur font déjà ce travail.
- Montrer d'office le sol des étages pendant le tracé : il cacherait les pièces du dessous, que l'on vise plus souvent.
