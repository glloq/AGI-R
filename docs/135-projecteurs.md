# 135 — Projecteurs d'images et de vidéos (PROJ-1)

Demande de greg (2026-12-21) : « dans les outils medias il faudra aussi une partie pour les projecteurs, image et videos et plusieurs designs ». Lecture retenue : des vidéoprojecteurs posés dans la pièce, qui projettent une image, une petite vidéo ou une animation sur un mur, le sol ou une toile.

## Dans le Lab

**Construire › Outils › Médias › Projecteurs.** Sept appareils et deux toiles, un clic ou un glisser-déposer :

| Où | Appareils |
|---|---|
| Au plafond | Vidéoprojecteur au plafond |
| Sur un meuble ou au sol | Vidéoprojecteur de salle, Mini-projecteur, Projecteur à diapositives, Projecteur à bobines, Rétroprojecteur |
| Au mur | Projecteur mural orienté au sol |
| Toiles | Toile murale déroulée, Toile sur trépied |

Un projecteur posé projette aussitôt une image. Dans l'inspecteur :

- **Image projetée** : le visage d'une IA, une image fixe, une petite vidéo (images qui défilent), une animation en boucle, ou rien. Mêmes réglages que les écrans plats.
- **Projection** : aspect de l'appareil (l'image et les réglages suivent), largeur, inclinaison, « Viser un point dans la vue », format (16:9, 4:3, 1:1, 3:4), faisceau visible ou non, allumage. Une phrase dit où tombe l'image et sa taille réelle.

**Animations en boucle** (`content/screen-clips.ts`, peintes par `rendering/console/clips.ts`) : décompte de film, petit robot qui roule, mire, neige, radar, onde, étoiles, pluie. Elles sont dessinées par le moteur (aucun fichier vidéo) à 8 images par seconde, seulement quand R-01 est à moins de 15 m. Les écrans plats les proposent aussi.

## Où tombe l'image

`runtime/projected-picture.ts` suit l'axe de la lentille jusqu'à la première surface fixe (15 m au plus) :

- mur : l'image est droite ; sol : son haut est du côté opposé à l'appareil ;
- toile : l'image remplit la partie blanche ;
- ailleurs : elle se décale, puis se réduit, pour ne pas toucher le sol, le plafond, les murs voisins ni un meuble posé devant ;
- ce qui bouge (portes, ascenseurs, caisses) est traversé : une image ne reste jamais en l'air.

## Allumage

Toujours allumé par défaut. « Sur commande (Orchestrer) » donne à l'objet le mécanisme `lamp` : il se relie et se programme comme une lampe, rien n'est caché. En édition, l'image est toujours montrée.

## Coût

Une image = un appel de dessin et une texture d'écran ; le faisceau = un appel (4 triangles). Ni lumière ni ombre ajoutées : l'image est lumineuse par elle-même et n'éclaire pas la pièce. Code du rendu et des animations chargé à la demande.

## Limites

- R-01 ne coupe pas le faisceau et ne reçoit pas l'image sur lui.
- L'image est posée à plat sur une surface : pas de pli sur un coin ou un objet.
- Pas de fichier vidéo importé (poids) ; la « petite vidéo » est une suite d'images de la bibliothèque.
- Pas de son : un haut-parleur se pose à côté.
