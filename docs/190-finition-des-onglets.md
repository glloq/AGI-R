# 190 — Finition des onglets du Lab (FINITION-1 à 4)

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

## FINITION-4

- Règle tenue par tous les outils de Construire : ce qui est choisi se règle dans l'inspecteur, l'outil à gauche garde ce qui crée (gestes, prochain style, liste).
  - Conduits : `inspect` de `DuctHost` (`[data-duct-inspector]`), comme l'outil Pièces.
  - Tracés (câble, tuyau, barrière, marquage, lumière) : le même panneau `[data-route-panel]` passe à droite pour le tracé choisi et revient à gauche pour le prochain (`placePanel`). « Ranger l'outil » reste à gauche.
  - Un seul choix à la fois entre pièce, conduit, tracé et objet. `editor.releaseTool()` rend l'inspecteur quand l'arborescence demande autre chose (lumière du niveau, plan).
- « Toute la pièce » : taille et position en chiffres (`resizeRoom`, `placeRoom`) et lumière repliée (`roomAmbiencePicker`), avec un lien vers les lampes de la pièce.
- « salle » : retiré des vérifications, refus et aides de `src/content`. Restent les noms propres et les textes du jeu du joueur.
- Sons : les 484 sons de la bibliothèque joués un par un, aucun muet. « Ajouter » et « Diagnostic » s'ouvrent par-dessus le plan (leur style manquait : la barre se déformait). « Préécoute » et « Arrêter » s'éteignent avec le son. Un point sonore montre d'abord son bruit de fond. Un son très court dit 0,03 s et non 0,0 s.

## FINITION-5 : la ligne tourne dans Animer

- Onglet **Cycles**, bouton « Voir tourner » : le niveau tourne dans la vue, avec le moteur du jeu (tapis, pièces, machines, bras, véhicules, portes). Rien n'est écrit dans le niveau. « Arrêter » remet tout en place.
- La vue se place sur l'objet choisi, sinon sur la ligne entière. La vue « Libre » ne bouge pas. Les fils et les zones se cachent pendant la marche.
- R-01 reste à son départ. Les commandes qu'il devrait presser pour mettre la ligne en marche sont tenues, et montrées en cases à cocher : décocher « Marche de la ligne » l'arrête. Un arrêt d'urgence n'est jamais tenu.
- Un réglage changé pendant la marche s'applique au même instant. La vitesse de l'aperçu (× 0,1 à × 4) s'applique aussi.
- Changer d'onglet, lire une animation ou quitter « Animer » arrête la marche.
- Les sons s'entendent depuis le 2026-12-28 ([docs/227](227-sons-et-courbes-dans-animer.md)). Limite : ce qui attend une réaction du jeu (et non un fil) n'est pas déclenché. « Tester » reste le vrai essai.
- Code : `animation-editor/live-run.ts` (`LiveRun`), `session.edit.live`, `View.setLive`.

## FINITION-6 : un niveau refait en entier, onglet par onglet

Un niveau neuf (deux pièces, une porte, un bouton, une sortie, un dialogue) monté, relié, joué jusqu'à la sortie et exporté. Corrigé :

- Une commande posée d'un clic se met à la hauteur des mains de R-01 (`handGets`), aussi quand le milieu de la vue vise déjà plus haut. La suivante se met à côté, sur le même mur. Jamais sur un vantail de porte.
- « À vérifier » voit aussi les commandes fixées à un mur (elles étaient sautées) et propose « Baisser » (`lower`, `withLowered`).
- Viser à travers la zone d'approche d'une porte touche le mur ou le sol derrière (`surfaceHit` ignore les volumes invisibles).
- Noms donnés par le plan : « Approche · Ouest / Est », « Ouverture · Ouest / Est », « Lumière 2 · Ouest » (`doorRooms`). Ils suivent une pièce renommée ; un nom écrit par l'auteur reste.
- Fenêtre « + » : « Nouveau niveau », « Créer ce niveau » en bouton principal.
- Une sortie ne propose plus « quand il est actionné » (R-01 a déjà quitté le niveau), seulement son verrou si elle en a un. Son texte dit qu'il faut E.
- Un clic dans le vide de la vue ne choisit plus rien : le panneau du niveau et « À vérifier » reviennent.
- Au retour de « Tester », les lampes de plafond restent masquées avec les plafonds. L'aide d'Animer ne reste plus en bas des autres onglets. Aucun message du Lab par-dessus celui de ZIA au début d'un essai.

## FINITION-7 : chaque onglet essayé en ligne, défauts corrigés

État des lieux demandé par greg le 2026-12-25 : chaque outil de chaque onglet essayé dans le Lab en ligne.

- **Étages** : l'outil « Pièces » garde visible le sol de l'étage choisi, même avec les plafonds masqués (`workFloors`, sandbox-editor.ts).
- **Portes** : « Murée » et « Trappe basculante » sont refusées quand une pièce est derrière le mur, avec la raison. Deux portes entre les mêmes pièces ont un rang (`doorRooms`).
- **Noms** : plus d'identifiant à l'écran (`numberedName` : « Ascenseur 1 ») ; les nœuds de ZIA aussi (`calledNode` : « Téléphone 2 »), et les feuilles d'Orchestrer n'ajoutent la clé qu'à deux lignes de même nom.
- **Téléportation** : l'arrivée est dessinée dans la vue, reliée à sa trappe.
- **R-01 dans Animer** : une action ajoutée va après les autres au lieu de remplacer celle du même instant (`timeAfter`), et l'animation s'allonge si besoin.
- **Sons** : « Sons programmés » montre sa liste ; un point sonore posé a un nom à lui.
- **Meshs** : la plateforme se règle par des mots ; le pinceau en mode Point dit quoi toucher.
- **Fenêtres** : onglets de « Ressources » entiers, valeurs des curseurs à leur place, plan d'étage en lecture seule sans pied coupé, descriptions justes des réglages du niveau.

## FINITION-8 : l'ouverture d'une porte à portée de main

- Outil « Portes et trappes » : la rangée « Ouverture » (un ou deux vantaux, autre sens) est entre la famille et les modèles, et se choisit avant ou après le modèle.
- Inspecteur d'une porte du plan : taille, encadrement, « S'ouvre à l'approche » et « Essayer l'ouverture » d'abord, puis « Ouverture et modèle ».

## FINITION-9 : nouveau passage avec R-01, les machines, CLERK et le Z-PET

- **Construire** : un seul outil « Personnages » (Z-PET, robot chien, guichet de CLERK, slime), et une seule section du même nom dans le Catalogue (`personnages`). Un clic pose un gros objet à côté du départ de R-01, plus dessus (`onStart`).
- **Catalogue** : une recherche propose aussi les outils (`toolsFor`, « Dans « Outils » : Murets »).
- **Noms** : « Robot quadrupède » devient « Robot chien » ; « Collision LOD » devient « Précision des collisions ».
- **Animer** : un objet articulé montre ses gestes et articulations d'abord ; place, couleur et visibilité sont dans un volet (`[data-anim-selection-more]`). Panneau Robot étroit : « Actions » et « Gestes de R-01 » restent en haut (`[data-anim-robot-jump]`), les actions rares sont repliées (`[data-anim-robot-rare]`).
- **Orchestrer** : un volet ouvert par l'auteur ne se referme plus à chaque modification ; « Mécanismes automatiques » est ouvert tant qu'il n'y a aucune réaction. Le robot chien a ses « Liens » dans Construire.
- **Meshs** : noms d'articulations lisibles, angles arrondis au dixième.
- **Sons** : une courbe douce après le limiteur (`softCeiling`) garde les sons forts sous 0,98 ; rien ne change sous 0,8. Mesuré : crêtes de 1,03 et 1,11 ramenées à 0,95 et 0,97, volume moyen inchangé.

## FINITION-10 : plus de renvoi vers une fonction déplacée ou retirée

Retour de greg le 2026-12-28 : un message disait encore de régler une pièce dans le plan 2D. Tous les textes du Lab ont été relevés et comparés à ce qui existe à l'écran.

- **« Nouveau niveau »** : « Créer et modifier les pièces » (`[data-new-rooms]`) crée le niveau puis ouvre Outils › Architecture › Pièces dans la vue 3D, à la place de « Modifier ce plan… » (`openRoomsTool`, lab-editing.ts).
- **« Charger »** : « Ouvrir un fichier… » ; le bouton vers l'ancienne page « Plan 2D et fichiers » est retiré. La page reste à son adresse (`?page=atelier`).
- **Plan de l'en-tête** : son titre dit qu'il se consulte. Main, grille, Annuler et Rétablir y sont masqués, sauf après « Nouveau niveau depuis ce plan ».
- **Textes corrigés** : ZIA (réseau par pièce), plan des ateliers, Orchestrer (onglets « Réactions » et « Câblage avancé » qui ne sont plus affichés, « Sommaire »), Animer (caméra, cycles), Meshs (« Les mains prises »), aide (outil Main), réglages du niveau, tapis, téléporteur, « Lumière du niveau ».
- **Contrôle** : `tests/lab-paths.test.ts` lit tous les textes ; un chemin « Outils › … » ou « Réglages du niveau › … » qui n'existe pas, ou un texte qui envoie régler quelque chose dans le plan 2D, fait échouer les tests. Les fichiers corrigés avec les pièces hautes (outils d'Architecture, inspecteur) en sont exceptés jusqu'à cette correction.

## FINITION-11 : un objet posé sur un mur reste sur son mur

- **Défaut** : les murs du plan sont numérotés dans l'ordre (`plan-wall-3`). Une pièce tracée derrière donnait ce numéro à un autre mur, et le bouton posé dessus partait avec lui. Un mur allongé ou rehaussé faisait aussi glisser l'objet, qui suivait son centre.
- **Correction** : `rebuiltByPlan` retrouve le mur par sa place, pas par son numéro. L'objet suit sa pièce déplacée et son mur poussé ; il est libéré, sans bouger, si le mur disparaît. `carryChildren` ne déplace plus les enfants d'un mur numéroté après un changement de plan (`isNumberedWall`).
- **Tests** : `tests/floor-plan-on-walls.test.ts`.

## FINITION-12 : « À vérifier » connaît les conduits qui ne font que descendre

- **Défaut** : un conduit trop raide affiche « Descente seulement », mais « À vérifier » le comptait comme un chemin pour monter. Une pièce d'étage impossible à atteindre n'était donc pas signalée.
- **Correction** (`roomsOutOfReach`) : une pente trop raide ne se parcourt que vers le bas, et une sortie à plus de 1,5 m du sol ne se prend qu'en sortant du conduit, sauf si un ascenseur, une plateforme, un tremplin ou une rampe sert la pièce.
- **Limite voulue** : un conduit relié à d'autres (embranchement, téléporteur, ouverture qui mène à un autre) reste compté dans les deux sens, pour ne jamais donner de fausse alerte.
- **Tests** : `tests/duct-high.test.ts`.

## FINITION-13 : les mêmes mots et des liens entre Personnages, Animer, Orchestrer et Construire

- **Humeur** : l'inspecteur de Construire disait « Modes » là où Personnages dit « Humeur ». Il dit maintenant « Humeurs », « + Humeur… », « Toutes », et « mouvement » pour ce qui se fait dans Personnages. Les données ne changent pas (`entity.modes`).
- **Animer** : un personnage choisi a un lien « Ses mouvements dans Personnages › ». Dans « Logique », ce qui joue une animation sur un trajet mène à Construire, et à la place d'un mouvement mène à Personnages (les deux menaient à Orchestrer).
- **« À vérifier »** : une animation jouée sur un trajet, au repos ou à la place d'un mouvement (« Vaincu », « En panne »…) n'est plus dite « lancée par rien » (`level-logic.ts` lit aussi `clipStarters`).
- **Adresses** : `atelier=orchestrer` et `atelier=zia` ouvrent ces ateliers. `automatiser` et `terminaux` marchent encore.
- **Reste** : le caractère du slime se règle dans Construire et dans Personnages (même code, même donnée) ; « Avec R-01 » est réuni par CHOIX-30. « Modes du robot » reste à dire « formes » partout à la fois.
- **Tests** : `tests/level-logic.test.ts`, `tests/e2e/coherence-personnages.spec.ts`.

## NOUVEL-AUTEUR : un petit niveau refait de zéro, dans tous les onglets

Le 2026-12-30, un niveau de deux pièces a été fait et joué jusqu'à « Niveau terminé », comme par quelqu'un qui découvre le Lab. Seules les gênes sûres à corriger l'ont été.

- **Sauvegarde du navigateur** : ouvrir la pièce vide du Lab effaçait en deux secondes le travail précédent fait dans cette même pièce. Il est maintenant mis de côté et reste dans « Charger » (docs/39 § 10.6).
- **Construire** : l'outil ouvert (Pièces, Conduits, Portes…) est encore là après « Tester », l'arborescence ou un autre atelier. « Fin du niveau » se pose dans la dernière pièce atteinte ; la commande d'une porte, du côté d'où vient R-01. La fiche d'une porte suit ses liens. Échap désélectionne même juste après un clic sur « Éditer ».
- **Orchestrer** : « + Quand… faire… » ne part plus d'un objet choisi dans une autre pièce que celle affichée. Annuler une réaction ferme sa fiche. Une zone se lit « R-01 entre dans « Cuisine » », pas « Pièce · Cuisine détecte ».
- **ZIA** : passer à « texte libre » garde la phrase affichée, sélectionnée dans son champ.
- **Sons** : la fiche d'un haut-parleur qui a une musique commence par la musique. « Évolue avec le joueur » a un bouton vers les objectifs du niveau. « Musique de fond » ne laisse plus croire qu'il faut un fichier .mid.
- **Réglages du niveau › Objectifs** : « Ajouter une étape » prend un objet pas encore suivi, et la place avant la fin du niveau.
- **Animer** : deux aides parlaient encore du « panneau du bas ». Inspecteur : un personnage est dit « Personnage », pas « Décor du kit ».
- **Reste, au choix de greg** : « Meubler » ne change ni le nom ni les sols et murs de la pièce.
- **Tests** : `tests/e2e/nouvel-auteur.spec.ts`, `room-recovery.spec.ts`, `sons-musique.spec.ts`, `zia-ux.spec.ts`, `tests/liens-39.test.ts`, `tests/reaction-words.test.ts`.

## CHOIX-30 : cinq améliorations choisies par greg

Choisies le 2026-12-30 dans la liste des améliorations de la création de niveau.

- **Orchestrer** : une réaction porte le nom de sa phrase (« Ouvrir Porte quand on actionne Bouton »), qui suit la phrase tant que l'auteur n'a pas écrit de nom (`content/reaction-names.ts`). Dans la liste, un nom qui répéterait la phrase n'est pas affiché. « Nouvelle réaction », « Quand Bouton » et « Commander Porte » des niveaux plus anciens deviennent la phrase à la première modification.
- **Animer** : sans objet choisi, l'atelier s'ouvre sur l'arborescence et « Comportements ». Choisir une animation montre sa timeline. Avec un objet choisi, il s'ouvre sur les animations, comme avant.
- **Objectifs** : une étape se lit « Réussie quand [Porte] [est ouverte] ». Les nombres ont leur unité (cran, degrés, %). Les mémoires sont proposées. Une fin de niveau que rien ne verrouille n'est plus proposée, car elle ne donne jamais de signal ; si une étape l'observe déjà, sa fiche le dit.
- **Fin du niveau** : case « Visible en jeu (une cible verte au sol) », décochée par défaut (`mark` de la sortie, champ facultatif). Même matériau que le point de reprise (`rendering/floor-markers.ts`).
- **« Avec R-01 »** : réglé dans Personnages seulement. Construire dit en une ligne ce qu'il en est et y mène. Les réglages propres à CLERK et à Z-PET (code, refus, distance…) restent dans leur fiche de Construire.
- **Tests** : `tests/e2e/choix-30.spec.ts`, `animer-quadrupede.spec.ts`, `tests/reaction-names.test.ts`, `tests/walk-exit.test.ts`.
