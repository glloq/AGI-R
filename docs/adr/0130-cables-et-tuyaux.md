# ADR 0130 — Câbles et tuyaux : tubes générés, un appel de dessin, validation à la demande

Date : 2026-12-07. Statut : **proposé**. Étude : [docs/55](../55-cables-et-tuyaux.md). Suite de l'[ADR 0128](0128-traces-et-lignes-au-sol.md) (lignes au sol).

## Contexte

Les lignes au sol (lots L0 à L3) ont posé le socle des tracés :
- le tableau `routes` ;
- un module de rendu chargé à la demande ;
- l'outil de « Construire » et l'annulation par le commit de l'éditeur.

On veut maintenant des câbles et des tuyaux qui courent sur toutes les surfaces, comme décor. Contraintes :
- docs/03 : 20 i/s, vieux PC, appels de dessin comptés ;
- premier téléchargement du jeu à 401,7 ko gz pour un plafond de 402 (ADR 0129), objectif 350.

## Décision proposée

1. **Deux profils de tracé, `cable` et `pipe`**, en schéma v56, avec des points en 3D et des palettes de couleurs fermées. Les points enregistrés sont ceux que le jeu dessine.
2. **Géométrie générée au chargement**, sans texture : anneaux adaptés à la courbure, Catmull-Rom et creux pour les câbles, coudes en arc pour les tuyaux. Les bouts sont enfoncés dans leur surface, sans bouchon.
3. **Un maillage et un matériau pour tous les tubes du niveau** : +1 appel de dessin. Il est séparé des lignes au sol, dont le décalage de profondeur ne convient pas à un volume.
4. **Code chargé à la demande**, seulement si le niveau a un tube.
5. **Validation des tracés dans ce module à la demande** (docs/55 § 7, voie B). Dans le jeu, le schéma de la salle ne garde des tracés que `id` et `profile`. Le Studio valide tout à l'import, à la vérification et à l'export.
6. **Outil « Tracé »** : l'outil des lignes au sol, avec le profil choisi dans sa barre. Le clic se fait sur toute surface, par les boîtes des objets, avec la normale de la face touchée. Les tuyaux sont à 90° par défaut.
7. **Décor seulement en v56** : ni collision, ni suivi d'un objet, ni évitement en 3D. Les ports et les câbles de signal viendront dans un lot à part.

## Conséquences

- Une salle chargée (15 câbles, 6 tuyaux) coûte environ 6 000 triangles et 1 appel de dessin. C'est à mesurer au lot T0.
- La voie B fait baisser le premier téléchargement d'environ 0,4 ko au lieu de l'augmenter. Un tracé invalide dans un niveau du jeu est ignoré, au lieu de faire refuser le niveau.
- Les données d'un tube restent petites : 32 points au plus, environ 300 octets en JSON.

## Alternatives écartées

- **Maillages enregistrés dans le niveau** : lourds, et impossibles à modifier proprement.
- **Un objet Three.js par tube** : un appel de dessin chacun.
- **Courbes de Bézier avec poignées** : trop pénibles à régler en 3D. Les points cliqués suffisent.
- **Évitement automatique en 3D** : une grille en volume coûte cher pour un gain faible le long des murs.
- **Voie A** (plafond relevé de 1 ko) : gardée en repli si le concepteur refuse la voie B.
