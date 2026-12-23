# 0237 — Un seul système de tir laser, dont l'effet s'écrit dans Orchestrer

Décision du 23 décembre 2026 (docs/165).

Le tir de R-01 et les futurs canons du slime passent par la même entrée du monde, `shootLaser`, et par le tracé de l'optique qui existe déjà. Un tir s'arrête, se reflète ou se colore comme un rayon du niveau.

Un tir n'a pas d'effet caché. Il allume les récepteurs et déclenche « *objet* reçoit un tir laser » ; le reste est écrit par l'auteur.

« Tir laser » est une capacité comme les autres (ADR 0087), absente par défaut. Pas de montée de schéma.

Écarté : un projectile simulé (coût par pas, tir manqué quand la machine ralentit), et des points de vie communs à tous les objets.
