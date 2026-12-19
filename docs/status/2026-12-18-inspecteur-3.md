# 2026-12-18 — Options de plateforme repliées (INSPECTEUR-3, première partie)

Norme docs/103 § 2 : un bloc qui ne sert pas tient sur une ligne.

## Fait

- Fiche d'une plateforme (`platform-panel.ts`, `ramp-panel.ts`) : « Mouvement », « Piège »,
  « Tremplin » et « Rampes » deviennent des volets (`platformFold`), **ouverts seulement quand la
  plateforme s'en sert** (un trajet, un piège, une hauteur de tremplin, une rampe). Une plateforme
  simple montre sa forme, sa hauteur et son style, puis 4 lignes. Avant : 2 930 px de haut.
- Le tremplin du catalogue (bloc seul) et le trajet dans « Animer » restent ouverts.

## Où regarder dans Complexe

Choisir « Marche (12 cm) » : options repliées. Choisir la plateforme mobile ou le tremplin de l'étage
de ZIA : son option est ouverte.

## Tests

- typecheck, lint, `npm test` (verts).
- Navigateur : `construire-plateforme` (11 verts, adapté : ouvre les options avant de les régler),
  `chemin-plateformes`.

## Reste d'INSPECTEUR-3

Affichages (support et pose à part du contenu), terminal mini-jeu (intertitres), pièce choisie dans
l'arborescence.
