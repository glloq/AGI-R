# 157 — Exporter seulement ce que le joueur atteint (lot PORTEE-1)

Demande de greg (2026-12-22) : le joueur ne charge et ne consomme que ce qu'il peut utiliser. Un conduit ou
une porte qui attend une autorisation que le niveau ne donne jamais, une pièce qu'on ne peut pas ouvrir :
l'export suit cette logique et ne « compile » que le nécessaire. Décision : ADR 0229.

## 1. Le calcul (`src/content/level-reach.ts`, `sealed-air.ts`)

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

Complexe, 1280×720, profil Normal, rendu logiciel (deux essais alternés, **pas** le PC de greg). « Départ seul » :
l'étage, la salle rouge et la pièce sombre simulés mais pas dessinés.

| | Tout | Départ seul |
|---|---|---|
| Prêt à jouer | 20,0 et 19,6 s | 16,1 et 16,6 s (−17 %) |
| Triangles, dernière image du tour | 32 400 et 29 200 | 14 000 et 13 600 (−55 %) |
| Appels de dessin par image | 50 et 44,5 | 41,4 et 41,2 (−12 %) |
| Images par seconde | 6,8 et 5,8 | 6,6 et 6,4 (pas de différence nette) |

Lecture du niveau et création du monde : environ 8 et 10 ms. Le coût d'un gros niveau est donc la préparation
du dessin au chargement, pas ses données ni la cadence une fois en jeu.

## 4. Suite proposée

- **PORTEE-2, zones préparées à temps** : ne préparer que la zone du départ avant de jouer, puis les autres en
  arrière-plan, la plus proche d'abord, et toujours avant que la porte s'ouvre. Gain attendu : au plus les 17 %
  ci-dessus. Risque à traiter : une saccade si une porte s'ouvre avant la fin.
- Ne pas dessiner les zones derrière une porte fermée : moins de triangles, mais pas de cadence en plus mesurée ici.
