# 0205 — Robots mobiles : le trajet des plateformes, joué à leur façon

Décision du 21 décembre 2026 (docs/133, lot ROBOTS-1, demande de greg).

Un robot mobile du kit (AGV, aspirateur, quadrupède, drone) se déplace avec le champ `route` des
plateformes mobiles. Le clip que le moteur en tire est propre aux robots : arrêt et demi-tour à chaque
point, accélération, retour de face. Le cap est une piste `transform.rotation` : il ne touche que
l'image, la boîte de collision reste droite, d'où des empreintes carrées. Les pièces mobiles sont
posées par le processeur dans une seule géométrie, à partir du chemin parcouru à l'image.

Écarté : un mécanisme « robot » avec sa propre simulation (nouvel état, logique cachée, doublon de
`route`) ; un objet par roue ou par patte (jusqu'à neuf objets dessinés par robot) ; un squelette (skinning) :
une matière et un contour à part pour quatre modèles ; un modèle GLB par robot (poids du jeu).

Conséquence : un niveau déjà fait où l'un de ces quatre modèles suit un trajet se tourne désormais
vers ses points. L'AGV, le quadrupède et le drone ont changé de taille de référence : un objet déjà posé
garde la sienne, et le modèle y entre sans être étiré.

Revenir en arrière : vider `MOBILE_ROBOTS` rend à ces objets le trajet des plateformes.
