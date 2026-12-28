# Moteur : contrats et mesures

La vue d'ensemble est dans [architecture](../02-architecture.md). Ici, le détail de quelques systèmes. Les audits et plans de décembre 2026 ont été retirés ([liste](../HISTORIQUE.md)).

| Page | Sujet |
|---|---|
| [11](11-benchmarks.md) | outils de mesure et protocole |
| [12](12-contrat-compilateur-niveau.md) | ce que le moteur déduit d'un niveau |
| [13](13-contrat-ordonnanceur.md) | résolution adaptative |
| [14](14-contrat-ressources.md) | qui possède et libère les ressources graphiques |
| [15](15-reglages-moteur-lab.md) | onglet « Moteur & performances » |
| [18](18-diagnostic-pourquoi.md) | « Pourquoi ? » |
| [19](19-objectifs-de-niveau.md) | objectifs |
| [20](20-projecteur-a-disquette.md) | projecteur à disquette |
| [21](21-profil-graphique-initial.md) | profil graphique du premier lancement |
| [22](22-lampes-fixes-au-sommet.md), [23](23-parite-lumiere-logique-image.md), [24](24-langage-lumineux.md), [25](25-reflets-cibles.md) | lumière et reflets ; à lire avec [docs/170](../170-lumieres-par-piece.md) |
| [28](28-portes-animees.md), [29](29-surveillance-impression.md), [30](30-haut-parleurs.md) | portes, caméra et imprimante, haut-parleurs |
| [31](31-catalogue.md) | données du catalogue |
| [Mode BD](low-resource/08-mode-bd.md) | trait noir et aplats |

`data/` et `low-resource/data/` reçoivent les sorties des bancs (`npm run bench:*`, `tools/engine-audit/`). Elles comparent deux versions sur une même machine et ne qualifient aucun PC.
