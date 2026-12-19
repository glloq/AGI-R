# 115 — Fiche des mini-jeux : mise à jour sur place, jeu jouable dans la fiche, six niveaux

Lots JEUX-1, JEUX-2 et JEUX-3 (feuille de route, partie « Mini-jeux 2D » ; demande de greg du
19 décembre 2026, 20 h 47 : « faire une fiche des mini-jeux, mise à jour sur place, avec un aperçu
jouable, et ajouter plus de niveaux différents sur les jeux quand c'est possible »). Suite de
docs/86 (lots MJ). Questions réservées : 1340-1359 (aucune posée). ADR 0187.

## 1. Un module à lui : `apps/mini-game-sheet.ts`

La fiche du mini-jeu quitte `apps/object-panel.ts` (plus de 2 000 lignes, touché par beaucoup de
fils) pour son propre fichier, avec son CSS (`apps/mini-game-sheet.css`, Lab seulement : ces
règles quittent `style.css`, donc le CSS initial du jeu). `object-panel.ts` l'appelle en une ligne et
lui donne deux choses : lire le niveau, changer une entité (un pas d'annulation).

## 2. JEUX-1 : la fiche suit chaque réglage, sur place

Avant, la fiche n'était redessinée qu'au changement de sélection : tant qu'un de ses contrôles avait
le focus, l'aperçu gardait l'ancienne taille, l'ancien tirage, les anciennes couleurs. Maintenant,
chaque réglage appelle `refresh()` :

- l'aperçu se redessine (taille, tirage, vies, score, couleurs, thème) ;
- une ligne **« Au départ : … »** sous l'aperçu dit ce que le niveau demande, lue dans l'état initial
  du jeu (« Vous 0 · Machine 0 · En 5 », « 49 tuyaux à orienter », « 6 voyants éteints sur 9 ») ;
- le thème choisi s'allume aussi quand on règle les couleurs une à une ; le résumé « Borne
  multi-jeux : N jeux » suit les cases cochées ;
- le contrôle en main garde le focus : la fiche n'est pas reconstruite.

Changer de jeu reconstruit **cette section seulement** (plus `render(true)` de tout l'inspecteur),
l'icône choisie garde le focus. Le jeu, la couleur de la borne et le titre changent en un seul pas
d'annulation (avant : deux).

## 3. JEUX-2 : « ▶ Jouer ici »

Sous l'aperçu, « ▶ Jouer ici » monte le jeu lui-même dans la fiche (le même module que dans la
fenêtre, `playMiniGameHere` de `mini-game-modal.ts`), petit (280 px au plus), avec ses réglages,
toujours repris de zéro ; gagner ne change rien. La ligne « Au départ » devient la ligne d'état du
jeu (score, vies). Un réglage changé pendant la partie relance le jeu avec la nouvelle valeur.
« ■ Arrêter » remet l'aperçu. « Essayer dans sa fenêtre » reste pour voir la vraie fenêtre.

Coût : rien dans le jeu ; un jeu d'arcade sorti de la page (fiche redessinée) s'arrête à l'image
suivante (`canvas.isConnected` dans la boucle), et la boucle reste à 30 images/s au plus.

## 4. JEUX-3 : six niveaux par jeu

`grid.size` va de **2 à 7** (avant 3 à 6 ; un champ élargi, pas de montée de schéma : tout écran
enregistré reste valide et joue le même jeu).

| Taille | Jeu d'arcade | Jeu de grille |
|---|---|---|
| 2 | Découverte (nouveau) | 2 × 2 (nouveau) |
| 3 à 6 | Facile, Moyen, Difficile, Expert (inchangés) | 3 × 3 à 6 × 6 |
| 7 | Maître (nouveau) | 7 × 7 (nouveau) |

Le niveau passé aux jeux est `levelOf(size)` = −1 à 4 (Facile reste 0, Expert 3). Pour chaque jeu :

- tables par niveau prolongées aux deux bouts : Paires 3 × 2 … 6 × 5 cartes, Labyrinthe 6 × 4 …
  24 × 18, Détecteur 5 × 4 (10 %) … 14 × 9 (20 %), Molettes 2 à 7 chiffres (8 à 5 essais) ;
- **Caisses** : deux plateaux « Découverte » (une caisse, 2 et 3 coups) et deux « Maître » (quatre
  caisses, 41 et 56 coups), dessinés à la main et résolus par le test existant (recherche en
  largeur, en miroir aussi) ;
- les jeux à formule (Cibles, Séquence, Esquive, Raquettes, Serpent, Briques, Tir, Rythme,
  Traversée) prolongent la leur ; un test lance chaque jeu à chaque niveau (ligne d'état lisible) ;
- **Tunnel** en Maître : même conduit qu'en Expert (plus étroit, il devenait impossible), 35 s et
  2 chocs permis ; un pilote qui vise le centre gagne environ 7 fois sur 10.
- « Plus facile » (MJ-6) descend jusqu'à Découverte.

## 5. Où tester

Lab → Construire → Outils → Mini-jeux → poser la borne, puis dans la fiche : changer la difficulté
(la ligne « Au départ » change, l'aperçu aussi), cliquer « ▶ Jouer ici » puis dans le jeu, changer
de thème pendant la partie. Dans Complexe, la borne de l'accueil (mur sud) a la même fiche.
