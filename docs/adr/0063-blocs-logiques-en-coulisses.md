# ADR 0063 — Blocs logiques en coulisses : calculés, jamais dessinés en jeu

Date : 2026-12-03. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel) ; non qualifié matériel.

## Contexte

Le graphe de signaux du moteur relie des entités de la salle : un lien va de la sortie d'une entité à une entrée d'une autre. Une porte ET, une mémoire, un délai sont donc des entités, avec une position, une taille et un visuel (le « Module logique » du kit). L'atelier d'animation (ADR 0062) a ajouté trois mécanismes sur le même principe : contrôleur, état et valeur d'animation.

Conséquence relevée par le concepteur : chaque bloc de logique est dessiné en jeu, même quand il ne sert qu'au câblage. Le Studio annonçait pourtant les contrôleurs d'animation « invisibles en jeu ». C'était faux.

Deux besoins s'opposent : retirer de l'image ce qui n'apporte rien au joueur, et garder la possibilité d'une logique *lisible* dans le décor (un module dont le voyant est un indice).

## Décision

1. **Un champ, par entité.** `backstage: true` (schéma v26). Absent, rien ne change : le bloc est un module visible. Le choix appartient à l'auteur, bloc par bloc.
2. **La simulation l'ignore.** Un bloc en coulisses est évalué comme un autre : mêmes signaux, même ordre, même sauvegarde. Seul `World.visible` répond non, ce qui l'écarte de la visée, de l'inspection et de la saisie.
3. **La vue ne le construit pas.** En jeu, aucun objet n'est créé pour lui : ni maillage, ni appel de dessin, ni voyant. Ce n'est pas un objet caché.
4. **Logique pure seulement.** Le schéma refuse `backstage` hors des mécanismes de logique pure (portes, mémoires, délais, calculs, blocs d'animation) et sur une entité solide. Un bouton, un capteur, une lampe ou une zone ne sont pas concernés : le joueur doit voir ou toucher les uns, la zone est déjà invisible.
5. **Le Studio montre le document, sans encombrer la vue.** Un bloc en coulisses reste une entité de la salle : il est dans l'arborescence, sélectionnable, réglable. L'éditeur le cache à l'ouverture (mécanisme existant des objets cachés) ; l'œil de l'arborescence ou « Tout montrer » l'affiche.
6. **Par défaut selon l'origine.** Les blocs créés par l'onglet « Logique » du mode « Animer » naissent en coulisses. Les blocs posés depuis le catalogue restent en scène. La migration v25 → v26 ne coche rien : aucune salle existante ne change d'aspect.

## Écarté

- **Cacher par type** (tout bloc d'animation invisible, comme une zone) : simple, mais retire à l'auteur la logique lisible, que le concepteur veut garder pour de futures énigmes.
- **Un second câblage sans entité** (un déclencheur écrit directement sur le clip) : deux façons de relier un signal, deux validations, deux jeux d'outils. Contraire à la règle des registres partagés.
- **Un objet construit puis caché** : il coûterait sa géométrie et son suivi pour rien, et un réglage d'ombres ou de calque pourrait le faire réapparaître.
- **Un réglage de niveau « cacher toute la logique »** : trop grossier, une même salle peut mêler un module à lire et dix blocs de câblage.
- **Retirer le bloc de l'éditeur** : l'auteur doit pouvoir le retrouver, le relier et le supprimer.

## Conséquences

- Un niveau câblé avec des blocs en coulisses dessine moins : un objet et un appel de dessin de moins par bloc (non mesuré sur matériel).
- Les scènes ANIM-01 à ANIM-07 mettent leurs blocs d'animation en coulisses ; leurs états finaux sont inchangés.
- Un indice ne peut pas disparaître par ce réglage : les mécanismes que le joueur lit ou actionne ne peuvent pas être mis en coulisses.
- L'export GLB d'une salle garde un nœud par entité, bloc en coulisses compris : c'est le document, pas l'image du jeu.
- Les anciens niveaux migrent de v25 à v26 sans changement de contenu.
