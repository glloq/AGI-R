# PARTICULES-1 : particules sur tout objet (+1,8 ko gz)

- Quoi : le champ `particles` dans le schéma, sa ligne dans `visuals.ts`, son appel dans la vue et la propriété d'animation.
- Combien : 430,1 ko gz contre 428,3 sur main.
- Pourquoi pas à la demande : le schéma valide chaque niveau à la lecture. Le dessin et la table des machines, eux, ne se chargent que pour un niveau qui a des particules.
- Sous la cible de 450 ko.
