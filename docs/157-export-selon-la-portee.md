# 157 — Exporter seulement ce que le joueur atteint (lot PORTEE-1)

Demande de greg (2026-12-22) : le joueur ne charge et ne consomme que ce qu'il peut utiliser. Un conduit ou
une porte qui attend une autorisation que le niveau ne donne jamais, une pièce qu'on ne peut pas ouvrir :
l'export suit cette logique et ne « compile » que le nécessaire. Décision : ADR 0229.

## 1. Le calcul (`src/content/level-reach.ts`, `level-means.ts`, `sealed-air.ts`)

Deux choses grandissent ensemble depuis rien, jusqu'à ne plus changer :

1. **L'air** rempli depuis le départ de R-01. Il passe partout, sauf à travers les boîtes opaques qui ne
   bougent jamais (murs, sols, plafonds) et les portes pleines que rien ne pourra jamais ouvrir. Il part aussi
   des arrivées d'une campagne, des cibles de téléportation et des caméras des cinématiques qui peuvent jouer.
2. **Ce qui peut agir** : une commande touchée par cet air, une porte logique dont les entrées peuvent venir,
   une réaction dont un déclencheur et la condition sont possibles, une autorisation que quelque chose accorde.

Reste dehors : ce qui ne touche que de l'air jamais atteint et que rien de gardé ne nomme.

**Dans le doute, garder.** Restent toujours : la porte fermée elle-même et son « accès refusé », ce qui se voit
par une vitre, une grille, un conduit, une trappe sans modèle plein, ce qui s'entend à travers un mur
(haut-parleur, machine, ascenseur, slime), les lampes hors du plan, ce qu'une réaction possible ou un objet
gardé nomme, et ce sur quoi repose un objet qui bouge. Un départ ou une caméra posé dans un objet ne ferme rien.

**Non utilisé dans ce lot** (plus prudent) : la taille et les modes de R-01, ses capacités, la batterie, un
code de terminal introuvable. Une pièce derrière un conduit trop étroit reste donc dans l'export.

## 2. Ce que l'auteur voit

- **Exporter** : la liste des pièces et objets laissés de côté, la raison de chacun (« … reste fermée : ce qui
  la commande est hors d'atteinte ou n'est jamais accordé »), les réactions qui ne se déclencheront jamais.
- **Garder**, à côté de chacun : écrit dans le niveau (`settings.exportKeep`), annulable. Pas de fenêtre en plus.
- Le niveau du Lab n'est jamais modifié ; « Exporter le niveau » garde tout.
- **Assembler le jeu** : même calcul, avec les arrivées depuis les autres niveaux ; le compte rendu nomme les pièces.

## 3. Mesures (2026-12-22)

- Calcul : 7 à 15 ms sur Complexe, 0 à 2 ms sur les 60 autres niveaux du catalogue. Un seul niveau du catalogue
  a une partie fermée : la réserve ajoutée à Complexe pour ce lot. Les autres sortent avec les mêmes objets.
- Export de Complexe : 118,1 ko avant le lot ; 106,2 ko sans les points des convoyeurs, que le jeu ne lit pas
  (mesuré avant d'ajouter la réserve). Avec la réserve : 109,9 ko si on la garde, 109,5 ko sinon, soit 3 objets
  et 3 modèles de décor de moins. Le gain dépend de ce que l'auteur a mis derrière des portes fermées.
- Les murs de la réserve restent : l'air de Complexe sort du bâtiment, leur face extérieure compte comme visible.

### Gros niveaux où presque tout sert

Complexe, 1280×720, profil Normal, rendu logiciel, essais alternés (**pas** le PC de greg), sur la version de la
PR 452 (lampe). « Départ seul » : l'étage, la salle rouge et la pièce sombre simulés mais jamais dessinés, donc le
plus grand gain possible.

| | Tout | Départ seul |
|---|---|---|
| Jouable (première image) | 6,7 · 6,3 · 6,6 s | 5,9 · 6,3 · 6,1 s |
| Préparation en arrière-plan finie | 20,7 · 19,2 · 20,5 s | 20,3 · 22,0 · 21,7 s |
| Programmes à compiler avant de jouer | 35 | 31 |
| Premier allumage de la lampe | 2,0 à 2,1 s | 0,6 à 0,9 s |

Une première mesure donnait 17 % de moins (20,0 et 19,6 s contre 16,1 et 16,6 s) : elle allait jusqu'à la fin de la
préparation en arrière-plan, pas jusqu'au moment où l'on peut jouer, et ne se retrouve pas ici.
La cadence ne change pas nettement (6,8 et 5,8 images/s contre 6,6 et 6,4). Lecture du niveau et création du monde :
environ 8 et 10 ms. Outil : `tools/engine-audit/first-frame.mjs`.

## 4. Zones préparées plus tard : essayé, écarté

L'idée était de préparer la zone de départ, puis les autres en arrière-plan. Un essai a retenu l'étage au-dessus de
R-01 jusqu'à la fin de la préparation : jouable en 7,2 et 7,1 s contre 7,8 et 6,9 s, 33 programmes au lieu de 35.
Pas de gain net, pour un risque d'à-coup à chaque porte, ascenseur ou téléportation. Les pièces partagent presque
toutes leurs matériaux : préparer le départ prépare déjà l'essentiel.

Ce qui coûte encore dans un gros niveau, mesuré : le **premier allumage de la lampe**. Cinq programmes échappent à la
préparation (moquette, objets dessinés ensemble, marquages, deux traits BD) ; transmis au lot LAMPE-1 (PR 452).
