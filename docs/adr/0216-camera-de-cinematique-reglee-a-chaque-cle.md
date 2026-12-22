# 0216 — La caméra d'une cinématique est réglée à chaque clé

Décision du 22 décembre 2026 (docs/144, lot CAMERA-1).

Une clé de la piste « Caméra » peut porter sa propre vue (`view`) : la place, ce qui est visé (`follow`, `pin`), ce qui porte la caméra (`ride`), l'objectif. Avant, bouger une caméra demandait une caméra virtuelle par position, dans une limite de 16 par salle. Une caméra de la salle reste citée par la clé : elle prête sa place quand la clé n'a pas de vue, et la déplacer à une clé ne la change pas.

Entre deux clés, la visée est mélangée en direction (cap, hauteur, distance) depuis la place actuelle de la caméra, pas entre deux points : une cible commune ne quitte pas le centre. Cela change aussi, légèrement, les cinématiques existantes entre deux cibles différentes ; leurs clés donnent la même image.

Le passage `flow` est une cubique à pentes bornées : elle ne dépasse pas une clé tenue. Il devient le défaut des nouvelles pistes ; les pistes enregistrées gardent le leur.

Dans l'éditeur, la caméra suit la règle de pose des objets : une pose attend « Poser une clé », sauf « Auto ». Le petit aperçu est un second rendu de la scène, dessiné seulement avec les images déjà dues, jamais en jeu.

Écarté : une piste de clés par axe (six courbes à tenir ensemble pour un seul geste) ; des quaternions enregistrés (illisibles, et perdus dès qu'une cible bouge).
