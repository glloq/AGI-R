# 0195 — La camisole du stagiaire s'ôte par une action de R-01

Décision du 20 décembre 2026 (docs/123, lot SORTIE-1, note 44 de greg).

La camisole du R-01 stagiaire (ROBOT-3b) devient un état du monde (`World.straitjacket`), parti du
réglage du niveau (`settings.trainee`) et changé par une **action de R-01** `straitjacket`, la même
dans une piste « Robot » d'un clip d'Animer et dans une action « Robot » d'une réaction
d'Orchestrer. Les capacités relisent leurs sources quand elle change (la pince suit). Champ
facultatif : pas de montée de schéma.

Pour une cinématique, l'action va **dans le clip**, à l'instant de l'image (un drone qui l'ôte) ;
la réaction d'Orchestrer joue le clip et attend sa fin. Une attente chronométrée dans la réaction
partirait en avance dès qu'une action de R-01 retient le clip.

Écarté : une action de réaction seule (« Retirer la camisole ») sans équivalent dans Animer (la
camisole ne tomberait pas au bon moment de l'image) ; un nouveau mécanisme d'objet « atelier » qui
ôterait la camisole (logique cachée dans un objet, contre la règle « tout dans Orchestrer ») ; une
capacité « bras » de plus (la pince existe déjà et dit la même chose au joueur).

Revenir en arrière : retirer l'action de `robotShapes` ; un niveau qui l'emploie redevient invalide,
aucun niveau publié ne l'emploie hors Complexe.
