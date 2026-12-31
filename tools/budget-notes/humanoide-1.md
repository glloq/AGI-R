# HUMANOIDE-1 : l'humanoïde aussi animé que le tank (+0,6 ko gz ; +1,7 ko avec la PR 681 que la branche contient)

- Quoi : le choix de la forme et des attentes dans `RobotMood`, l'inclinaison du corps debout, le réglage `settings.robotMoodsStanding` dans le schéma. Le reste de l'écart avec main (1,1 ko) vient des lots de la PR 681.
- Combien : 449,5 ko gz contre 448,9 (tête de la PR 681) et 447,8 (main).
- Pourquoi pas à la demande : les humeurs tournent dans tous les niveaux et le schéma est lu avant tout. Les animations debout elles-mêmes (8 ko) sont déjà à la demande : seuls les niveaux qui permettent l'humanoïde les chargent.
