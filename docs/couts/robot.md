# Robot R-01 : conduite, physique, dessin, capsule

- **Contenu** : `runtime/robot*`, conduite, suspension, poussée, terrain, ascenseurs ; `rendering/robot*`, capsule, console.
- **Mesuré** (2026-12-11, 3e2c1fa) : 20,5 ko gz initiaux ; `robot-lowpoly.ts` 2,5, `robot-photo.ts` 3,3. Coût CPU : `bench:physics`, `bench:feel` (pas de mesure récente notée).
- **Déjà fait (ne pas refaire)** : OP-4 (allocations par pas) ; dessin de la capsule à la demande (ADR 0148) ; caisses et plaques en famille à la demande (ADR 0151).
- **RIG-13** (2026-12-22) : bras sortis vivants, ~0,07 ms par image où ils bougent, 0 appel de dessin ; gestes au repos < 20 % des images, aucun après 60 s.
- **CONSO-1** (2026-12-22) : consommation par forme et crans sous la batterie, 0 appel de dessin, page écrite seulement quand le cran change.
- **MAINS-1** (2026-12-24) : les mains (`runtime/gripper.ts`) sont une famille à la demande, 0,84 ko gz, chargée seulement par une salle qui a un objet à prendre ; démarrage du jeu 428,3 → 428,1 ko gz. Rien par pas ni par image en plus. Sous les 3 ko de docs/153 (règle 5) tant que les lots MAINS suivants n'y ont pas mis leurs règles.
- **RIG-17** (2026-12-24) : corps humanoïde vivant (`rendering/robot-body-life.ts`), ~1 ko gz dans le modèle bêta à la demande, 0 appel de dessin ; à l'arrêt, seulement les images des gestes, aucun après 60 s.
- **RIG-18** (2026-12-24) : montée des marches humaines en marchant (`rendering/robot-stair-walk.ts`), dans le modèle bêta à la demande ; hors d'une volée humaine, seulement la recherche `World.stairsUnder()` en humanoïde.
- **RIG-20** (2026-12-24) : descente de face en marchant, même calcul que la montée ; la cuisse droite est une pièce à elle (un os de plus dans le maillage joint, 0 appel de dessin, 0 triangle).
- **MAINS-2** (2026-12-24) : un objet par main ; famille `hands` 0,84 → 1,2 ko gz (à la demande), démarrage du jeu +0,2 ko gz. Par image : rien tant que rien n'est tenu, un geste par main au travail ensuite ; 0 appel de dessin.
- **MAINS-3** (2026-12-24) : poser en hauteur (une requête de sol par pose), boîtes à deux mains contre les murs (un test de boîtes par pas, en roulant avec elles seulement) ; famille `hands` 1,7 ko gz, démarrage +0,6 ko gz.
- **MAINS-4** (2026-12-24) : objets lourds, une multiplication sur la vitesse quand R-01 en tient un ; famille `hands` 1,9 ko gz, démarrage +0,4 ko gz.
- **MAINS-5** (2026-12-24) : traîner ; par pas, un déplacement de bloc comme une poussée, seulement quand R-01 traîne ; famille `hands` 2,6 ko gz, démarrage 431,0 → 431,9 ko gz.
- **MAINS-6** (2026-12-24) : portée des bras et geste sur les commandes ; une recherche de pose par geste nouveau (8 à 29 ms dans le conteneur), gardée en mémoire (64), 0 appel de dessin ; démarrage 431,9 → 433,2 ko gz.
- **MAINS-7** (2026-12-24) : vanne tournée tant que E est tenu, un compteur par pas pendant ce temps seulement ; démarrage 433,2 → 434,0 ko gz.
- **MAINS-8** (2026-12-24) : lancer ; par pas et par objet en l'air, un test de trajet et un de sol, rien une fois posé ; 0 appel de dessin ; famille `hands` 3,6 ko gz, démarrage 434,0 → 435,1 ko gz.
- **Pistes restantes** : photo du robot (`robot-photo.ts`) chargée à la première photo (~3 ko, faible) ; refaire `bench:physics` après P-2b / P-3 (plateformes, pièges) : non mesuré.
- **Revu le** : 2026-12-09.
