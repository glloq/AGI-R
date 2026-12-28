# 127 — Onglet Animer : passe UX (lots ANIMER-2…)

Demande de greg (2026-12-20, 8 h 24) : « continuer amélioration UX sur onglet Orchestrer et ZIA et
Animer pour les 7 prochaines heures ». Ce fil prend Animer ; Orchestrer et ZIA ont leurs fils. On
ne touche ni à l'atelier Orchestrer, ni à l'onglet ZIA, ni à la partie « Sortie de boîte » de
Complexe (fil de la camisole).

## Audit (Complexe, 1366 × 768, main 533b1cc)

| # | Friction | Où | Lot |
|---|---|---|---|
| 1 | « Rien ne lance « Sortie de boîte » : elle ne jouera jamais » alors qu'une réaction d'Orchestrer la joue ; badge « 1 » sur Diagnostic | Diagnostic, Logique | ANIMER-2a |
| 2 | Onglet Logique : « Aucune règle pour l'instant » pour une animation lancée par une réaction | Logique | ANIMER-2a |
| 3 | Actions de R-01 et événements écrits avec l'id des données (`look`, `straitjacket`, `sound`) | Timeline | ANIMER-2b |
| 4 | Noms des plans de caméra, des actions et des sons qui se chevauchent | Timeline | ANIMER-2b |
| 5 | Boutons « M / S / V » en lettres, à deviner | En-têtes de pistes | ANIMER-2b |
| 6 | « 5/32 pistes » peu clair | En-têtes de pistes | ANIMER-2b |
| 7 | Choisir une piste ne choisit pas son objet : « Enregistrer » et l'inspecteur restent sur l'ancien | En-têtes de pistes | ANIMER-3 |
| 8 | Une piste nommée (« AGV de l'atelier ») ne dit pas ce qu'elle anime | En-têtes de pistes | ANIMER-3 |
| 9 | « Toute la pose » d'un bras crée 6 pistes « Pièce articulée » identiques, en vrac | Timeline | ANIMER-3 |
| 10 | Curseurs d'articulations : la valeur (« 20 ° ») recouvre le nom de l'articulation | Inspecteur | ANIMER-3 |
| 11 | Aucun objet articulé dans Complexe pour essayer les curseurs | Complexe | ANIMER-3 |

Les lots suivants s'ajoutent ici au fil de la passe.

## ANIMER-2a — qui lance l'animation

`src/content/animation/clip-starters.ts` lit, dans les réactions d'Orchestrer et les programmes du
terminal, ceux qui lancent une animation (`play`, `resume`, `rewind`, nœud `animation`), sans
dépendre de `level-logic.ts` (pas de cycle avec `wiring-reading.ts`).

- Remarques (`advice.ts`) : une animation lancée par une réaction active n'a plus « elle ne jouera
  jamais ».
- Onglet Logique : une phrase « La réaction « … » la lance » (bouton vers Orchestrer) ; plus de
  « Aucun contrôleur : rien ne la démarre » dans ce cas.

## ANIMER-2b — timeline lisible

- Actions de R-01 et événements dits en mots courts (`item-text.ts`) : « Tête », « Camisole ôtée »,
  « Lance « … » », le nom du son (« levage »)…
- Un nom s'arrête avant l'élément suivant de la piste, coupé par « … » (`fitText`), pour les
  actions, les événements, les gestes et les plans de caméra.
- En-têtes : œil (joue / muette), casque (solo), cadenas (verrou) au lieu de M, S, V ; « 5 pistes
  (32 au plus) ».

## ANIMER-2c — inspecteur sans sélection

Rien de choisi dans la vue : les réglages de l'animation ouverte viennent en tête de la colonne de
droite, l'invite « Sélectionnez un ou plusieurs objets… » passe dessous (elle prenait le haut).

## ANIMER-3 — pistes et articulations

- Clic sur le nom d'une piste de clés ou de comportement : son premier objet est aussi choisi dans
  la vue (s'il ne l'est pas déjà), l'inspecteur et « Enregistrer » agissent sur lui.
- En-tête d'une piste de clés nommée : la propriété à la suite (« AGV de l'atelier · Déplacement ») ;
  sous un groupe au nom de l'objet, l'objet n'est pas répété.
- Piste d'articulation : « Articulation « coude » » au lieu de « Pièce articulée » (`trackTitle`).
  Les pistes créées par les curseurs vont dans un groupe au nom de l'objet (champ `group` déjà
  présent dans le schéma, aucune migration), repliable dans la timeline.
- Curseurs d'articulations : nom, curseur, valeur sur trois colonnes nettes (la valeur recouvrait le nom).
- Complexe, partie `93-bras-anime.ts` : le bras robotique du jeu dans le coin nord-ouest de la
  salle rouge salue en boucle (animation « Bras de la salle rouge : salut », 5 pistes d'articulation
  groupées, démarre avec le niveau). Budget « PC modeste » de Complexe : 96 % → 124 % (permis
  jusqu'à 300 % pour ce fil).

## ANIMER-4 — place de la vue

Double-clic sur le bord du panneau : il prend la hauteur que demande son contenu (les pistes de
l'animation ouverte, ou l'onglet ouvert), la vue garde le reste. Dans Complexe, « Sortie de boîte »
passe de 60 % à 43 % de la hauteur : la vue gagne environ 110 px à 1366 × 768.

## ANIMER-5 — onglet Robot étroit, lien avec Orchestrer dans la liste

- Panneau étroit (trois colonnes à 1366 px) : les gestes de R-01 passent sous les actions, sur toute
  la largeur ; leurs listes se lisent (« Modèle : Salut ») au lieu d'une lettre ; boutons des
  actions sur deux colonnes qui tiennent.
- Liste des animations : badge ⚡ sur une animation lancée par une réaction d'Orchestrer ou le
  terminal (infobulle : lesquelles). Supprimer une telle animation le dit dans la confirmation.

## ANIMER-6 — vers Orchestrer au bon endroit

- Onglet Logique : la phrase « La réaction « … » la lance » ouvre Orchestrer sur l'objet qui
  déclenche la réaction (la zone d'appel des robots pour « Sortie de boîte ») : le graphe montre la
  zone et sa réaction, l'inspecteur « Il déclenche (1) ».
- Barre du panneau : le nom entier de l'animation ouverte en infobulle de sa liste (coupé à 120 px).

## ANIMER-7 — nouvelle animation

- « + » avec un objet choisi : le message le nomme et dit quoi faire (◆ d'une propriété, « Enregistrer »),
  au lieu de « Sélectionnez un objet ».
- Timeline sans piste : la colonne des pistes dit les trois façons d'en faire une.

## ANIMER-8 — ◆ des articulations

Chaque curseur d'articulation a son ◆, comme les autres propriétés de l'inspecteur : il pose une clé
à la tête de lecture ; plein quand l'articulation a déjà une clé à cet instant.

## ANIMER-9 — Sortie de boîte lisible dans la timeline

- Les gestes de la camisole et du plateau tournant (SORTIE-3) s'écrivaient avec leur id (`carried`,
  `jacket-take`) : « Porté, cap −41° », « Camisole prise par « Bras… » », « Camisole tirée »,
  « Camisole lâchée ». Un test refuse désormais toute action de R-01 écrite avec son id.
- Les noms des repères rapprochés (« 1er essai (raté) » / « Camisole prise ») se chevauchaient et
  passaient sur les secondes de la règle : chacun est coupé avant le repère suivant, sur le fond de
  la règle.
- Une piste d'articulation nommée (« Bras · Base ») dit « Articulation » au lieu de « Pièce articulée ».
- Volet Robot à 1366 px : les boutons d'actions aux noms longs (« Camisole tirée sans succès »)
  débordaient sur la liste des actions (colonne de grille à sa largeur de contenu). Deux colonnes
  bornées, noms sur deux lignes ; le test e2e vérifie qu'aucun bouton ne dépasse.

## ANIMER-11 — la vue 3D dans l'inspecteur

Demande de greg (2026-12-28) : comme dans Orchestrer, la vue 3D de l'objet choisi en haut de
l'inspecteur par défaut ; un bouton à droite de l'en-tête pour revenir à la vue au centre ; ce bouton
cache ou montre la 3D, jamais les animations.

- `view-place.ts` déplace la seule vue du Lab entre le centre et l'inspecteur. Dans l'inspecteur, elle
  reste visible quand on fait défiler les réglages ; « Agrandir » la rend plus haute sur place.
- Bouton « Vue 3D » (`data-anim-place`) : enfoncé = vue au centre. Le choix est retenu (`place` dans
  `agi-r.animation-editor.v2`). Le repli du panneau n'existe plus en édition, seulement pendant un test.
- Vue « Objet choisi » (par défaut) : la caméra va sur l'objet choisi et son trajet ; un clic dans la vue
  ne la déplace pas. Sans objet choisi, elle cadre l'animation ouverte.
- Dans l'inspecteur, la barre d'aides et le cube de vue sont masqués ; les outils choisir, déplacer,
  tourner et taille restent. Fenêtre de 900 px ou moins : la vue reste au-dessus des animations.
