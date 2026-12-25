# 190 — Finition des onglets du Lab (FINITION-1)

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

## Reste

- Le mot « salle » est encore présent dans une centaine d'aides et de messages du Lab (norme docs/103 : Niveau, Pièce, Objet).
- L'onglet « Toute la pièce » (face choisie) n'a ni taille, ni position, ni lumière.
- La fenêtre des formes de Meshs couvre la barre d'outils à 1366 px.
- Un objet publié depuis Meshs ouvre le Catalogue sur « Construction », pas sur « Mes modèles ».
- Conduits et tracés choisis se règlent encore à gauche ; Échap ne quitte pas le choix.
- Pas encore essayés en détail : tapis et conduits tracés point par point, timeline d'Animer, écoute des sons, relecture du fichier exporté.
- Chantiers d'autres lots : points 3D des tracés, base de réactions des IA, objets portables ou poussables.
