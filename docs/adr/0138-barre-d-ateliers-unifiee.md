# ADR 0138 — Une barre d'ateliers, un Annuler / Rétablir, « Sélection » par défaut

Date : 2026-12-08. Statut : **appliqué ; hypothèses 1, 2 et 4 validées par le concepteur le 2026-12-08, la 3 reportée au chantier « Construire »**. Documents : [docs/41](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/41-etude-ateliers-du-studio.md) § 2 et § 3, ADR 0070, [docs/48](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/48-audit-ux-terminaux.md), [docs/53](../53-atelier-meshs.md).

## Contexte

La carte du Lab du 2026-12-08 relevait quatre écarts avec le principe de docs/41 § 3.2 (« un atelier est une disposition de la même fenêtre : même salle, même annuler/rétablir ») :

- jusqu'à 1 600 px de large, seul l'atelier ouvert gardait son nom : les quatre autres n'étaient que des icônes, contre docs/41 § 2 (« les mots pour les lieux ») ;
- « Terminaux » et « Meshs » avaient leurs propres ↶ ↷ et leur propre « Fermer », à côté de ceux de l'en-tête ; « Meshs » répétait son nom dans sa barre ;
- l'outil par défaut de « Construire » était « Main » : le premier clic sur un objet ne le choisissait pas ;
- sans sélection, l'inspecteur ne disait que la taille de la salle et « Choisissez un objet ».

## Décision

1. **Les ateliers gardent leur nom** jusqu'à 1 100 px ; sous ce seuil, l'ancien repli (seul l'atelier ouvert nommé) reste. Le nom du Lab disparaît sous 1 440 px pour que l'en-tête tienne sur une ligne.
2. **Un seul Annuler / Rétablir, celui de l'en-tête.** L'éditeur de la salle expose `setHistoryOwner` : un atelier qui a un document à lui (« Meshs », l'asset) prend les flèches de l'en-tête tant qu'il est ouvert, libellés compris (« Annuler : Pinceau »). « Terminaux » écrit déjà dans l'historique de la salle : ses flèches faisaient doublon, elles partent.
3. **Pas de « Fermer » dans un atelier** : on change d'atelier par la barre ; « Construire » ramène à la salle. « Meshs » garde sa barre de fichier d'asset (Nouveau, Enregistrer, Publier, GLB), titrée « Asset » ; « Terminaux » garde « Pleine largeur » et « ⋯ ».
4. **« Sélection » est l'outil par défaut de « Construire »**. Pour ne rien perdre de « Main », un appui qui commence sur un objet ne le choisit qu'au relâchement, et seulement si le pointeur a bougé de moins de 5 px : glisser tourne toujours la vue. « Main » reste disponible pour naviguer sans jamais rien choisir.
5. **Sans sélection, l'inspecteur résume le niveau** : la ligne existante, « Réglages niveau… », les points de « Vérification » (quatre au plus, avec « Choisir » ou « Régler… », puis « Tout voir »), les mécanismes de la salle par type (blocs en coulisses exclus, un clic choisit), et trois lignes « Pour commencer ». Le résumé est recalculé à chaque changement de la salle tant que rien n'est choisi.

Aucun changement de schéma ni du jeu : tout est dans le Lab.

## Hypothèses et réponses du concepteur (2026-12-08)

- Garder la barre de fichier de « Meshs » dans l'atelier plutôt que dans l'en-tête : l'asset n'est pas la salle, et l'en-tête n'a pas la place à 1 366 px.
- Le seuil de 5 px entre clic et glisser. **Validé.**
- Sous 1 100 px, seul l'atelier ouvert garde son nom. **Validé.**
- Le contenu du résumé sans sélection (on pourrait y ajouter les pièces du plan ou les objectifs). **Reporté** au chantier « Construire », qui fait de l'arborescence la base du niveau.

## Conséquences

- Les tests navigateur qui cliquaient `[data-mesh-undo]`, `[data-mesh-redo]`, `[data-mesh-close]` ou le « Fermer » et le « ↶ » de « Terminaux » passent par l'en-tête.
- Nouveau test : `tests/e2e/lab-ateliers-bar.spec.ts`.
