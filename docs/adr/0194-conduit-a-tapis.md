# 0194 — Conduit à tapis : des convoyeurs existants, virage relevé en rampes

Décision du 20 décembre 2026 (docs/122, lot TAPIS-37, note 37 de greg).

Un conduit porte un tapis par un champ facultatif `ducts[].belt` (vitesse signée, m/s ; pas de
migration). Le plan le construit avec ce que le moteur sait déjà faire :

- un convoyeur fin par plat de côté, la rampe ou les marches de chaque pente transformées en
  convoyeur (comme les tapis en pente de PF-6 et l'escalier roulant d'ES-5) ;
- au coin, les deux convoyeurs se recouvrent (méthode des tapis par tronçons, PF-6) ;
- le « virage relevé » = deux rampes non solides du kit sur la moitié extérieure du coin.

Écarté : un vrai virage courbe (maillage ou cisaillement en quart de cercle), un convoyeur courbe
dans le moteur : plus de code moteur et de poids pour un effet que les rampes donnent déjà.

Complément TAPIS-37b (même jour) : le cap de R-01 suit le changement de sens de ce qui le porte
(somme des tapis de l'image), limité à moins de 120° par image pour ne jamais le retourner.

Revenir en arrière : retirer `belt` d'un conduit ; rien d'autre n'est stocké.
