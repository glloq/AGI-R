# 86. Mini-jeux 2D : fenêtre commune et jeux d'arcade légers (lots MJ)

Demande de greg (2026-12-13) : une UI commune pour les mini-jeux 2D, une fenêtre réglable par
l'auteur (type et taille de fenêtre, fond, couleurs), toujours le même schéma (croix en haut à
droite, bouton Fermer en bas à droite, tout le reste pour le jeu), puis un maximum de mini-jeux
légers, du plus simple au plus difficile (raquettes et autres jeux d'arcade génériques).

## 1. La fenêtre (MJ-1)

```
┌──────────────── Titre de l'écran ─────────────── ✕ ┐
│                                                     │
│                 zone du jeu (canvas)                │
│                                                     │
│ Coups : 7 / Score…            [Recommencer] [Fermer]│
└─────────────────────────────────────────────────────┘
```

- `dialog` modal (`showModal`) au centre, fond assombri ; les touches restent dans la fenêtre (le
  robot ne roule pas pendant la partie). Ferme par ✕, Fermer ou Échap (E ne ferme plus).
- Réglages de l'auteur, champ facultatif `mechanism.grid.window` (sans montée de schéma) :
  `frame` console | arcade | tablet | plain, `size` small | medium | large | full,
  `background`, `frameColor`, `accent`. Absent = console, moyenne, couleurs du kit.
- Le jeu dessine dans un canvas de taille fixe mis à l'échelle (`object-fit: contain`) : il remplit
  toute la place, quelle que soit la taille de la fenêtre.
- Code : `apps/mini-game-modal.ts` (+ `mini-game-window.css`), chargé au premier mini-jeu ouvert ;
  chaque jeu est son propre petit morceau (0,6 à 1,7 ko gz).

## 2. Les jeux (MJ-2), du plus simple au plus dur

| Jeu | Famille | Gagner | Perdre | Niveau (taille 3 à 6) |
|---|---|---|---|---|
| Cibles | Réflexes | toucher 8 à 14 cibles | 3 manquées | durée de vie, taille, 2 cibles à la fois |
| Paires | Mémoire | toutes les paires | — | 6 à 12 paires |
| Interrupteurs | Grilles | tout allumer | — | grille 3 à 6 |
| Taquin | Grilles | remettre l'ordre | — | grille 3 à 6 |
| Séquence | Mémoire | rejouer un code de 4 à 10 | 3 erreurs | longueur, vitesse |
| Tuyaux | Grilles | relier entrée et sortie | — | grille 3 à 6 |
| Esquive | Arcade | tenir 20 à 35 s | 3 chocs | vitesse, cadence |
| Raquettes | Arcade | 3 ou 5 points avant la machine | la machine y arrive | vitesse de la machine |
| Serpent | Arcade | 8 à 17 cellules | bord ou queue | vitesse |
| Briques | Arcade | tout casser | 3 balles | rangées, raquette plus courte |

Tous déterministes par la graine (`seed`) ; boucle à 30 images/s au plus (docs/03) ; clavier, souris
et tactile. Le moteur d'arcade (`apps/mini-games/arcade.ts`) sépare l'état pur (`init`, `step`,
testé sans navigateur) du dessin.

## 3. Côté auteur

- Outils → Interaction et logique → **Mini-jeux** (nouvelle famille) : une carte par jeu, du plus
  simple au plus dur ; les trois jeux de grille quittent « Énigmes ».
- Fiche de l'écran : jeu (par famille), taille ou niveau, nouveau tirage, repartir de zéro, puis
  « Fenêtre du jeu » (type, taille, fond, cadre, couleur du jeu) et **Essayer dans sa fenêtre**.
- Réussi, l'écran donne sa réponse : récompense et état de la Logique comme avant (E-8).

## 4. MJ-3 (réponses de greg 563 à 566 : « oui pour tout »)

- **Pause** : le monde attend pendant la partie (simulation, batterie, ZIA, mécanismes) ; l'auteur
  coche « Le monde continue pendant la partie » (`grid.live`) pour l'inverse.
- **Vies et score** réglables quand le jeu en a (`grid.lives` 1 à 9, `grid.goal` 1 à 99 ; vide =
  selon le niveau) : Cibles, Séquence, Esquive, Raquettes (score), Serpent (score), Briques (balles),
  Molettes (essais), Tir, Rythme, Détecteur (fuites touchées permises).
- **Cinq jeux** : Molettes (code à molettes, flèches ↑ ↓ après chaque essai), Labyrinthe (tiré de
  la graine, toujours une sortie), Tir (drones qui traversent), Rythme (trois colonnes, notes sur la
  ligne), Détecteur de fuites (chiffres des fuites voisines, première case toujours sûre, clic droit,
  F ou barre du haut pour marquer).
- **Borne multi-jeux** (`grid.choice`, deux jeux ou plus) : la fenêtre montre d'abord la liste des
  jeux, « Autres jeux » y revient ; un jeu gagné réussit la borne.
- Complexe : une seule borne (une borne coûte environ trois objets à dessiner, l'accueil est à 94 %
  du budget « PC modeste ») ; elle est multi-jeux avec les 15 jeux, et ZIA félicite la première
  victoire.

Ordre du plus simple au plus dur : Cibles, Paires, Interrupteurs, Molettes, Taquin, Labyrinthe,
Séquence, Tuyaux, Tir, Rythme, Détecteur, Esquive, Raquettes, Serpent, Briques.

## 5. MJ-4 : améliorations

- **Records** : meilleur temps du joueur par jeu, niveau, vies et score, gardé dans le navigateur
  (`agi-r.mini-records`), affiché au départ (« Record : 42,0 s ») et à la victoire.
- **Aperçu dans la fiche** : chaque jeu montre son plateau un instant après le départ (les jeux de
  grille comme avant), aux couleurs de la fenêtre.
- **Pause** (MJ-5) : P met un jeu d'arcade en pause (et quitter le plateau aussi) ; un clic ou P reprend.
- **Records des grilles** : moins de coups pour une grille donnée, affiché pendant la partie.
- **Plus facile** (MJ-6) : après deux échecs de suite, un jeu d'arcade propose « Plus facile » (un
  niveau de moins tant que la fenêtre est ouverte) ; l'auteur peut l'interdire (`grid.strict`).

## 6. MJ-7 : sons des mini-jeux

- Quelques notes d'oscillateur, sans fichier à charger (`apps/mini-games/beeps.ts`, chargé avec le
  premier jeu) : un geste (coup de grille, pas du labyrinthe, molette, rebond de balle), un point, un
  choc ou une vie perdue, une partie perdue, une partie gagnée.
- Chaque jeu d'arcade donne ses compteurs (`tally` : points, chocs, gestes) ; la boucle compare avant
  et après chaque pas. Rien de propre à un jeu dans la boucle.
- Suivent le réglage « Sons » du joueur (`agi-r-sound`) ; un seul contexte audio pour tous les jeux,
  créé au premier son (toujours après un clic ou une touche). Hors de `src/audio` : les sons du
  monde ne changent pas.

## 7. MJ-8 : trois jeux de plus (18 en tout)

- **Caisses** (Logique) : pousser chaque caisse sur un repère, jamais la tirer ; U annule un coup.
  Plateaux dessinés à la main, deux par niveau, retournés en miroir selon la graine ; un test les
  résout tous (recherche en largeur) : 1 à 36 coups.
- **Traversée** (Réflexes) : traverser une halle de rails, une case par appui ; un chariot renvoie
  en bas. Vies = chocs permis, score = traversées (2 par défaut).
- **Tunnel** (Arcade) : la sonde tombe seule, clic, Espace ou ↑ la fait remonter ; tenir jusqu'à la
  fin du compte à rebours. Réglé pour qu'un pilote qui vise le centre gagne presque toujours, même
  en Expert.
- Ordre : Cibles, Paires, Interrupteurs, Molettes, Taquin, Labyrinthe, Séquence, Tuyaux, Caisses,
  Tir, Traversée, Rythme, Détecteur, Esquive, Tunnel, Raquettes, Serpent, Briques. La borne de
  Complexe propose les 18.

## 8. MJ-9 : jeux déjà réussis

- Dans la liste d'une borne multi-jeux, un jeu que le joueur a déjà gagné (un record gardé par ce
  navigateur, sur n'importe quel écran) porte « ✓ réussi ».

## 9. MJ-10 : réglages simples dans le Lab (greg, 2026-12-13 16 h)

- La fiche commence par l'essentiel : jeu, aperçu, difficulté (ou taille), titre, **thème de la
  fenêtre** en un clic (Console bleue, Arcade néon, Terminal vert, Ambre, Tablette claire : type et
  trois couleurs), taille de la fenêtre, puis **Essayer dans sa fenêtre**.
- Le reste est replié dans « Réglages avancés » : nouveau tirage, repartir de zéro, vies et score,
  monde qui continue, « Plus facile », type et couleurs une à une.
- Correction : chaque réglage part de l'écran tel qu'il est enregistré (avant, un second réglage
  pouvait défaire le premier tant que la fiche n'était pas redessinée).

## 10. MJ-11 : des jeux plus agréables à regarder

- Fond de plateau éclairé par le haut, grille de points discrète, coins assombris : dessiné une fois
  par taille et couleurs puis recopié (une copie par image).
- Blocs arrondis avec reflet en haut et ombre en bas (raquettes, briques, cartes, chariots, caisses,
  tuiles, molettes, notes) ; balles et sondes avec un point de lumière et un halo.
- Écrans de départ, de pause, de fin : une carte arrondie bordée de la couleur du résultat.
- Coût : quelques chemins arrondis de plus par image, toujours au plus 30 images/s ; rien dans le
  jeu initial.

## 11. MJ-12 : une seule borne d'arcade (greg, 2026-12-13 17 h 24)

- **Un seul asset 3D** : `arcade-cabinet` du kit (petite borne low poly, 0,62 × 1,5 × 0,6 m) :
  socle, caisson, panneau de commande incliné (manette, deux boutons), écran penché, fronton
  lumineux. La couleur de l'entité peint les flancs, le fronton et les boutons ; elle suit le jeu
  choisi (`CABINET_COLORS`, une couleur par jeu). L'écran a sa géométrie partagée
  (`arcadeScreenLayout`) : le robot s'y place et le regarde comme un terminal.
- **Outils → Mini-jeux** n'a plus qu'une carte, « Borne d'arcade » (`prefab:arcade-cabinet` : la
  borne et son voyant relié, récompense par défaut). Le glisser-déposer des cartes d'Outils vient
  du fil plateformes (générique pour toutes les familles).
- **Inspecteur** : le jeu se choisit par **icône** (une par jeu, nom au survol) ; la fiche se
  redessine pour ce jeu, la borne prend sa couleur, un titre resté celui de l'ancien jeu suit le
  nouveau. La borne multi-jeux coche aussi des icônes.
- Les écrans des trois jeux de grille (Tuyaux, Taquin, Interrupteurs) restent dans le Catalogue →
  Énigmes de porte ; les 15 cartes « un jeu par écran » sont retirées.
- **Séquence** (jeu de mémoire, demandé par greg) : disque en quatre quarts de couleur autour d'un
  moyeu qui montre la manche, une note par quart (`voice` de la boucle d'arcade).
- Complexe : la borne du mur sud de l'accueil est cette borne (son voyant retiré : carte de lumière).

### Familles d'interactions à venir (structure, rien de codé)

greg prévoit d'autres familles à côté de l'arcade : logique, électrique, électronique, optique,
avec mix 3D dans le monde (caméra bloquée sur l'objet, interface de joueur propre à l'énigme :
points et angles limités pour l'optique, nombre d'outils limité…). Ce que la borne pose déjà :

1. **Un asset par famille**, réglé dans l'inspecteur (comme la borne : un modèle du kit, une
   couleur ou une variante selon le contenu choisi).
2. **Le contenu** reste un champ du mécanisme `terminal` (`grid` pour l'arcade) ; une famille
   nouvelle ajoutera son champ facultatif (pas de montée de schéma) et son module chargé à la
   demande, comme `apps/mini-games/*`.
3. **Le choix par icônes** (`apps/mini-game-icons.ts`) se généralise : un jeu d'icônes par famille.
4. **La vue** : l'arcade s'ouvre dans la fenêtre 2D commune ; les familles 3D garderont la même
   coque (titre, ✕, statut, Fermer) mais une caméra bloquée sur l'objet au lieu du canevas.
5. Rien n'est écrit pour ces familles tant que greg n'a pas choisi la première.


## INTERLOCK — plaques captives (2026-12-29)

Borne G2, groupe Logique, identifiant stable `interlock`. Douze axes fixes sur une surface de 9 × 7 cellules. Tourner de ±90° une plaque : si sa position finale touche une autre plaque ou la limite du cadre, la rotation est refusée, et l’obstacle est indiqué. L’empreinte cible ne fixe pas l’identité des plaques : la couverture exacte de toutes ses cellules suffit. Les zones de dégagement peuvent être occupées provisoirement. Aucun moteur physique supplémentaire ; une future animation 3D pourra soulever la came pendant le quart de tour.

Six difficultés via la taille existante : 8, 14, 20, 28, 32 et 44 coups au minimum. La graine choisit un départ certifié par recherche en largeur depuis la cible. Les trois géométries possèdent une seule couverture complète dans leur composante accessible ; chaque rotation valide est réversible. L’indice (H) calcule un mouvement optimal à la demande ; U annule, T montre le plan cible, R inverse le sens. Pas de limite de temps ni de défaite. Le jeu se charge dans la fenêtre commune à la demande, sans nouvelle famille de runtime.
