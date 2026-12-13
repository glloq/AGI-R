# 85 — Atelier ZIA : refonte intuitive (lots ZA)

Demande de greg (2026-12-13, 1 h 20) : finir proprement ZIA et son interface, avec la gestion complète et intuitive des choix, de ses humeurs ; configurer un niveau simplement, réutiliser un maximum de modèles et de réactions à des mots-clés ; créer n'importe quel échange en peu de clics. La page ZIA doit être construite comme les autres onglets : trois colonnes, de gauche à droite la liste et les outils, le travail, les réglages.

## Constat (avant ZA-1)

- L'onglet « ZIA » était l'éditeur du terminal du niveau (mot de passe, commandes, fils, graphe des conversations). Sans terminal programmé, la page n'offrait qu'un formulaire de création.
- Ce que dit ZIA dans le jeu (notification, téléphone, bulle du haut-parleur, humeur, réponses du joueur) se programmait dans « Automatiser », en réactions du groupe « ZIA », mêlé au reste de la logique.

## Principes

- **Une seule donnée** (réponse 487) : un échange de ZIA EST une réaction d'Automatiser ; une réponse du joueur EST un message qui lance la réaction suivante. L'atelier ZIA en est une vue d'auteur ; aucune montée de schéma.
- **Trois colonnes** : à gauche la bibliothèque (Échanges, Répliques types, puis Mots-clés, Humeurs, Modèles ; la section « Terminal du niveau » en dessous, réponse 485) ; au centre l'échange lu comme une conversation et modifié sur place ; à droite le moment, la fréquence, puis l'aperçu sur le téléphone.
- **Peu de clics** : boutons « + ZIA dit », « + Question oui / non » (crée les deux boutons et la réponse de ZIA à chacun), « + Réplique type », « + Pause », « + Réseau » ; modèles complets en un clic (ZA-2).

## Lots

| Lot | Contenu | État |
| --- | --- | --- |
| **ZA-1** | Page ZIA ouverte même sans terminal ; bibliothèque « ZIA » (Échanges, Répliques types) au-dessus de « Terminal du niveau » ; échanges listés (suites indentées sous leur question) ; conversation au centre (bulles, humeur, réplique type, réponses du joueur et leur suite, pauses, réseau, conditions « Si / Sinon » lues) ; réglages à droite (quand, une fois, activé, supprimer) et téléphone. `content/zia-exchanges.ts`, `apps/terminal-editor/exchanges.ts`. | fait |
| **ZA-2** | Modèles d'échange en un clic : bonjour selon la partie précédente, question oui/non, indice progressif, taquinerie sur une statistique, bravo à une étape, coupure réseau, photo, direction, bouderie puis pardon. Chacun demande seulement l'objet ou le moment. | fait |
| **ZA-3** | Mots-clés (réponse 486) : le joueur écrit librement au téléphone quand le réseau est bon ; ZIA répond selon des mots-clés et leurs synonymes, avec une réponse par défaut. | fait |
| **ZA-4** | Humeurs et jauge d'affection (réponse 488) : tableau des humeurs, passages, affection qui monte ou baisse avec les réponses et choisit ses répliques ; aperçu du visage. | fait |
| **ZA-5** | Clavier et accessibilité, Complexe refaite avec l'atelier, retrait de ce qui fait doublon dans l'ancien éditeur. | fait |
| **ZA-6** | Pseudo-IA au téléphone (greg, 2026-12-13 3 h) : familles de mots (insultes, excuses, menaces…), code exact, suite de mots, tous les mots ; condition par mot-clé (affection, humeur, nombre de fois entendu) ; plusieurs réponses au hasard ou en escalade ; compteurs lus par la logique ; conversation d'essai dans l'atelier. | fait |
| **ZA-7** | Suites de conversation : un mot-clé « juste après » un autre (elle pose une question, « oui » ou « non » y répondent), mémorisé et sauvé ; « pas compris » oublie la question. | fait |
| **ZA-8** | Réponses vivantes : {fois}, {joueur}, {affection} dans ses réponses ; « n'importe quoi » (si rien d'autre ne répond, souvent sous condition : elle boude) ; conditions lues même sans partie (essai, tests). | fait |

## Réponses de greg

485, 486, 487, 488 : « oui pour tout » (2026-12-13, 1 h 27).
