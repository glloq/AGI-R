# 0209 — Conduits : tirer une face plutôt qu'un outil de plus

Décision du 22 décembre 2026 (docs/137, lot EXTRUDE-1).

Allonger un conduit ou y brancher un autre conduit se fait en **tirant une face** dans la vue 3D :
l'ouverture d'un bout, ou un côté plat. Aucun mode ni bouton de plus : survoler allume la face,
appuyer puis tirer pose le tronçon, appuyer et lâcher garde le clic d'avant.

Le geste ne crée pas de nouvelle donnée. Un bout tiré passe par `extendDuct`, un côté tiré par le
tracé raccordé de CONDUITS-4 (`joinPoints`) : un nouveau conduit dont le bout est sur la ligne du
milieu du côté, que `junctionAt` reconnaît comme embranchement (mur ouvert, coques raccordées).
Le schéma, le plan 2D et le moteur ne changent pas.

Les faces sont calculées sur le tracé du conduit (plans de l'ouverture et des parois), pas sur ses
entités : une ouverture n'a pas de surface à toucher, et la coque est faite de morceaux fusionnés.

Écarté :
- une branche verticale tirée du dessus ou du dessous : un conduit ne monte pas à la verticale ;
- une branche qui suit la souris en tournant : un tronçon droit à la fois, prolongé ensuite par son bout.
