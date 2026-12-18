# 2026-12-18 — « Liens » à part dans l'inspecteur (INSPECTEUR-2)

Norme docs/103 § 2, bloc 3.

## Fait

- Les signaux de la sélection (connexions, réactions, « Pourquoi ? », « Relier dans la vue ») ont
  leur propre volet **« Liens »** (`[data-links]`, retenu par sorte d'objet), juste après
  « Fonctionnement ». Un objet sans signal (chaise, décor) n'a pas ce volet.
- R-01 choisi : l'inspecteur ne montre plus « Liens du niveau » sous ses réglages.

## Où regarder dans Complexe

Choisir le bouton de la salle rouge : « Fonctionnement » puis « Liens ». Choisir une chaise : pas de
« Liens ». Choisir « Robot R-01 » dans l'arborescence : ses volets seulement.

## Tests

- typecheck, lint, `npm test` (verts).
- Navigateur, ciblés : `inspecteur-ordre` (étendu : Liens, chaise, R-01), `agir-studio`, `sandbox`,
  `robot-inspecteur` : 78 verts.

## Limites (reportées)

- « Lasers et projecteur » reste montré : le réglage arrête aussi la lumière des lampes, il sert sans
  laser.
- Matière par défaut selon le modèle et bloc à pousser d'un seul tenant : changent le comportement en
  jeu (frottement, poussée), à traiter dans un lot moteur, pas dans la passe d'interface.
