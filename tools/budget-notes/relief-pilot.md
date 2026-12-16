# Pilote relief des sols, décembre 2026

Opt-in par `?relief-pilot=1` dans le Lab ou la vue joueur. Le carrelage et la tôle à pastilles non émissifs exploitent le réglage de profondeur déjà disponible dans « Régler… → Relief ». Laisser le réglage à zéro ou omettre le paramètre URL restitue le chemin actuel. Il s’agit d’un A/B, pas d’un réglage exporté.

Le prototype standalone illustre une texture 64² avec pentes prétraitées. Le pilote moteur teste une alternative plus légère pour préserver le motif et les UV exacts : mesurer le gradient de la couleur du motif déjà échantillonnée (sans modifier la couleur, le grain, les plans, ni les images-indices). Une lecture logique du motif, aucune texture, géométrie ou passe supplémentaire. Un grain activé par l’auteur garde sa lecture séparée. Le shader ajoute des dérivées et la correction de normale ; aucun gain en ms n’est affirmé sans mesure sur GPU matériel. Certains motifs peints peuvent donner un faux relief, raison pour laquelle le pilote ne couvre que deux matières.

A/B : à résolution fixe, carrelage puis tôle, relief 0 puis 40–70 %, au début et en lumière rasante. Vérifier la lisibilité des joints, des pastilles et des indices ; mesurer le temps GPU/P95 en Éco sur PC modeste avant toute activation par défaut.
