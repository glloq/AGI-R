# Sélecteur de couleur du Lab (2026-12-12)

Demande de greg (22 h 18) : une petite fenêtre déplaçable pour choisir une couleur, avec un rond et le minimum de contrôles ; la saisie RGB ou d'un autre format dans une partie repliée, qui place le point sur le cercle et les curseurs ; réutilisable partout dans le Lab.

## Ce qui est fait

- `src/apps/color-picker/` : `color-math.ts` (conversions hex, RGB, HSV, HSL et lecture d'un code collé), `color-picker.ts` (la fenêtre), `use-lab-color-picker.ts` (le branchement), `color-picker.css`.
- La fenêtre : titre = nom du champ, déplaçable par son titre (place gardée), roue teinte/saturation, curseur de luminosité, couleur d'avant (clic : la reprendre) et d'après, code hex, 8 couleurs récentes, « Valeurs (hex, RGB, HSL) » repliée (état gardé). Le code accepte `#f80`, `#ff8800`, `rgb(255, 136, 0)`, `255 136 0`, `hsl(32, 100%, 50%)`, `hsv(…)`, `1 0.5 0`.
- Clavier : flèches sur la roue (Maj : pas de 10), Entrée valide et ferme, Échap remet la couleur d'avant et ferme.
- **Tous les champs couleur du Lab, du Studio et du plan 2D** l'ouvrent à la place de celui du navigateur (13 fichiers : Construire, matériaux, textes, lumières, Animer, Réagir, Meshs, presets de surfaces, plan 2D…), sans changer leur code : la fenêtre écrit `input.value`, envoie `input` pendant le geste et `change` à la fin (une étape d'historique par geste). Un champ marqué `data-native-color` garde celui du navigateur. Dans une fenêtre modale (`<dialog>`), elle s'ouvre au-dessus (API popover, dans le dialogue).
- La fenêtre se ferme seule quand son champ disparaît ou change d'objet.

## Retours de greg (21 h 41)

- 520 « oui, mais ne pas forcer » : la palette du niveau apparaît dans la fenêtre (rangée au-dessus des couleurs récentes), comme une suggestion ; toute couleur reste possible. Elle vient de la rangée déjà posée sous le champ (`palette-swatches.ts` → `color-picker/field-palette.ts`).
- 521 « non » : pas de pipette.
- 522 « oui, réglable » : un clic en dehors ferme la fenêtre en gardant la couleur ; Réglages du Lab, « Fermer la fenêtre des couleurs au clic en dehors » (coché par défaut, gardé par le navigateur). La croix en haut à droite ferme toujours.

## Poids

- Jeu : inchangé (424,2 ko gz) ; rien n'est importé par `src/game.ts`.
- Lab : +0,3 ko gz au départ (le branchement) ; la fenêtre (~4 ko gz) se charge au premier clic sur une couleur.

## Tests

- `tests/color-picker-math.test.ts` (nouveau, aller-retour de toutes les couleurs par la roue, formes collées).
- `tests/e2e/color-picker.spec.ts` (nouveau, 3 tests) ; voisins `level-palette.spec.ts` passent (4/4).
- Typecheck, lint, tests unitaires en entier : 340 fichiers, 4055 tests OK.
- `meshs-paint.spec.ts` : 4 tests sur 5 échouent **aussi sur main sans ce lot** (le Studio par défaut charge Complexe en plus de 5 s ici, avant le test lui-même) ; à corriger à part en partant de `?page=studio&scene=noir`.
- Suite navigateur complète non lancée (≈46 min) : à faire avant la fusion sur main.

## Tester en direct

Lab, Construire, choisir un objet, cliquer sur sa couleur : tourner sur la roue, baisser la luminosité, ouvrir « Valeurs » et coller `rgb(18, 52, 86)`, Échap pour annuler, Entrée pour garder, Ctrl+Z. Même geste dans Réglages du niveau, plan 2D (« Régler… » d'un sol), Meshs (couleur du pinceau).

