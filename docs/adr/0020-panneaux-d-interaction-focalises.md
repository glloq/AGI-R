# ADR 0020 — Panneaux d’interaction focalisés

Date : 2026-12-01. Statut : accepté. Étude et lots : [Interactions focalisées](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/22-interactions-focalisees.md).

## Contexte

E déclenchait une seule action par type de mécanisme. Une manivelle avançait d’un cran à chaque appui : pour reculer d’un cran, il fallait faire le tour complet. Un levier faisait l’aller-retour entre ses crans. La console enchaînait allumer, insérer la première disquette portée, éjecter et éteindre, sans laisser le choix. La cible était toujours la plus proche, et rien ne se faisait à la souris ni au doigt, sauf le terminal. Les indices peints ne se lisaient qu’avec le zoom de la vue.

## Décision

1. **Un panneau seulement quand il y a un choix.** Une commande à action unique (interrupteur, bouton, module, socle, bloc, sortie) agit toujours directement avec E. Un réglage (manivelle, levier), un écran (terminal, console) ou un texte à lire ouvre le panneau de l’objet. Il n’y a pas de raccourci « action rapide » (Maj+E).
2. **Le monde décrit, le panneau affiche, une action typée agit** :
   - `World.affordance(id)` décrit ce qui est possible : cadran, crans, réponse, console, lecture. C’est une fonction pure, sans DOM (`src/runtime/affordance.ts`).
   - Le panneau envoie des actions dans la file du tick : `set-step` (indice entier de cran, jamais un angle venu de l’interface) et `console` (`power-on`, `power-off`, `eject`, `insert` avec la disquette choisie).
   - Le monde revérifie la portée, l’occlusion et les bornes, et applique l’action de façon atomique.
   - Le rejeu, la trace, les sons et la sauvegarde sont inchangés. `interact` garde son effet pour les anciens rejeux et les tests de campagne.
3. **Cibles** : `World.interactables()` liste les commandes d’abord, puis les choses seulement lues, chacune par distance (à égalité, la dernière dans la salle). Un marquage-indice ne prend donc jamais E au socle qu’il désigne.
   - Tab et Maj+Tab changent de cible. Le choix tient tant que les mêmes objets restent à portée.
   - Un clic sur un objet à portée le choisit et ouvre son panneau.
   - Une action vaut pour toute cible à portée, pas seulement la plus proche.
4. **Présentation** : un `<dialog>` non modal, ancré dans la vue, en DOM et en SVG généré depuis les données (`stops`, `detents`).
   - Le dessin ne fait aucun appel WebGL : le rendu reste au repos quand rien ne bouge.
   - La simulation continue et la conduite est suspendue.
   - Échap, E ou Fermer referment le panneau. Il se ferme aussi si la cible sort de portée.
   - Le cadrage de la caméra est une option mémorisée dans le navigateur. Il réutilise la caméra orbitale, sans second renderer.
   - Le module des panneaux se charge au premier usage.
5. **Console** : le panneau affiche les pixels de l’écran 3D, dessinés par la même fonction (`paintConsoleScreen`). Il offre un mode de lecture nette sans balayage et le texte de la disquette en clair.
6. **Lecture** (schéma de salle v6) : le champ facultatif `inspect` (titre, texte, œuvre) est migré sans perte depuis la v5.
   - Les marquages déclarés `clue` sont lisibles sans ce champ : le panneau les repeint à 512 px depuis leurs données, jamais depuis une capture.
   - La portée de lecture est de 2,5 m, avec occlusion et visibilité vérifiées : un marquage caché reste illisible tant qu’il n’est pas révélé.
   - « Noter dans le carnet » ajoute une note de type `reading`.
7. **Studio** : l’inspecteur montre l’aperçu du cadran ou du levier tel que le joueur le verra. Il permet d’éditer les crans du levier en degrés et la fiche de lecture de toute entité.

8. **Style** : les panneaux suivent le kit low poly. Ce sont des plaques chanfreinées en `clip-path`, avec des faces en deux tons à arêtes nettes, sans flou ni coins arrondis. Les widgets SVG n’ont que des polygones, jamais de cercles. Le focus clavier est signalé par une couleur ambre, car le contour serait coupé par le `clip-path`.

## Conséquences

Les e2e qui tournaient une manivelle ou un levier passent par le panneau (`turnSteps`). Le terminal n’a plus de module propre : il devient le panneau « réponse », avec les mêmes libellés. Le schéma de salle passe en v6 et les exports du Studio écrivent la v6.

Le coût en jeu est un chunk d’environ 10 Ko minifiés (4 Ko gzip), chargé à la première ouverture d’un panneau. La lisibilité et le coût réel sur les machines cibles restent à mesurer.
