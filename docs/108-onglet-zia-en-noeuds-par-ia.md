# 108 — L'onglet ZIA en nœuds, une IA à la fois

Demande de greg (2026-12-18, 23 h 34) : avant de coder, structurer tout le besoin de l'onglet ZIA pour que créer un échange entre le joueur et les IA soit cohérent et intuitif. Tout se construit en nœuds, une conversation par graphe ; on choisit une IA et on travaille avec ses outils à elle. Les échanges, les mots-clés, les humeurs, les répliques types et les dialogues se fondent dans une seule logique de nœuds. La partie « terminal » quitte l'onglet.

Ce document fixe le besoin, le vocabulaire, les choix tranchés et l'ordre des lots (ZIA-NOEUDS-1 à ZIA-NOEUDS-8). Il prolonge docs/96 (plusieurs IA) et docs/98 (dialogues en nœuds) ; décision : ADR 0181.

## 1. Les cinq IA

| Id (données, stable) | Nom affiché | Couleur | Visage |
|---|---|---|---|
| `zia` | ZIA | vert | ses yeux ronds ou numériques |
| `noir` | Rouge | rouge | yeux ronds, moustache aristocratique (pointes tombantes) |
| `bleu` | Bleu | bleu | yeux ronds, moustache large |
| `gris` | Gris | gris | yeux en amande, moustache fine |
| `roux` | Roux | roux | yeux en amande, moustache courbée |

- Plus d'histoire de chats ni de « Chef » officiellement (greg) : les noms sont les couleurs. Les visages restent ceux du banc V18 (on garde les yeux).
- L'id `noir` reste dans les données (les niveaux déjà sauvés le gardent) : seul le nom affiché devient « Rouge ». Renommer l'id demanderait une migration du schéma pour aucun gain visible.
- Chaque IA a sa voix (répliques types, IA-5) : Rouge directe et autoritaire, Bleu pratique et bricoleuse, Gris observatrice et laconique, Roux impulsive et entraînante. Plus de « Miaou ».

## 2. Ce que l'auteur règle, par IA

Quand une IA est choisie (en haut du volet gauche), toute la page parle d'elle :

1. **Ses conversations** : les graphes où elle parle (un graphe = une conversation, lancée par Orchestrer ou par le joueur qui écrit).
2. **Qui dit quoi** : chaque nœud qui parle porte la tête de son IA ; l'IA choisie est celle d'un nœud ajouté.
3. **Comment / sous quelle forme** : le canal de chaque message (voir § 3) et sa forme (texte, réplique type, image, question).
4. **Son humeur et son ton** : un nœud Humeur dans le graphe ; ses répliques types prennent le ton de son humeur. L'affection et le téléphone restent propres à ZIA (réponses 901-902).
5. **Ses écrans et son comportement avec le robot** (§ 5).
6. **Ce qu'elle répond quand le joueur lui écrit** (ex-« Mots-clés ») : une conversation spéciale « Quand le joueur écrit », en nœuds (§ 4).

## 3. Les canaux, ce que voit le joueur

| Canal | Forme | Réponse du joueur | Sans réseau |
|---|---|---|---|
| Téléphone | fil de messages, choix en boutons, saisie libre | oui (choix, texte) | attend le réseau |
| Notification | bandeau en haut au centre : tête de l'IA, texte, icône, image | non | flotte près d'un haut-parleur proche, sinon attend |
| Haut-parleur | fenêtre volante dans le monde 3D, **près du haut-parleur, toujours tournée vers le joueur** | non | — (ne dépend pas du réseau) |

- La fenêtre du haut-parleur n'est jamais dans la vue du joueur (pas d'interface collée à l'écran) : elle est posée dans le monde, à côté du haut-parleur, décalée vers le joueur pour rester lisible, et pivote pour lui faire face.
- **Aperçu dans l'inspecteur** : quand un nœud qui parle est choisi, l'inspecteur montre en haut la fenêtre exacte que le joueur verra (téléphone, notification ou bulle du haut-parleur), avec le visage de l'IA dans son humeur et le texte tel qu'il sortira (réplique tirée). Rien de choisi : l'essai de toute la conversation, dans les mêmes fenêtres.

## 4. Un seul modèle : la conversation en nœuds

Tout ce qui est aujourd'hui dans les sections du volet gauche devient des nœuds ou des réglages de nœuds :

| Aujourd'hui | Demain |
|---|---|
| Dialogues | les conversations (inchangé, c'est le socle) |
| Échanges | convertis en conversations (bouton existant, DG-4) ; la section disparaît quand plus aucun niveau n'en a |
| Mots-clés | une conversation « Quand le joueur écrit » par IA qui a le téléphone (ZIA) : son départ est un nœud **Le joueur écrit** dont les sorties sont les groupes de mots (mêmes règles : un mot, tous, dans l'ordre, code, n'importe quoi ; familles ; « seulement si ») |
| Humeurs et affection | nœud **Humeur** + vue « Humeurs » de l'IA choisie (où elles sont posées) dans la bibliothèque |
| Modèles en un clic | modèles de **conversations** (bonjour, oui/non, indice, photo, direction, bouderie) posés en un clic |
| Répliques types | choix « réplique type » du nœud Message, avec sa voix par IA ; la liste réécrite par niveau reste dans la bibliothèque |
| Terminal du niveau (Accueil, Fils, Blocs, Commandes, Conversations, Indices…) | **retiré de l'onglet** (§ 6) |

### Nœuds et code couleur

Un code couleur par **type de message** (greg), le bandeau du nœud dans cette couleur, la tête de l'IA qui parle en haut à gauche :

| Famille | Nœuds | Couleur |
|---|---|---|
| Texte | Message (texte ou réplique type) | bleu clair |
| Question / réponses | Question à choix | ambre |
| Réponse écrite / déclenchement | Question texte, Le joueur écrit, Fin qui envoie un message | violet |
| Image | Message avec image | rose |
| Contrôle | Départ, Attente, Humeur, Visage, Condition, Fin | gris |

### Brancher et revenir au même résultat

- Plusieurs sorties peuvent mener au **même nœud** : deux réponses différentes qui rejoignent la même suite. Le nœud montre combien de flèches y arrivent ; glisser une sortie sur un nœud existant le relie (déjà possible), et la barre d'outils gagne « Relier au nœud… » pour le faire sans glisser.
- On voit d'un coup d'œil où va la conversation : les sorties sont nommées (« Oui », « Non », « autre chose »), les fins qui envoient un message à Orchestrer sont en violet avec le nom du message.

### Outils de nœuds (barre au-dessus du graphe)

Message · Choix · Texte · Attente · Humeur · Visage · Condition · Fin, puis tout voir, retirer, essayer. Dans l'inspecteur d'un nœud Message : texte libre **ou** réplique type (liste des sens, voix de l'IA), humeur, image, canal, symbole de direction.

## 5. Une IA sur un écran, face au robot

Chaque écran qui montre une IA (champ `entity.zia`) a un comportement face à R-01, réglé dans l'inspecteur de Construire et listé dans l'onglet ZIA sous l'IA (« Ses écrans ») :

- **Regarder le robot** (existe : `gaze`) ; **réagir à l'approche** (existe : `react`, une expression quand il entre dans la zone).
- **Humeur affichée** : celle de l'IA (existe depuis IA-3).
- **Saluer** (nouveau, optionnel) : à l'approche, l'IA dit une réplique type (bonjour par défaut) ou lance une conversation, une seule fois ou à chaque passage, dans un rayon réglable. C'est un raccourci : Orchestrer montre ce déclenchement (aucune logique cachée, principe du 14 décembre).

## 6. La partie terminal

Les programmes du terminal (`room.terminals` : accueil, fils, blocs, commandes, conversations en graphe, indices, variables, simulateur) ne sont plus à jour avec la logique des IA à écrans, et leur écran « Conversations » montre un vieil affichage. Ils **quittent l'onglet ZIA**. Le moteur les garde : un niveau qui en a continue de se jouer à l'identique. On ne crée plus de nouveau programme de terminal depuis le Lab.

## 7. Disposition de la page

- **Volet gauche** : les 5 têtes (IA choisie), puis ses conversations (liste, « ＋ Conversation »), puis ses outils : Humeurs, Répliques, Modèles, Écrans. Plus de section terminal.
- **Centre** : onglets des conversations ouvertes, barre d'outils des nœuds, graphe sur toute la hauteur.
- **Droite** : aperçu de la fenêtre du joueur en haut, puis les réglages du nœud ; rien de choisi : essai de la conversation.

## 8. Lots

| Lot | Contenu | État |
|---|---|---|
| ZIA-NOEUDS-1 | Noms ZIA, Rouge, Bleu, Gris, Roux partout (Lab, jeu, Complexe, répliques sans chats) | fait |
| ZIA-NOEUDS-2 | Volet gauche par IA : sections ZIA réorganisées, partie terminal retirée | fait (terminal retiré ; réplique type dans Message) |
| ZIA-NOEUDS-3 | Nœuds lisibles : couleur par type, tête de l'IA, nombre de flèches entrantes, « Relier au nœud… » | fait |
| ZIA-NOEUDS-4 | Aperçu de la fenêtre du joueur dans l'inspecteur (téléphone, notification, haut-parleur) | fait |
| ZIA-NOEUDS-5 | Fenêtre du haut-parleur dans le monde : près du HP, tournée vers le joueur | fait |
| ZIA-NOEUDS-6 | « Quand le joueur écrit » en nœuds (mots-clés convertis) | fait (vue en nœuds des mots-clés) |
| ZIA-NOEUDS-7 | Modèles de conversations ; Échanges convertis puis section retirée | fait (modèles de conversations) |
| ZIA-NOEUDS-8 | Écran d'une IA face au robot : saluer à l'approche | à faire |
| ZIA-NOEUDS-9 | « Plan lumineux » dimensionnable dans les Écrans ; mur d'écrans et tableau des scores retirés de la liste des IA (greg, 2026-12-19) | fait |

Chaque lot fusionne sur main dès que ses tests sont verts (règle de greg), avec son compte rendu dans docs/status/ et Complexe adaptée.
