# ADR 0062 — Atelier d'animation : un moteur de lecture dans la simulation, des liaisons visuelles dans la vue

Date : 2026-12-03. Statut : accepté, implémenté et testé (rendu logiciel) ; non qualifié matériel.

## Contexte

Le moteur savait bouger des mécanismes (portes, plateformes, coulisses, ascenseurs), jouer les pièces et les clips d'un modèle importé (ADR 0044) et donner des humeurs à R-01 (ADR 0043). Un auteur ne pouvait pas, dans le Studio, faire clignoter un voyant, lever une barrière sur un signal, faire avancer une caisse sur un tapis, enchaîner une séquence ou régler une cinématique. La mission demande tout cela, comme fonction du moteur, sans rien coûter à un niveau qui ne s'en sert pas et sans quitter le contrat de performance (docs/03 : simulation à 30 Hz, 20 images par seconde, 30 au plus, rendu à la demande).

Trois écueils à éviter : un second système de temps à côté de la simulation ; des animations dont une énigme dépend mais que le profil graphique ou la cadence d'affichage feraient varier ; un éditeur à part, avec sa scène et son historique.

## Décision

1. **Des données, pas du code.** Une salle (schéma v25) porte un bloc optionnel `animations` : des clips faits de pistes, et des caméras virtuelles. Une piste nomme une propriété d'un **registre fermé** (`content/animation/properties.ts`), un comportement d'une **bibliothèque fermée** ou une action d'une liste fermée. Ni script, ni expression, ni chemin d'accès libre dans un objet.

2. **Deux domaines.** Chaque propriété est *fonctionnelle* (la simulation en dépend : solide qui bouge, lumière allumée, signal) ou *visuelle* (l'image seule). Les fonctionnelles sont évaluées par le moteur d'animation au tick fixe du monde et passent par lui pour tout effet (collisions, graphe de signaux, sauvegarde). Les visuelles sont évaluées par la vue quand elle dessine, depuis le temps du monde. `motion.offset` est fonctionnel sur un solide et visuel sinon.

3. **Aucune horloge propre.** Le moteur d'animation (`runtime/animation/engine.ts`) n'a ni minuteur ni `requestAnimationFrame` : un lecteur par clip, avancé par `World.step`. L'aperçu du Studio est le même moteur, avancé par la boucle de la session.

4. **Le rendu à la demande est conservé.** Le lieur visuel (`rendering/animation/binder.ts`) garde la dernière valeur écrite de chaque propriété ; il ne demande une image que si une valeur a changé. Un clip fini qui tient sa pose ne coûte plus rien.

5. **Des mécanismes ordinaires pour la logique.** Contrôleur d'animation, état d'animation, valeur d'animation et convoyeur sont des mécanismes du schéma, avec leurs entrées et leur sortie dans le graphe de signaux. Un contrôleur lit les signaux du tick précédent : aucune boucle dans un tick.

6. **Une seule caméra, un robot jamais téléporté.** Une caméra virtuelle est une pose donnée à la caméra du jeu. Une piste « robot » passe par les capacités réelles de R-01 ; une action impossible prend fin après un délai.

7. **Pas de second éditeur.** Le mode « Animer » du Studio travaille sur le document de la salle et son historique. Ses opérations sont des fonctions pures (`content/animation/edit.ts`). Il est chargé à la demande.

8. **Mêmes règles dans tous les profils.** Les limites (64 clips, 32 pistes, 256 clés, 32 cibles, 16 caméras) et les valeurs animées ne dépendent pas du profil graphique. « Animations réduites » ne calme que des propriétés visuelles.

## Écarté

- **`THREE.AnimationMixer` pour tout** : il vit dans la vue, à la cadence de l'image, et ne peut pas porter un état dont la simulation dépend. Il reste utilisé pour les clips des modèles importés, pilotés par `model.part`.
- **Une bibliothèque d'animation ou de timeline** : une dépendance de plus pour ce que 370 lignes de compilation et 120 lignes d'interpolation font, sans gain mesurable.
- **Des scripts ou des expressions dans les pistes** : interdit par les règles du dépôt (pas de code dans les contenus), et impossible à valider aux frontières.
- **Faire tourner et grandir les collisions** : le moteur n'a que des boîtes alignées (docs/10). Rotation et échelle restent visuelles, et c'est dit dans l'inspecteur.
- **Une timeline en éléments DOM** : des centaines de clés coûtent trop en mise en page sur un ancien PC. La timeline est un Canvas 2D, redessiné seulement quand elle change.
- **Un rendu d'aperçu séparé** (seconde scène, seconde passe) : l'aperçu écrit sur les objets de la vue d'édition, par le lieur du jeu.
- **Évaluer les animations visuelles à chaque tick** : un tiers de travail en trop (30 ticks pour 20 images), et du travail perdu quand rien n'est dessiné.

## Conséquences

- Un niveau sans animation ne crée aucun moteur d'animation et ne paie rien (mesure dans [docs/39 § 12](../39-atelier-animation.md)).
- Une énigme ne peut dépendre que d'une propriété fonctionnelle ; l'auteur le voit dans le registre (colonne « domaine », description de chaque propriété).
- Rotation et échelle ne changent pas les collisions ; les enfants solides d'un objet animé ne le suivent qu'à l'image. Limites listées dans docs/39 § 14.
- Un décor animé sort des lots statiques : il coûte un appel de dessin de plus. Le manifeste de niveau le compte.
- L'instantané du monde grandit de l'état des lecteurs quand un clip joue ; il est inchangé au repos.
- Les anciens niveaux sont migrés de v24 à v25 sans changement de contenu.
- Rien n'est qualifié sur matériel : les coûts mesurés sont ceux du processeur de la machine de développement et d'un rendu logiciel.
