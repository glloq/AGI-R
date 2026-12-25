# 190 — Finition des onglets du Lab (FINITION-1 et 2)

Demande de greg (2026-12-25) : chaque onglet du Lab est-il fini, simple, et montre-t-il l'important au bon moment ? Questions 2860-2879.

Méthode : un petit niveau construit comme un auteur, à 1366 × 768 (deux pièces, une porte, un bouton relié, un écran ZIA, un dialogue, un haut-parleur, un câble, une animation, un objet de Meshs, un essai, l'export), puis chaque vignette des outils posée une fois. Tout se pose ; ce qui gênait était dans la présentation.

## Fait dans ce lot

| Onglet | Constat | Correction |
|---|---|---|
| Tous | Refus et confirmations écrits au bas de l'inspecteur, hors de l'écran | Avis dans la vue (`edit-notice.ts`), en orange pour un refus ; repris dans la barre d'état. `refuse()` marque un refus |
| Construire | Une pièce glissée près d'une autre laissait une fente | `glueRoomMove` la colle (45 cm) et aligne les bords |
| Construire | Une pièce choisie se réglait à gauche, sous la liste | Ses réglages sont dans l'inspecteur (`[data-room-inspector]`) |
| Construire | Vue et choix perdus après « Tester » | Gardés dans `tested.view`, rendus au retour |
| Construire | « Caisse à pousser » s'appelait « Bloc poussable » une fois posée | `toolName` : le nom de la vignette, sauf si elle ne fait que raccourcir ou préciser celui de l'objet |
| Exporter | « Tout va bien » sur un niveau sans fin | Encadré « À vérifier avant de publier », tiré de `levelReview`, avec un lien vers « Vérification ». L'export reste possible |
| Animer | Réglages d'un comportement affichés deux fois | Dans « Comportements », l'inspecteur les replie sous « Tous les réglages de la piste » |
| Orchestrer | « Liens » répétait la carte de l'objet ; barre sur deux lignes à 1366 px | « Liens » caché dans cet onglet ; tout tient sur une ligne |
| ZIA | Poignées de repli posées sur les boutons ; dialogue neuf ouvert dans un coin, coupé en haut | Marges pour les poignées ; le cadrage attend que le graphe ait une taille (zoom lisible de ZUX-1 gardé) |

## Règles

- Un refus passe par `refuse()` (ou `editor.refuse`), jamais par un simple texte dans la ligne de message.
- Animer, Orchestrer et ZIA ont leur propre ligne de message : l'avis de la vue ne s'y montre pas.
- Ajouter une vignette dont le nom diffère de celui de l'objet n'oblige à rien : l'objet posé prend le nom de la vignette.

## FINITION-2

- Les écrans du Lab parlent de **niveau** (tout le fichier) et de **pièce** (une partie du plan) ; « salle » n'y reste que dans des noms propres. Le jeu du joueur et les messages venus de `src/content` ne changent pas.
- Échap lâche aussi l'objet qu'on vient de poser d'une vignette (la vignette gardait le clavier).
- Publier depuis Meshs ouvre le Catalogue sur « Mes modèles ».
- La fenêtre des formes de Meshs s'ouvre sous la barre d'outils (une place déjà choisie par l'auteur est gardée).

## FINITION-3

- Tapis : retirer le dernier point ne plante plus (`roomChanged` rendait un point disparu). Un clic presque dans l'axe reste droit (`straightTo`) au lieu d'ajouter un coin trop court. « ↶ Point » (Retour arrière) enlève le dernier point posé. Les réglages d'un tapis choisi sont dans l'inspecteur seulement ; à gauche, ceux du prochain. Pas de « Modèle » sur un tronçon : la ligne le refait. Un nom donné à un tronçon reste quand on bouge ses points.
- Conduits : `nextDuctPoints` refuse au clic ce qui ne pourrait pas être posé (côté trop court, demi-tour) ; avant, l'auteur l'apprenait à la fin et devait tout refaire.
- Les refus de tous les outils de tracé (tapis, conduits, pièces, portes, pièges) se lisent aussi dans la vue (`refused` des hôtes).
- Noms : « Tapis 1 » (`lineName`), « conduit 1 » (`ductName`) au lieu des identifiants.
- Animer : pas d'étiquette de saut sur l'objet qu'on anime ; le message du bas se lit en entier.
- Exporter : la réponse est dans la fenêtre (`[data-export-done]`). « Assembler le jeu » commence avec le niveau ouvert et le remet à jour à chaque ouverture ; « Sauvegardes » et « Fin du jeu » repliées.

## Reste

- « salle » dans les messages de `src/content` (vérifications, refus de câblage).
- L'onglet « Toute la pièce » (face choisie) n'a ni taille, ni position, ni lumière.
- Conduits et tracés choisis se règlent encore à gauche.
- Pas encore essayé en détail : l'écoute des sons.
