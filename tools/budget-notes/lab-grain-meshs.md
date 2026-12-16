# Grain des matières (Meshs / Construire)

Base `01f203bd`, mesurée à **447,9 ko gzip** pour le jeu sans Neural Boot ; le lot
ajoute environ **2,5 ko**, pour **450,4 ko gzip** lors du premier build complet.
Le Neural Boot reste à **25,7 ko gzip**. Cible ~450 ko, plafond inchangé à 500 ko.

Ce delta couvre le schéma des réglages et le raccord de rendu pour les surfaces et
modèles sauvegardés. La génération n'a lieu qu'à la première utilisation d'une
famille, mais le raccord est accessible dès la construction de la vue afin que le
premier rendu d’un niveau puisse afficher la matière sans échange asynchrone de
shader ni fichier de texture. Aucun atelier Meshs ni image de grain n’est ajouté
aux ressources initiales du joueur. Les quatre textures de données sont calculées
à la demande et mutualisées par vue ; les effets non activés n'ajoutent pas de
lecture au fragment.
