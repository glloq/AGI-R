# 168 — « Plateformes » : plateformes, tapis et robots au même endroit (TAPIS-3, TRAJETS-1)

Demandes de greg (2026-12-23) : mettre les tapis roulants dans « Plateformes » et les retirer
d'« Industrie » ; y mettre aussi les robots de l'Usine, le chien, le drone et l'aspirateur ; « bien
gérer tous les déplacements avec des outils simples adaptés qui permettent une complexité facile d'accès ».

## TAPIS-3 : le rangement

- Outils › Interactions › **Plateformes** a trois onglets : Plateformes, Tapis, Robots
  (`PLATFORM_TABS` de `route-tool.ts` ; familles `platform`, `belt`, `robot` de `content/equipment.ts`).
  L'onglet choisi est retrouvé quand on revient à l'outil.
- « Industrie » garde les bras, les machines de ligne et les palettes.
- **Tapis** : le tracé par points d'abord (hauteur, « Tracer un tapis »), ses réglages repliés
  (largeur, vitesse, bords, aspect), puis les deux tapis tout prêts (au sol, sur pieds).
- La liste montre **un tapis par ligne**, pas un tronçon par ligne (`wholeBelts`) ; un clic choisit
  l'objet et montre ses points. Le ⚡ ouvre « Orchestrer » sur son premier tronçon.
- Point choisi : boutons Monter, Descendre, + Point, − Point (Page↑, Page↓, Suppr marchent toujours).
- Fiche d'un tronçon : « Modifier les points » ouvre l'outil sur ce tapis. Le bouton était écrit
  depuis CONVOYEURS-1 mais jamais branché.
- Un clic qui rendrait le tapis impossible est refusé tout de suite et le tracé reste (`nextPoints`) ;
  le coin passe de l'autre côté s'il évite un demi-tour. Avant, le refus arrivait à la fin et perdait tout.

## TRAJETS-1 : le trajet tracé dans la vue

- « Tracer le trajet » dans la fiche d'une plateforme ou d'un robot mobile (`apps/way-tool.ts`) : un clic
  par point, Page↑ / Page↓ pour la hauteur, Retour arrière, Entrée ou double-clic, Échap. Sans
  trajet, l'objet part tout seul ; avec, le mode, la vitesse, les attentes et le circuit restent.
  Un drone commence par décoller de 1 m.
- La fiche montre d'abord le mode, le tracé, la vitesse, l'attente et le circuit. Position exacte, vitesse,
  attente et signal attendu à chaque point sont dans « Réglages point par point », replié.
- Corrigé : la fiche ne se mettait plus à jour quand on venait d'y déplier un volet.

Aucun champ de salle ne change ; rien ne s'ajoute au jeu.

## Limites, suites

- Les robots suivent leurs points, ils ne contournent pas un obstacle (docs/133).
- Un tapis tracé se commande encore tronçon par tronçon dans « Orchestrer ».
- Un trajet compte 12 points au plus ; la ronde d'un slime ne se trace pas encore ainsi.
