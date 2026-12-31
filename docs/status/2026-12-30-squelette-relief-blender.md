# 2026-12-30 — Relief et squelette des modèles Blender dans Meshs

Un GLB ouvert pour être modifié garde son relief et son squelette, animations comprises, jusque dans le modèle publié et l'export Blender. Le jeu exporté n'emporte plus le document Meshs de ses modèles. Détail et limites : [docs/225](../225-textures-des-modeles-blender.md), [ADR 0321](../adr/0321-squelette-garde-a-cote-de-la-forme.md).

**Tests** : typecheck, lint et tests unitaires entiers ; tests navigateur de Meshs et des modèles, ciblés (75). 26 d'entre eux ouvrent Complexe et ont dépassé 5 s d'attente dans le conteneur ; rejoués avec 20 s, ils passent tous. Sur un bras à deux os sorti de Blender 5.3, chaque pose publiée ou exportée est celle du fichier à moins de 1 mm. La suite navigateur complète se joue avec le groupe de PR.

**Poids** : jeu inchangé (448,9 ko avant et après). Poids repris à la publication : 0,08 s pour 738 points et 1 472 triangles. Rien n'est mesuré sur un vieux PC.

**À essayer** : Meshs › « Importer GLB » avec un modèle à squelette ; Apparence › Zones › « Relief » ; Mouvement › « Squelette » ; « Poser », puis « + Interrupteur ».
