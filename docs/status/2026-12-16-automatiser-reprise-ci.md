# Automatiser : reprise d'intégration de la PR #231

Le lot relit le travail de la branche Automatiser sur le main qui contient le grain et le pilote de relief, sans modifier les contrats d’export, les niveaux ni le moteur de jeu de ce main.

- Le graphe peut être parcouru sur les deux axes dans la colonne centrale. À petite largeur, la rangée de commandes reste compacte et la phrase se parcourt horizontalement au lieu de repousser le dessin. Les coordonnées du graphe sont bornées immédiatement après un recentrage.
- Sortir d’une recherche restitue les sections repliées, même si le navigateur n’a pas encore envoyé le dernier événement de changement de la section.
- L’aperçu 3D reste en lecture seule pour les objets de la salle ; lorsque l’auteur enregistre activement une pose, les raccourcis de position/rotation et de clé sont disponibles sur sa seule cible. Le mouvement est écrit dans la réaction, pas dans la position de départ.
- La suite navigateur continue à valider des sélections réelles, les menus au clavier et à la souris, l’aller-retour par le jeu, la recherche et la taille de la barre. L’assertion du compteur compare le même texte visible avant/après, puisqu’une partie est volontairement masquée sur écran étroit.
