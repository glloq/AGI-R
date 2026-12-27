# 202 · Bras, mains et jambes de R-01 dans ses gestes

Lot GESTES-2, demande de greg du 2026-12-27. Suite de `docs/36` § 12. ADR 0274.

## Pour l'auteur

« Animer » › Robot › « Gestes de R-01 ». Sous Tête, Coque et Chenilles, trois groupes repliés, ouverts d'eux-mêmes quand la clé s'en sert :

| Groupe | Curseurs | Bornes |
|---|---|---|
| Bras et main gauches, droits | lever (haut +) | −45 à 180° |
| | écarter | 0 à 90° |
| | plier le coude (déplier −) | −30 à 120° |
| | allonger | 0 à 10 cm |
| | main : tourner | ±180° |
| | main : ouvrir | 0 à 100 % |
| Jambes | plier les genoux | 0 à 100 % |
| | pied gauche, droit : lever | 0 à 10 cm |
| | pied gauche, droit : avancer | −8 à 10 cm |

- Zéro : les bras sortis au repos de la forme, jambes au repos. Une articulation s'arrête à sa butée : en tank debout, un bras monte moins haut.
- « Pareil à droite », « Pareil à gauche » : l'autre bras prend la même pose, en miroir.
- « Poser » : glisser une main lève et écarte le bras (Maj : plier, tourner) ; en humanoïde, glisser un pied le lève (Maj : l'avancer).
- « Forme » : la forme de R-01 dans la vue de l'atelier. « Selon le geste » montre le tank debout pour les bras et les genoux, l'humanoïde pour les pieds. Rien n'est écrit.
- Modèles : « Coucou de la main », « Bras en l'air », « S'accroupit », « Marche sur place ».
- Miroir, copier la pose, courbes, pelure, Mes gestes, import et export : comme les autres curseurs.

## En jeu

| Forme | Bras et mains | Genoux | Pieds |
|---|---|---|---|
| Tank compact | non | non | non |
| Tank debout | oui | oui (peu) | non |
| Humanoïde | oui | oui | oui |

- Bras rangés, ils sortent en une demi-seconde pour le geste, puis se rangent. L'état « bras sortis » du jeu ne change pas.
- Une main qui tient ou actionne quelque chose garde sa tâche ; en camisole, aucun bras.
- Le geste reste de la présentation : ni monde, ni rejeu, ni sauvegarde.
- Un geste qui finit loin du repos y revient en fondu (avant, il sautait).

## Dans le code

- `content/animation/gesture.ts` : canaux, `ARM_CHANNELS`, `LEG_CHANNELS` ; champs facultatifs, pas de montée de schéma.
- `runtime/robot-mood.ts` : `MoodPose.arms` et `legs`, absents si aucune clé du geste ne s'en sert.
- `rendering/robot-beta.ts` : `gestureArms` (ajouté à la pose dessinée), `gestureLegs`, `kneeAhead` (genou toujours devant, sans saut).
- Le modèle low poly de secours les ignore.

## Limites

- Les mains ne se rejoignent pas devant R-01 : les épaules ne s'ouvrent que vers l'extérieur.
- Genoux très pliés, un pied se lève moins.
