# ETAGES-ESSAI-1 : un niveau de quatre étages construit, modifié et joué

- **Demande** (greg, 2027-01-01) : construire dans le Lab un niveau à 3 ou 4 étages avec escaliers, cages, ascenseur et cagibi, changer les hauteurs, le jouer avec R-01 et corriger ce qui coince.
- **Méthode** : niveau construit à la souris ; R-01 monte et redescend chaque escalier, cage et ascenseur après chaque changement (hauteurs, tailles, murs, étage d'arrivée), plus des suites de changements tirées au hasard.
- **Corrigé** :
  - ascenseur jusqu'à l'étage 3 : niveau invalide (identifiants en double), et course limitée à 10 m (100 m maintenant) ;
  - étage réglé un peu plus bas que ses pièces : rebord en haut de l'escalier ;
  - pièce déplacée ou mur bougé : escaliers laissés sur place ou traversés par le mur, cages et ascenseur laissés derrière ([256](../256-hauteurs-et-escaliers.md)) ;
  - outil Pièces : valeur refusée qui restait affichée, libellé « Escalier à poser » caché, tailles d'ascenseur fausses, « Escalier escalier-13 » dans les messages ;
  - sol surélevé : l'outil prévient que R-01 ne peut pas remonter depuis une cage.
- **Limites** : un escalier droit déplacé par une hauteur ne revient pas exactement à sa place ; trois longs escaliers dans une pièce de 6 m se gênent.
- **Données** : pas de changement de schéma.
- **Tests** : `tests/etages-essai.test.ts`.
- **À tester en direct** : ascenseur jusqu'au dernier étage d'un niveau à quatre ; changer la largeur d'une pièce à escalier ; déplacer une pièce qui a un ascenseur.
