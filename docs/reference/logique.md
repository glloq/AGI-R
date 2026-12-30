# Orchestrer : tout ce que la logique sait faire

Une **réaction** se lit « **Quand**… **seulement si**… **faire**… ». Elle est une donnée du niveau, jouée par `src/runtime/reactions.ts`. Schéma : `src/content/reactions.ts`. Aucune expression libre, aucun code.

Trois façons de lier deux objets, de la plus simple à la plus riche :

1. **Lien d'état** : « la porte est ouverte *tant que* la plaque est chargée ».
2. **Liaison directe** entre une sortie et une entrée ([mécanismes](../10-mecanismes.md)), au besoin par des blocs logiques.
3. **Réaction** : dès qu'il y a un ordre, une attente, un choix ou un effet.

## Quand : les déclencheurs

Un déclencheur est un **instant**. Plusieurs déclencheurs veulent dire « l'un ou l'autre ».

| Id | Quand… |
|---|---|
| `activated` | le joueur actionne l'objet |
| `turns-on`, `turns-off` | l'objet passe à oui, à non |
| `held` | l'objet reste actif pendant N secondes |
| `changes`, `reaches` | sa valeur change, atteint un nombre |
| `clip-starts`, `clip-ends` | une animation commence, se termine |
| `level-starts`, `objectives-done` | le niveau commence, ses objectifs sont atteints |
| `memory-changes`, `memory-reaches`, `memory-step` | une mémoire change, atteint un nombre, passe à une étape |
| `message` | un message est envoyé, par une réaction, un dialogue ou un mot reconnu |
| `every` | toutes les N secondes |
| `stat-reaches` | une statistique de la partie atteint un nombre (chocs, sauts, distance…) |
| `mood-becomes`, `affection-reaches` | l'humeur ou l'affection d'une IA change |
| `terminal` | un terminal programmé dit, reçoit ou accepte quelque chose |
| `capsule` | R-01 commence sa recharge, est rechargé |
| `slime`, `companion`, `clerk`, `z-pet` | un personnage fait quelque chose |
| `courier` | un robot mobile rejoint R-01 ou le perd, prend sa caisse, la dépose, est bloqué, est revenu, attend un ascenseur, a changé d'étage ([229](../229-robots-qui-suivent-et-portent.md), [232](../232-robots-qui-changent-d-etage.md)) |
| `shot` | le laser de R-01 touche l'objet |
| `becomes-true` | une condition entière devient vraie (« les deux plaques **et** R-01 replié ») |

Un déclencheur sur un objet en attend jusqu'à 16, un par un ou par leur **groupe** nommé : « un des objets », ou « tous les objets » (`all`) pour ce qui s'active, se coupe, reste actif ou atteint un nombre ([215](../215-groupes-objets.md)).

## Seulement si : les conditions

Toutes, l'une d'elles, ou au moins N. Un état se lit sur un objet, ou sur jusqu'à 16, un par un ou par leur **groupe** nommé : « tous les objets » ou « un des objets » ([215](../215-groupes-objets.md)). Un groupe de conditions peut en contenir d'autres, sur un seul niveau.

On peut lire : le signal d'un objet, une mémoire ou son étape, l'état d'une animation, l'humeur et l'affection d'une IA, un mot déjà entendu, une statistique, les parties précédentes du joueur et leur fin, deux valeurs l'une contre l'autre, et l'état de R-01 (compact, tank, humanoïde, lampe allumée, bras sortis, objet en main).

## Faire : les actions

| Id | Action |
|---|---|
| `set`, `toggle`, `pulse`, `set-number` | commander un objet : activer ou couper, basculer, impulsion, donner un nombre. « + objet » en commande jusqu'à 16 |
| `wait`, `wait-until`, `wait-clip` | attendre une durée, un état, la fin d'une animation |
| `play`, `stop`, `pause`, `resume`, `rewind` | lancer, arrêter, suspendre, reprendre, rembobiner une animation |
| `say` | afficher un message : sous-titre, titre, note, grand mot, titre avec confettis |
| `sound` | jouer un son |
| `set-memory`, `add-memory`, `toggle-memory`, `calc` | changer une mémoire, calculer, tirer au hasard |
| `send` | envoyer un message à d'autres réactions |
| `call`, `stop-reaction` | lancer un bloc (réaction sans déclencheur), avec ses paramètres (`with`, [216](../216-blocs-parametres.md)) ; arrêter une réaction |
| `if`, `choose`, `repeat` | si… sinon ; choisir un cas (le premier vrai, au hasard, chacun son tour) ; répéter N fois, sans fin ou jusqu'à un état |
| `animate`, `motion`, `behave`, `stop-motion` | faire bouger un objet, rejouer un mouvement enregistré, comportement continu, l'arrêter |
| `shot`, `camera-back` | cadrer un objet ou R-01, rendre la caméra |
| `robot`, `robot-mode`, `capability` | faire agir R-01, débloquer une forme, changer une capacité |
| `zia`, `dialogue`, `zia-network` | une IA écrit, lancer un dialogue, couper ou rétablir le réseau, partout ou dans une pièce (`room`, [213](../213-reseau-et-haut-parleurs.md)) |
| `terminal` | commander un terminal programmé |
| `slime`, `companion`, `clerk`, `z-pet` | faire agir un personnage |
| `courier` | un robot mobile suit R-01, reste, revient, porte une caisse, la pose |
| `place-block` | remettre une caisse à sa place |
| `scores`, `lose` | afficher les scores, faire perdre la partie |

Une action part après la précédente, ou en même temps qu'elle. Une action qui commande une entrée s'adresse à un objet, à plusieurs, ou à un **groupe** nommé ([215](../215-groupes-objets.md)).

## Mémoires

Trois sortes : **drapeau** (oui / non), **compteur** (borné), **étapes** nommées. Un compteur peut s'afficher au joueur en secondes, pour un compte à rebours. Une mémoire peut être gardée d'une partie à l'autre, sur la machine du joueur. Une mémoire est aussi un signal : un objectif peut la lire. Sa valeur s'écrit dans un message, la raison d'une défaite ou une affiche de texte avec « + valeur » ([214](../214-valeur-dans-un-texte.md)).

## Limites

128 réactions, 64 mémoires, 8 déclencheurs et 8 conditions par réaction, 64 actions, 4 niveaux de listes, 8 cas, 16 objets par action ou par déclencheur. Au plus 256 actions par pas : une répétition sans attente s'arrête là.

Le hasard est rejouable : la même partie donne les mêmes tirages.

## Conversations des IA

Dans l'atelier **ZIA**, une conversation est un graphe. Orchestrer la lance (`dialogue`) et reçoit ses messages (`message`).

| Id | Nœud |
|---|---|
| `start`, `end` | départ, fin (la fin peut envoyer un message) |
| `say` | message, au téléphone, en notification ou par un haut-parleur |
| `choice`, `typed` | question à choix, mots reconnus |
| `wait`, `mood`, `face` | attente, humeur, animation du visage |
| `if`, `cases`, `loop`, `net` | si / sinon, cas, boucle, selon le réseau (0 à 3) |

Sans réseau, un message de téléphone attend. Seul le téléphone permet au joueur de répondre. [docs/108](../108-onglet-zia-en-noeuds-par-ia.md).

## Pièges connus

- « Devient vraie » ne part pas si la condition l'est déjà au début du niveau.
- « À vérifier » signale ce que rien ne lance, ce qui manque, et une clé placée derrière sa propre porte ([parcours du joueur](../230-parcours-du-joueur.md)), et une caisse ou une clé indispensable que le joueur peut perdre ([240](../240-objets-indispensables-perdus.md)). Ne rien signaler ne prouve pas que le niveau se termine : le jouer.
- Une porte n'a pas de déclencheur « tant que ». Pour un état qui dure, prendre un lien d'état.
- `automatiser` dans une adresse ou un ancien texte désigne Orchestrer.
