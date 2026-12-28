# 178 · Complexe : seulement ce qui reste à juger (COMPLEXE-3)

Demande de greg (2026-12-24) : vider un peu Complexe et n'y laisser que ce qu'il n'a pas encore validé, pour que ses tests aillent plus vite.

## Ce qui sort

greg a dit explicitement oui (2026-12-23) à : l'ascenseur (ASC-1 à 3), le film du drone (CAMERA-1), les bornes d'arcade G0 à G3 (BORNES), l'usure au sol (USURE-1), l'export selon la portée et sa réserve condamnée (PORTEE-1).

Deuxième passe (COMPLEXE-4, greg, 2026-12-24 au soir) : les trois caméras de l'accueil, les tapis roulants (deux convoyeurs et la ligne tracée), les deux projecteurs, le chien et le drone, le retrait de la camisole. Les tapis de la cage du tank restent : c'est le chemin de l'étage. Sans la camisole, R-01 démarre les bras libres, avec sa pince.

Rien n'est retiré du Lab ni du jeu : ces objets se posent toujours depuis les Outils.

À reprendre un jour, selon greg : l'interface des bornes d'arcade et l'animation du retrait de la camisole.

Troisième passe (COMPLEXE-5, greg, 2026-12-24 dans la nuit : « retirer plateforme au premiers et garder que 2 zia (vert et bleu) vert passe par un haut parleur ») : toutes les plateformes de l'étage de ZIA (trois blocs de saut, plateforme mobile, dalles piégées avec leur trou, tremplin, AGV) et trois IA sur cinq (Rouge, Gris, Roux : écrans, répliques, dialogues, mots-clés). Restent ZIA et Bleu.

ZIA parle par le haut-parleur proche de R-01 : un à l'accueil, un en salle rouge, celui de l'étage ; aucun dans la pièce sombre, où ses messages attendent, sauf au coin nord-est où une zone rend le réseau. C'est un réglage du niveau, `settings.voices.zia.speaker`, une case « ZIA parle d'abord par les haut-parleurs » (onglet ZIA › Réseau et haut-parleurs, [docs/213](213-reseau-et-haut-parleurs.md)), utilisable pour chaque IA de tout niveau. Ses mots simples sortent du haut-parleur le plus proche (8 m sauf réglage, même pièce) malgré le réseau ; les questions, les images et les réponses au joueur restent au téléphone. Haut-parleur hors de la vue : la bulle se range en haut de l'écran. Rien de ce qu’elle dit ainsi ne va dans le téléphone (TEL-3, docs/187).

Quatrième passe (COMPLEXE-6, greg, 2026-12-25, réponse point par point) : les trois marches humaines, le laser et sa cible, l'aspirateur, les particules, la musique de l'accueil et son interrupteur, la caisse, sa plaque et le bouton « Ranger la caisse », la table à composants, le bras animé, le slime, le sol huileux. Le laser n'est plus donné à R-01 dans cette carte ; le boost reste. La salle rouge est vide pour l'instant : y entrer (zone `rouge-presence`) remplace la plaque pour ZIA, Bleu et les feuilles d'Orchestrer, et l'objectif « Charger la plaque » disparaît. Seule la table quitte la carte : son mini-jeu et la branche qui en prépare d'autres ne changent pas.

## Ce qui reste malgré un oui

- La capsule : c'est le départ du niveau et la recharge de la batterie.
- Le mur ouest (boutons, levier, manivelle, sélecteur, carte, pédale), les petites et grandes boîtes, les cônes, la table et son carton, les chaises : ils servent à essayer les mains.
- ZIA, Bleu, leurs dialogues, le terminal de sortie : c'est le chemin du niveau.
- Le tableau des scores, bien plus visible : un vidéoprojecteur au plafond de l'étage le projette sur 4 m de large, au mur sud, au-dessus du conduit (`45-scores-projetes.ts`). Il s'allume à l'approche et au code du terminal. L'écran plat qu'il remplace est dans `complexe-valides`.

## Ce qui bouge

- Le panneau de l'accueil liste ce qui est à essayer au rez-de-chaussée.

## Mesures (Lab, moniteur « PC modeste »)

| | Avant (site, v766) | COMPLEXE-3 | COMPLEXE-4 | COMPLEXE-5 | COMPLEXE-6 |
| --- | --- | --- | --- | --- | --- |
| Objets | 241 | 174 | 153 | 140 | 129 |
| Jauge | 207 % | 149 % | 63 % (limites relevées par LIMITES-1) | 75 % : haut-parleurs 6 / 8 | 63 % |
| Niveau exporté (JSON) | 123,3 ko | 100,4 ko | non mesuré | non mesuré | non mesuré |

Images par seconde sur le PC de greg : non mesurées. La ligne « Niveau exporté » compare la carte allégée à `complexe-valides` (242 objets).

## Quand greg valide autre chose

1. Déplacer la partie (`git mv`) de `src/content/maps/complexe/parties/` vers `tests/fixtures/maps/complexe-valides/`.
2. L'ajouter à `tests/fixtures/maps/complexe-valides.ts` : ce niveau pose les parties validées sur la carte courante. Leurs tests continuent d'y jouer (`directValides()` de `tests/complexe-kit.ts`).
3. Baisser le plafond d'objets de `tests/complexe.test.ts`.

## Corrigé au passage

Un niveau enregistré puis rouvert dans le Lab ne retirait plus ses pièces inaccessibles à l'export : à l'ouverture, le linteau est rangé sous sa porte dans l'arborescence, et l'export le croyait mobile (`src/content/level-reach.ts`).
