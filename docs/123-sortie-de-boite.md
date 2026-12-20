# 123 — Sortie de boîte : d'autres robots ôtent la camisole de R-01 (note 44)

Lot SORTIE-1, 20 décembre 2026. Note 44 du plan global de greg : « retirer la boîte en jeu par une
cinématique avec d'autres robots ». La boîte des notes 43 et 44 est devenue la camisole TRAINEE du
R-01 stagiaire (ROBOT-3b, PR 307). Ce lot rend la camisole amovible en jeu et montre la scène dans
Complexe, en enchaînant un clip d'« Animer » et une réaction d'« Orchestrer ».

## Ce que l'auteur a de nouveau

- **Une action de R-01 : « Camisole du stagiaire »** (`{ do: 'straitjacket', on: false | true }`),
  dans les deux ateliers qui font agir R-01 :
  - dans **Animer**, sur une piste « Robot » d'un clip : *Retirée (bras libres)* ou *Remise*, à
    l'instant voulu de la cinématique (elle ne retient jamais le clip) ;
  - dans **Orchestrer**, comme action « Robot R-01 › Camisole du stagiaire » d'une réaction
    (« La camisole de R-01 est retirée (bras et pince rendus) »).
- Retirée, la camisole **s'envole** de R-01 (0,9 s : elle monte, tourne d'un quart de tour et
  rétrécit), ses bras réapparaissent et la **pince** suit le réglage du niveau (« dès le début » :
  elle entre dans la barre des capacités). Remise, la pince est refusée de nouveau.
- Sans effet sur un R-01 qui n'est pas stagiaire (Réglages du robot).

## Données

- Champ facultatif ajouté à l'union des actions de R-01 (`robotShapes`, schéma d'animation) : un
  ancien niveau reste valide, **pas de montée de schéma ni de migration** (règle de PR 119).
- Sauvegarde de partie : `straitjacket` facultatif dans l'instantané du monde, écrit seulement
  quand l'état diffère du départ du niveau (`settings.trainee`).
- Le monde est seul maître de la camisole (`World.straitjacket`) ; les capacités relisent leurs
  sources (`RobotCapabilities.setSources`) : une capacité que les nouvelles sources offrent devient
  connue, comme au départ.

## Dans Complexe (la carte crash test)

`src/content/maps/complexe/parties/80-sortie-de-boite.ts` :

- R-01 démarre **stagiaire** (camisole), la pince réglée « dès le début » (refusée tant que la
  camisole est là).
- Dans le coin sud-ouest de l'accueil, à gauche de la borne d'arcade : le **poste de déballage**,
  deux **bras d'atelier** (modèle `robot-arm` du kit, non solides), un de chaque côté, leurs pieds à
  60 cm du poste (SORTIE-2, greg 2026-12-20 : « un ou deux robots industriels », déclenché par le
  joueur à une étape choisie).
- Une **zone de présence** entre eux (`zone-atelier`) : R-01 y entre (c'est l'étape du joueur), la
  réaction « Les bras de l'atelier ôtent la camisole de R-01 » (groupe « Sortie de boîte », une
  fois par partie) joue le clip `sortie-de-boite` puis dit « Bras libérés : la pince répond (G). ».
- Le clip (8 s, cinématique qui prend toute la main) : les deux bras se penchent de 30° sur R-01
  (rotation autour de leur pied, une piste « Rotation » par bras, pivot au pied) ; à 3,6 s (repère
  « Camisole retirée ») l'action de R-01 ôte la camisole pendant que les bras remontent (12° au-delà
  du repos), puis ils reviennent. Deux plans de caméra (large, serré), R-01 lève la tête puis est
  soulagé, trois sons.
- Première version (SORTIE-1, PR 336) : un AGV et un drone. Remplacés par les bras en SORTIE-2.

Pourquoi la camisole est dans le clip et pas dans la réaction : les actions de R-01 qui prennent du
temps (aller à un point, s'orienter) retiennent le clip ; une attente de la réaction (« attendre
3,6 s ») partait alors en avance sur l'image. Dans le clip, l'action tombe toujours au moment du
bras. Le clip ne déplace plus R-01 : une première version le faisait rouler jusqu'à sa place, mais
l'action « aller à » échouait en tank levé (le robot oscillait), la zone l'arrête déjà au bon endroit.

## Budget « PC modeste »

L'accueil était à 100 % des objets dessinés. La camisole (1 objet sur R-01, compté dans toutes les
salles), l'AGV et le drone l'auraient porté à 108 %. Gagné pour rester à 100 % :

- **Capsule qui ne s'ouvre que par l'avant** : sa coque et son couvercle ne bougent jamais
  (`capsulePose`), ils sont dessinés en un seul objet, et ses vérins et biellettes (jamais visibles)
  ne sont plus créés : 5 objets de moins (capsule-visual.ts).
- **Zone plutôt que bouton** pour appeler les robots : une zone ne dessine rien.
- **Bras du kit plutôt que bras articulé** : le bras articulé de Meshs (GLB importé, une pièce par
  liaison et par matière) coûte ≈ 28 objets à lui seul (mesuré : 152 % avec deux bras). Le bras du
  kit est un seul objet ; deux bras animés coûtent autant que l'AGV et le drone (accueil à 100 %).
- **Étage de ZIA** : il passait à 101 % avec la camisole. Le cône posé sur la plateforme mobile est
  retiré (question 1520 à greg ; le transport d'un objet par la plateforme reste vérifié sur
  l'ancienne carte, tests/complexe-v1.test.ts).

## Limites

- Les bras sont d'une pièce : ils se penchent d'un bloc, coude et pince ne plient pas. Un bras
  articulé léger (une seule géométrie à os, un objet) serait un lot à part.
- La camisole s'envole d'elle-même vers le haut ; elle n'est pas portée par les pinces (ce serait
  un objet de plus à dessiner pendant la scène).
- Les bras visent le milieu de la zone : R-01 arrêté au bord de la zone est 20-25 cm à côté.
