# 165 — Le tir laser de R-01

Demande de greg (2026-12-23) : un rectangle sur le côté de la tête se déplace et laisse place à un laser qui vise le centre de la vue, en 1re et en 3e personne, avec un bouton de tir en plus.

## 1. En jeu

- **PC** : `X` maintenu sort le laser et montre un viseur au centre de l'image, `X` lâché tire. Un appui bref tire dès que la trappe est ouverte (0,3 s). En vue robot, un clic tire aussi.
- **Téléphone** : bouton « Tir », même geste (maintenu : viser, lâché : tirer).
- La trappe reste ouverte 4 s après un tir, puis se referme. Une demi-seconde entre deux tirs.
- **3e personne** : la caméra monte un peu pendant la visée, pour que la tête de R-01 ne cache pas le centre de l'image. Le tir part de la tête et va vers le point visé ; si un obstacle est plus près, il s'arrête dessus. Une cible dans le dos de R-01 ne part pas, et le jeu le dit.
- Le tir suit les règles de l'optique du niveau : miroirs, vitres, filtres. Il allume un récepteur une demi-seconde, ou pour de bon si l'auteur l'a coché (« Reste allumé après un tir laser », déjà coché sur la « Cible laser » des Actionneurs).

## 2. Pour l'auteur

- **Capacité « Tir laser »** dans les réglages du robot : au départ, sur une disquette, ou absente. Absente par défaut : aucun niveau existant ne change.
- **Orchestrer** : « Quand *objet* reçoit un tir laser », pour tout objet, et pour les récepteurs leur état allumé habituel. Aucun effet n'est caché : un tir ne détruit et ne pousse rien par lui-même.
- **Sons** : le tir est un son du robot, à changer dans l'onglet Sons.
- Touches, bouton et aide n'apparaissent que si le niveau donne la capacité. Les scores comptent les tirs.

## 3. Pour le moteur

`src/runtime/laser.ts` porte tous les tirs, quel que soit le tireur : `world.shootLaser({ shooter, from, direction })`. Les canons du slime passeront par là. La simulation avance par pas fixes, la partie rejouée et la sauvegarde donnent les mêmes tirs.

`src/rendering/laser-show.ts` dessine la trappe et les rayons, `src/apps/laser-control.ts` le viseur et la détente. Les trois se chargent avec le premier niveau qui a un laser.

## 4. Limites

- Pas de dégâts ni de points de vie : l'effet est celui que l'auteur écrit dans Orchestrer.
- Vérifié dans Chromium, téléphone simulé ; pas sur un vrai téléphone ni sur le vieux PC.
