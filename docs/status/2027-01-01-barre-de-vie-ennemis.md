# 2027-01-01 — VIE-ENNEMIS : une barre de vie sur les ennemis que le laser touche

Demande de greg : une barre de vie sur les ennemis qu'on peut toucher au laser. Détail : docs/238 § 7.

- Rien de nouveau n'est compté : la barre lit les phases, les passages et « Encaisse » que le niveau a déjà. Aucune
  réaction écrite ne change ; les coups reçus étaient déjà dans la sauvegarde.
- Personnages › Combat : une case pour la montrer, une phrase qui dit combien de tirs il faut, et un bouton
  « Vaincu quand elle est vide » pour un ennemi sans fin.
- Chargée avec le laser de R-01 ; un seul appel de dessin pour toute la pièce.
- Carte d'essai : Personnages, arène du boss (4 tirs : 100, 75, 50, 25 %, puis vaincu).

Limites : une fin écrite à la main sans humeur « hors d'action » (l'objet disparaît, par exemple) ne donne que les tirs
d'« Encaisse ». 32 barres à la fois au plus.
