# ADR 0054 — Projecteur indépendant à disquette (schéma v22)

Date : 2026-12-03. Statut : **implémenté et testé** ; coût de rendu non qualifié sur matériel. Détail : [docs/engine/20](../engine/20-projecteur-a-disquette.md). Suit les ADR [0028](0028-projections-par-miroirs-plans.md) (projections par miroirs plans), [0027](0027-disquette-photo-support-et-sauvegarde-binaire.md) (disquette photo) et [0033](0033-capacites-par-niveau-et-disquette.md) (disquettes).

## Contexte

Seul le robot projetait une photo. Une énigme qui demande de laisser une image sur un écran obligeait le robot à rester devant. L'audit optique (docs/engine/07 § 3) constatait que les briques existaient : contenu logique des photos, `photoProjections(scene, frame)`, trois spots à diapositive dans le rendu, fentes à disquette des consoles.

## Décision

- Mécanisme `photo-projector` : `radians`, `elevation`, `throwRatio`, `controlled` ; entrée `in`, sortie booléenne « projette » dont il est propriétaire. Schéma de salle v22, migration v21 → v22 sans autre effet que la version.
- La fente suit le modèle des consoles : une disquette n'est qu'à un endroit, le déplacement est atomique, l'état est dans l'instantané et le rejeu.
- **Une seule liste de projections pour la salle** (`World.sharedProjections`) : le rendu la dessine, les capteurs la lisent. Chaque projection porte sa source (contenu, miroir d'image, cadre).
- **Plafond inchangé : 3 projections par salle dans tous les profils.** Partage par rang : l'image directe de chaque source (robot, puis projecteurs fixes par identifiant), puis les premières images dans les optiques, puis les secondes.
- **Deux projecteurs fixes au plus par salle**, refusé par le schéma : chaque source garde au moins son image directe.
- Le robot ne masque pas le faisceau d'un projecteur fixe, ni à l'image ni pour les capteurs (il est déjà hors des cartes d'ombre en cache).

## Écarté

- **`accepts`, la liste des disquettes admises** (proposée par l'audit). Le lecteur photo filtre déjà par le code de la photo ; une seconde clé ne servait aucune énigme existante et ajoutait un refus de plus à expliquer au joueur.
- **Servir le robot d'abord** (toutes ses images avant celles des autres sources). Un robot devant deux miroirs aurait éteint les projecteurs fixes : une énigme résolue se défaisait en passant devant un miroir.
- **Un plafond par source.** Il aurait multiplié les spots à ombre (jusqu'à 9) : contraire au contrat de performance et à `CLIPPED_SPOTS = 4`.
- **Un simple avertissement d'auteur au-delà de deux projecteurs.** Avec trois sources fixes et le robot, une source perdrait son image directe selon l'état du jeu ; un refus à la validation est plus lisible.
- **Calage automatique et trapèze** pour un projecteur fixe : il ne bouge pas, l'auteur le pose en face de son écran.
- **Faire porter une ombre au robot dans le faisceau.** Il faudrait redessiner la carte d'ombre du spot à chaque déplacement du robot, et ajouter le robot aux obstacles de la logique pour garder l'accord image / capteurs.

## Conséquences

- Les capteurs photo (`light-sensor` avec `projector`, `photo-matrix`, `photo-reader`) répondent à toute projection, quelle que soit sa source.
- Banc de simulation : 308 empreintes sur 312 identiques (les 4 autres : la salle de présentation qui reçoit la nouvelle station) ; tick inchangé dans les salles sans projecteur fixe (687 → 686 µs sommés en mode projecteur).
- Rendu, en rendu logiciel : un projecteur fixe allumé coûte un spot à ombre en continu (≈ −30 % d'images par seconde en Normal, ≈ −18 % en Qualité, dans le bruit en Éco sur la scène du Lab). **Non mesuré sur carte graphique.**
- Le banc de simulation tire la graine d'une scène de sa clé : ajouter une scène ne déplace plus les empreintes des autres.
