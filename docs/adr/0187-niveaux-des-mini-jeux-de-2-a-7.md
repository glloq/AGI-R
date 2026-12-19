# 0187 — Mini-jeux : six niveaux (taille 2 à 7), niveau interne de −1 à 4

Décision du 19 décembre 2026 (docs/115, demande de greg du 19 décembre, 20 h 47).

`grid.size` d'un écran de mini-jeu passe de 3-6 à **2-7**. Les jeux d'arcade reçoivent
`levelOf(size)` = −1 (Découverte) à 4 (Maître) ; 0 reste Facile et 3 Expert, si bien que tout écran
déjà enregistré joue exactement le même jeu. Les grilles vont de 2 × 2 à 7 × 7.

Pas de montée de schéma : l'intervalle est élargi, aucun ancien document ne devient invalide
(règle docs/80). Un document avec une taille 2 ou 7 n'est pas lu par une version antérieure, comme
tout nouveau réglage.

Écarté : renuméroter les niveaux de 0 à 5 (tous les jeux auraient changé de difficulté pour les
écrans existants) ; huit niveaux (les grilles 8 × 8 deviennent pénibles au doigt et le Taquin
interminable).

Revenir en arrière : remettre `MINI_GAME_SIZES` à 3-6 ; les écrans de taille 2 ou 7 devraient alors
être ramenés à 3 ou 6 par une migration.
