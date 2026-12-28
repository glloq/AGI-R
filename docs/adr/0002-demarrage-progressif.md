# 0002 — Démarrage progressif de la session

> **Mise à jour du 3 décembre 2026** ([ADR 0059](0059-retrait-du-r01-detaille.md)). Le GLB du R‑01, seul asset téléchargé par la file, est retiré du jeu. La file (`src/core/load-queue.ts`), le téléchargement borné (`src/loading/bounded-fetch.ts`) et `loadingSlot` restent, couverts par leurs tests unitaires, sans utilisateur en jeu. Le démarrage dans le document HTML, le premier rendu et le mode de chargement décrits ici ne changent pas ; ce qui concerne le GLB, son manifeste et ses mesures B07 n’a plus cours.

## Décision

L’interface de démarrage est dans le document HTML. Les routes continuent de charger leurs modules à la demande. Le Sandbox, le Player, le Benchmark et l’essai Studio réutilisent la session de jeu et son seul contexte WebGL. Le Studio 2D ferme l’écran dès que l’éditeur est monté.

La simulation attend le premier rendu de la salle validée. Le robot de secours est disponible à ce rendu avec les mécanismes et leurs indices. Le GLB du R‑01 est facultatif pour jouer et utilise une promesse partagée par document. Des créneaux coopératifs séparent le premier rendu, le transfert du GLB, le décodage et l’instanciation. L’économique utilise un créneau d’inactivité si disponible, avec un plafond d’attente de 350 ms. Les autres cas restituent le contrôle au navigateur avant de reprendre le travail. Une destruction ou une perte du contexte annule les créneaux de la vue concernée.

Le mode de chargement est indépendant du sélecteur graphique. Le choix local est versionné, avec repli en mémoire. En automatique, quatre cœurs logiques ou moins, 4 Gio de mémoire indicative ou moins, la préférence d’économie de données ou une première soumission de rendu de 32 ms et plus déclenchent l’admission économique. L’absence d’information sur le nombre de cœurs déclenche également ce mode. Les seuils servent de garde-fous initiaux et attendent des mesures matérielles. Le Benchmark expose le temps depuis le début de la session jusqu’au premier rendu ainsi que le mode choisi et le mode appliqué.

## Limites

Le décodage GLB et les premiers uploads restent des opérations indivisibles. Les opérations GPU et les GLB monolithiques peuvent encore créer des pics. Le téléchargement du GLB est dédupliqué et sa publication dans une vue fermée est empêchée. Le changement de scène libère le rendu courant avant d’ouvrir le suivant (depuis l’[ADR 0036](0036-moteur-de-rendu-partage-pour-la-visite.md) : la vue est libérée, le contexte WebGL est gardé pour la suivante). En cas d’échec, l’URL de la scène précédente permet une nouvelle tentative.

Les objectifs complets sont dans la [spécification du chargement adaptatif](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/14-adaptive-loading.md).

## Extension B07

Le manifeste du robot (`src/content/robot-assets.json`, retiré depuis) fixe l’URL locale et la taille exacte du GLB détaillé. La taille du fichier est contrôlée en CI. Le lecteur du flux vérifie la taille réelle, y compris sans en-tête réseau. Il remplit un seul tampon de taille connue. La file réserve les octets avant d’admettre le travail et libère le budget à sa fin. Le téléchargement et le décodage partagent la réservation et sont séparés par un créneau coopératif. Le choix Léger réutilise le robot procédural et évite le téléchargement du GLB.

La file sert les tâches en attente par priorité et conserve un seul chargement de robot en vol. La requête est partagée entre les demandeurs actifs et annulée lorsque le dernier disparaît. Un décodage terminé après annulation est éliminé. Une ressource détaillée prête reste réutilisable dans le document. Les états et indices du robot ont la même source quel que soit le modèle visible.

En automatique, un échantillon de rendu coûteux fait basculer l’admission du travail optionnel vers l’économique. La remontée demande trois échantillons stables et trois secondes depuis le dernier changement. Les indices matériels défavorables maintiennent la prudence. La régulation agit sur les prochaines admissions de travail. Le décodage indivisible en cours conserve son coût.

Le Benchmark B07 mesure la première soumission jouable, les étapes du GLB, la simultanéité, les octets réservés, les tailles fournies par Resource Timing et le retard de la boucle d’événements. Les tâches longues sont comptées si le navigateur les expose. Les mesures couvrent le document courant et restent locales. Une réservation de file mesure des octets source, sans estimation de la RAM totale ou de la VRAM.

Le manifeste et la file sont intégrés à un asset réel. Les GLB de salles importés restent monolithiques, limités à 25 Mio et validés par le pipeline Studio existant. Un catalogue général de variantes de salles, le suivi de leur mémoire décodée, le préchargement de voisinage et l’endurance matérielle restent ouverts.
