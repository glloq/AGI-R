# ADR 0131 — Câbles et tuyaux : tubes générés, un appel de dessin, validation à la demande

Date : 2026-12-07. Statut : **accepté** (décisions de l'auteur : voie B, palettes fermées, décor sans collision, demi-tubes plaqués). Lots T0 à T4 implémentés et testés (unitaire, navigateur en rendu logiciel), non qualifiés sur matériel. Étude : [docs/55](../55-cables-et-tuyaux.md). Suite de l'[ADR 0129](0128-traces-et-lignes-au-sol.md) (lignes au sol).

## Contexte

Les lignes au sol (lots L0 à L3) ont posé le socle des tracés :
- le tableau `routes` ;
- un module de rendu chargé à la demande ;
- l'outil de « Construire » et l'annulation par le commit de l'éditeur.

On veut maintenant des câbles et des tuyaux qui courent sur toutes les surfaces, comme décor. Contraintes :
- docs/03 : 20 i/s, vieux PC, appels de dessin comptés ;
- premier téléchargement du jeu à 401,7 ko gz pour un plafond de 402 (ADR 0130), objectif 350.

## Décision

1. **Deux profils de tracé, `cable` et `pipe`**, en schéma v56, avec des points en 3D et des palettes de couleurs fermées. Les points enregistrés sont ceux que le jeu dessine.
2. **Géométrie générée au chargement**, sans texture, avec quatre économies :
   - contre une surface, seule la moitié visible d'un tube est générée, ses bords posés sur la surface ; chaque point garde sa face (1 à 6) ;
   - 3 côtés pour un câble en l'air, 6 pour un tuyau ;
   - des anneaux seulement où le tube tourne : creux parabolique à 3 mm près pour les câbles, coudes de 2 segments pour les tuyaux ;
   - pas de bouchon au bout qui entre dans sa surface.
3. **Un maillage et un matériau pour tous les tubes du niveau** : +1 appel de dessin. Il est séparé des lignes au sol, dont le décalage de profondeur ne convient pas à un volume.
4. **Code chargé à la demande**, seulement si le niveau a un tube.
5. **Validation des tracés dans ce module à la demande** (docs/55 § 7, voie B). Dans le jeu, le schéma de la salle ne garde des tracés que `id` et `profile`. Le Studio valide tout à l'import, à la vérification et à l'export.
6. **Outil « Tracé »** : l'outil des lignes au sol, avec le profil choisi dans sa barre. Le clic se fait sur toute surface, par les boîtes des objets, avec la normale de la face touchée. Les tuyaux sont à 90° par défaut.
7. **Rendu d'un câble au choix** (v57, lot T2, demande de l'auteur) : nu, sous gaine ronde ou en canalisation préfabriquée (conduit plat à faces planes), par un champ `look` du câble plutôt qu'un quatrième profil : même objet, même palette, même pose. Gaine et canalisation se posent à angle droit, comme un tuyau.
8. **Suivre un objet** (v58, lot T3a) : par des attaches déduites de la géométrie (un point sur la face d'un objet mobile), pas par des ports déclarés dans le kit. Tout objet en profite, et l'outil n'a rien à demander à l'auteur.
9. **Câbles de signal** (v59, lot T3b) : un câble nomme l'objet dont il montre l'état (`signal`) et brille en vert quand il est actif. Il a son maillage et son matériau (+1 appel de dessin, 8 au plus). Il ne fait que redoubler le témoin de l'objet, qui reste la représentation de secours.
10. **Décor seulement en v56** : ni collision, ni suivi d'un objet, ni évitement en 3D. Les ports et les câbles de signal viendront dans un lot à part.
11. **Tuyaux solides** (v60, lot T3c) : un tuyau `solid` a des boîtes de collision alignées sur les axes, une par partie droite, calculées par le Studio et rangées dans la salle (`bodies`, 64 au plus). Le jeu les lit dans le schéma de la salle, sans le schéma des tracés (voie B tenue, +0,1 ko gz), et les ajoute à ses corps immobiles. Des boîtes périmées sont une erreur de la vérification. Écarté : calculer les boîtes en jeu, qui aurait demandé le schéma complet des tracés au premier téléchargement, et en faire des objets de la salle, qui auraient pris des 150.
12. **Fenêtre « Tracés »** (lot T4, retour de l'auteur) : une fenêtre flottante non modale, déplaçable, remplace la barre sur la vue. On y choisit l'asset, un modèle, la méthode, et elle montre les étapes, des boutons pour les touches, les réglages et la liste des tracés. Les modèles sont des données (`route-presets.ts`), avec chacun la règle qui pose le tracé entre deux objets (« Relier deux objets », `route-connect.ts`, pur). Écarté : un dialogue modal, qui empêcherait de cliquer dans la vue pendant le tracé.

## Conséquences

- **Mesuré** (T0) : la salle chargée, 15 câbles et 6 tuyaux, coûte **776 triangles** (6 000 estimés sans les économies) et **1 appel de dessin**. Elle est générée en 0,8 ms (médiane en Node).
- **Mesuré** : la voie B fait passer le premier téléchargement de 401,7 à **401,5 ko gz**. Le module des tracés, chargé à la demande, grossit de 2,45 ko gz, et le schéma complet (1,3 ko gz) est à la demande lui aussi. Un tracé invalide dans un niveau du jeu est ignoré, au lieu de faire refuser le niveau.
- Le câble passe par ses points avec un angle vif à chacun, au lieu de la courbe de Catmull-Rom prévue : une courbe aurait demandé des anneaux le long des murs pour un gain invisible.
- **Mesuré** (T1) : l'outil « Tracé » ajoute 4,4 ko gz au morceau d'édition du Lab, chargé à la demande ; le jeu ne change pas. Il compose deux outils, lignes au sol et tubes, au lieu de tout fondre en un seul : chacun garde son état, la composition fusionne les aperçus (les lignes de l'un, les tubes de l'autre) et les repères.
- Un point de tuyau qu'on fait glisser n'est pas remis à angle droit : ses segments voisins peuvent devenir obliques. L'auteur repose le point, ou corrige au clic suivant.
- **Mesuré** (T2) : une canalisation plaquée de 4,2 m coûte 10 triangles, une gaine à un coude 28 ; la scène du Lab passe à 814 triangles, toujours en 1 appel de dessin. Les tracés entrent dans le recensement du Resource Monitor (famille « Tracés ») et dans le plan 2D ; un tube sur le passage du robot donne un avertissement.
- Les données d'un tube restent petites : 32 points au plus, environ 300 octets en JSON.

## Alternatives écartées

- **Maillages enregistrés dans le niveau** : lourds, et impossibles à modifier proprement.
- **Un objet Three.js par tube** : un appel de dessin chacun.
- **Courbes de Bézier avec poignées** : trop pénibles à régler en 3D. Les points cliqués suffisent.
- **Évitement automatique en 3D** : une grille en volume coûte cher pour un gain faible le long des murs.
- **Voie A** (plafond relevé de 1 ko) : gardée en repli si le concepteur refuse la voie B.
