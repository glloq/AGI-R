# 133 — Robots mobiles du kit : redessinés, et qui se déplacent (ROBOTS)

Demande de greg (2026-12-21) : se concentrer sur les quatre premiers robots du kit, les rendre plus
propres et utilisables dans le jeu, « et surtout préparer la gestion des déplacements dans l'espace ».
Décision : [ADR 0205](adr/0205-robots-mobiles-sur-trajet.md). Questions réservées : 1740-1759 (aucune posée).

## 1. Les quatre robots (ROBOTS-1)

Une même famille : coque peinte à coins coupés, châssis sombre, visière noire et deux yeux cyan **qui
disent où est l'avant** (+z). Modèles dans `rendering/kit/assets-decor-34.ts` (lot 34, à la demande).

| Robot | Taille (m) | Vitesse proposée | Ce qui bouge |
|---|---|---|---|
| AGV (`agv`) | 0,60 × 0,20 × 0,60 | 0,6 m/s | deux roues motrices, à leur vitesse propre dans les virages |
| Aspirateur (`robot-vacuum`) | 0,34 × 0,09 × 0,34 | 0,3 m/s | tourelle et brosse |
| Quadrupède (`quadruped`) | 0,56 × 0,50 × 0,56 | 0,6 m/s | quatre pattes au trot (cuisse et jambe), corps qui rebondit |
| Drone (`drone`) | 0,56 × 0,16 × 0,56 | 0,8 m/s | quatre hélices, nez qui plonge en avançant |

L'AGV est bas et plat : R-01 y monte d'un petit saut chargé. Les empreintes sont carrées, parce que la
boîte de collision ne tourne pas avec le robot.

## 2. Se déplacer

Un robot suit un **trajet**, le même champ `route` que les plateformes mobiles (docs/73) : rien de
nouveau dans le schéma, rien de caché. Ce qui change pour un robot (`content/mobile-robots.ts`,
`robotClip` de `content/route-clips.ts`) :

- à chaque point il s'arrête, tourne sur place vers le suivant, accélère, roule, freine ;
- « Tout seul », il refait le chemin en sens inverse **de face** ; en circuit, il boucle ;
- « Sur signal » et « R-01 dessus » (AGV seul), il revient en marche arrière ;
- il s'arrête devant R-01 ou un obstacle, et repart ;
- le drone commence par décoller et finit par se poser.

Un trajet compte 12 points au plus (6 avant).

Les roues, pattes et hélices sont posées à partir du chemin réellement fait à l'image
(`rendering/kit/rigs.ts`) : elles suivent aussi une animation d'Animer, et s'arrêtent avec le robot.
Un robot reste un seul objet dessiné, plus son contour.

## 3. Dans le Lab

- Outils › Interactions › Plateformes › Robots (TAPIS-3, docs/168) : Robot chien, Drone, Aspirateur, AGV, AGV porte-palette, Camion autonome.
- Fiche du robot › « Déplacement » : À l'arrêt, Tout seul, Sur signal, R-01 dessus (AGV). Points
  tirés dans la vue (Maj : en hauteur) ou écrits. Un robot qui se déplace ne se pousse plus et ne se
  prend plus.
- Animer › « Trajets : plateformes et robots » ouvre les mêmes réglages.
- La mise en forme de ces fiches (et de celles des plateformes, caméras, écrans de ZIA) n'était
  chargée que par l'ancienne page `/atelier` : elle l'est maintenant dans le Lab (`inspector-sheets.css`).

## 4. Dans Complexe

`parties/99-robots-mobiles.ts`, dans l'accueil : l'aspirateur tourne en rond devant les actionneurs, le
quadrupède patrouille entre le passage vers les portes et la piste d'élan, le drone décolle du coin nord-est et revient se poser, l'AGV attend au
mur sud qu'on monte dessus. (Depuis docs/178 : l'AGV est à l'étage ; le quadrupède et le drone, validés,
jouent sur la carte de test `complexe-valides`. Depuis docs/201, un robot chien qui réagit à R-01 est revenu dans le hall.)

## 5. Limites, suites possibles

- La boîte de collision ne tourne pas. Sur une rampe, le robot penche, sa boîte non ([docs/217](217-robots-qui-contournent.md)).
- Dans un passage étroit, un robot arrêté devant R-01 bloque le chemin tant que R-01 ne recule pas : ne pas
  faire passer un trajet dans le seul accès à une porte.
- Un robot suit ses points. Depuis ROBOTS-2 ([docs/217](217-robots-qui-contournent.md)), il peut contourner ce qui le barre.
  Depuis ROBOTS-3 ([docs/229](229-robots-qui-suivent-et-portent.md)), il peut suivre R-01 ou porter une caisse.
- Suite : un bruit de moteur par robot.
