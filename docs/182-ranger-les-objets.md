# 182 — Ranger les objets là où on les cherche (RANGEMENT-1)

Demande de greg (2026-12-24) : une passe sur le rangement, le slime ennemi étant au milieu du décor.
Décision : [ADR 0254](adr/0254-ranger-par-fonction.md).

## La règle

- Ce qui **marche ou bouge dès la pose** est rangé par ce qu'il fait, sous les mêmes mots dans le
  Catalogue et dans Outils. Seul le **décor** est rangé par pièce.
- `tests/catalog-sections.test.ts` la vérifie : aucun modèle fonctionnel dans « Décor », et chaque modèle
  d'un outil est dans la famille du Catalogue qui lui correspond.

## Ce qui a changé de place

| Objet | Avant | Maintenant |
| --- | --- | --- |
| Slime | Catalogue › Décor › Robotique | Parcours, robots › Personnages |
| Robots mobiles | Décor › Robotique (dont deux cachés en variantes) | Parcours, robots › Robots mobiles |
| Tapis, ascenseur, trou noir, point de reprise | Commandes › Plaques, zones et blocs | Parcours, robots |
| Capsules | Commandes | Parcours, robots › Départ, reprise et sortie |
| Sortie du niveau | Portes › Encadrements | Parcours, robots › Départ, reprise et sortie |
| Machines de ligne | Décor, 20 d'entre elles derrière un « +20 » | famille Industrie, 5 sections |
| Lampes | Éclairage, Décor (6 pièces), Logique | Lumière, optique, par endroit comme dans Outils |
| Écrans, projecteurs, toiles | Décor › Accueil et réunion | Affichage et médias (ex-« Indices ») |
| Haut-parleurs | Commandes | Affichage et médias |
| Capteur de lumière, cible laser | Lumière | Commandes › Caméras et capteurs |
| Clé, serrure, volant à crans | absents du Catalogue | Commandes |

Dans **Outils** : nouvel outil Interactions › « Départ et sortie » (capsule et station, absentes jusque-là,
point de reprise et sortie, sortis de « Plateformes ») ; intertitres dans Actionneurs, Affiches,
Plateformes et Industrie. Les 4 familles, les 3 onglets de « Plateformes », Industrie et les bornes ne bougent pas.

La recherche du Catalogue trouve aussi par nom de famille et par d'autres mots (« ennemi », « chien »,
« fin », « infirmerie » pour la lampe d'examen). Capsule, slime, zone, trou noir et repères ont une image
dessinée au lieu d'un cube.

Aucun identifiant ni champ de salle ne change : les niveaux existants s'ouvrent tels quels.

Depuis FIN-1 (26 décembre 2026), la sortie est le point « Fin du niveau », au même endroit (`docs/183`).
