# 0008 — Console AGI-R, visages paramétriques et disquettes

## Décision

**Modèle.** La console est un asset procédural du kit (`ai-console`) : couronne d’engrenage, cadre crème, oreilles percées 2 × 3, socle avec caméra rouge à gauche, lecteur de disquette au centre, bouton à droite. Elle respecte le budget de triangles du kit et sort dans le pack de kit GLB pour Blender. L’écran n’est jamais cuit dans le modèle : c’est un plan non éclairé, placé par `console-layout`, partagé entre le modèle et l’écran.

**Disquette.** Une disquette est un objet `item` avec un contenu `disk` (genre, libellé, texte, visage de réaction). Elle se ramasse comme un module. Le contenu est une donnée de jeu, jamais du code.

**Mécanisme `ai-console`.** E allume la console. Allumée, E insère la première disquette portée, ou éjecte celle du lecteur. Mains et lecteur vides, E l’éteint. Chaque étape est atomique : si la sortie est refusée, tout est annulé. Une disquette est dans l’inventaire, dans un lecteur ou dans la salle, jamais à deux endroits. La sortie vaut vrai quand la console est allumée avec une disquette acceptée. L’état (marche, lecteur, instants) fait partie de l’instantané du monde, avec une valeur par défaut pour les anciens instantanés.

**Écran.** Une fonction pure calcule ce qu’il affiche à partir de l’état et du temps du monde : éteint, logo au démarrage, visage de repos (clignement, message d’accueil), lecture puis réaction à la disquette. Le canvas (256 × 176) n’est redessiné que lorsque cet affichage change. La clé de l’écran entre dans la signature de rendu : on ne rend pas d’image tant que rien ne change.

**Visages.** Chaque expression est une poignée de paramètres de courbes : forme, ouverture et courbure des yeux, sourcils, forme de la bouche, signe. Elle est tracée à la demande en arcs et quadratiques, sans image ni atlas. Les 42 visages (états, émotions, formes de parole, états système) tiennent en 3,2 Ko minifiés, et le traceur en 1,3 Ko gzip. Une salle déclare les visages autorisés pour chaque console (`faces`) ; un visage non déclaré n’est jamais affiché, la console retombe sur son visage de repos. L’interpolation entre expressions est possible, puisque ce ne sont que des nombres, mais elle n’est pas encore animée.

## Conséquences

Une console coûte un appel de rendu pour l’écran, plus le modèle du kit. Elle ne consomme aucune ressource tant qu’elle est éteinte et que rien ne change. Restent à faire, selon la [spécification](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/19-terminal-interactif.md) : modes texte et galerie, caméra de scan, capacités installées, audio, outils Studio dédiés.
