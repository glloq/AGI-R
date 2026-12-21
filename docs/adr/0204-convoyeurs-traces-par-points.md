# 0204 — Convoyeurs tracés par points : une donnée d'édition, des convoyeurs ordinaires

Décision du 21 décembre 2026 (docs/132, lots CONVOYEURS-1 et 2, demande de greg).

Une ligne de convoyeurs tracée par points est rangée dans le champ facultatif `room.conveyorLines`
(ses points, sa largeur, sa vitesse, son habillage). Le Lab en tire un convoyeur ordinaire par côté
(`<id>-1`, `<id>-2`…, `content/conveyor-line.ts`), refait à chaque modification en gardant les
identifiants, ce qui garde les liens et réactions d'« Orchestrer ». Le moteur ne connaît pas les
lignes. L'aspect (pieds, pente, habillage, côtés ouverts aux virages) passe par trois champs
facultatifs du mécanisme `conveyor` (`legs`, `sides`, `sidesOpen`), lus seulement par le modèle
`conveyor` du kit. Seul changement du moteur : une caisse portée franchit une marche de 2 cm entre
deux tronçons, et une pente qui est un convoyeur porte toute caisse.

Écarté : un nouveau mécanisme « ligne de convoyeurs » (logique cachée, nouvel état dans la
simulation) ; des tronçons enchaînés par `parent` comme les tapis de Plateformes (le parent déplace
ses enfants, et les points ne se relisent pas des boîtes) ; les lignes dans le plan d'étage comme les
conduits (elles vivent dans les pièces et ne touchent ni murs ni portes) ; des modèles du kit par
habillage (quatre objets de plus pour un même convoyeur).

Revenir en arrière : retirer `conveyorLines` laisse les convoyeurs déjà posés tels quels ; sans
`legs`, `sides` et `sidesOpen`, le modèle `conveyor` dessine le convoyeur de TAPIS-1.
