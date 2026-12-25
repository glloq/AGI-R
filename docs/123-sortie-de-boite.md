# 123 — Sortie de boîte : un bras d'atelier ôte la camisole de R-01 (note 44)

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

## SORTIE-3 : la scène de greg (20 décembre 2026)

greg n'aime pas les animations d'objets entiers (AGV + drone de SORTIE-1, bras du kit penchés de
SORTIE-2, PR 337 fermée) : il veut un robot articulé aux mouvements crédibles. Sa scène : R-01
roule sur un plateau, le plateau le bloque par les chenilles, le lève et le tourne ; un bras à pince
attrape la camisole par le dessus et la tire vers l'arrière, un premier essai raté (le gag : la
seule fois où la camisole se déforme), un second plus fort ; petite pause, il la fait tourner sans
montrer l'intérieur, puis la jette dans un bac. Premier essai fait ici ; greg fera la sienne avec
son propre robot d'assemblage animé.

Nouvelles actions de R-01 (Animer › piste Robot, Orchestrer › action Robot) :

- **« Porté : tourner »** (`{ do: 'carried', heading, seconds, ease, about }`) : R-01 tourne jusqu'au
  cap voulu (par le plus court, d'où qu'il arrive) et sa place tourne autour de `about`, comme sur un
  plateau tournant ; il ne roule pas, l'action ne retient pas le clip. La rotation du plateau est une
  piste « Rotation » (visuelle) de même durée et courbe ; sa levée une piste « Déplacement » (objet
  solide : il porte R-01).
- **« Camisole tirée sans succès »** (`jacket-tug`) : elle s'étire vers l'arrière, marque un temps et
  revient avec un petit rebond (0,9 s).
- **« Camisole prise par une pièce »** (`jacket-take`, `entity`, `part`) : retirée (pince rendue),
  elle suit rigidement la pièce d'un modèle articulé qui la tient, telle qu'elle était à la prise.
- **« Camisole lâchée »** (`jacket-drop`) : elle tombe tout droit (0,6 s) et disparaît.

« Pièce articulée » (`model.part`) accepte maintenant −1 à 1 : une liaison qui tourne des deux
côtés du repos (le bras d'atelier importé, 1 = 100°).

Sur la carte de test `complexe-valides` (`80-sortie-de-boite.ts`, sortie de Complexe par docs/178) : plateau (0,9 ; 5,4) avec sa zone, bras importé
(`agi-r-bras.glb`, échelle 0,5, pied en (0,3 ; 6,1)), bac « Bac de pièces de robot ». Les poses
du bras (base, épaule, coude, poignet) sont calculées une fois contre son fichier pour mettre la
pince sur le haut de la camisole, pince vers le bas ; clip de 15,5 s, deux plans de caméra, sons.
Budget : l'accueil passe à 127 % « PC modeste » (le bras importé ≈ 28 objets) ; greg accepte jusqu'à
200-300 % pour tester (réponse 1521, 2026-12-20).

Limites : pas de mâchoires visibles sur le plateau (le blocage par les chenilles est celui de la
cinématique) ; la camisole ne tourne pas sur elle-même, c'est le bras qui la montre (base et poignet) ;
le cap d'arrivée est fixe (dos au bras), le plateau tourne de 166° (chemin habituel depuis le
nord-est).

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
- Dans le coin sud-ouest de l'accueil, à gauche de la borne d'arcade : les **robots de l'atelier**,
  un AGV jaune et le drone qu'il porte (modèles du kit, non solides).
- Une **zone de présence** devant eux (`zone-atelier`) : R-01 y entre, la réaction « Les robots de
  l'atelier ôtent la camisole de R-01 » (groupe « Sortie de boîte », une fois par partie) joue le
  clip `sortie-de-boite` puis dit « Bras libérés : la pince répond (G). ».
- Le clip (8 s, cinématique qui prend toute la main) : l'AGV sort de son coin, le drone décolle,
  vient au-dessus de R-01 ; à 3,6 s (repère « Camisole retirée ») l'action de R-01 ôte la camisole ;
  le drone remonte puis se repose sur l'AGV qui rentre. Deux plans de caméra (large, serré), R-01
  lève la tête vers le drone puis est soulagé, trois sons.

Pourquoi la camisole est dans le clip et pas dans la réaction : les actions de R-01 qui prennent du
temps (aller à un point, s'orienter) retiennent le clip ; une attente de la réaction (« attendre
3,6 s ») partait alors en avance sur l'image. Dans le clip, l'action tombe toujours au moment du
drone. Le clip ne déplace plus R-01 : une première version le faisait rouler jusqu'à sa place, mais
l'action « aller à » échouait en tank levé (le robot oscillait), la zone l'arrête déjà au bon endroit.

## Budget « PC modeste »

L'accueil était à 100 % des objets dessinés. La camisole (1 objet sur R-01, compté dans toutes les
salles), l'AGV et le drone l'auraient porté à 108 %. Gagné pour rester à 100 % :

- **Capsule qui ne s'ouvre que par l'avant** : sa coque et son couvercle ne bougent jamais
  (`capsulePose`), ils sont dessinés en un seul objet, et ses vérins et biellettes (jamais visibles)
  ne sont plus créés : 5 objets de moins (capsule-visual.ts).
- **Zone plutôt que bouton** pour appeler les robots : une zone ne dessine rien.
- **Étage de ZIA** : il passait à 101 % avec la camisole. Le cône posé sur la plateforme mobile est
  retiré (question 1520 à greg ; le transport d'un objet par la plateforme reste vérifié sur
  l'ancienne carte, tests/complexe-v1.test.ts).

## Limites

- Les robots de l'atelier sont des modèles du kit animés par déplacement : pas d'hélices qui
  tournent ni de bras qui saisissent (le rigging des mains de R-01 n'est pas fait, note 52).
- La camisole s'envole d'elle-même vers le haut ; elle n'est pas portée par le drone (ce serait un
  objet de plus à dessiner pendant la scène).
- Le drone vise le milieu de la zone : R-01 arrêté au bord de la zone le voit à 20-25 cm de côté.
