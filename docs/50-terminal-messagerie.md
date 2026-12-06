# 50 — Le terminal en messagerie cartoon

> **2026-12-06 — implémenté et testé** (unitaires, navigateur en rendu logiciel). Non qualifié sur matériel. ADR 0094. Salle v46.
>
> Demande de l'auteur, en plusieurs étapes :
> - « un autre design de terminal qui est plus joyeux » ;
> - « la bande dessinée / manga me semble être la bonne voie » ;
> - « un style cartoon qui utilise ce type de conversation smartphone… marron ou vert » ;
> - choix final : « l'effet à points en fond de discussion + angles arrondis + à gauche en vert et à droite en jaune + header vert ou marron ».
>
> Et pour tous les thèmes : « dans le header il ne faut que le bouton fermer (et cliquer en dehors ferme la fenêtre du terminal) ; en bas on retire le bouton pour la vue ».

## 1. Ce que voit le joueur

| Zone | Thèmes messagerie (`chat-green`, `chat-brown`) | Anciens thèmes (phosphore, ambre, glacier, papier) |
|---|---|---|
| En-tête | Visage de la console (le vrai, dessiné), point « en ligne » (jaune pendant une attente), nom, mode, **✕** ; fond vert ou marron | Voyant, nom, mode, **✕** |
| Conversation | Fond crème à points. Console : bulles **vertes** à gauche. Robot : bulles **jaunes** à droite, avec ✓✓. Système : petite étiquette centrée. Erreur : bulle saumon avec « ! ». Attente : bulle « • • • » | Texte de terminal, inchangé |
| Choix | Réponses rapides en pastilles numérotées | Liste numérotée, inchangée |
| Bas | **💡** (s'il y a des indices), champ arrondi « Écris un message… », **➤ Envoyer** | « Indice », champ, ▸ |
| Aide | Entrée, ↑ ↓, Espace, Échap (plus de « V vue ») | idem |

Pour **fermer** : ✕, Échap, ou **un clic à côté du texte** (sur la vue 3D). Le jeu ne voit pas ce clic : il ne choisit pas d'objet et ne tourne pas la vue. Une conversation en cours reprend à la connexion suivante.

Le **défilement lettre par lettre** est une case de « Réglages » : « Texte des terminaux lettre par lettre ». Le choix déjà fait par le joueur est gardé (même clé). Un clic ou Espace affichent la ligne d'un coup.

La **partie 3D** n'a plus de cadre de caméra (coins) ni d'étiquette « R-01 · VUE ARRIÈRE / ÉCRAN » : on n'y voit que le terminal.

La **vue** n'a plus de bouton ni de touche V. Elle suit le programme (`approach.camera.view`) et se tourne seule vers l'écran quand une image s'affiche (docs/47 § 13).

## 2. Données (salle v46)

- `theme` accepte en plus `chat-green` et `chat-brown`. Libellés de la page Terminaux : « Messagerie (en-tête vert) » et « Messagerie (en-tête marron) », dans le champ « Apparence de l’écran » (Général).
- Migration v45 → v46 : la version seule. Un programme sans `theme` reste en `phosphor`.
- **Terminaux créés** (modèle, conversion en mot de passe) : `chat-green` (`NEW_TERMINAL_THEME`). Les terminaux existants gardent le leur ; Ghost Protocol n'est pas modifié.
- Démo `scene=terminals` : `chat-green`.

## 3. Mise en œuvre

- `src/apps/terminal-ui.ts` construit le même DOM pour tous les thèmes :
  - en-tête : voyant et canevas d'avatar, titre, mode, ✕ `data-terminal-close` ;
  - barre `.terminal-bar` : 💡 `data-terminal-hint`, formulaire, ➤ `data-terminal-send` ;
  - écouteur `pointerdown` en capture sur l'hôte, pour le clic à côté.
- Avatar : `paintFace` (le même dessin que l'écran de la console) dans un canevas de 44 px × densité (au plus ×2). Il n'est redessiné que si le visage ou la couleur d'encre change, et seulement avec un thème messagerie.
- `src/style.css` :
  - variables `--c-*` par thème ;
  - points en `radial-gradient` statique, contours de 3 px, ombres décalées pleines ;
  - aucun flou, aucune animation continue (le curseur d'écriture et l'attente suivent `prefers-reduced-motion` comme avant).
- Police **Fredoka** (SIL OFL 1.1, `src/assets/fonts`, licence jointe) : latin 500 et 700, `font-display: swap`. Elle n'est demandée qu'à l'affichage d'un thème messagerie.
- L'aperçu de la page Terminaux reprend les bulles, car il porte le même `data-terminal-theme`.

## 4. Tests

- Unitaires (`tests/terminal-chat-theme.test.ts`, 5) :
  - liste et libellés des thèmes ;
  - migration v45 → v46 et défaut phosphore ;
  - thème inconnu refusé ;
  - terminaux créés en messagerie verte ;
  - démo.
- Navigateur (`tests/e2e/terminals.spec.ts`) :
  - thème `chat-green` ;
  - un seul bouton dans l'en-tête (« Fermer le terminal ») ;
  - avatar visible ;
  - aide sans « vue » ;
  - « Écris un message… » ;
  - **Envoyer** au clic ;
  - image puis retour de la vue sans bascule ;
  - plus de cadre de caméra ni d'étiquette de vue ;
  - **clic sur la vue 3D qui ferme**, la main rendue au jeu, et rien de rouvert ensuite.
- Specs liées relancées (27 passés) :
  - éditeur de terminaux ;
  - fils de discussion ;
  - formulaires ;
  - joueur ;
  - Ghost Protocol ;
  - humeur du robot ;
  - barre des capacités ;
  - « Tester » depuis les ateliers ;
  - réactions.

## 5. Mesures

- Police, mesurée dans le navigateur (démo) : 0 requête avant l'ouverture du terminal, 2 après (`fredoka-latin-500` 16,24 kB, `-700` 15,90 kB).
- Build par rapport à `main` :
  - CSS principal : 58,06 → 65,38 kB (12,73 → 14,14 kB gzip) ;
  - `terminal-ui` : 14,41 → 14,32 kB (5,76 kB gzip).
- Aucun rendu supplémentaire ni travail par image ; l'avatar n'est peint qu'au changement de visage.

## 6. Limites

- Rien n'est qualifié sur matériel.
- La disposition en bande basse des fenêtres étroites (< 720 px) reprend les mêmes règles : elle n'a pas été vérifiée en capture dans le Lab, dont la page ne tient pas à cette largeur.
- La couleur d'un thème messagerie n'est pas réglable plus finement que le choix vert / marron de l'en-tête.
