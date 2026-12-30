# ADR 0304 — Un robot prend l'ascenseur comme R-01, sans réglage

Date : 29 décembre 2026. Statut : accepté. Lot ROBOTS-4 ([docs/232](../232-robots-qui-changent-d-etage.md)).

## Contexte

Un robot qui suit ou porte (ADR 0301) cherche son chemin sur un seul niveau. À un autre étage, il ne pouvait rien.

## Décision

- Le chemin entre étages est une suite d'ascenseurs, trouvée par une petite recherche au-dessus de celle des slimes : palier accessible, arrêt au bon étage, sortie d'où l'on atteint le but.
- Le robot se sert de l'ascenseur existant : il l'appelle comme un bouton de palier, sans mode ni champ nouveau. R-01 à bord choisit d'abord.
- L'ascenseur emporte les robots conduits qui tiennent en entier dessus, et attend ceux qui sont à cheval.
- Aucune case à cocher. La fiche et Orchestrer disent quel ascenseur il prend, ou pourquoi il n'en prend pas.

## Raisons

- Un réglage de plus par robot ou par ascenseur serait à oublier : poser l'ascenseur suffit.
- Écarté : une recherche de chemin en trois dimensions. Elle coûterait à chaque pas pour quelques ascenseurs par niveau.
- Écarté : les rampes et les marches. Le modèle ne s'incline pas ; il flotterait. (Revu par l'[ADR 0318](0318-robots-sur-les-pentes.md) : il s'incline.)

## Conséquences

Un robot qui suivait R-01 dans un niveau à ascenseur peut maintenant changer d'étage. Pour l'en empêcher : l'ordre « Rester où il est » quand il attend un ascenseur.
