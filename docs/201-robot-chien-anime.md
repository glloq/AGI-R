# 201 · Le robot chien, animé comme CLERK (CHIEN-1)

Demande de greg (2026-12-27) : animer le quadrupède du kit comme CLERK, avec des curseurs dans Animer, des gestes, des réactions à R-01, et sa marche gardée. Décision : ADR 0273. Le trajet reste celui de `docs/133`.

## 1. Ses articulations

Dans Animer, le robot chien choisi montre 20 curseurs, sans copie dans Meshs :

| Groupe | Curseurs |
|---|---|
| Corps | monte, se cabre, penche, tourne |
| Tête | tourne, se lève, penche |
| Antenne | remue |
| Quatre pattes | cuisse, genou et écart sur le côté de chacune (CHIEN-2) |

- **Les pattes restent au sol** quand le corps bouge : elles cherchent leur appui toutes seules. Une patte prise par une animation ne le cherche plus.
- **Ce qu'une animation ne touche pas continue** : on peut ne tourner que la tête pendant qu'il marche.
- La gauche et la droite sont celles du robot, pas de l'écran.
- La tête et l'antenne sont maintenant des pièces séparées, dans le kit comme dans une copie faite dans Meshs.

## 2. Ses gestes

Quinze gestes tout faits (perdre l'équilibre et tomber sur le côté : `docs/238` § 9) : s'asseoir, se coucher, dormir, donner la patte, s'étirer, sauter de joie, danser, renifler, s'ébrouer, approuver, refuser, chercher du regard, remuer l'antenne.

- Dans Animer, un geste se pose en clés ordinaires, à changer une à une.
- Un geste qui demande ses pattes l'arrête sur son trajet, puis il repart. Un geste de la tête ou de l'antenne se fait en marchant.
- Demandé plus longtemps, il tient sa pose et se relève à temps ; danser et dormir reprennent en boucle.

## 3. Avec R-01

Fiche du robot chien, section « Avec R-01 » :

- **Réagit à R-01**, coché sur un robot chien neuf. Ceux des niveaux déjà faits ne changent pas.
- **Le voit à moins de** 0,5 à 6 m, si rien ne le cache : un mur l'arrête, un meuble bas non (CHIEN-2). Caché moins d'une demi-seconde, R-01 n'est pas perdu de vue.
- **Le suit de la tête**, et **S'arrête et l'attend** s'il a un trajet.
- **Gestes**, un par moment : R-01 approche, s'éloigne, lui barre la route. ✎ en fait une animation à soi dans Animer.

Chaque geste choisi est une réaction ordinaire, visible dans Orchestrer. On y trouve aussi le déclencheur « un robot chien » et l'action qui lui demande un geste, pour l'appeler depuis un bouton ou une porte.

## 4. Dans Complexe

*Validé par greg le 2027-01-01 et sorti de Complexe ([docs/178](178-complexe-a-juger.md)) : ce qui suit décrit la carte de test `complexe-valides-accueil`.*

`parties/99-chien.ts` : dans le hall, le robot chien va et vient au nord du passage vers les portes. Il attend R-01, lui donne la patte, remue l'antenne quand il s'en va et refuse de la tête si R-01 lui barre la route.

## 5. Où c'est

- Contenu : `content/companion.ts` (gestes, moments), `puppets.ts` (liste commune avec CLERK et le Z-PET, dont vient la section « Gestes » de sa fiche), `kit-joints.ts` (courses).
- Jeu : `runtime/companions.ts` (ce qu'il voit, ce qu'on lui demande), chargé seulement si un niveau s'en sert.
- Image : `rendering/kit/quadruped.ts` (pose, marche, gestes).

## 6. Limites

- Une copie faite dans Meshs avant CHIEN-2 n'a que ses pattes : elle ne marche pas et ne fait pas ces gestes. Sa fiche le dit ; il faut remettre le modèle d'origine et refaire la copie.
- Suivre R-01 est un réglage à part (« Suivre et porter », `docs/229`) ; sa boîte de collision ne suit pas ses poses.
- Un demi-tour sur place déjà commencé se finit pendant le geste.

## 7. Les autres robots, bras et machines (JOINTS-1)

Demande de greg (2026-12-27) : les mêmes curseurs directs pour le reste du kit.

- **33 modèles** montrent leurs articulations dans Animer dès qu'on les choisit, sans copie faite dans Meshs : AGV, camion, aspirateur, drone, bras orange, bras bleus et machines de l'Usine.
- Chaque curseur porte le nom de la pièce (tourelle, vérin, volet gauche, porte d'entrée…) et sa course, en degrés ou en mètres. Relâché, il pose une clé.
- Pendant qu'une animation tient une articulation, le travail habituel de la machine n'y touche plus ; les autres pièces continuent. À la fin, elle lui est rendue en 0,3 s.
- Une pièce portée suit celle qui la porte : tourner la tourelle emmène tout le bras.
- Une pièce que le jeu cache au repos se voit tant qu'une animation la tient.
- Le bras orange a son propre lot de décor (42) : un niveau sans lui ne le charge pas.

*Validé par greg le 2027-01-01 et sorti de Complexe ([docs/178](178-complexe-a-juger.md)) : ce qui suit décrit la carte de test `complexe-valides-accueil`.*

**Dans Complexe** (`parties/99-bras-orange.ts`) : à l'étage de ZIA, une pédale lance l'animation « Bras orange : prendre et ramener », modifiable dans Animer ; la réaction est dans Orchestrer.

**Où c'est** : `content/machine-joints.ts` (pièces, axes, courses), `content/kit-joint-list.ts` (noms), `rendering/kit/joint-drive.ts` (le mouvement). Meshs lit la même liste.

**Limites**

- Une machine étirée garde des mètres lus à sa taille d'origine.
- L'animation ne change que l'image : collisions, pièces transportées et cycle de la machine ne la suivent pas. Un effet (jet de peinture, étincelles) reste où il est.
- Four de passage et palettes : rien n'y bouge, donc aucun curseur.

## 8. Sa copie dans Meshs (CHIEN-2)

Suite « 2 et 3 go » de greg (2026-12-27).

- « Ouvrir dans Meshs » donne une copie en 21 pièces mobiles, une par articulation, avec un min et un max réglables. Sa marche s'y joue dès l'ouverture ; la marche et les quinze gestes s'essaient dans « Gestes de Robot chien ».
- Publiée, la copie reste un robot chien : elle marche sur son trajet, suit R-01 de la tête, fait ses gestes et suit ses animations, dans les limites réglées. Une pièce ajoutée par l'auteur ne bouge que par une animation.
- Elle garde ses proportions dans la boîte carrée du robot chien, posée au sol.
- Si une articulation du corps a été retirée, les pattes se posent sans elle.
- `content/quadruped-parts.ts`, `rendering/mesh-asset/quadruped-source.ts` ; c'est l'animation du kit (`assets-decor-34.ts`) qui bouge la copie, comme pour CLERK et le Z-PET.
