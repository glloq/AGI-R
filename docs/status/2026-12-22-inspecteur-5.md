# INSPECTEUR-5 : R-01, borne d'arcade, convoyeur (2026-12-22)

Deuxième lot des audits d'usage de Construire (docs/139, qui liste chaque constat et sa correction).

## Fait
- Convoyeur tracé : sens et vitesse réglés une seule fois, pour la ligne.
- Liens : noms d'entrées en français, entrées rares sous « Autres entrées ».
- Borne d'arcade : un seul volet pour la fenêtre du jeu ; liste des jeux repliée.
- R-01 : « Capacités » repliées avec leur compte, longues aides en info-bulle.
- Code du Lab seulement, aucun changement de schéma ni du jeu.

## Tests
- Typecheck, lint. Tests unitaires entiers : 4 865 passés ; 2 délais dépassés (`optics-parity`, `replay`) pendant que builds et navigateurs tournaient à côté, passés relancés seuls.
- Navigateur, ciblés en local : convoyeurs, mini-jeux, réglages et capacités du robot, ordre de l'inspecteur. Suite complète : CI de la PR.

## Limites
Les longues aides de R-01 se lisent au survol du titre : pas au doigt sur une tablette.
