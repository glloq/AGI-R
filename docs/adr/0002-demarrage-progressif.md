# 0002 — Démarrage progressif de la session

## Décision

L’interface de démarrage est dans le document HTML. Les routes continuent de charger leurs modules à la demande. Le Sandbox, le Player, le Benchmark et l’essai Studio réutilisent la session de jeu et son seul contexte WebGL. Le Studio 2D ferme l’écran dès que l’éditeur est monté.

La simulation attend le premier rendu de la salle validée. Le robot de secours est disponible à ce rendu avec les mécanismes et leurs indices. Le GLB du R‑01 est facultatif pour jouer et utilise une promesse partagée par document. Deux admissions coopératives séparent le premier rendu du chargement du GLB, puis le résultat de son instanciation. L’économique utilise un créneau d’inactivité si disponible, avec un plafond d’attente de 350 ms. Les autres cas restituent le contrôle au navigateur avant de reprendre le travail. Une destruction ou une perte du contexte annule les créneaux de la vue concernée. Le transfert partagé déjà commencé peut se terminer.

Le mode de chargement est indépendant du sélecteur graphique. Le choix local est versionné, avec repli en mémoire. En automatique, quatre cœurs logiques ou moins, 4 Gio de mémoire indicative ou moins, la préférence d’économie de données ou une première soumission de rendu de 32 ms et plus déclenchent l’admission économique. L’absence d’information sur le nombre de cœurs déclenche également ce mode. Les seuils servent de garde-fous initiaux et attendent des mesures matérielles. Le Benchmark expose le temps depuis le début de la session jusqu’au premier rendu ainsi que le mode choisi et le mode appliqué.

## Limites

Le décodage GLB et les premiers uploads restent des opérations indivisibles. Le mode de chargement ne plafonne actuellement ni la RAM ni les octets réseau. Le téléchargement du GLB est dédupliqué et sa publication dans une vue fermée est empêchée. Le changement de scène libère le rendu courant avant d’ouvrir le suivant. En cas d’échec, l’URL de la scène précédente permet une nouvelle tentative.

Les manifestes, variantes, budgets multi-ressources, préchargement, régulation continue, métriques GPU et qualification B07 restent dans la [spécification du chargement adaptatif](../14-adaptive-loading.md).
