# 94 — Borne d’arcade paramétrique (lots BA)

Demande de greg (2026-12-14) : la borne `arcade-cabinet` devient un assemblage « déjà paramétré »
par tous les onglets du Lab, posé d’un geste depuis Construire. Le jeu choisi dans l’inspecteur
pilote le titre (fronton), l’image de l’écran, la couleur, puis l’approche, l’interaction et ZIA.
Questions éventuelles : plage 810-829.

**Principes (greg, 2026-12-14 15 h 55)**
- Aucune logique cachée dans le niveau : tout ce que fait un asset ou un assemblage (activation,
  rotation, translation, couleur, changement visible ou non du joueur) apparaît automatiquement
  dans Automatiser dès qu’on le pose avec les outils (ex. un tapis roulant découpé en blocs).
- Un texte ou un écran posé directement sur le mesh quand c’est plus économe : toujours.

**Consigne (greg, 2026-12-14 18 h 32)** : plus rien sur ZIA ni sur l’onglet Automatiser, que greg
retravaille de son côté. BA-4 et BA-5 restent ici en notes seulement. Une lecture « Mini-jeux »
de la Logique du niveau (BA-4a) a été écrite puis mise de côté : patch dans les fichiers du projet
(`borne-arcade/ba-4a-logique-mini-jeux.patch`), à reprendre seulement si greg le demande.

## Existant (avant BA)

- Modèle : `src/content/arcade-cabinet-model.ts` (généré par `tools/arcade-cabinet/convert.mjs`
  depuis `arcades.glb` de greg ; groupes `marquee`, `screen`, `button`…), dessiné par
  `arcadeCabinet` dans `src/rendering/kit/assets.ts`.
- Prefab `arcade-cabinet` (`src/content/puzzles.ts`) : un terminal dont `grid.game` est le jeu ;
  la fiche (`src/apps/object-panel.ts`, ~l. 706) recolore la borne (`CABINET_COLORS`) au choix.
- Écran : `arcadeScreenLayout` / `screenFace` (`src/content/terminal-screen.ts`), déjà lus par
  l’approche du robot.

## Lots

| Lot | Contenu | État |
| --- | --- | --- |
| BA-1 | Titre du jeu sur le fronton + image 2D stylisée du jeu sur l’écran, suivant `grid.game` | **fait** (PR de ce lot) |
| BA-2 | Meshs : points nommés de l’assemblage (lumières, écran, veilleuse, haut-parleur), l’ensemble déplacé d’un bloc dans Construire | plan |
| BA-3 | Animer : approche caméra / robot vers la borne (cadrage de l’écran) | plan |
| BA-4 | Automatiser : interaction du robot (réussite → signal, échec, records) lisible et reliable | **en pause (greg)** |
| BA-5 | ZIA optionnel : un rond dans la vue du jeu, réactions très simples si l’auteur l’autorise | **en pause (greg)** |

### BA-1 (fait)

- `src/rendering/kit/arcade-faces.ts` : `ArcadeFaces` = deux plans non éclairés (≈ 320 px/m)
  posés dans le repère de la borne ; titre = `MINI_GAMES[jeu].label` en capitales sur la couleur
  du jeu (`inkOn`) ; écran = icône du jeu (`src/content/mini-game-icons.ts`, déplacée depuis
  `src/apps/`) en grand sur fond CRT à trames. Peint une fois ; changer de jeu reconstruit l’entité.
- `arcadeMarqueeLayout` (`terminal-screen.ts`) + `ARCADE_MARQUEE_FACE` (modèle) : position du titre.
- `view.ts` : `arcadeFaces` créées à l’instanciation (hors GLB importé), libérées dans `removeEntity`.
- Un seul objet dessiné : la partie lumineuse du kit (fronton, manette, boutons ; l’indicateur)
  est jointe aux faces (bandeau blanc du canevas, couleurs par sommet) ; `lit(on)` règle sa
  luminosité. L’accueil de Complexe reste à 100 objets pour 100 conseillés.
- Choix (validé par greg) : ce ne sont pas des entités Affiche/Écran séparées. Les outils Affiches et Écrans posent
  des entités indépendantes (aucun lien au jeu, + 2 objets par borne, budget de Complexe serré) ;
  BA-1 reprend leur rendu (plan + canevas) mais les attache à la borne. BA-2 rendra ces faces
  « points nommés » réglables.

### BA-2 (plan) — points nommés de l’assemblage

1. Dans le modèle de borne, déclarer des points : `marquee` (titre), `screen`, `nightlight`
   (veilleuse), `speaker`, `lights[]`. Format proposé : table dans `arcade-cabinet-model.ts`
   (générée par `convert.mjs` depuis des Empties Blender nommés `pt_*`).
2. Généraliser : champ optionnel de l’asset Meshs `points` (nom, type, position, normale), sans
   montée de schéma ; l’atelier Meshs les montre et les déplace (lot à part).
3. Construire : la borne est déjà UNE entité (le prefab n’a qu’un objet) : rien à grouper. Un
   assemblage de plusieurs objets passe par `assembly` (OU-3, `apps/assembly-panel.ts`).

### BA-3 (plan) — Animer

- Réutiliser `screenFace` (déjà juste pour la borne) pour un preset « Approcher l’écran » :
  la caméra / le robot se place à 0,8 m face à `screenFace(...).center`. Chercher l’approche
  existante : `tests/robot-approach.test.ts`.

### BA-4 (plan) — Automatiser

- La borne est un terminal à `grid` : sa réussite donne déjà son signal. À faire : la rendre visible
  comme bloc « Borne : réussi / raté / abandon » dans Automatiser, reliable aux portes (onglet
  Actionneurs, docs/93) et à la Logique du niveau (docs/62).

### BA-5 (plan) — ZIA

- Option de la fiche « ZIA peut commenter » (champ optionnel). Dans la fenêtre du jeu
  (`apps/mini-game-modal.ts`), un rond avec le smiley (`rendering/console/face-painter.ts`) et 3
  réactions à mots fixes : début, réussite, échec. Pas d’IA dans la logique du jeu.

## Où reprendre

1. BA-2 étape 1 : ajouter les Empties dans `arcades.glb` (ou des constantes à la main) et les lire
   dans `ArcadeFaces` à la place de `ARCADE_MARQUEE_FACE` / `ARCADE_SCREEN_FACE`.
2. Puis BA-3 (Animer). BA-4 et BA-5 seulement si greg les relance (Automatiser et ZIA à lui).
3. Vérifier à chaque lot : `npx vitest run tests/arcade-faces.test.ts tests/asset-kit.test.ts
   tests/mini-games.test.ts tests/architecture.test.ts`, `npm run build`, `npm run budget:game`.
