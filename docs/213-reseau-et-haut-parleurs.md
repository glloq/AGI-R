# 213 — Réseau et haut-parleurs dans l'onglet ZIA (RESEAU-1)

Demande de greg (28 décembre 2026) : « donner un meilleur contrôle sur les zones de réseau des ZIA et les haut-parleurs dans l'onglet ZIA ».

## Avant

- Un petit plan en bas à gauche, « Lieux de ZIA » : un clic sur une pièce faisait tourner son réseau (bon, moyen, faible, coupé).
- Une seule qualité par pièce, même dans un grand hall.
- Les haut-parleurs y étaient dessinés sans réglage : 8 m pour tous, utilisables par toutes les IA.
- « Parle par le haut-parleur proche » était rangé dans la voix de l'IA.

## Maintenant : une section, « Réseau et haut-parleurs »

Le plan prend tout le centre, les réglages sont à droite.

| Geste | Effet |
|---|---|
| Rien de choisi | tableau des pièces de l'étage, quatre qualités côte à côte, une ligne pour tout l'étage |
| Clic sur une pièce | son réseau, ses zones, ses haut-parleurs |
| « ▭ Zone de réseau » puis un rectangle | une partie de la pièce a son propre réseau : une coupure dans une pièce couverte, un relais dans une pièce coupée |
| « ＋ Haut-parleur » puis un clic | posé au mur le plus proche, face à la pièce, à 1,7 m ; à côté si un objet gêne |
| Tirer une zone ou un haut-parleur | le déplace ; le coin vert d'une zone change sa taille |
| Clic sur un haut-parleur | sa portée pour les IA (1 à 30 m) et les IA qui parlent par lui |
| Survol | la phrase sous le plan dit comment l'IA choisie joint R-01 à cet endroit |

Un ⚠ marque une pièce où l'IA choisie n'a ni réseau ni haut-parleur sur plus d'un dixième du sol : ses messages y attendent. Les réactions qui changent le réseau pendant le jeu sont listées, pour le niveau et pour la pièce choisie, avec un lien vers Orchestrer. Un haut-parleur choisi dans Construire est celui que la section montre.

## Changer le réseau pendant le jeu (RESEAU-2)

Dans Orchestrer, l'action « Réseau de ZIA » choisit d'abord **où** : « tout le niveau » (comme avant) ou une pièce, puis la qualité. « Celui de la pièce » lui rend le réseau du plan.

- La dernière action jouée l'emporte. Une action sur tout le niveau efface celles des pièces ; une action sur une pièce ne touche qu'elle, même pendant une coupure générale.
- Le réseau imposé couvre toute la pièce, zones comprises.
- Une pièce supprimée du plan : l'action ne fait rien, et « À vérifier » le dit.

Dans Complexe, ZIA répare le réseau de la seule salle rouge après avoir envoyé sa photo.

## Données

Quatre champs facultatifs, sans montée de version :

- `floorPlan.rooms[].ziaZones` : `{ x, z, width, depth, network }`, 12 par pièce au plus, en mètres du niveau. La dernière dessinée l'emporte ; rien ne compte hors de la pièce. Elles suivent la pièce déplacée.
- `mechanism.ai.reach` d'un haut-parleur : absent, 8 m.
- `mechanism.ai.who` d'un haut-parleur : absent, toutes les IA ; vide, aucune.
- `room` de l'action `zia-network` : l'identifiant d'une pièce du plan ; absent, tout le niveau.

L'ordre est : le réseau imposé par une réaction (dans la pièce, sinon partout), puis la zone, puis la pièce ([ADR 0285](adr/0285-zones-de-reseau-dans-leur-piece.md)).

## Code

`src/runtime/zia-memory.ts` (`network`) et `src/runtime/zia.ts` (`speakerFor`) portent la règle. `src/apps/terminal-editor/place-probe.ts` interroge ces mêmes fonctions pour l'atelier ; `places.ts` dessine le plan et les réglages.

## Limites

- Le réseau est le même pour toutes les IA. Seuls les haut-parleurs se choisissent par IA.
- Un niveau sans plan garde le réseau bon partout.
