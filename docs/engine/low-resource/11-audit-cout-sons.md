# Coût de l’atelier Sons et de sa lecture en jeu

## Mesures comparatives

Les mesures ont été prises avant et après les changements dans Chromium 156.0.8078.79, sur la même instance cloud. Le banc audio appelle le lecteur directement. Il mesure les allocations PCM et les nœuds programmés, sans mesure du fil de mixage ni évaluation à l’oreille. Le banc Lab déplace le plan Noir en 30 événements de pointeur.

| Scénario | Avant | Après |
|---|---:|---:|
| 180 bruits, deux durées intégrées : tampons créés | 2 | 1 |
| 180 bruits, 40 durées : tampons créés | 180 | 1 |
| 180 bruits, 40 durées : octets PCM alloués cumulés | 16 185 032 | 44 100 |
| Rafale de bruit : pic de sources actives dans le banc | 32 | 32 |
| 16 haut-parleurs au repos, 10 000 ticks : nouvelles listes d’ordres | 10 000 | 0 |
| Même scénario : nouvelles listes de sous-titres | 10 000 | 0 |
| Glissement de la carte : ajouts de repères au DOM | 180 | 0 |
| Glissement de la carte : écritures sur la taille du canvas | 60 | 0 |

Les octets PCM cumulés ne représentent pas un pic de mémoire résidente. Les anciens tampons pouvaient être évincés du cache tout en restant référencés par une source. Les durées murales du banc sont sensibles à la création du contexte et à la charge de la machine. Avec 40 durées, la programmation synchrone a pris 46 ms sur la référence, puis 13 et 100 ms sur deux exécutions après modification. Un gain CPU global ne peut pas être déduit de ces exécutions.

Depuis le serveur Vite de développement :

```sh
AGI_R_CHROMIUM=/usr/bin/chromium node tools/audio/audit.mjs
AGI_R_CHROMIUM=/usr/bin/chromium node tools/audio/audit-lab.mjs
```

Les arguments facultatifs acceptent l’URL complète du serveur ou de la scène du banc, respectivement.

## Lecture en jeu

- Le contexte Web Audio et le tampon de bruit sont créés à la première lecture utile. Les sons procéduraux n’ajoutent aucun fichier à télécharger. Le tampon mono de 250 ms coûte environ 43,1 Kio à 44,1 kHz ou 46,9 Kio à 48 kHz. Toutes les durées l’utilisent. Pour les bruits de plus de 250 ms, la source répète le tampon, avec une enveloppe de gain qui continue sur la durée de la couche.
- Les voix restent bornées à 32 effets et 12 notes d’annonce. Une couche de bruit active utilise une source, un filtre et un gain. Un oscillateur utilise une source et un gain. Les ressources d’une voix sont déconnectées à sa fin ou lorsqu’elle est remplacée. Les durées personnalisées n’augmentent donc plus le stock de PCM, mais une durée longue peut occuper une voix plus longtemps.
- Le niveau prépare sa liste d’obstacles une fois par session. Un son de source calcule sa portée et sa transmission sur le trajet direct au déclenchement. Un son coupé et dépourvu de mélodie, ou une source déclenchée en mode édition ou autopilote, évite ce calcul. Le cas défavorable parcourt les obstacles du niveau pour chaque déclenchement audible. Les sources hors de portée sortent avant ce parcours. Les contrôles d’ouverture et les coefficients sont inchangés.
- Les haut-parleurs échantillonnent encore leurs entrées à chaque tick. Leur durée est précalculée et le graphique des signaux ne reçoit plus de liste vide à traiter. Le HUD consulte les annonces sans allouer de liste au repos. Les sous-titres actifs construisent encore leurs données de présentation.

## Atelier dans le Lab

L’atelier est chargé à la demande. Le plan conserve maintenant sa géométrie par étage, garde le bitmap tant que ses dimensions sont stables et déplace les repères existants. Un glissement redessine toujours le fond 2D et déplace ses repères. Il n’entraîne plus la reconstruction des contrôles de sélection. Les propositions de déplacement du haut-parleur sont limitées à un rafraîchissement par image. Cette limitation couvre aussi le diagnostic de transmission au point d’écoute.

Les modifications de la salle peuvent demander de recalculer la géométrie et les coûts. Un écran haute densité augmente encore la mémoire du canvas, au carré du ratio de pixels, plafonné à 2. À titre d’ordre de grandeur, un plan de 820 × 550 pixels utilise environ 1,7 Mio pour un bitmap RGBA à 1× et 6,9 Mio à 2×, hors mémoire de composition.

## Qualification restante

La petite boucle de bruit doit être écoutée sur des couches longues pour vérifier que sa périodicité reste acceptable. Il reste à profiler le mixage, les déclenchements simultanés et les pires trajets acoustiques sur un PC cible. Les bancs actuels ne mesurent ni le coût du pilote audio ni les images par seconde du jeu. Avant d’ajouter une spatialisation continue ou des boucles d’ambiance, il faudra borner leur coût en situation réelle. Si le test de trajet devient dominant, mesurer d’abord le nombre d’obstacles examinés sur les grands plans pour décider si un index spatial est utile.
