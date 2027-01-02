# ETAGES-ESSAI-2 : remonter dans une pièce au sol surélevé depuis une cage

- **Demande** : suite de ETAGES-ESSAI-1 (greg, 2027-01-01, corriger ce qui coince quand on change les hauteurs).
- **Fait** : devant une cage ou un ascenseur, une rampe ou des marches creusées dans le sol surélevé ([256](../256-hauteurs-et-escaliers.md)), jamais par défaut : case « Marches jusqu'à l'ouverture » de la porte, proposée par l'outil Pièces ; bouton d'appel remonté avec ce sol.
- **Limites** : un meuble posé devant la porte n'est pas déplacé.
- **Données** : pas de changement de schéma.
- **Tests** : `tests/etages-essai.test.ts` (ascenseur à 15, 30, 50 cm et 1 m dans les trois formes, cage à 50 cm).
- **À tester en direct** : Pièces, choisir une pièce qui a un ascenseur, « Sol » à 30 cm, cocher « Marches jusqu'à l'ouverture » sur la porte de l'ascenseur, puis entrer et sortir de l'ascenseur.
