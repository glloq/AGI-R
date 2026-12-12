# 73 — Plateformes (CO-4 suite) et mini-jeux d'énigme (CO-3)

Étude courte, 2026-12-10. Demande de greg (18 h 09) : se concentrer sur la construction du niveau et la rendre **extrêmement simple** ; plateformes d'abord, puis mini-jeux. ZIA est en pause (Z-1, Z-2, Z-3 boîte sur main).

## 1. Principe commun : « une carte = une chose qui marche »

Aujourd'hui, un parcours ou une énigme demande de poser plusieurs pièces, puis de les câbler dans Automatiser. La règle proposée pour CO-4 et CO-3 :

- **une carte du rail** pose un élément **déjà réglé et déjà relié** (plateforme + son trajet, clavier + porte + indice) ;
- l'inspecteur montre **une seule section** en français simple (« Trajet », « Solution », « Récompense ») ;
- l'éditeur **montre ce que le robot peut faire** (hauteur et longueur de saut) au lieu de laisser l'auteur deviner ;
- rien de nouveau dans le moteur quand une pièce existante suffit (léger en ressources).

## 2. Plateformes (CO-4 suite)

Déjà là : famille « Plateformes » (ascenseur, rampe, caillebotis, passerelle de toit), convoyeur (famille Industrie). Le moteur sait déjà **porter le robot** sur un solide animé (`animatedBodies`, `ridesOn`), sauter (8 cm) et faire un saut chargé (jusqu'à 45 cm), tomber (`fall`).

| Lot | Contenu | Coût jeu |
|---|---|---|
| **P-1 Aide au saut** | Quand on pose ou déplace une plateforme : marques vert / orange / rouge sur les bords (atteignable à pied, en saut chargé, impossible), et une cote de hauteur et d'écart. Uniquement dans l'éditeur. | 0 |
| **P-2 Plateforme mobile** | Carte « Plateforme mobile » : l'ascenseur reçoit un axe (`x`, `y`, `z`) ; on règle la fin du trajet en tirant une flèche bleue en 3D (comme les points des tracés). Modes : va-et-vient seul, sur signal, quand le robot monte dessus. | très faible (schéma v87) |
| **P-3 Pièges simples** | Plancher qui s'effondre après N secondes sous le robot, plateforme qui disparaît sur signal, trou vers le noir (partagé avec PL-23 du fil Plan 2D). Chute → retour au dernier point de reprise. | faible |
| **P-4 Ressort et toboggan** | Tremplin (saut forcé plus haut que le saut chargé), toboggan (rampe glissante : le robot ne peut pas remonter), tapis roulant posé au sol dans « Plateformes ». | faible ; fait (docs/status/2026-12-12-p-4.md) |
| **P-5 Parcours en un clic** | Cartes d'assemblages : « escalier de plateformes », « pont mobile au-dessus d'un trou », « salle de sauts ». Pose un groupe déjà réglé, modifiable ensuite. | 0 (contenu) ; fait (docs/status/2026-12-12-p-5.md) |

**Reco** : P-1 d'abord (le plus utile pour « simple », coût nul), puis P-2, P-3, P-4, P-5. Adapter Complexe à chaque lot : une petite salle de parcours (crash test).

## 3. Mini-jeux d'énigme (CO-3)

Le moteur a déjà les pièces : `keypad`, `sequence`, `selector`, `gear`, `push-block` + `zone`, `projector` / `mirror` / `receiver`, portes logiques (`and`, `or`, `not`, `xor`), `counter`, `timed-button`. Ce qui manque, c'est la carte « énigme » qui pose tout relié, et une récompense en un choix.

| Lot | Énigme | Pièces existantes |
|---|---|---|
| **E-1 Code** | Clavier + porte + indice (affiche, note ou écran) ; la solution se règle dans l'inspecteur. | keypad, door, decal |
| **E-2 Boutons dans l'ordre** | 3 à 6 boutons, ordre au choix ; erreur = tout se remet à zéro. | sequence, step-button |
| **E-3 Pousser à sa place** | Caisse + case cible au sol ; plusieurs caisses possibles. | push-block, zone |
| **E-4 Rayon sur récepteur** | Projecteur, miroirs à tourner, récepteur. | projector, mirror, receiver |
| **E-5 Engrenages** | Chaîne d'engrenages à compléter pour faire tourner une sortie. | gear |
| **E-6 Circuit logique** | Leviers + portes logiques visibles au mur ; bonne combinaison = ouverture. | lever, and/or/not |
| **E-7 Vue de dessus** | Pièces sur grille à placer/tourner dans une vue 2D dédiée. Seul lot qui demande une nouvelle interface de jeu. | nouveau |

Chaque énigme a une **récompense** choisie en une liste : ouvrir une porte, allumer une lumière, activer une plateforme, donner un objet. **Fait** (2026-12-12, docs/status/2026-12-12-e-1-e-6.md) : E-1 à E-6 en cartes de la famille « Énigmes » des Outils. E-7a (Tuyaux) et E-7b (Taquin, Interrupteurs) faits (docs/status/2026-12-12-e-7a.md, e-7b.md) ; la liste « Récompense » (réponse 217 : oui) à suivre.

**Reco** : E-1, E-2, E-3 en premier (le plus simple à poser et à tester), E-7 en dernier.

## 4. Questions à valider (130–137)

- **130** Ordre : P-1 → P-5, puis E-1 → E-7 ? (reco : oui)
- **131** Chute dans un trou ou hors d'une plateforme : retour au dernier point de reprise (reco), ou fin de partie « déconnexion » au choix de l'auteur ?
- **132** Plateforme mobile : trajet en ligne droite entre 2 points (reco, simple), ou plusieurs points ?
- **133** Plancher qui s'effondre : revient tout seul après quelques secondes (reco), ou reste tombé ?
- **134** Tremplin : hauteur réglable par l'auteur (reco : 3 valeurs, 0,5 / 1 / 1,5 m) ?
- **135** Énigme ratée : remise à zéro immédiate (reco), ou nombre d'essais limité au choix ?
- **136** Indice d'un code : posé automatiquement près du clavier (reco), ou l'auteur le place où il veut ?
- **137** Mini-jeux en vue de dessus (E-7) : le gardez-vous pour plus tard (reco), ou en priorité ?

## 5. Réponses de greg (2026-12-10, 18 h 34)

130 ordre validé ; 131 chute : choix de l'auteur pour chaque niveau (retour au point de reprise ou déconnexion) ; 132 plateforme mobile à **plusieurs points** ; 133 le plancher revient seul ; 134 tremplin à 3 hauteurs ; 135 remise à zéro ; 136 indice posé près du clavier ; 137 vue de dessus en dernier.

## 6. P-0 : plateforme paramétrique (greg, 20 h 12, question 158)

Ajoutée avant P-2 : une carte « Plateforme » dans « Plateformes », taille (hauteurs qui disent ce que R-01 peut faire), forme (carrée, ronde, en L, marches, pont), style (béton, caillebotis, bois, caisse, industriel), bords (aucun, rambarde, bande jaune), réglables à tout moment. Géométrie construite par le module des formes, un objet, collisions par boîtes. P-2 (plateformes mobiles à plusieurs points) s'appuiera dessus.

## 7. P-2 : plateformes mobiles à plusieurs points (2026-12-11)

Fait : partie « Mouvement » de la fiche de la plateforme (Fixe, Seule, Sur signal, R-01 dessus), jusqu'à 6 points avec hauteur, circuit fermé pour « Seule », vitesse et attente ; trajet en bleu dans la vue. Schéma v93 (`entities[].route`), joué par le moteur d'animation (clip `~p<objet>`), qui porte R-01 et s'arrête devant un obstacle. Complexe : une plateforme mobile « R-01 dessus » dans la salle de ZIA.

Questions de retour (plage 210–219 à confirmer par le coordinateur) :
- Les points se tirent-ils à la souris dans la vue (poignées bleues, comme les tracés) ou les nombres de la fiche suffisent-ils ?
- Un objet posé sur la plateforme (caisse à prendre, objet) doit-il voyager avec elle ?
- Vitesse par défaut 0,6 m/s et attente 1,5 s : bonnes valeurs ?

Réponses de greg (2026-12-11, 12 h 04) : 210 oui, des points 3D, vitesse et attente réglées entre et sur chaque point dans l'inspecteur ; 211 oui, les objets posés voyagent avec elle ; 212 oui, modifiables dans l'inspecteur. Fait en P-2b (schéma v96).


## 8. P-3 : pièges et trou noir (2026-12-11)

Fait : partie « Piège » de la fiche de la plateforme (s’effondre sous R-01 puis revient seule, ou tombe sur signal), carte « Trou noir » (zone dessinée en noir, où R-01 chute), réglage « En cas de chute » du robot (reprise au dernier endroit sûr, ou déconnexion). Schéma v97. Complexe : coin piégé au nord-ouest de la salle de ZIA.

Questions de retour (213–216) :
- **213** Dalle qui s’effondre : tombe après 1 s, revient après 4 s ; bonnes valeurs par défaut ?
- **214** Reprise après une chute : l’endroit sûr où R-01 était une demi-seconde à une seconde avant. Suffit-il, ou voulez-vous aussi des points de reprise posés par l’auteur ?
- **215** Trou noir : un noir uni au sol. Suffit-il, ou faut-il un bord (bande jaune, dégradé) pour le voir de loin ?
- **216** Piège sur signal : il tombe quand le signal s’allume. Faut-il aussi l’inverse (une plateforme qui n’apparaît que sur signal) ?

Réponses de greg (2026-12-11, 19 h 39 UTC) : 213 oui ; 214 les deux, des points de reprise posés par l'auteur, sinon le dernier endroit sûr ; 215 oui, des rayures ; 216 oui. Fait en P-3b (champs optionnels, sans nouvelle version).
