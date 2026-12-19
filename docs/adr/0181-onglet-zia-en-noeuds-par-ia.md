# 0181 — Onglet ZIA : une seule logique en nœuds, une IA à la fois

Décision du 18 décembre 2026 (docs/108, demande de greg du 18 décembre, 23 h 34).

L'onglet ZIA n'a plus qu'un modèle : la conversation en nœuds (`room.dialogues`, ADR 0172). Les échanges, les mots-clés, les humeurs, les modèles et les répliques types deviennent des nœuds, des réglages de nœuds ou des conversations, et l'auteur travaille avec une IA choisie (ZIA, Rouge, Bleu, Gris, Roux). Les programmes du terminal (`room.terminals`) quittent l'onglet : le moteur les garde pour les niveaux qui en ont, le Lab ne les édite plus.

Les ids des IA restent ceux des données (`zia`, `noir`, `bleu`, `gris`, `roux`) : seuls les noms affichés changent (`noir` s'affiche « Rouge »). Renommer un id demanderait une migration du schéma (docs/80) sans effet visible.

Chaque bascule se fait par lot (ZIA-NOEUDS-1 à ZIA-NOEUDS-8) sans perdre de données : un échange ou un mot-clé est converti en nœuds avant que sa section disparaisse. Revenir en arrière : remettre les sections retirées dans `ziaSections` (`src/apps/terminal-editor/index.ts`) ; les données n'ont pas changé de forme.
