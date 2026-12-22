# 0207 — Projecteurs : une image posée sur la surface visée

Décision du 22 décembre 2026 (docs/135, lot PROJ-1, demande de greg).

Un projecteur est un objet du kit avec un champ facultatif `projection` (largeur, inclinaison, format, faisceau). Ce qu'il montre est le champ `screen` des écrans plats, avec une valeur `clip` de plus (animations dessinées par le moteur). Le moteur calcule la surface touchée et y pose un plan lumineux ; un faisceau de 4 triangles va de la lentille à ses coins. Aucun numéro de schéma ne change, aucune migration.

L'allumage sur commande réutilise le mécanisme `lamp`, donc les liens et Orchestrer sans rien de nouveau.

Complément du même jour (PROJ-2) : ce qui passe devant la lentille coupe l'image et le faisceau, par un petit masque dessiné depuis la lentille, seulement quand quelque chose bouge dans la lumière. Toujours aucune lumière ni carte d'ombre.

Écarté :
- une vraie lumière à texture projetée (carte d'ombre et shader de toutes les matières touchées : trop cher sur un PC modeste) ;
- un décalque découpé sur la géométrie (à refaire à chaque changement du décor) ;
- des fichiers vidéo (poids du niveau) ;
- le mécanisme `photo-projector` (énigmes d'optique, une pellicule et ses règles) : il garde son rôle.
