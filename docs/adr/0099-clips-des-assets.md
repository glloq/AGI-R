# ADR 0099 — Clips d'animation des assets de l'atelier Meshs

Date : 2026-12-06. Statut : accepté. Implémenté et testé (unitaire jusqu'au rig des salles, aléatoire, navigateur en rendu logiciel). Non qualifié sur matériel. Détail : [docs/49 § 7.6 bis](../49-atelier-meshs.md).

## Contexte

Les pièces mobiles d'un asset (ADR 0096) bougent chacune seule, d'un repos à une course, sur l'entrée ou une valeur. Une machine qui enchaîne plusieurs gestes (la porte s'ouvre, puis le tiroir sort) demandait un clip d'animation fait dans Blender et un import GLB. Le moteur sait déjà jouer des clips (`ModelRig`, P3c) : il manquait de pouvoir les faire dans l'atelier.

## Décision

1. **Un clip anime des pièces existantes, rien d'autre.**
   - Il nomme ses pièces et donne, à chaque clé, la part de la course de chacune (0–1).
   - Il ne crée pas de nouveau mouvement : l'axe, la course et le pivot restent ceux de la pièce. Une pièce réglée change donc tous ses clips.
2. **Parts linéaires entre les clés.**
   - Ce que montre l'atelier, ce que joue la salle et ce qu'écrit le GLB (interpolation `LINEAR`) sont la même chose.
   - Une courbe par clé est écartée pour l'instant : elle demanderait des clés supplémentaires dans le GLB pour rester exacte.
3. **Un seul pilote par pièce.**
   - Une pièce appartient à un clip au plus.
   - Une pièce d'un clip quitte les pièces du manifeste. Sinon l'entrée la placerait et l'`AnimationMixer` la replacerait : deux sources pour un même nœud.
4. **Une animation GLB par clip.**
   - Elle porte l'identifiant du clip, avec une piste par pièce sur son nœud `PIVOT_<id>`.
   - Les poses sont calculées avec les formules du rig des salles.
   - Un tour entre deux clés est découpé en pas de 90° au plus : une interpolation de quaternions prend toujours le plus court chemin, et un pas de plus de 180° tournerait à l'envers. 90° laisse de la marge ; la parité casse à 200° et tient à 170°.
5. **Limites des modèles importés** : 8 clips, 30 s, 16 clés.
6. **Document v5**, migration explicite v4 → v5 (`clips: []`). Retirer une pièce la retire de son clip ; un clip sans pièce disparaît.

## Options écartées

- **Clips libres sur n'importe quel nœud**, avec rotation et position par clé : c'est un second système de mouvement à côté des pièces, avec ses propres pivots. Il serait plus puissant, mais plus difficile à garder cohérent avec l'entrée et Animer.
- **Écrire des pièces pilotées à la fois par l'entrée et par le clip**, en laissant le dernier écrit gagner : le résultat dépendrait de l'ordre de mise à jour.
- **Courbes de Bézier par clé** : reportées (voir 2).

## Conséquences

- Le GLB publié est un GLB ordinaire avec animations. Il est relu par l'importeur des salles (contrôle des clips nommés) et joué par l'`AnimationMixer` déjà là.
- L'atelier Animer voit le clip dans « Pièce articulée » sans changement.
- L'export pour Blender porte les clips deux fois : dans la source embarquée (qui fait foi au retour) et comme animations sur les nœuds des pièces, trouvés par `uuid` parce que les noms peuvent se répéter.
