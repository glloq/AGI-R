# 177 — Passe sur les équipements industriels

Demande de greg (2026-12-24) : tout adapter au jeu en gardant le low poly, avec les emplacements d'armoire, les câbles, les tuyaux et la logique de tapis d'une ligne, plutôt spectaculaire comme la broyeuse ; et un appel de pièce de type SMEMA avec un vérin stoppeur. Suite de [docs/172](172-options-des-machines.md). Décision : [ADR 0249](adr/0249-appel-de-piece-par-le-verin.md).

## Recensement

Les 35 équipements de « Ligne de production » et « Palettes » ont été regardés de face et de dos, avec une armoire et tous leurs points.

- **Bon partout** : dos plat pour l'armoire, points d'usage posés avec la machine, bande du tapis à 50 cm, allure low poly.
- **Refait** : la « Butée de retenue », une simple plaque sous un cadre, devient le vérin stoppeur.
- **À faire ensuite** : les arrivées de tapis. Seul le broyeur est nourri par le dessus.

## Vérin stoppeur et appel de pièce (lot 40)

Sur une vraie ligne, chaque machine dit à celle d'avant qu'elle est prête (SMEMA). Ici, le vérin porte cette règle :

1. il retient la pièce qui arrive, plaque baissée, voyant rouge ;
2. la machine servie est **prête** quand elle marche, qu'elle est vide et que la pièce déjà envoyée y est arrivée ;
3. il s'ouvre, voyant vert, laisse passer **une seule** pièce et se referme derrière elle.

| Où | Quoi |
| --- | --- |
| Fiche d'une machine, « Ajouter à cette machine » | « + Vérin stoppeur » le pose sur le tapis d'arrivée et le règle ; le même bouton le retire |
| Outils, Industrie | Posé sur un tapis, il sert la machine suivante |
| Sa fiche | « Laisse passer » : une pièce après la durée, ou quand telle machine est prête |
| Orchestrer | Sa phrase, et l'étape « Vérin stoppeur » dans la ligne |
| Animer | Son cycle, avec l'attente de l'appel |

- Champ facultatif `feeds` de `part-station` (la machine servie) ; absent, il espace les pièces comme avant. Sans montée de schéma.
- Son entrée « marche » le ferme, sa sortie est active tant qu'une pièce attend.
- Il sert aussi une machine à entrée par le dessus, un tunnel (une pièce à la fois dedans) ou un autre vérin.
- Machine supprimée : il ne fait plus qu'espacer les pièces. Copié seul, il n'en sert plus aucune.
- Coût : une comparaison par pas et par vérin, un appel de dessin ; rien pour un niveau qui n'en a pas.

Exemples : la soudure de l'atelier des cubes (il remplace une zone et deux blocs logiques), la presse et la peinture de l'Usine.

## Limite

Il s'installe sur un tapis droit et plat, avec 60 cm libres avant la machine.
