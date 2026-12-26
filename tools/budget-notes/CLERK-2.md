# CLERK-1 et CLERK-2 (docs/197)

**+2,4 ko gz** au chargement initial du jeu, mesurés par la CI contre main 50bc124.

- **Quoi** : le mécanisme `clerk` et ses réactions dans le schéma du niveau, ses branchements dans le monde, les noms et courses de ses 22 articulations, la liste de ses 17 gestes.
- **Pourquoi pas à la demande** : le schéma valide tout niveau avant d'en charger les parties ; il doit connaître les articulations, les gestes et les moments d'un guichet pour accepter ou refuser le fichier.
- **À la demande** : le déroulé du guichet (`runtime/clerks.ts`), le modèle, la cinématique et les poses des gestes (lot de décor 40), seulement dans un niveau qui a un guichet ; la fiche et les outils d'Animer, seulement dans le Lab.
