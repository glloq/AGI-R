# ADR 0295 · Un tapis courbe est un convoyeur en quart d'anneau

Date : 2026-12-28. docs/223.

## Contexte

Les convoyeurs portent selon X ou Z. Un virage était deux tapis qui se recouvrent au coin : R-01 y change de direction d'un coup, et rien ne le retient à grande vitesse.

## Décision

1. Un virage est **une** entité convoyeur, de forme `curve`, dans une boîte carrée. Son centre est un coin de cette boîte. Il garde donc la vitesse, l'aspect, l'habillage et la commande de ligne des autres convoyeurs.
2. La surface se calcule (rayon et angle), elle n'est pas un maillage de collision. Elle entre dans la famille des pentes : non solide, sol sous R-01, normale propre.
3. Le relevé suit sin(2t) : nul aux deux bouts, il se raccorde à des tronçons droits et plats.
4. Le glissement vers l'extérieur ne concerne que R-01, et vient d'une seule formule que le Lab affiche en vitesse maximale.
5. Le nouveau tracé tourne en courbe par défaut ; l'absence du champ garde l'angle droit, donc aucun niveau existant ne change.

## Écarté

- Une suite de petits tapis droits tournés : 6 à 8 objets par virage, et le moteur porte selon un axe.
- Une collision par triangles : plus lourde, et le jeu tient sans.
- Un relevé constant sur tout le virage : il faudrait des raccords vrillés avant et après.
