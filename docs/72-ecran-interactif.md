# 72 — ZIA partout : visage sur les écrans, boîte de messages, humeur (CO-10, v2)

Date : 2026-12-10. Version 2 de l'étude, refaite après les réponses de greg aux questions 100 à 107 (12 h 50). **Rien n'est codé avant sa validation.** Questions à partir de 110.

## 1. La vision de greg (résumé)

- L'IA s'appelle **ZIA**. Le terminal à disquettes **reste tel quel** : c'est seulement le support de ZIA, le seul PC avec un lecteur adapté au vieux robot (lore du niveau tuto).
- ZIA peut **s'afficher sur n'importe quel écran** du niveau : visage centré, adapté au format de l'écran, en 3 teintes.
- Ses **capacités dépendent du lieu** : un haut-parleur à proximité lui permet de parler, une caméra lui permet de voir.
- Une **boîte de messages flottante** (style messagerie de téléphone) montre ce que dit ZIA, même loin du terminal, là où il y a un haut-parleur.
  - On la ferme avec un gros bouton rouge.
  - Elle a des comportements : elle vibre, bouge un peu, reste près d'un haut-parleur ou d'un point.
  - Elle est déclenchée par la logique du moteur et se règle facilement dans le Lab.
- ZIA comprend des **choix**, des **mots** et des **codes**. Une réponse déclenche une action du niveau, ou une réponse ciblée, ou une réponse au hasard.
- La boîte a une **qualité de réseau** : un mauvais réseau donne moins de possibilités. Plus tard : appels visio, bizarreries, prise de contrôle de la vue première personne.
- ZIA est **attachiante** : beaucoup d'émotions, des humeurs qui tournent au hasard en dehors de la logique des énigmes.
- **Sons** : un petit bip est prévu. Il sera branché quand l'onglet Sons (autre chantier) existera.

## 2. Ce qui existe déjà (bonne nouvelle)

Le **moteur de programmes du terminal** (docs/47, ADR 0088, `content/terminals.ts`, `runtime/terminal-engine.ts`) fait déjà une grande partie du besoin :

| Besoin de greg | Déjà là | Manque |
|---|---|---|
| Choix multiples | nœuds `choices` (8 max) | — |
| Mots et codes dans les réponses | `commands` + `aliases`, modes Commande, Hybride, Authentification | seulement au terminal |
| Réponse au hasard ou ciblée | `repeat: random / cycle / evolve`, 6 variantes, conditions | — |
| Déclencher une action du niveau | effets → messages → réactions d'Automatiser | — |
| Fenêtre de messagerie | thèmes `chat-green` / `chat-brown` : bulles, visage en en-tête, réponses rapides | fenêtre liée au terminal, plein cadrage caméra |
| Visage expressif | 41 visages, 27 gestes, gestes spontanés (TF-1, TF-2) | seulement sur la console |
| Réagir à la salle | `inbound` (événements de la salle) | — |

Il ne faut donc pas un nouveau moteur. Il faut **sortir ZIA du terminal** : la même conversation, affichée ailleurs (écrans, boîte flottante).

## 3. Architecture proposée

- **ZIA = un seul programme**, celui du terminal du niveau. Il reste « un seul terminal par niveau ».
- **Supports** : le terminal à disquettes (conversation complète, frappe au clavier), les **écrans ZIA** (visage) et les **haut-parleurs** (boîte de messages).
- **Présence** : à chaque instant, ZIA « est » là où un support la porte près du robot (même salle). Le moteur choisit le support : terminal si le robot y est connecté, sinon haut-parleur ou écran le plus proche.
- **Boîte de messages** : la vue messagerie du terminal, réutilisée en petite fenêtre flottante dans la vue 3D (pas de cadrage caméra, le robot garde la main), avec un bouton rouge ✕ en haut à droite. Elle ne propose que les choix ; mots et codes restent au terminal (à confirmer en 112).
- **Qualité de réseau** : une valeur de 0 à 3 barres, lue et changée par la logique (mémoire du niveau). Elle filtre ce que la boîte peut faire.
- **Humeur** : une valeur d'humeur et une banque de répliques génériques. Le tirage est déterministe (graine), pour que le simulateur du Lab et les rejeux voient la même chose.

## 4. Lots, du plus simple au plus ambitieux

| Lot | Contenu | Dépend de | Coût jeu |
|---|---|---|---|
| **Z-1 Nom** (fait) | « ZIA » comme nom de l'IA à l'écran (bulles, en-tête, sous-titres) ; atelier « Terminaux » renommé (110) | — | 0 |
| **Z-2 Visage sur les écrans** (fait) | case « ZIA peut s'y afficher » sur les écrans du kit et `screen-text` ; visage centré, adapté au format ; 3 teintes ; au plus 3 visages animés, les autres figés | TF-1/2 | ~0,5 ko, 0 draw call |
| **Z-3 Boîte de messages** (1re partie faite : tailles, messages des haut-parleurs, se connecter) | fenêtre messagerie flottante ouverte par la logique (réaction « ZIA écrit… » ou dialogue du programme) près d'un haut-parleur ; choix multiples ; bouton rouge ; la question est reposée à chaque fois (106) | Z-1 | ~3 ko (UI chargée à la demande) |
| **Z-4 Capacités par lieu** | haut-parleur → boîte de messages ; écran ZIA → visage ; caméra → ZIA voit le robot (conditions « ZIA voit… ») ; sans support, ZIA se tait | Z-2, Z-3 | ~1 ko |
| **Z-5 Comportements de la boîte** | ancrage (haut-parleur, point, coin de l'écran), vibration, petit déplacement, apparition ; réglés dans le Lab | Z-3 | ~1 ko |
| **Z-6 Réseau** | 0–3 barres ; mauvais réseau = lettres en retard, parasites, choix grisés, messages perdus | Z-3 | ~1 ko |
| **Z-7 Humeur** | 5–6 humeurs, répliques génériques au hasard (graine), gestes spontanés selon l'humeur ; jamais pendant une énigme active | Z-3 | ~2 ko + textes |
| **Z-8 (plus tard)** | appel visio, bizarreries, prise de contrôle de la vue première personne | Z-6 | à étudier |
| **Z-9 Atelier ZIA** (fait) | pleine largeur sans vue 3D (bouton « Salle 3D ») ; trois colonnes : outils et bibliothèque à gauche, graphe au centre, réglages à droite ; « Lieux de ZIA » sur le plan 2D (réseau d'une pièce d'un clic, portée des haut-parleurs et écrans) | Z-6 | atelier seulement |
| **Z-10 Répliques types** (fait) | oui, non, énervée, boude, direction (grande flèche), « formulaire de BIG Z » : plusieurs phrases de même sens par humeur, réécrites ou ajoutées par l'auteur (onglet « Répliques de ZIA », `room.ziaReplies`) ; bloc « ZIA répond » du graphe et « ZIA écrit » d'Automatiser ; condition « Humeur de ZIA » partout (réponse 483) | Z-9 | ~2 ko (phrases dans le jeu) |
| **Z-11 Mémoire du joueur** (fait) | sur la machine du joueur (localStorage, rien d'envoyé) : parties, réussites, recommencées, batteries vides, chutes, déconnexions, fin et chutes de la partie précédente, meilleur temps ; conditions « Le joueur… » dans Automatiser et les terminaux ; humeur de ZIA et mémoires « gardées entre les parties » rendues à la partie suivante | Z-10 | ~2,5 ko |
| **Z-12 Statistiques et tableau de fin** (fait) | 20 compteurs de partie (temps, essais, distance, sauts, chutes selon la hauteur, chocs, trous, batterie, objets, photos, pièces, ZIA…) comptés dans le monde et sauvés ; onglet « Statistiques » des Réglages du niveau (enregistré / affiché) ; tableau de fin (partie, record, total) ; condition « Statistique de la partie » ; totaux et records dans l'historique du joueur | Z-11 | ~1,9 ko |
| **Z-13 (à voir)** | « oublier mes parties » dans les réglages, simuler un joueur qui revient dans le Lab, score calculé | Z-12 | à chiffrer |

**Attend l'onglet Sons** : le bip de ZIA. Z-3 émet seulement un événement « ZIA parle », silencieux tant que l'onglet Sons n'existe pas.

**Ne bouge pas** : le terminal à disquettes, son programme et sa page de l'atelier. Ses dialogues servent aussi à la boîte de messages.

Budget : tout le chantier tient sous ~10 ko dans le jeu, sur une marge d'environ 600 ko.

## 5. Questions (réponds par numéro, ma reco en premier)

- **110. Nom** — L'IA s'appelle « ZIA » à l'écran, l'atelier « Terminaux » devient « ZIA », la console devient « Terminal de ZIA » ; ou on garde « Terminaux » pour l'atelier.
- **111. (reformulation de 101)** — Quand le robot passe devant un écran ZIA *sans appuyer sur E*, ZIA le salue-t-elle d'elle-même ? Reco : non par défaut, avec une case « Salue au passage » par écran ; ou toujours.
- **112. Boîte de messages** — Choix multiples seulement, mots et codes tapés réservés au terminal ; ou on peut aussi taper dans la boîte.
- **113. Où flotte la boîte** — Près du haut-parleur qui parle, en restant lisible ; ou toujours dans un coin de l'écran du joueur ; ou au choix de l'auteur.
- **114. « À proximité »** — La même salle que le robot ; ou un rayon réglable (par défaut 6 m).
- **115. Bouton rouge** — Fermer cache la boîte, et ZIA peut la rouvrir après un délai, un peu vexée (humeur) ; ou fermée jusqu'au prochain message.
- **116. Réseau** — 4 niveaux (excellent, moyen, faible, coupé), changés par la logique ; ou un réseau qui varie tout seul selon la salle.
- **117. Humeur** — Une banque de répliques génériques livrée avec le jeu, que l'auteur complète ou coupe par niveau ; ou tout écrit par l'auteur.
- **118. Ordre** — Z-1 → Z-2 → Z-3, puis Z-4 à Z-7 ; ou d'abord la boîte de messages (Z-3), puis les écrans.

## 6. Réponses de greg (2026-12-10, 12 h 58 et 13 h 06)

- Terminal sur E seulement ; une ouverture automatique passe par Automatiser (zone → action).
- 110 : renommer en ZIA. 111 : comportements réglables ; par défaut elle suit le robot des yeux et réagit. 112 : on peut taper dans la boîte quand c'est permis. 113 : position au choix de l'auteur. 114 : rayon de 2 à 3 m dans la même salle, avec un petit trait vers la source du son.
- 115 : elle peut rouvrir la boîte ; sinon la boîte reste réduite à son en-tête, reconnaissable : rond en haut à gauche avec le smiley (plusieurs états), nom ZIA, icône des messages non lus, croix rouge. Le joueur peut toujours ouvrir, fermer ou réduire ; un mode encore plus compact (bouton flottant « se connecter ») n'est permis que près d'un écran ou d'un haut-parleur.
- 116 : à reformuler. 117 : banques de répliques par styles, plus les ajouts de l'auteur, tirées au hasard parmi des réponses de même sens. 118 : visage d'abord (Z-1, Z-2), puis la boîte.

## 7. Version 3 : ZIA dans le jeu (greg, 2026-12-12, lots Z-3 fin à Z-7)

Specs de greg (15 h 14) : notification de ZIA **en haut au centre**, ouverte par ZIA à la demande ; **icône réseau** en haut à droite, entre la batterie et l'engrenage (pas de notification en entrant dans le réseau) ; batterie réduite sans % ; réseau coupé = aucun échange dans l'interface, ZIA parle par une **fenêtre flottante sans ombre** près d'un haut-parleur, sans interaction ; seul le **mode téléphone** permet de discuter ; ZIA peut envoyer des **images** (lore et personnalité, pas pour les énigmes).

Ce qui est fait (remplace la boîte flottante en haut à gauche et le bouton « Se connecter » de Z-3, 1re partie) :

| Lot | Contenu |
|---|---|
| **Z-3 fin** | Action **« ZIA écrit »** dans Automatiser (groupe ZIA) : texte, ou réplique au hasard d'un sens (Z-7), humeur, jusqu'à 4 réponses (chacune envoie un message aux réactions), image. Notification en haut au centre : visage, texte, « Répondre » s'il y a une question, ✕ ; elle se replie seule après le temps de lecture. Son « nouveau message » (son d'action `zia-message`, carillon, réglable dans Sons). |
| **Z-4 Réseau** | Qualité par pièce du plan 2D (« Réseau de ZIA » : bon par défaut, moyen, faible, coupé ; champ facultatif `ziaNetwork` 0 à 3, sans montée de schéma). Action **« Réseau de ZIA »** : une valeur partout (panne), ou rendre à chaque pièce la sienne. Icône à 4 barres dans le coin du joueur, entre batterie et engrenage ; son `zia-network` quand le réseau revient. Moyen : ses mots arrivent lettre par lettre. Faible : elle écrit, on ne peut pas répondre, pas d'image. |
| **Z-5 Sans réseau** | Un message part par le haut-parleur le plus proche dans la même pièce (8 m au plus) : bulle dans la vue 3D, pointe vers le haut-parleur, sans ombre, sans bouton, quelques secondes. Une question, ou aucun haut-parleur : le message attend et arrive au retour du réseau. |
| **Z-6 Téléphone** | Touche **C** ou clic sur l'icône réseau ou la notification : la conversation façon messagerie, les réponses à choisir (réseau bon ou moyen), les images (12 images du jeu dessinées à la demande, aucun fichier). Répondre envoie le message de la réponse aux réactions et aux terminaux. |
| **Z-7 Humeur** | 8 humeurs (calme, joyeuse, taquine, fière, curieuse, inquiète, vexée, fatiguée) : visage du téléphone et de la notification, visage au repos des écrans de ZIA (Z-2). Répliques génériques par sens (saluer, féliciter, consoler, encourager, faire patienter, au revoir, bavarder) en trois tons selon l'humeur, tirées par l'ordre du message (même partie, même réplique). |

Moteur : `runtime/zia.ts` (état déterministe sauvé avec le monde : messages, humeur, réseau imposé, messages en attente) ; action du joueur `zia-answer`. Interface : `apps/zia/` chargée à la demande, seulement dans un niveau qui utilise ZIA (une action ZIA ou une pièce réglée). `runtime/zia-reach.ts` (portée de 2 à 3 m de Z-3) reste pour les tests de Complexe, plus utilisé par l'interface.

Reste (Z-8 et suite) : bavardage spontané selon l'humeur hors énigme, taper du texte dans le téléphone (réponse 112), envoi d'images de l'auteur (`img-…`), appel visio, ZIA qui voit par les caméras (lot EC d'un autre fil).

Réponses de greg (2026-12-12, 17 h 27) : **480** oui (moyen = lettres lentes, faible = pas de réponse ni d'image). **481** téléphone sur C, mais il ne s'ouvre pas sans réseau (fait : refusé, et il se range si le réseau se coupe). **482** oui, une question attend le réseau ; une icône réseau rouge dans la notification compacte, à gauche de la croix (fait, puis retiré le 2026-12-27 : plus aucun avis sans réseau, docs/187 TEL-3). **483** oui, mais d'abord rendre la construction des réponses et des choix solide avec le système de graphe : blocs de réponses types réutilisables (énervée, boude, dit oui, dit non, donne une direction avec un symbole, garde un état d'humeur, renvoie la réponse au formulaire de BIG Z, là où passe la réponse d'une énigme pour protéger la solution), plusieurs mots ou phrases de même sens, faciles à éditer et à combiner avec la logique de l'auteur. Prochain lot à étudier.
