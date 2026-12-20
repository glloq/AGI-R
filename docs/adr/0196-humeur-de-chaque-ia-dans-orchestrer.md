# 0196 — Orchestrer lit et attend l'humeur de chaque IA

Décision du 20 décembre 2026 (docs/124, lot ORCH-IA).

Les conditions et déclencheurs d'Orchestrer nomment l'IA dont ils lisent l'humeur par un champ
facultatif `who` (ids de `content/ai-cast.ts`, absent = ZIA), sur le terme existant `ziaMood` et sur
un nouveau déclencheur `mood-becomes`. Une seule lecture : `TermReader.ziaMood(who?)`, branchée sur
`ZiaRuntime.moodOf`. L'action « ZIA écrit » garde son `do: 'zia'` et son champ `who` (IA-3) ; seule
son interface change (« Une IA écrit », « Qui parle » en premier).

Écarté : cinq termes ou cinq actions distincts (un par IA) — cinq fois les mêmes champs, et un niveau
ne pourrait pas changer d'IA sans tout refaire ; un déclencheur « l'humeur change » sans valeur
(l'auteur devrait toujours ajouter une condition) ; des humeurs comme mémoires du niveau (logique
cachée en double de celle du runtime ZIA).

Revenir en arrière : retirer `who` du terme et le déclencheur ; un niveau qui les emploie devient
invalide, d'où une migration à écrire dans ce cas.
