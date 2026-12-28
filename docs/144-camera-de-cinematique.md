# 144 — La caméra de cinématique manipulable (CAMERA-1)

Demande de greg, 22 décembre 2026 : créer une cinématique doit ajouter une caméra que l'on manipule comme dans Blender, avec une option pour garder un point ou un objet au centre, des transitions quand la cible change et le suivi de son mouvement. Décision : [ADR 0216](adr/0216-camera-de-cinematique-reglee-a-chaque-cle.md). Mode d'emploi : [docs/40 § 8](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/40-guide-animations.md).

## Pour l'auteur

- **+** de « Cinématiques » crée l'animation, sa piste « Caméra » et **sa propre caméra**, placée là où regarde la vue (ramenée dans la pièce si la vue est derrière un mur). Elle est déjà prise.
- **Prendre la caméra** : flèches pour la déplacer, anneaux pour la tourner et la pencher, boule jaune pour le point regardé. Les boules bleues sont les autres clés du trajet : un clic y va.
- **Piloter** : la vue devient l'image de la caméra. Glisser la tourne (autour de sa cible si elle vise quelque chose), clic droit ou Maj la fait glisser, la molette avance.
- **Petit aperçu** : ce que voit la caméra, en haut à gauche de la vue.
- **Viser** : un clic sur un objet, la caméra le suit du regard ; sur un mur ou le sol, elle garde ce point au centre. Aussi dans l'inspecteur : « Vise ».
- **Se déplace avec** : la caméra garde sa distance à un objet ou à R-01 et bouge avec lui.
- Les clés suivent la règle des objets (ANIMER-10) : déplacer, puis **Poser une clé** (Entrée, ou ◆ de la piste). « Auto » pose la clé à chaque geste. Échap ou Ctrl+Z abandonne la pose. Changer un réglage d'une clé choisie change cette clé.

## Le mouvement entre deux clés

- « Fluide, sans arrêt aux clés » (défaut des nouvelles pistes) : la caméra passe par ses clés sans freiner, démarre et finit en douceur, ne dépasse jamais une clé tenue. « Coupe franche » saute à la clé.
- La visée est calculée **depuis la place actuelle** de la caméra, en direction et non en point : une cible commune à deux clés reste exactement au centre pendant tout le trajet, et un changement de cible tourne à allure régulière, par le plus court. Une cible qui bouge est relue à chaque image.

## Données

Une clé de la piste peut porter `view` (place, cible, `follow`, `ride`, `pin`, champ, roulis, rotation). Sans `view`, elle montre une caméra de la salle, comme avant. Champs facultatifs : pas de migration. Supprimer un objet visé ou porteur laisse la caméra où il l'avait mise.

| Où | Quoi |
|---|---|
| `content/animation/camera-view.ts` | place et visée d'une vue, passage fluide (jeu et Lab) |
| `content/animation/camera-edit.ts` | déplacer, tourner, viser, poser une clé (Lab, sans affichage) |
| `apps/animation-editor/camera-tool.ts`, `camera-fields.ts` | poignées, pilotage, aperçu ; réglages de l'inspecteur |
| `runtime/animation/engine.ts` | `shotPose`, `cameraAt` |
| `rendering/view.ts` | `setInset` : second rendu, en édition seulement |

## Limites

- Tête de lecture déplacée à la main, les robots en trajet et la doublure de R-01 restent à leur départ : leur suivi se voit avec « Tester ».
- La caméra traverse les murs : le petit aperçu le montre.

## Dans Complexe

Accueil, mur sud, bouton sous l'affiche « Se recharger » : le film du drone. La caméra garde R-01, se tourne vers le drone, vole avec lui, regarde R-01 d'en haut, revient. Animer › Cinématiques › « La caméra suit le drone ».
