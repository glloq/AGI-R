# 134 — Meubles paramétriques de l'outil Déco (lots MEUBLES)

Demande de greg (2026-12-21, 22 h 40) : il faut plus de meubles, et ils doivent être paramétriques, posés depuis les outils. Ordre retenu : 1) étagères et rayonnages (MEUBLES-1) ; puis 2) tables, bureaux et établis ; 3) armoires et casiers ; 4) pupitres de contrôle et baies techniques ; 5) comptoirs et plans de travail.

## Principe
- Un meuble paramétrique est une **forme** de la bibliothèque (`geometry/primitives.ts`, famille `furniture`), comme la plateforme : ses réglages sont des nombres de `form.params`, réglés dans l'inspecteur (section « Forme »), et le modèle est construit au chargement de la salle à partir de boîtes peintes (un mesh, un appel de dessin). Le jeu ne charge son constructeur qu'à la demande : le poids du jeu ne change pas (436,6 ko gz avant et après).
- Sa **garniture** (outil Déco › Garniture, docs/status/2026-12-21-deco-garniture.md) dépend de ses réglages : `Dressing.base = 'form:<forme>'`, et les objets sont calculés pour sa taille et ses paramètres (`items(size, params)`). Quand on lâche un curseur, la forme change et la garniture est refaite dans le même pas d'annulation, en gardant l'arrangement et le style (Rangée, Clairsemée, En désordre).
- Plafond pour les PC modestes : 11 objets au plus par meuble (`SHELVING_MAX_ITEMS`), quelle que soit sa taille.

## MEUBLES-1 : l'étagère réglable (fait)
- Forme `shelving` (`geometry/shelving.ts`) : largeur (jusqu'à 3 m), hauteur (jusqu'à 3 m), profondeur (jusqu'à 1,2 m), 2 à 8 tablettes, fond fermé ou ouvert, côtés fermés ou ouverts, 4 styles (métal gris, rayonnage lourd bleu et orange, bois, métal noir). La lisse sous chaque tablette prend la couleur d'accent du style. Côté mur : −z.
- Garniture `dressed-shelving` (outil Déco › Garniture › Stockage, en premier), avec 5 arrangements : Cartons, Bacs de pièces, Caisses et bidons, Atelier, Archives. Sur chaque tablette, il y a autant d'objets que la largeur en permet, réduits à la hauteur libre et à la profondeur. Une étagère basse (1,3 m au plus) se garnit aussi sur le dessus.
- Complexe : l'étagère de la pièce sombre est une étagère réglable (rayonnage lourd, fond fermé, 3 tablettes, cartons et archives) ; la carte compte 204 objets, sous son plafond de 205.

## Pistes pour la suite
- Remplacer peu à peu les étagères fixes du kit par l'étagère réglable dans les niveaux (en gardant leurs ids).
- Remplacer le curseur numérique « Style » par des boutons en images, comme pour la plateforme.
