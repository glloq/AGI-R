# 201 · Le robot chien, animé comme CLERK (CHIEN-1)

Demande de greg (2026-12-27) : animer le quadrupède du kit comme CLERK, avec des curseurs dans Animer, des gestes, des réactions à R-01, et sa marche gardée. Décision : ADR 0273. Le trajet reste celui de `docs/133`.

## 1. Ses articulations

Dans Animer, le robot chien choisi montre 16 curseurs, sans copie dans Meshs :

| Groupe | Curseurs |
|---|---|
| Corps | monte, se cabre, penche, tourne |
| Tête | tourne, se lève, penche |
| Antenne | remue |
| Quatre pattes | cuisse et genou de chacune |

- **Les pattes restent au sol** quand le corps bouge : elles cherchent leur appui toutes seules. Une patte prise par une animation ne le cherche plus.
- **Ce qu'une animation ne touche pas continue** : on peut ne tourner que la tête pendant qu'il marche.
- La gauche et la droite sont celles du robot, pas de l'écran.
- La tête et l'antenne sont maintenant des pièces séparées, dans le kit comme dans une copie faite dans Meshs.

## 2. Ses gestes

Treize gestes tout faits : s'asseoir, se coucher, dormir, donner la patte, s'étirer, sauter de joie, danser, renifler, s'ébrouer, approuver, refuser, chercher du regard, remuer l'antenne.

- Dans Animer, un geste se pose en clés ordinaires, à changer une à une.
- Un geste qui demande ses pattes l'arrête sur son trajet, puis il repart. Un geste de la tête ou de l'antenne se fait en marchant.
- Demandé plus longtemps, il tient sa pose et se relève à temps ; danser et dormir reprennent en boucle.

## 3. Avec R-01

Fiche du robot chien, section « Avec R-01 » :

- **Réagit à R-01**, coché sur un robot chien neuf. Ceux des niveaux déjà faits ne changent pas.
- **Le voit à moins de** 0,5 à 6 m.
- **Le suit de la tête**, et **S'arrête et l'attend** s'il a un trajet.
- **Gestes**, un par moment : R-01 approche, s'éloigne, lui barre la route. ✎ en fait une animation à soi dans Animer.

Chaque geste choisi est une réaction ordinaire, visible dans Orchestrer. On y trouve aussi le déclencheur « un robot chien » et l'action qui lui demande un geste, pour l'appeler depuis un bouton ou une porte.

## 4. Dans Complexe

`parties/99-chien.ts` : dans le hall, le robot chien va et vient au nord du passage vers les portes. Il attend R-01, lui donne la patte, remue l'antenne quand il s'en va et refuse de la tête si R-01 lui barre la route.

## 5. Où c'est

- Contenu : `content/companion.ts` (gestes, moments), `puppets.ts` (liste commune avec CLERK et le Z-PET, dont vient la section « Gestes » de sa fiche), `kit-joints.ts` (courses).
- Jeu : `runtime/companions.ts` (ce qu'il voit, ce qu'on lui demande), chargé seulement si un niveau s'en sert.
- Image : `rendering/kit/quadruped.ts` (pose, marche, gestes).

## 6. Limites

- Une copie faite dans Meshs garde ses pièces et ses curseurs, mais n'a ni la marche automatique ni ces gestes.
- Il voit R-01 à travers un mur : seules la distance et la hauteur comptent.
- Il ne suit pas R-01 et ne le contourne pas ; sa boîte de collision ne suit pas ses poses.
- Un demi-tour sur place déjà commencé se finit pendant le geste.
