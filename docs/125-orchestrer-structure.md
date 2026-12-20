# 125 — Orchestrer : une seule vue, structurée par pièce et reliée aux autres onglets

Passe de contrôle demandée par greg le 20 décembre 2026 (7 h 15). Lots ORCH-1 à ORCH-4, ADR 0197.

## Ce que greg a relevé

1. L'en-tête du graphe porte un bouton retour (←), un onglet « Graphe » seul, le bouton « Plan 2D »
   et une flèche qui replie le panneau pour ouvrir la vue 3D sur tout le centre. La vue 3D ne doit
   vivre que dans l'inspecteur.
2. Les logiques en nœuds manquent de structure.
3. Seule la logique de l'objet choisi dans Construire est en clair, le reste grisé, et cela gêne la
   navigation.
4. Trier par pièces, comme partout ailleurs ; des couleurs bien identifiées pour les renvois vers
   chaque onglet (Animer, Sons, discussions des IA), un clic ouvrant l'onglet sur le réglage visé.
5. Le volet gauche « est déjà pas mal », mais très long et brouillon quand tout est ouvert.

Il veut garder une cohérence globale : voir vite la logique de tout le niveau, ou d'une partie.

## Lots

| Lot | Contenu |
| --- | --- |
| ORCH-1 | En édition, le graphe a toujours le centre. Retirés : « Plan 2D » (et tout le plan d'Orchestrer, PV-1/PV-2), « Vue 3D », la flèche de repli. « ← » et les onglets n'apparaissent que si « Réactions » ou « Câblage » est ouvert en grand, pour revenir au graphe. Pendant le test, la vue 3D revient au centre et la flèche replie le panneau comme avant ; « En grand » et « Élargir » ne servent plus qu'au test. |
| ORCH-2 | Volet gauche « Logique » : chaque famille est repliée sous son compte dès que le niveau dépasse 16 lignes (Complexe : 63) ; ouverte pour une recherche ou pour l'objet choisi. Le détail d'une ligne tient sur deux lignes (le texte entier au survol), la couleur de l'onglet qui l'écrit en bord. |
| ORCH-3 | Graphe en quatre colonnes nommées (Quand… / Logique / Signaux et dialogues / Agit sur), et en bandes : « Tout le niveau » (ce qui ne tient pas dans une pièce) puis une bande par pièce du plan, dans l'ordre du plan. Une bande se replie d'un clic sur son nom ; « Seulement cette pièce » filtre le graphe (le même filtre que la liste « Pièce du plan »). La largeur des nœuds suit celle du panneau (160 à 230 px). Chaque nœud a la couleur de l'onglet qui l'écrit (Construire bleu, Animer violet, Orchestrer orange, ZIA cyan, Sons vert, légende au-dessus) et des pastilles ↗ vers les autres onglets qu'il touche : son animation, ses sons, le dialogue qu'il lance. Calcul pur : `src/content/logic-links.ts`. |
| ORCH-4 | L'objet choisi éclaire sa chaîne ; le reste est grisé moins fort, revient en clair au survol et reste cliquable. Le graphe défile jusqu'à l'objet choisi. « Voir tout le niveau » dans la barre de l'objet vide la sélection. |
| ORCH-5 | Les IA d'un nœud (qui écrit dans une réaction, dont l'humeur la lance, qui parle dans un dialogue) en marques de leur couleur (ZIA, Rouge, Bleu, Gris, Roux) ; une marque ouvre ZIA comme la pastille ↗ ZIA qu'elle remplace. `nodeVoices` dans `logic-links.ts`. |
| ORCH-6 | Volet gauche « Par type / Par pièce » (mémorisé, clé `agi-r-logic-group`) : par pièce, « Tout le niveau » puis une famille repliable par pièce ; une ligne qui nomme deux pièces est dans les deux. |
| ORCH-7 | Sur le graphe, l'en-tête ne gardait que « Focus » : le bouton passe au bout de la première barre et l'en-tête se replie (une ligne de plus pour le graphe). Il revient à sa place sur Réactions, Câblage et au test. |
| ORCH-8 | Barre de l'objet choisi en fil d'Ariane : « pièce › objet » ; la pièce est un bouton qui ne montre qu'elle. « Voir tout le niveau » enlève aussi le filtre de pièce. |
| ORCH-9 | Un nœud de logique cliqué (réaction, message, mémoire, dialogue) éclaire sa chaîne comme un objet : on suit un message du dialogue qui l'envoie à la réaction qui l'attend. Barre « En clair : … · Voir tout le niveau » (`data-mixed-lit`) ; Échap rend tout. |
| ORCH-10 | ↗ Animer aussi pour une réaction qui joue ou attend une animation (`play`, `wait-clip`) ou qui commande le contrôleur d'une animation : la sortie de boîte de Complexe le montre. |
| ORCH-11 | Les déclencheurs sans objet (début du niveau, « toutes les N s », chocs/chutes, humeur d'une IA, objectifs atteints) ont leur carte dans « Quand… », reliée à la réaction qu'ils lancent ; un clic éclaire cette chaîne (`data-graph-event`). |
| ORCH-12 | « Tout le niveau » se découpe par énigme : « Tout le niveau · ZIA », « Tout le niveau · IA » (groupe des réactions, que rejoignent dialogues, messages et instants qui ne touchent qu'elle ; `data-graph-lane="topic:…"`, repliables, sans « Seulement cette pièce »). Titres de colonnes sur une ligne. Un clic sur un message ne fait plus qu'éclairer sa chaîne (il ouvrait la première réaction, ou « Objectifs » quand seul un mot-clé de ZIA l'envoie). |

## Renvois ↗

| Onglet | Quand | Ce que le clic ouvre |
| --- | --- | --- |
| Construire | objet (sa couleur) | sa fiche dans Construire |
| Animer | objet commandé par une animation, réaction qui anime, joue ou attend une animation | Animer, sur l'animation quand elle est connue |
| ZIA | réaction qui lance un dialogue ou fait parler une IA, dialogue, terminal | ZIA, sur le dialogue ou le terminal |
| Sons | objet qui a des sons, réaction qui joue un son | Sons, l'objet choisi |

Sons n'a pas encore d'ouverture sur un son précis : l'objet est choisi, l'onglet s'ouvre.

## Tester dans Complexe

Orchestrer s'ouvre sur le graphe. Les bandes Accueil, Salle rouge, Étage de ZIA suivent « Tout le
niveau ». Une réaction de ZIA a sa pastille ↗ ZIA (elle ouvre le dialogue) ; le Bouton de la salle
rouge a sa pastille ↗ Sons. Choisir la caisse dans l'arborescence : sa chaîne en clair, le reste
grisé mais cliquable, « Voir tout le niveau » rend tout.

## Restes

- Sons : ouvrir l'onglet sur le son précis (il faut une entrée `open` dans l'atelier Sons).
- Les IA de la PR 339 (qui parle) : teinter le nœud par l'IA quand elle sera sur main.
