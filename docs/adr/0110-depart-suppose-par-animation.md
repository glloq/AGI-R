# ADR 0110 — Départ supposé de R‑01 par animation : une hypothèse d'atelier, jamais lue par le jeu

Date : 2026-12-07. Statut : accepté. Documents : docs/39 § 10.3. Suite des ADR 0108 (trajet barré) et 0109 (trajet enregistré).

## Contexte

Tout ce que l'atelier dit du trajet de R‑01 (trajet dessiné, caps, regards, portée d'« Actionner », trajet barré, « Contourner », aperçu, enregistrement) partait du départ de la salle, cap 0°. C'est juste pour une animation lancée au démarrage du niveau, faux pour une animation lancée par un bouton ou une séquence : R‑01 est alors devant ce bouton. Le diagnostic signalait des « hors de portée » qui n'existent pas et taisait ceux qui existent.

## Décision

1. **Un champ optionnel de l'animation**, `robotFrom: { at: [x, z], heading }` (salle v50, migration v49 → v50 sans changement : absent, rien ne change). La hauteur est celle du départ de la salle.
2. **Une seule fonction**, `robotStartOf(clip, spawn)` (`content/animation/robot-start.ts`, pure), lue par tous les consommateurs de l'atelier : guides, volet Robot, diagnostic, `animationAdvice`, aperçu, enregistrement. Pas de copie de la règle.
3. **Le jeu ne le lit pas.** Le runtime ne téléporte jamais R‑01 et part de là où il est. Le départ supposé ne sert qu'à juger et à dessiner ; il ne peut donc ni casser une partie ni masquer un indice.
4. **Réglage en une étape** : saisie, point visé, « Devant l'objet » (devant l'objet sélectionné, du côté du départ de la salle, tourné vers lui). « Celui de la salle » retire le champ.

## Conséquences

- Le diagnostic d'une animation lancée par un signal devient juste une fois le départ réglé. Sans réglage, le volet le dit pour une animation qui ne démarre pas au lancement.
- Rien ne vérifie qu'en jeu R‑01 se trouve bien au départ supposé quand le signal arrive (il faudrait suivre les chemins du joueur) : c'est une hypothèse de l'auteur, dite comme telle. « Tester » reste la vérité.
- Un enregistrement (ADR 0109) dans une animation lancée par un signal, sans départ réglé et sans déplacement de R‑01 avant la tête de lecture, règle le départ supposé là où il a commencé, dans la même étape, au lieu d'écrire un « Aller à » depuis le départ de la salle, qui n'a pas de sens pour elle.
- Coût : nul par image ; `robotStartOf` est une lecture de champ.
