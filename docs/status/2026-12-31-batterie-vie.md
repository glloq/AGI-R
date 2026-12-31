# 2026-12-31 — BATTERIE-VIE : la batterie de R-01 est sa barre de vie

Demande de greg : un laser reçu fait baisser la charge, au lieu de faire perdre la partie en un coup.

- Un tir de slime reçu retire une part d'une batterie pleine, sans compter la forme de R-01 : 10 % (« Sonne R-01 ») ou
  25 % (« Ultra hard core »). À 0 %, la fin de partie de la batterie vide, déjà là. R-01 reste sonné une seconde.
- Fiche du slime : curseur « Batterie perdue par tir reçu », 0 à 100 % (`slime.damage`, optionnel, sans montée de schéma).
  À 100 %, on retrouve la mort en un coup.
- En jeu : l'icône de batterie clignote en rouge et dit ce qui vient d'être perdu (« −25 % ») une seconde et demie.
- Où essayer : carte Personnages, arène du boss (25 % par tir, batterie ajoutée à la carte). Ses canons sont fermés en
  phase 1 : un tir de R-01 (X) les ouvre. Joué dans un navigateur : 100, 75, 50, 25, 0 %, puis l’écran de fin. Complexe est près de son
  plafond d'objets, son slime déjà validé n'y revient pas.
- Un niveau sans batterie : un tir « Ultra hard core » y sonne seulement. Avant, il faisait perdre.

- Un slime chasseur qui touche R-01 (greg, même jour : de la moitié au quart d'un tir) : 40 % de son tir, soit 4 % ou 10 % par contact, curseur « Batterie perdue à chaque contact »
  (`slime.grab`), puis il recule et le laisse une seconde. L'énigme toute prête « Attrapé par un slime », qui faisait
  perdre d'un coup, est retirée ; une réaction déjà écrite par elle dans un niveau garde son effet.

Limites : « Repéré par une caméra » fait toujours perdre d'un coup ; greg le règle dans Orchestrer.
