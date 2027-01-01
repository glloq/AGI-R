# 2027-01-01 — BATTERIE-VIE 2 : 2 % par contact, 5 % par tir

Demande de greg : viser 2 % de batterie par choc avec un ennemi et 5 % par tir laser reçu.

- Valeurs par défaut de tous les slimes, boss de la carte Personnages compris (25 % avant). La fiche garde ses deux curseurs.
- « Sonne R-01 » et « Ultra hard core » feraient maintenant la même chose : un seul choix, « Tire au laser ». Un niveau
  enregistré avec l'ancien choix s'ouvre toujours et tire à 5 %. Une perte réglée à la main reste.
- L'icône de batterie montre chaque coup, même de 1 % : elle lit ce que les coups ont retiré (`RobotBody.blows`), plus
  la baisse de la charge, qu'une action pouvait imiter dans un niveau à petite batterie.

Limite : seul un slime en « Chasseur » blesse au contact.
